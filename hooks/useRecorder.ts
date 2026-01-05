import { useState, useRef, useCallback } from 'react';

export const useRecorder = () => {
  const [isRecording, setIsRecording] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  // supports custom streams now (e.g. from Canvas + AudioContext)
  const startRecording = useCallback(async (customStream?: MediaStream) => {
    try {
      let stream: MediaStream;

      if (customStream) {
        stream = customStream;
        console.log("Recording Custom Stream (Canvas)");
      } else {
        // Fallback to screen capture (for System voice)
        alert("Select 'This Tab' to record.");
        stream = await navigator.mediaDevices.getDisplayMedia({
          video: { displaySurface: "browser" },
          audio: true 
        });
      }

      // Try to force high quality MP4/WebM
      const mimeTypes = [
        "video/mp4", 
        "video/webm;codecs=h264", 
        "video/webm;codecs=vp9", 
        "video/webm"
      ];
      
      let selectedMimeType = "video/webm";
      for (const type of mimeTypes) {
        if (MediaRecorder.isTypeSupported(type)) {
            selectedMimeType = type;
            break;
        }
      }

      const mediaRecorder = new MediaRecorder(stream, { 
          mimeType: selectedMimeType,
          // Increased bitrate for 60FPS 1080p
          videoBitsPerSecond: 25000000 
      });
      
      mediaRecorderRef.current = mediaRecorder;
      chunksRef.current = [];

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      mediaRecorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: selectedMimeType });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        // Save as MP4 for compatibility
        a.download = `reddit-viral-story-${Date.now()}.mp4`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        
        URL.revokeObjectURL(url);
        setIsRecording(false);
        // Stop all tracks
        stream.getTracks().forEach(track => track.stop());
      };

      // Request data every 1000ms (1 second) to prevent memory hogging and ensure valid chunks for long videos
      mediaRecorder.start(1000);
      setIsRecording(true);

    } catch (err) {
      console.error("Error starting recording:", err);
      setIsRecording(false);
      alert("Recording failed to start.");
    }
  }, []);

  const stopRecording = useCallback(() => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
  }, []);

  return { isRecording, startRecording, stopRecording };
};