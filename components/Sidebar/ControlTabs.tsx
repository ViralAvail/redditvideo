import React, { useState, useEffect } from 'react';
import { AppState, Story, CaptionStyle, CaptionPosition, CardAnimation } from '../../types';
import { generateRedditStory, generateSpeech } from '../../services/geminiService';
import { Sparkles, Upload, MonitorPlay, AlertCircle, Info, CaseSensitive, Ruler, Type, Palette, Layout, MousePointerClick, Volume2, Mic, Bot, User, Timer, Wand2, Captions } from 'lucide-react';
import { MOCK_STORY, DEFAULT_BG_MUSIC } from '../../constants';

interface TabProps {
  appState: AppState;
  setAppState: React.Dispatch<React.SetStateAction<AppState>>;
}

// --- STORY TAB ---
export const StoryTab: React.FC<TabProps> = ({ appState, setAppState }) => {
  const [topic, setTopic] = useState("");
  const [statusMessage, setStatusMessage] = useState<{type: 'error' | 'info', text: string} | null>(null);

  const handleGenerate = async () => {
    setStatusMessage(null);
    setAppState(prev => ({ ...prev, isGenerating: true }));
    
    try {
      const storyPromise = generateRedditStory(topic, appState.audio.maxDuration);
      const minDelay = new Promise(resolve => setTimeout(resolve, 800));
      const [story] = await Promise.all([storyPromise, minDelay]);
      setAppState(prev => ({ ...prev, story, isGenerating: false }));
    } catch (e: any) {
      console.log("Triggering fallback logic. Reason:", e.message);
      let message = "Generation failed. Using Demo Story.";
      let type: 'info' | 'error' = 'error';
      if (e.message === "API_KEY_MISSING") {
        message = "Demo Mode: No API Key configured.";
        type = 'info';
      } else if (e.message === "GEMINI_API_ERROR") {
        message = "Network/API Error. Using Demo Story.";
        type = 'info'; 
      }
      setStatusMessage({ type, text: message });
      setAppState(prev => ({ ...prev, story: MOCK_STORY, isGenerating: false }));
    }
  };

  const updateStory = (field: keyof Story, value: string) => {
    setAppState(prev => ({
      ...prev,
      story: { ...prev.story, [field]: value }
    }));
  };

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-left-4 duration-300">
      <div className="space-y-2">
        <label className="text-xs font-bold text-zinc-400 uppercase tracking-wider">Prompt / Topic</label>
        <textarea
          value={topic}
          onChange={(e) => setTopic(e.target.value)}
          placeholder="e.g. A time I accidentally insulted my boss..."
          className="w-full bg-zinc-900 border border-zinc-800 rounded-lg p-3 text-sm h-24 resize-none focus:ring-2 focus:ring-orange-500 outline-none transition-all"
        />
        <button 
          onClick={handleGenerate}
          disabled={appState.isGenerating}
          className="w-full bg-gradient-to-r from-orange-600 to-red-600 hover:from-orange-500 hover:to-red-500 text-white font-bold py-3 rounded-lg shadow-lg flex items-center justify-center gap-2 transition-transform active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {appState.isGenerating ? <span className="animate-pulse">Generating...</span> : <><Sparkles className="w-4 h-4" /> Generate Script</>}
        </button>
        {statusMessage && (
            <div className={`flex items-center gap-2 text-xs mt-2 p-2 rounded ${
              statusMessage.type === 'error' ? 'text-yellow-500 bg-yellow-500/10' : 'text-blue-400 bg-blue-500/10'
            }`}>
                {statusMessage.type === 'error' ? <AlertCircle className="w-3 h-3" /> : <Info className="w-3 h-3" />}
                {statusMessage.text}
            </div>
        )}
      </div>
      
      <div className="space-y-3 pt-4 border-t border-zinc-800">
         <h3 className="text-xs font-bold text-zinc-400 uppercase tracking-wider flex items-center gap-2"><Layout className="w-4 h-4" /> Reddit Card Animation</h3>
         <div className="grid grid-cols-2 gap-2">
             {Object.values(CardAnimation).map((anim) => (
                 <button 
                    key={anim}
                    onClick={() => setAppState(prev => ({ ...prev, visuals: { ...prev.visuals, cardAnimation: anim } }))}
                    className={`py-2 px-1 text-[10px] font-bold rounded-lg border transition-all ${
                        appState.visuals.cardAnimation === anim 
                        ? 'bg-orange-600 border-orange-500 text-white' 
                        : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:bg-zinc-800'
                    }`}
                 >
                    {anim}
                 </button>
             ))}
         </div>
      </div>

      <div className="space-y-4 pt-4 border-t border-zinc-800">
        <h3 className="text-sm font-semibold text-zinc-300">Story Metadata</h3>
        <div className="grid grid-cols-2 gap-4">
           <div>
              <label className="text-xs text-zinc-500 mb-1 block">Subreddit</label>
              <input value={appState.story.subreddit} onChange={(e) => updateStory('subreddit', e.target.value)} className="w-full bg-zinc-900 border border-zinc-800 rounded p-2 text-xs" />
           </div>
           <div>
              <label className="text-xs text-zinc-500 mb-1 block">Author</label>
              <input value={appState.story.author} onChange={(e) => updateStory('author', e.target.value)} className="w-full bg-zinc-900 border border-zinc-800 rounded p-2 text-xs" />
           </div>
        </div>
        <div>
            <label className="text-xs text-zinc-500 mb-1 block">Title</label>
            <input value={appState.story.title} onChange={(e) => updateStory('title', e.target.value)} className="w-full bg-zinc-900 border border-zinc-800 rounded p-2 text-sm font-semibold" />
        </div>
        <div>
            <label className="text-xs text-zinc-500 mb-1 block">Content</label>
            <textarea value={appState.story.content} onChange={(e) => updateStory('content', e.target.value)} className="w-full bg-zinc-900 border border-zinc-800 rounded p-2 text-xs h-32 leading-relaxed" />
        </div>
      </div>
    </div>
  );
};

// --- VISUALS TAB ---
export const VisualsTab: React.FC<TabProps> = ({ appState, setAppState }) => {
  const [fontName, setFontName] = useState<string>("Montserrat");
  const [isProcessingCaptions, setIsProcessingCaptions] = useState(false);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setAppState(prev => ({ ...prev, visuals: { ...prev.visuals, videoUrl: URL.createObjectURL(e.target.files![0]) } }));
    }
  };

  const updateVisual = (key: keyof import('../../types').VisualSettings, value: any) => {
    setAppState(prev => ({ ...prev, visuals: { ...prev.visuals, [key]: value } }));
  };

  const handleFontUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      const name = `CustomFont_${Date.now()}`;
      try {
        const buffer = await file.arrayBuffer();
        const fontFace = new FontFace(name, buffer);
        await fontFace.load();
        document.fonts.add(fontFace);
        setFontName(file.name);
        updateVisual('fontFamily', name);
      } catch (err) {
        alert("Could not load font.");
      }
    }
  };

  const handleCreateCaptions = () => {
    setIsProcessingCaptions(true);
    // Simulate processing/listening time
    setTimeout(() => {
        updateVisual('captionsEnabled', true);
        setIsProcessingCaptions(false);
    }, 1500);
  };

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-left-4 duration-300">
      
      {/* CAPTION GENERATOR */}
      <div className="p-4 bg-zinc-900/50 border border-zinc-800 rounded-xl space-y-3">
        <h3 className="text-xs font-bold text-zinc-400 uppercase tracking-wider flex items-center gap-2"><Captions className="w-4 h-4" /> Subtitles</h3>
        
        {!appState.visuals.captionsEnabled ? (
            <button 
                onClick={handleCreateCaptions}
                disabled={isProcessingCaptions}
                className="w-full bg-white text-black hover:bg-zinc-200 font-bold py-3 rounded-lg shadow-lg flex items-center justify-center gap-2 transition-all active:scale-95 disabled:opacity-70"
            >
                {isProcessingCaptions ? (
                    <span className="animate-pulse flex items-center gap-2">Processing Audio...</span>
                ) : (
                    <>
                        <Wand2 className="w-4 h-4" /> Create Captions
                    </>
                )}
            </button>
        ) : (
            <div className="space-y-3 animate-in fade-in slide-in-from-top-2">
                <div className="flex items-center gap-2 text-green-500 text-xs font-bold justify-center bg-green-500/10 py-2 rounded border border-green-500/20">
                    <span>✓ Captions Synced</span>
                    <button onClick={() => updateVisual('captionsEnabled', false)} className="text-zinc-500 hover:text-white ml-2 underline">Reset</button>
                </div>
                
                {/* PRESETS */}
                <div className="space-y-2 pt-2">
                    <label className="text-[10px] text-zinc-500 font-bold uppercase">Preset Style</label>
                    <div className="grid grid-cols-4 gap-2">
                        {Object.values(CaptionStyle).map((style) => (
                            <button key={style} onClick={() => updateVisual('captionStyle', style)} className={`p-2 text-[10px] font-bold rounded-lg border transition-all ${appState.visuals.captionStyle === style ? 'bg-orange-600 border-orange-500 text-white' : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:bg-zinc-800'}`}>{style}</button>
                        ))}
                    </div>
                </div>
            </div>
        )}
      </div>

      {/* CUSTOMIZATIONS (Only show if captions enabled) */}
      {appState.visuals.captionsEnabled && (
      <div className="space-y-6 border-t border-zinc-800 pt-6 animate-in slide-in-from-bottom-4">
        
        {/* Color Pickers Row */}
        <div className="flex gap-4">
             <div className="flex-1 space-y-2">
                 <label className="text-[10px] text-zinc-500 font-bold uppercase">Text Color</label>
                 <div className="flex items-center gap-2">
                     <input type="color" value={appState.visuals.textColor} onChange={(e) => updateVisual('textColor', e.target.value)} className="w-8 h-8 rounded bg-transparent cursor-pointer" />
                     <span className="text-xs font-mono">{appState.visuals.textColor}</span>
                 </div>
             </div>
             <div className="flex-1 space-y-2">
                 <label className="text-[10px] text-zinc-500 font-bold uppercase">Border Color</label>
                 <div className="flex items-center gap-2">
                     <input type="color" value={appState.visuals.borderColor} onChange={(e) => updateVisual('borderColor', e.target.value)} className="w-8 h-8 rounded bg-transparent cursor-pointer" />
                     <span className="text-xs font-mono">{appState.visuals.borderColor}</span>
                 </div>
             </div>
        </div>

        {/* Sliders Row */}
        <div className="space-y-4">
             <div className="space-y-1">
                <div className="flex justify-between text-xs text-zinc-400"><span>Font Size</span><span>{appState.visuals.fontSize}x</span></div>
                <input type="range" min="0.5" max="2.5" step="0.1" value={appState.visuals.fontSize} onChange={(e) => updateVisual('fontSize', parseFloat(e.target.value))} className="w-full h-1 bg-zinc-800 rounded-lg accent-orange-500" />
            </div>
             <div className="space-y-1">
                <div className="flex justify-between text-xs text-zinc-400"><span>Stroke Width</span><span>{appState.visuals.borderWidth}px</span></div>
                <input type="range" min="0" max="20" step="1" value={appState.visuals.borderWidth} onChange={(e) => updateVisual('borderWidth', parseInt(e.target.value))} className="w-full h-1 bg-zinc-800 rounded-lg accent-orange-500" />
            </div>
             <div className="space-y-1">
                <div className="flex justify-between text-xs text-zinc-400"><span>Shadow Blur</span><span>{appState.visuals.shadowBlur}px</span></div>
                <input type="range" min="0" max="50" step="1" value={appState.visuals.shadowBlur} onChange={(e) => updateVisual('shadowBlur', parseInt(e.target.value))} className="w-full h-1 bg-zinc-800 rounded-lg accent-orange-500" />
            </div>
        </div>

        {/* Toggle Toggles */}
        <div className="flex gap-4">
             <label className="flex items-center gap-2 cursor-pointer">
                 <input type="checkbox" checked={appState.visuals.glowEnabled} onChange={(e) => updateVisual('glowEnabled', e.target.checked)} className="rounded accent-orange-500" />
                 <span className="text-xs text-zinc-300">Enable Neon Glow</span>
             </label>
        </div>

        {/* Font & Position */}
        <div className="space-y-3 pt-4 border-t border-zinc-800">
            <h3 className="text-xs font-bold text-zinc-400 uppercase tracking-wider flex items-center gap-2"><CaseSensitive className="w-4 h-4" /> Font & Position</h3>
            <div className="flex gap-2">
                <div className="p-3 flex-1 bg-zinc-900 border border-zinc-800 rounded-xl flex items-center justify-between">
                    <span className="text-xs text-zinc-300 truncate max-w-[100px]">{fontName}</span>
                    <label className="cursor-pointer bg-zinc-800 hover:bg-zinc-700 text-[10px] px-2 py-1 rounded transition-colors text-white">Upload<input type="file" accept=".ttf,.otf,.woff,.woff2" onChange={handleFontUpload} className="hidden" /></label>
                </div>
            </div>
            <div className="grid grid-cols-3 gap-2 mt-2">
                {Object.values(CaptionPosition).map((pos) => (
                    <button key={pos} onClick={() => updateVisual('captionPosition', pos)} className={`p-2 text-xs font-medium rounded-lg border transition-all ${appState.visuals.captionPosition === pos ? 'bg-zinc-100 text-zinc-900 border-white' : 'bg-zinc-900 border-zinc-800 text-zinc-500 hover:bg-zinc-800'}`}>{pos}</button>
                ))}
            </div>
        </div>
      </div>
      )}

       <div className="space-y-3 pt-4 border-t border-zinc-800">
        <h3 className="text-xs font-bold text-zinc-400 uppercase tracking-wider flex items-center gap-2"><MonitorPlay className="w-4 h-4" /> Background Video</h3>
        <label className="flex items-center justify-center w-full h-16 border-2 border-dashed border-zinc-700 rounded-lg hover:border-orange-500 hover:bg-zinc-800/50 transition-colors cursor-pointer group">
            <input type="file" accept="video/mp4,video/webm" onChange={handleFileUpload} className="hidden" />
            <div className="flex items-center gap-2 text-zinc-400 group-hover:text-orange-500"><Upload className="w-4 h-4" /><span className="text-xs font-medium">Upload Video</span></div>
        </label>
      </div>

    </div>
  );
};

// --- AUDIO TAB ---
export const AudioTab: React.FC<TabProps> = ({ appState, setAppState }) => {
    const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
    const [isLoadingAI, setIsLoadingAI] = useState(false);

    useEffect(() => {
        const loadVoices = () => setVoices(window.speechSynthesis.getVoices());
        loadVoices();
        window.speechSynthesis.onvoiceschanged = loadVoices;
    }, []);

    const handleChange = (key: keyof import('../../types').AudioSettings, value: any) => {
        setAppState(prev => ({ ...prev, audio: { ...prev.audio, [key]: value } }));
    };

    const handleGenerateVoice = async () => {
        setIsLoadingAI(true);
        try {
            const text = `${appState.story.title}. ${appState.story.content}`;
            const base64 = await generateSpeech(text, appState.audio.geminiVoice);
            setAppState(prev => ({
                ...prev,
                audio: { ...prev.audio, source: 'gemini', geminiAudioData: base64 }
            }));
            alert("Realistic AI Voice Generated! Press Preview to hear it.");
        } catch (e) {
            alert("Failed to generate AI Voice. Check your API Key.");
        } finally {
            setIsLoadingAI(false);
        }
    };

    const handleMusicUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files[0]) handleChange('bgMusicUrl', URL.createObjectURL(e.target.files[0]));
    };

    return (
        <div className="space-y-8 animate-in fade-in slide-in-from-left-4 duration-300">
             
             {/* Source Toggle */}
             <div className="p-1 bg-zinc-900 rounded-lg flex border border-zinc-800">
                <button 
                    onClick={() => handleChange('source', 'system')}
                    className={`flex-1 py-2 text-xs font-bold rounded-md transition-all ${appState.audio.source === 'system' ? 'bg-zinc-700 text-white' : 'text-zinc-500 hover:text-zinc-300'}`}
                >
                    System Voice
                </button>
                <button 
                    onClick={() => handleChange('source', 'gemini')}
                    className={`flex-1 py-2 text-xs font-bold rounded-md transition-all flex items-center justify-center gap-2 ${appState.audio.source === 'gemini' ? 'bg-blue-600 text-white shadow-lg shadow-blue-900/50' : 'text-zinc-500 hover:text-zinc-300'}`}
                >
                    <Bot className="w-3 h-3" /> AI Voice (Realistic)
                </button>
             </div>

             {appState.audio.source === 'system' ? (
                 <div className="space-y-3">
                    <h3 className="text-xs font-bold text-zinc-400 uppercase tracking-wider flex items-center gap-2"><Mic className="w-4 h-4" /> Select Voice</h3>
                    <select 
                        className="w-full bg-zinc-900 border border-zinc-800 rounded-lg p-3 text-sm focus:ring-2 focus:ring-orange-500 outline-none"
                        value={appState.audio.voiceURI || ''}
                        onChange={(e) => handleChange('voiceURI', e.target.value)}
                    >
                        <option value="">Default System Voice</option>
                        {voices.map(voice => <option key={voice.voiceURI} value={voice.voiceURI}>{voice.name} ({voice.lang})</option>)}
                    </select>
                 </div>
             ) : (
                 <div className="p-4 bg-blue-900/10 border border-blue-900/30 rounded-xl space-y-3">
                    <h3 className="text-xs font-bold text-blue-400 uppercase tracking-wider flex items-center gap-2"><Sparkles className="w-4 h-4" /> Generate AI Voice</h3>
                    
                    {/* Voice Selection */}
                    <div className="grid grid-cols-2 gap-2">
                        {['Puck', 'Fenrir', 'Kore', 'Aoede'].map(voice => (
                             <button
                                key={voice}
                                onClick={() => handleChange('geminiVoice', voice)}
                                className={`p-2 rounded border text-xs font-bold flex items-center justify-center gap-1 ${appState.audio.geminiVoice === voice ? 'bg-blue-500 border-blue-400 text-white' : 'bg-zinc-800 border-zinc-700 text-zinc-400 hover:bg-zinc-700'}`}
                             >
                                <User className="w-3 h-3" />
                                {voice} ({['Puck', 'Fenrir'].includes(voice) ? 'Male' : 'Female'})
                             </button>
                        ))}
                    </div>

                    <button 
                        onClick={handleGenerateVoice}
                        disabled={isLoadingAI}
                        className="w-full bg-blue-600 hover:bg-blue-500 text-white font-bold py-3 rounded-lg flex items-center justify-center gap-2 transition-transform active:scale-95 disabled:opacity-50"
                    >
                        {isLoadingAI ? <span className="animate-pulse">Generating Audio...</span> : "Generate Audio"}
                    </button>
                    {appState.audio.geminiAudioData && <div className="text-center text-xs text-green-400 font-bold">✓ Audio Ready</div>}
                 </div>
             )}

             <div className="space-y-6">
                <div className="space-y-4 border-b border-zinc-800 pb-6">
                    {appState.audio.source === 'system' && (
                        <>
                        <div className="space-y-2">
                            <div className="flex justify-between text-xs font-medium text-zinc-400"><span>Reading Speed</span><span>{appState.audio.rate}x</span></div>
                            <input type="range" min="0.5" max="2" step="0.1" value={appState.audio.rate} onChange={(e) => handleChange('rate', parseFloat(e.target.value))} className="w-full h-1 bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-orange-500" />
                        </div>
                        <div className="space-y-2">
                            <div className="flex justify-between text-xs font-medium text-zinc-400"><span>Pitch</span><span>{appState.audio.pitch}</span></div>
                            <input type="range" min="0.5" max="2" step="0.1" value={appState.audio.pitch} onChange={(e) => handleChange('pitch', parseFloat(e.target.value))} className="w-full h-1 bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-orange-500" />
                        </div>
                        </>
                    )}
                </div>

                <div className="space-y-4">
                    <h3 className="text-xs font-bold text-zinc-400 uppercase tracking-wider flex items-center gap-2"><Volume2 className="w-4 h-4" /> Background Music</h3>
                    <div className="flex items-center gap-2">
                        <button onClick={() => handleChange('bgMusicUrl', DEFAULT_BG_MUSIC)} className="flex-1 bg-zinc-900 border border-zinc-800 hover:bg-zinc-800 text-xs font-bold py-2 rounded transition-colors">Use Default Lofi</button>
                         <label className="flex-1 cursor-pointer bg-zinc-900 border border-zinc-800 hover:bg-zinc-800 text-xs font-bold py-2 rounded text-center transition-colors">Upload Audio<input type="file" accept="audio/*" onChange={handleMusicUpload} className="hidden" /></label>
                        <button onClick={() => handleChange('bgMusicUrl', null)} className="px-3 bg-red-900/30 border border-red-900/50 hover:bg-red-900/50 text-red-500 text-xs font-bold py-2 rounded transition-colors">None</button>
                    </div>
                    {appState.audio.bgMusicUrl && (
                        <div className="space-y-2">
                            <div className="flex justify-between text-xs font-medium text-zinc-400"><span>Music Volume</span><span>{Math.round(appState.audio.bgMusicVolume * 100)}%</span></div>
                            <input type="range" min="0" max="1" step="0.05" value={appState.audio.bgMusicVolume} onChange={(e) => handleChange('bgMusicVolume', parseFloat(e.target.value))} className="w-full h-1 bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-blue-500" />
                        </div>
                    )}
                </div>
                
                <div className="p-4 border border-zinc-800 bg-zinc-900 rounded-xl space-y-2">
                   <h3 className="text-xs font-bold text-zinc-400 uppercase tracking-wider flex items-center gap-2"><Timer className="w-4 h-4" /> Max Recording Length</h3>
                   <div className="flex items-center gap-2">
                      <input type="number" min="0" max="300" value={appState.audio.maxDuration} onChange={(e) => handleChange('maxDuration', parseInt(e.target.value) || 0)} className="w-20 bg-black border border-zinc-700 rounded p-2 text-sm text-center" />
                      <span className="text-xs text-zinc-500">seconds (0 = unlimited)</span>
                   </div>
                   <p className="text-[10px] text-zinc-500">The AI generator will attempt to fit the script to this duration.</p>
                </div>
             </div>
        </div>
    );
};