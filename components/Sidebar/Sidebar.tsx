import React, { useState } from 'react';
import { AppState } from '../../types';
import { StoryTab, VisualsTab, AudioTab } from './ControlTabs';
import { FileText, Image, Mic } from 'lucide-react';

interface SidebarProps {
  appState: AppState;
  setAppState: React.Dispatch<React.SetStateAction<AppState>>;
}

const Sidebar: React.FC<SidebarProps> = ({ appState, setAppState }) => {
  const [activeTab, setActiveTab] = useState<'story' | 'visuals' | 'audio'>('story');

  return (
    <div className="w-full md:w-[400px] bg-zinc-950 border-r border-zinc-800 h-screen flex flex-col z-10 shadow-2xl shrink-0">
      
      {/* Header */}
      <div className="p-6 border-b border-zinc-800 bg-zinc-950/50 backdrop-blur-md sticky top-0 z-20">
        <h1 className="text-xl font-black italic tracking-tighter bg-gradient-to-r from-orange-500 to-red-600 bg-clip-text text-transparent">
          REDDITFLOW <span className="text-white font-light not-italic text-sm ml-1 opacity-70">PRO STUDIO</span>
        </h1>
      </div>

      {/* Tabs */}
      <div className="flex w-full border-b border-zinc-800">
        <button
          onClick={() => setActiveTab('story')}
          className={`flex-1 py-4 text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 transition-colors ${
            activeTab === 'story' ? 'text-orange-500 border-b-2 border-orange-500 bg-zinc-900/50' : 'text-zinc-500 hover:text-zinc-300 hover:bg-zinc-900/30'
          }`}
        >
          <FileText className="w-4 h-4" /> Story
        </button>
        <button
          onClick={() => setActiveTab('visuals')}
          className={`flex-1 py-4 text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 transition-colors ${
            activeTab === 'visuals' ? 'text-orange-500 border-b-2 border-orange-500 bg-zinc-900/50' : 'text-zinc-500 hover:text-zinc-300 hover:bg-zinc-900/30'
          }`}
        >
          <Image className="w-4 h-4" /> Visuals
        </button>
        <button
          onClick={() => setActiveTab('audio')}
          className={`flex-1 py-4 text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 transition-colors ${
            activeTab === 'audio' ? 'text-orange-500 border-b-2 border-orange-500 bg-zinc-900/50' : 'text-zinc-500 hover:text-zinc-300 hover:bg-zinc-900/30'
          }`}
        >
          <Mic className="w-4 h-4" /> Audio
        </button>
      </div>

      {/* Content Area */}
      <div className="flex-1 overflow-y-auto p-6 scrollbar-thin scrollbar-thumb-zinc-700">
        {activeTab === 'story' && <StoryTab appState={appState} setAppState={setAppState} />}
        {activeTab === 'visuals' && <VisualsTab appState={appState} setAppState={setAppState} />}
        {activeTab === 'audio' && <AudioTab appState={appState} setAppState={setAppState} />}
      </div>

      {/* Footer Info */}
      <div className="p-4 border-t border-zinc-800 text-[10px] text-zinc-600 text-center">
        Powered by Google Gemini & Web Speech API
      </div>
    </div>
  );
};

export default Sidebar;