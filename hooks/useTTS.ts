import { useState, useRef, useEffect, useCallback } from 'react';
import { AudioSettings } from '../types';

interface TTSState {
  isPlaying: boolean;
  currentWord: string;
  wordId: string;
  progress: number;
}

// ROBUST RAW PCM DECODER (16-bit Little Endian -> Float32)
const decodeRawPCM = (base64: string, ctx: AudioContext): AudioBuffer => {
  const binaryString = atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }

  // Gemini returns 24kHz Mono 16-bit PCM (Little Endian)
  const sampleRate = 24000;
  const numSamples = len / 2;
  const buffer = ctx.createBuffer(1, numSamples, sampleRate);
  const channelData = buffer.getChannelData(0);
  
  const dataView = new DataView(bytes.buffer);

  for (let i = 0; i < numSamples; i++) {
    // Read Int16 Little Endian, convert to Float32 [-1, 1]
    const sample = dataView.getInt16(i * 2, true); 
    channelData[i] = sample < 0 ? sample / 32768 : sample / 32767;
  }

  return buffer;
};

export const useTTS = () => {
  const [state, setState] = useState<TTSState>({
    isPlaying: false,
    currentWord: '',
    wordId: '',
    progress: 0,
  });

  // System TTS Refs
  const synthRef = useRef<SpeechSynthesis>(window.speechSynthesis);
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);
  
  // Gemini/Buffer Audio Refs
  const audioContextRef = useRef<AudioContext | null>(null);
  const sourceNodeRef = useRef<AudioBufferSourceNode | null>(null);
  const startTimeRef = useRef<number>(0);
  const animationFrameRef = useRef<number>(0);
  
  // Destination for Recording (Mixing node)
  const destinationRef = useRef<MediaStreamAudioDestinationNode | null>(null);

  // Logic Refs
  const wordsRef = useRef<string[]>([]);
  const wordTimingsRef = useRef<number[]>([]); // Stores the END time (in seconds) for each word
  const durationRef = useRef<number>(0);
  const textOffsetRef = useRef<number>(0); 

  const getAudioContext = () => {
    if (!audioContextRef.current) {
      audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
      destinationRef.current = audioContextRef.current.createMediaStreamDestination();
    }
    if (audioContextRef.current.state === 'suspended') {
        audioContextRef.current.resume();
    }
    return audioContextRef.current;
  };

  const cancel = useCallback(() => {
    if (synthRef.current.speaking) {
      synthRef.current.cancel();
    }
    
    if (sourceNodeRef.current) {
      try { sourceNodeRef.current.stop(); } catch(e) {}
      sourceNodeRef.current = null;
    }
    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current);
    }

    setState(prev => ({ ...prev, isPlaying: false, currentWord: '' }));
  }, []);

  // --- VIRAL CHUNKING STRATEGY (Refined) ---
  const chunkText = (text: string): string[] => {
    // 1. Clean Text
    const clean = text.replace(/[\r\n]+/g, ' ').replace(/\s+/g, ' ').trim();
    const rawWords = clean.split(' ');
    const chunks: string[] = [];
    
    let i = 0;
    while (i < rawWords.length) {
        let chunk = rawWords[i];
        let count = 1;
        
        // Peek next word
        if (i + 1 < rawWords.length) {
            const next = rawWords[i+1];
            
            // Logic: Group up to 3 short words, or 2 medium words.
            // Max chars ~15.
            const currentHasPunct = /[,.!?":;]/.test(chunk);
            const combinedLen = chunk.length + next.length;

            if (!currentHasPunct && combinedLen < 14) {
                 chunk += ' ' + next;
                 count++;
                 
                 // Try one more small word (e.g., "in the world")
                 if (i + 2 < rawWords.length) {
                    const next2 = rawWords[i+2];
                    if ((chunk.length + next2.length < 18) && !/[,.!?":;]/.test(next)) {
                        chunk += ' ' + next2;
                        count++;
                    }
                 }
            }
        }
        
        chunks.push(chunk);
        i += count;
    }
    return chunks;
  };

  // --- BALANCED SYNC ALGORITHM ---
  const calculateWordTimings = (chunks: string[], totalDuration: number) => {
    let totalWeight = 0;
    
    const weights = chunks.map(chunk => {
        // 1. Character Count Weight (Linear speech approximation)
        // A character takes roughly 50-60ms.
        let w = chunk.length * 1.5; 
        
        // 2. Minimum floor per chunk (Speech overhead)
        w += 2; 

        // 3. Punctuation Weights (Pauses)
        // Comma ~250ms (approx 5 chars worth)
        if (chunk.match(/[,;:]/)) w += 6; 
        // Period ~600ms (approx 12 chars worth)
        if (chunk.match(/[.!?]/)) w += 15; 
        // Quote
        if (chunk.match(/"/)) w += 4;       

        totalWeight += w;
        return w;
    });

    const timePerWeight = totalDuration / totalWeight;
    
    let accumulatedTime = 0;
    return weights.map(w => {
        accumulatedTime += w * timePerWeight;
        return accumulatedTime;
    });
  };

  const startSyncLoop = () => {
    const update = () => {
      const ctx = getAudioContext();
      if (!sourceNodeRef.current || !startTimeRef.current) return;

      const elapsed = ctx.currentTime - startTimeRef.current;
      
      // FIX: Do not return early based on estimated duration. 
      // Let the onended event or external stop handle completion.
      // This prevents the UI from freezing if estimation is too short (common in >1min audio).
      
      const index = wordTimingsRef.current.findIndex(endTime => endTime > elapsed);
      
      if (index !== -1 && index < wordsRef.current.length) {
          const word = wordsRef.current[index];
          // Cap progress visually at 99% until onend fires
          const progress = Math.min(99, (elapsed / durationRef.current) * 100);
          
          setState(prev => {
            if (prev.currentWord === word && prev.wordId.startsWith(`${word}-${index}`)) {
                return { ...prev, progress };
            }
            return {
               isPlaying: true,
               currentWord: word,
               wordId: `${word}-${index}-${Date.now()}`,
               progress
            };
          });
      }

      animationFrameRef.current = requestAnimationFrame(update);
    };
    animationFrameRef.current = requestAnimationFrame(update);
  };

  const speak = useCallback(async (text: string, settings: AudioSettings, offsetIndex: number = 0, fullTextLength?: number) => {
    cancel();

    const cleanText = text.replace(/[\r\n]+/g, ' ').replace(/\s+/g, ' ').trim();
    if (!cleanText) return;

    const chunks = chunkText(cleanText);
    wordsRef.current = chunks;
    
    textOffsetRef.current = offsetIndex;
    const totalLength = fullTextLength || cleanText.length;

    // --- GEMINI (AI) TTS ---
    if (settings.source === 'gemini' && settings.geminiAudioData) {
        try {
            const ctx = getAudioContext();
            await ctx.resume();

            const buffer = decodeRawPCM(settings.geminiAudioData, ctx);
            durationRef.current = buffer.duration;

            // Recalculate timings with new balanced weights
            wordTimingsRef.current = calculateWordTimings(chunks, buffer.duration);

            const source = ctx.createBufferSource();
            source.buffer = buffer;

            source.connect(ctx.destination);
            if (destinationRef.current) {
                source.connect(destinationRef.current);
            }
            
            // Start immediately
            const now = ctx.currentTime;
            // Add a tiny buffer (0.05s) to ensure audio engine is ready, helping sync
            const startAt = now + 0.05; 
            
            source.start(startAt);
            sourceNodeRef.current = source;
            startTimeRef.current = startAt;

            startSyncLoop();
            setState(prev => ({ ...prev, isPlaying: true }));
            
            source.onended = () => {
                setState(prev => ({ ...prev, isPlaying: false, progress: 100, currentWord: '' }));
                cancelAnimationFrame(animationFrameRef.current);
            };

        } catch (e) {
            console.error("Gemini playback failed", e);
            alert("Error playing AI Audio. Please try regenerating it.");
        }
        return;
    }

    // --- SYSTEM TTS ---
    const utterance = new SpeechSynthesisUtterance(cleanText);
    if (settings.voiceURI) {
      const voices = synthRef.current.getVoices();
      const selectedVoice = voices.find(v => v.voiceURI === settings.voiceURI);
      if (selectedVoice) utterance.voice = selectedVoice;
    }
    utterance.pitch = settings.pitch;
    utterance.rate = settings.rate;
    utterance.volume = settings.volume;

    // Estimate duration just for progress bar scaling, not for logic stopping
    durationRef.current = (wordsRef.current.length) / (2.5 * settings.rate);

    utterance.onboundary = (event) => {
        if (event.name === 'word') {
          const charIndex = event.charIndex;
          const absoluteIndex = charIndex + offsetIndex;
          // Simple whitespace split for System TTS fallback
          const match = text.slice(charIndex).match(/^[^\s]+/);
          const word = match ? match[0] : "";
          
          if (word) {
            setState(prev => ({
                ...prev,
                isPlaying: true,
                currentWord: word,
                wordId: `${word}-${absoluteIndex}`,
                progress: (absoluteIndex / totalLength) * 100,
            }));
          }
        }
    };

    utterance.onstart = () => setState(prev => ({ ...prev, isPlaying: true }));
    utterance.onend = () => setState(prev => ({ ...prev, isPlaying: false, progress: 100, currentWord: '' }));

    utteranceRef.current = utterance;
    synthRef.current.speak(utterance);

  }, [cancel]);

  useEffect(() => {
    return () => cancel();
  }, [cancel]);

  return {
    ...state,
    speak,
    cancel,
    getVoices: () => synthRef.current.getVoices(),
    audioContext: audioContextRef.current,
    audioDestination: destinationRef.current
  };
};