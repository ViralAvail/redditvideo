import React, { useRef, useEffect, useState } from 'react';
import html2canvas from 'html2canvas';
import { AnimatePresence, motion } from 'framer-motion';
import { AppState, CardAnimation, VisualSettings } from '../../types';
import RedditCard from './RedditCard';
import CaptionOverlay from './CaptionOverlay';
import { Play, Square, Download } from 'lucide-react';

interface PreviewPlayerProps {
  appState: AppState;
  isPlaying: boolean;
  currentWord: string;
  wordId?: string;
  progress: number;
  isRecording: boolean;
  onPlay: () => void;
  onStop: () => void;
  onRecord: (canvasStream: MediaStream) => void; 
  onSeek: (percentage: number) => void;
  audioContext: AudioContext | null;
  audioDestination: MediaStreamAudioDestinationNode | null;
}

// --- EASING FUNCTIONS (Matches Framer Motion Spring feels) ---
const easeOutBack = (x: number): number => {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
};

const easeOutExpo = (x: number): number => {
  return x === 1 ? 1 : 1 - Math.pow(2, -10 * x);
};

// --- CANVAS TEXT RENDERER HELPER ---
const drawStyledText = (
    ctx: CanvasRenderingContext2D, 
    text: string, 
    x: number, 
    y: number, 
    maxWidth: number, 
    visuals: VisualSettings,
    scale: number = 1,
    rotation: number = 0,
    opacity: number = 1
) => {
    if (opacity <= 0) return;

    // Save context for transform (Scale + Rotate)
    ctx.save();
    
    // Set origin to center of text block
    ctx.translate(x, y);
    ctx.rotate(rotation * (Math.PI / 180)); // deg to rad
    ctx.scale(scale, scale);
    ctx.translate(-x, -y);
    
    // Apply Opacity
    ctx.globalAlpha = opacity;

    // 1. Calculate Font Size & Line Height
    const baseFontSize = 100 * visuals.fontSize; 
    const lineHeight = baseFontSize * 1.1;
    ctx.font = `900 ${baseFontSize}px "${visuals.fontFamily || 'Montserrat'}"`;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left'; 

    // 2. Wrap Text & Determine Colors
    const words = text.split(' ');
    const lines: { words: { text: string, color: string, width: number }[], totalWidth: number }[] = [];
    
    let currentLine: { text: string, color: string, width: number }[] = [];
    let currentLineWidth = 0;

    words.forEach((word, index) => {
        const clean = word.toLowerCase().replace(/[^a-z]/g, '');
        let color = visuals.textColor;
        
        if (visuals.captionStyle !== 'Clean') { 
            if (['dead', 'death', 'kill', 'blood', 'danger', 'hell', 'wtf', 'tifu', 'fuck', 'shit', 'idiot', 'hate', 'bad', 'scary'].includes(clean)) color = '#ef4444';
            else if (['money', 'cash', 'dollars', 'rich', 'win', 'won', 'success', 'love', 'good', 'profit', 'best'].includes(clean)) color = '#4ade80';
            else if (['wait', 'stop', 'boom', 'wow', 'omg', 'sudden'].includes(clean)) color = '#facc15';
        }

        const metrics = ctx.measureText(word);
        const wordWidth = metrics.width;
        const spaceMetrics = ctx.measureText(' ');
        const spaceWidth = spaceMetrics.width;
        
        const isLastWord = index === words.length - 1;
        const widthWithSpace = wordWidth + (isLastWord ? 0 : spaceWidth);
        const textToDraw = word + (isLastWord ? '' : ' ');

        if (currentLineWidth + wordWidth > maxWidth && currentLine.length > 0) {
            lines.push({ words: currentLine, totalWidth: currentLineWidth });
            currentLine = [{ text: textToDraw, color, width: widthWithSpace }];
            currentLineWidth = widthWithSpace;
        } else {
            currentLine.push({ text: textToDraw, color, width: widthWithSpace });
            currentLineWidth += widthWithSpace;
        }
    });
    if (currentLine.length > 0) lines.push({ words: currentLine, totalWidth: currentLineWidth });

    // 3. Draw Lines
    const totalBlockHeight = lines.length * lineHeight;
    let startY = y - (totalBlockHeight / 2) + (lineHeight / 2); 

    lines.forEach(line => {
        // Center the line horizontally
        const actualLineWidth = line.words.reduce((acc, w, i) => {
             if (i === line.words.length - 1) return acc + (w.width - (w.text.endsWith(' ') ? ctx.measureText(' ').width : 0));
             return acc + w.width;
        }, 0);

        let startX = x - (actualLineWidth / 2); 
        
        line.words.forEach(w => {
            // -- LAYER 1: Shadow/Glow --
            ctx.lineJoin = 'round';
            ctx.miterLimit = 2;
            
            if (visuals.glowEnabled) {
                ctx.shadowColor = visuals.shadowColor;
                ctx.shadowBlur = visuals.shadowBlur;
            } else {
                 ctx.shadowColor = visuals.shadowColor;
                 ctx.shadowBlur = 0;
                 ctx.shadowOffsetX = visuals.shadowBlur * 0.5; 
                 ctx.shadowOffsetY = visuals.shadowBlur * 0.5;
            }

            // -- LAYER 2: Stroke --
            if (visuals.borderWidth > 0) {
                 ctx.lineWidth = visuals.borderWidth * 3; 
                 ctx.strokeStyle = visuals.borderColor;
                 ctx.strokeText(w.text, startX, startY);
            }

            // -- LAYER 3: Fill --
            ctx.shadowColor = 'transparent';
            ctx.shadowBlur = 0;
            ctx.shadowOffsetX = 0;
            ctx.shadowOffsetY = 0;
            
            ctx.fillStyle = w.color;
            ctx.fillText(w.text, startX, startY);

            startX += w.width;
        });
        startY += lineHeight;
    });

    // Restore context
    ctx.restore();
};


const PreviewPlayer: React.FC<PreviewPlayerProps> = ({
  appState,
  isPlaying,
  currentWord,
  wordId,
  progress,
  isRecording,
  onPlay,
  onStop,
  onRecord,
  onSeek,
  audioContext,
  audioDestination
}) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  
  const cardContainerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const renderLoopRef = useRef<number>(0);
  const cardImageRef = useRef<HTMLImageElement | null>(null);

  const [isPreparingExport, setIsPreparingExport] = useState(false);

  // Refs for loop
  const progressRef = useRef(progress);
  const appStateRef = useRef(appState);
  const currentWordRef = useRef(currentWord);
  
  // Animation State Refs
  const lastWordIdRef = useRef<string>('');
  const lastWordChangeTimeRef = useRef<number>(0);
  const playbackStartTimeRef = useRef<number>(0);

  useEffect(() => { progressRef.current = progress; }, [progress]);
  useEffect(() => { appStateRef.current = appState; }, [appState]);
  
  // Track Word Changes
  useEffect(() => { 
      if (currentWord !== currentWordRef.current) {
        currentWordRef.current = currentWord; 
        lastWordIdRef.current = wordId || '';
        lastWordChangeTimeRef.current = performance.now();
      }
  }, [currentWord, wordId]);

  // Track Playback Start (for consistent Card Animations)
  useEffect(() => {
      if (isPlaying) {
          playbackStartTimeRef.current = performance.now();
      }
  }, [isPlaying]);

  const shouldShowCard = (
      appState.visuals.cardAnimation === CardAnimation.STATIC 
      || (progress < 12 && appState.visuals.cardAnimation !== CardAnimation.NONE)
      || isPreparingExport
  );

  useEffect(() => {
    const handleVideoPlayback = async () => {
        if (!videoRef.current) return;
        try {
            if (isPlaying) {
                if (progress < 0.5) videoRef.current.currentTime = 0;
                if (videoRef.current.paused) await videoRef.current.play();
            } else {
                if (!videoRef.current.paused) videoRef.current.pause();
            }
        } catch (e) {
            if ((e as Error).name !== 'AbortError') console.warn("Video playback warning:", e);
        }
    };
    handleVideoPlayback();
  }, [isPlaying, progress]); 

  useEffect(() => {
    const handleAudioPlayback = async () => {
        if (!audioRef.current) return;
        audioRef.current.volume = appState.audio.bgMusicVolume;
        try {
            if (isPlaying && appState.audio.bgMusicUrl) {
                if (progress < 0.5) audioRef.current.currentTime = 0;
                if (audioRef.current.paused) await audioRef.current.play();
            } else {
                if (!audioRef.current.paused) audioRef.current.pause();
            }
        } catch (e) {
             if ((e as Error).name !== 'AbortError') console.warn("Audio playback warning:", e);
        }
    };
    handleAudioPlayback();
  }, [isPlaying, appState.audio.bgMusicUrl, appState.audio.bgMusicVolume, progress]);

  const handleExport = async () => {
    if (isPlaying) onStop();
    
    setIsPreparingExport(true);
    // Allow Framer Motion entrance to settle for capture
    await new Promise(resolve => setTimeout(resolve, 800));

    const elementToCapture = document.getElementById('reddit-card-capture-target');

    if (elementToCapture) {
        try {
            const prevTransform = elementToCapture.style.transform;
            elementToCapture.style.transform = 'none';

            const cardCanvas = await html2canvas(elementToCapture, { 
                backgroundColor: null,
                scale: 3, 
                useCORS: true, 
                allowTaint: true,
                logging: false,
                ignoreElements: (element) => element.tagName === 'VIDEO' || element.tagName === 'AUDIO',
            });
            
            elementToCapture.style.transform = prevTransform;

            const img = new Image();
            img.src = cardCanvas.toDataURL('image/png');
            await new Promise((resolve) => { img.onload = resolve; img.onerror = resolve; });
            cardImageRef.current = img;
        } catch (e) {
            console.error("Failed to rasterize card", e);
        }
    }
    setIsPreparingExport(false);

    const canvas = canvasRef.current;
    if (!canvas) return;
    
    canvas.width = 1080;
    canvas.height = 1920;
    const ctx = canvas.getContext('2d', { alpha: false }); 
    if (!ctx) return;

    if (audioContext && audioDestination && audioRef.current && appState.audio.source === 'gemini') {
        try {
            try {
                const source = audioContext.createMediaElementSource(audioRef.current);
                source.connect(audioDestination);
                source.connect(audioContext.destination); 
            } catch(e) {}
        } catch (e) { }
    }

    const canvasStream = canvas.captureStream(60); 
    if (appState.audio.source === 'gemini' && audioDestination) {
        const audioTrack = audioDestination.stream.getAudioTracks()[0];
        if (audioTrack) canvasStream.addTrack(audioTrack);
    } 

    onRecord(canvasStream);

    const render = () => {
        if (!ctx || !videoRef.current) return;

        const p = progressRef.current;
        const currentVisuals = appStateRef.current.visuals;
        const currentText = currentWordRef.current;
        const now = performance.now();

        // A. Draw Video
        if (videoRef.current.readyState >= 2) {
             const vidRatio = videoRef.current.videoWidth / videoRef.current.videoHeight;
             const canvasRatio = canvas.width / canvas.height;
             let dw = canvas.width, dh = canvas.height, dx = 0, dy = 0;
             if (vidRatio > canvasRatio) {
                dw = canvas.height * vidRatio; dx = (canvas.width - dw) / 2;
             } else {
                dh = canvas.width / vidRatio; dy = (canvas.height - dh) / 2;
             }
             ctx.drawImage(videoRef.current, dx, dy, dw, dh);
        } else {
             ctx.fillStyle = '#09090b'; ctx.fillRect(0,0, canvas.width, canvas.height);
        }
        
        // B. Vignette
        const gradient = ctx.createLinearGradient(0, 0, 0, canvas.height);
        gradient.addColorStop(0, 'rgba(0,0,0,0.8)');
        gradient.addColorStop(0.3, 'rgba(0,0,0,0.2)'); 
        gradient.addColorStop(1, 'rgba(0,0,0,0.9)');
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        // C. Draw Reddit Card (Time-Based Animation)
        if (cardImageRef.current && currentVisuals.cardAnimation !== CardAnimation.NONE) {
            const staticMode = currentVisuals.cardAnimation === CardAnimation.STATIC;
            
            // Logic: Show if Static OR if progress < 12%
            if (staticMode || p < 12) {
                const cardWidth = canvas.width * 0.85; 
                const cardHeight = (cardImageRef.current.height / cardImageRef.current.width) * cardWidth;
                const x = (canvas.width - cardWidth) / 2;
                
                // Base Y position
                let y = 280; 
                let opacity = 1;

                // --- ENTRANCE ANIMATION (Time-based, ~800ms) ---
                if (!staticMode) {
                    const sessionTime = now - playbackStartTimeRef.current;
                    const entranceDuration = 800; // ms
                    
                    if (sessionTime < entranceDuration) {
                        const t = sessionTime / entranceDuration; // 0 to 1
                        const ease = easeOutExpo(t); // Smooth ease out
                        
                        // Slide down from -50px to 0 offset
                        y = 280 - (100 * (1 - ease));
                        opacity = ease; 
                    }
                }

                // --- EXIT ANIMATION (Percent-based, at end of segment) ---
                if (!staticMode && currentVisuals.cardAnimation === CardAnimation.SLIDE_OUT && p > 8) {
                     // Animate out quickly over 4% of timeline
                     const exitProgress = (p - 8) / 4; 
                     const clampedExit = Math.min(1, Math.max(0, exitProgress));
                     const ease = clampedExit * clampedExit; // easeInQuad
                     
                     y -= ease * 600; 
                     opacity = 1 - Math.min(1, ease * 0.8);
                }
                
                if (opacity > 0.01) {
                    ctx.globalAlpha = opacity;
                    ctx.drawImage(cardImageRef.current, x, y, cardWidth, cardHeight);
                    ctx.globalAlpha = 1.0;
                }
            }
        }

        // D. Draw Captions (POP + ROTATE Animation)
        if (currentText && currentVisuals.captionsEnabled) {
            const x = canvas.width / 2;
            const y = canvas.height * (currentVisuals.captionPosition === 'Top' ? 0.3 : currentVisuals.captionPosition === 'Bottom' ? 0.7 : 0.5);
            
            const timeSinceChange = now - lastWordChangeTimeRef.current;
            const animDuration = 400; // ms
            
            let scale = 1;
            let rotation = 0;
            let opacity = 1;

            if (timeSinceChange < animDuration) {
                 const t = timeSinceChange / animDuration;
                 // Easing: easeOutBack for a nice "Pop" (overshoot scale)
                 const ease = easeOutBack(t);
                 
                 // Scale: 0.8 -> 1.0 (mimics initial={{ scale: 0.8 }})
                 scale = 0.8 + (0.2 * ease);
                 
                 // Rotation: -3deg -> 0deg (mimics initial={{ rotate: -2 }})
                 rotation = -3 * (1 - ease); // Ends at 0

                 // Opacity: 0 -> 1
                 opacity = Math.min(1, t * 3); // Fade in quickly (first 33%)
            }

            drawStyledText(
                ctx, 
                currentText, 
                x, 
                y, 
                canvas.width * 0.9,
                currentVisuals,
                scale,
                rotation,
                opacity
            );
        }

        // E. Progress Bar
        const barWidth = canvas.width - 120;
        const barX = 60;
        const barY = canvas.height - 180;
        ctx.fillStyle = 'rgba(255,255,255,0.3)';
        ctx.beginPath();
        ctx.roundRect(barX, barY, barWidth, 20, 20);
        ctx.fill();

        ctx.fillStyle = '#f97316';
        ctx.beginPath();
        ctx.roundRect(barX, barY, barWidth * (p / 100), 20, 20);
        ctx.fill();

        renderLoopRef.current = requestAnimationFrame(render);
    };
    renderLoopRef.current = requestAnimationFrame(render);
  };

  useEffect(() => {
    if (!isRecording) cancelAnimationFrame(renderLoopRef.current);
  }, [isRecording]);

  const isBlob = (url: string) => url?.startsWith('blob:');

  const getExitVariant = () => {
      const type = appState.visuals.cardAnimation;
      if (type === CardAnimation.SLIDE_OUT) return { opacity: 0, y: -100, scale: 0.8 };
      if (type === CardAnimation.FADE_OUT) return { opacity: 0 };
      if (type === CardAnimation.POP_OUT) return { scale: 0, opacity: 0 };
      return {}; 
  };

  return (
    <div className={`flex-1 bg-zinc-950 flex flex-col items-center justify-center relative p-8 h-screen`}>
      <canvas ref={canvasRef} className="hidden" />

      {appState.audio.bgMusicUrl && (
          <audio 
            ref={audioRef} 
            src={appState.audio.bgMusicUrl} 
            loop 
            {...(!isBlob(appState.audio.bgMusicUrl) ? { crossOrigin: "anonymous" } : {})}
          />
      )}
      
      <div 
        className={`relative bg-black border-zinc-800 shadow-2xl overflow-hidden shrink-0 transform transition-all duration-500 
            ${isRecording ? 'opacity-100 scale-100' : 'w-[360px] h-[640px] rounded-[3rem] border-8'}`}
        id="preview-frame"
      >
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-32 h-6 bg-zinc-900 rounded-b-xl z-50 pointer-events-none opacity-90" />

        <div className="absolute inset-0 z-0">
          <video
            ref={videoRef}
            src={appState.visuals.videoUrl}
            className="w-full h-full object-cover"
            loop
            muted
            playsInline
            {...(!isBlob(appState.visuals.videoUrl) ? { crossOrigin: "anonymous" } : {})}
          />
          <div className="absolute inset-0 bg-gradient-to-b from-black/80 via-transparent to-black/80 z-10" />
        </div>

        {/* REDDIT CARD ANIMATION CONTAINER */}
        <AnimatePresence>
            {shouldShowCard && (
                <motion.div 
                    ref={cardContainerRef} 
                    className="absolute top-24 left-0 right-0 z-20 flex justify-center pointer-events-none px-4"
                    initial={{ opacity: 0, y: -20 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={getExitVariant()}
                    transition={{ duration: 0.6, ease: "easeInOut" }}
                >
                    {/* Add ID for capture target */}
                    <div id="reddit-card-capture-target" className="w-full flex justify-center">
                        <RedditCard story={appState.story} animationType={appState.visuals.cardAnimation} />
                    </div>
                </motion.div>
            )}
        </AnimatePresence>
        
        {/* Caption Overlay - Gated by Enabled flag */}
        {appState.visuals.captionsEnabled && (
            <div id="caption-overlay-wrapper">
                <CaptionOverlay 
                    word={currentWord} 
                    wordId={wordId || ''} 
                    visuals={appState.visuals}
                />
            </div>
        )}

        <div className="absolute bottom-10 left-8 right-8 h-2 bg-white/30 rounded-full overflow-hidden z-40 backdrop-blur-sm">
           <div id="progress-bar-fill" className="h-full bg-orange-500 shadow-[0_0_10px_rgba(249,115,22,0.8)]" style={{ width: `${progress}%` }} />
        </div>
      </div>

      {!isRecording ? (
        <div className="mt-8 flex flex-col items-center gap-4 w-full max-w-md animate-in fade-in slide-in-from-bottom-4">
            <div className="w-full flex items-center gap-3">
                <span className="text-xs font-mono text-zinc-500">{(progress).toFixed(0)}%</span>
                <input 
                    type="range" min="0" max="100" step="0.1"
                    value={progress}
                    onChange={(e) => onSeek(parseFloat(e.target.value))}
                    className="flex-1 h-2 bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-orange-500"
                />
            </div>

            <div className="flex gap-4">
                {!isPlaying ? (
                <button onClick={onPlay} className="flex items-center gap-2 px-8 py-3 bg-white text-black font-bold rounded-full hover:bg-gray-200 transition-all">
                    <Play className="w-5 h-5 fill-black" /> Preview
                </button>
                ) : (
                <button onClick={onStop} className="flex items-center gap-2 px-8 py-3 bg-red-600 text-white font-bold rounded-full hover:bg-red-500 transition-all">
                    <Square className="w-5 h-5 fill-white" /> Stop
                </button>
                )}
                <button onClick={handleExport} className="flex items-center gap-2 px-6 py-3 font-bold rounded-full transition-all border border-zinc-700 bg-zinc-900 text-white hover:bg-zinc-800">
                    <Download className="w-5 h-5" /> Export MP4
                </button>
            </div>
        </div>
      ) : (
          <div className="mt-8 flex flex-col items-center animate-pulse">
               <div className="text-orange-500 font-bold text-xl mb-2">RENDERING VIDEO...</div>
               <p className="text-zinc-500 text-xs text-center max-w-xs">Recording in 1080x1920 HD @ 60FPS. Please wait...</p>
               <button onClick={() => onRecord(null as any)} className="mt-4 px-6 py-2 bg-red-600 rounded-full text-white font-bold text-sm">Cancel</button>
          </div>
      )}
    </div>
  );
};

export default PreviewPlayer;