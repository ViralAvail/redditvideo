import React, { useState, useEffect, useRef } from 'react';
import Sidebar from './components/Sidebar/Sidebar';
import PreviewPlayer from './components/Preview/PreviewPlayer';
import { useTTS } from './hooks/useTTS';
import { useRecorder } from './hooks/useRecorder';
import { AppState } from './types';
import { DEFAULT_AUDIO, DEFAULT_VISUALS, MOCK_STORY } from './constants';

const App: React.FC = () => {
  const [appState, setAppState] = useState<AppState>({
    story: MOCK_STORY,
    visuals: DEFAULT_VISUALS,
    audio: DEFAULT_AUDIO,
    isGenerating: false,
  });

  const tts = useTTS();
  const recorder = useRecorder();
  
  const stopTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  
  // FIX: Track if playback has genuinely started to prevent early stopping during export setup
  const playbackStartedRef = useRef(false);

  useEffect(() => {
    return () => {
      if (stopTimerRef.current) clearTimeout(stopTimerRef.current);
    };
  }, []);

  const handleStop = () => {
    tts.cancel();
    playbackStartedRef.current = false; // Reset
    
    if (stopTimerRef.current) clearTimeout(stopTimerRef.current);
    if (recorder.isRecording) {
      // Small delay to ensure the last frame is captured
      setTimeout(() => {
        recorder.stopRecording();
      }, 300);
    }
  };

  // Auto-stop recording when playback finishes
  useEffect(() => {
    // Only stop if we are recording, the audio is NOT playing, AND we know it WAS playing recently.
    if (recorder.isRecording && !tts.isPlaying && playbackStartedRef.current) {
        handleStop();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tts.isPlaying, recorder.isRecording]);

  useEffect(() => {
    if (tts.isPlaying) {
      // Just clear any existing stop timers if we start playing
      if (stopTimerRef.current) clearTimeout(stopTimerRef.current);
    }
  }, [tts.isPlaying]);

  const getFullText = () => `${appState.story.title}. ${appState.story.content}`;

  const handlePlay = () => {
    // Mark that we expect audio to be running now
    playbackStartedRef.current = true;
    
    const fullText = getFullText();
    tts.speak(fullText, appState.audio, 0, fullText.length);

    if (appState.audio.maxDuration > 0) {
        if (stopTimerRef.current) clearTimeout(stopTimerRef.current);
        stopTimerRef.current = setTimeout(() => {
            handleStop();
        }, appState.audio.maxDuration * 1000);
    }
  };

  const handleSeek = (percentage: number) => {
      const fullText = getFullText();
      const targetIndex = Math.floor((percentage / 100) * fullText.length);
      let safeIndex = fullText.lastIndexOf(' ', targetIndex);
      if (safeIndex === -1) safeIndex = 0;
      else safeIndex += 1; 

      const slicedText = fullText.slice(safeIndex);
      tts.speak(slicedText, appState.audio, safeIndex, fullText.length);
      playbackStartedRef.current = true;
  };

  // Called by PreviewPlayer when Canvas Stream is ready
  const handleRecord = async (customStream: MediaStream) => {
    if (recorder.isRecording) {
      handleStop();
    } else {
      // Reset logic before starting
      playbackStartedRef.current = false;
      
      // Start recording the provided canvas stream
      await recorder.startRecording(customStream);
      
      // Start playback after a brief pause to ensure recorder is ready
      setTimeout(() => {
          handlePlay();
      }, 800);
    }
  };

  return (
    <div className="flex h-screen w-full bg-zinc-950 text-white overflow-hidden transition-colors duration-500">
      
      {/* Left Sidebar - Hidden during recording */}
      {!recorder.isRecording && (
        <Sidebar 
            appState={appState} 
            setAppState={setAppState} 
        />
      )}

      {/* Right Preview */}
      <PreviewPlayer
        appState={appState}
        isPlaying={tts.isPlaying}
        currentWord={tts.currentWord}
        wordId={tts.wordId}
        progress={tts.progress}
        isRecording={recorder.isRecording}
        onPlay={handlePlay}
        onStop={handleStop}
        onRecord={handleRecord}
        onSeek={handleSeek}
        // Pass Audio Internals for Mixing
        audioContext={tts.audioContext}
        audioDestination={tts.audioDestination}
      />
    </div>
  );
};

export default App;