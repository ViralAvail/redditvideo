import React from 'react';
import { Story, CardAnimation } from '../../types';
import { motion } from 'framer-motion';

interface RedditCardProps {
  story: Story;
  animationType: CardAnimation;
}

const RedditCard: React.FC<RedditCardProps> = ({ story, animationType }) => {
  
  if (animationType === CardAnimation.NONE) return null;

  return (
    // Removed max-w-sm to allow container to size naturally, handled by parent padding
    // Added padding to wrapper to ensure shadows are not clipped by html2canvas
    <div className="w-[85%] p-4">
        <div className="bg-white rounded-xl p-5 shadow-[0_20px_50px_rgba(0,0,0,0.5)] z-20">
            <div className="flex items-center gap-3 mb-3">
                <div className="w-10 h-10 rounded-full bg-[#FF4500] flex items-center justify-center text-white font-bold text-sm">
                <span className="translate-y-[1px]">r/</span>
                </div>
                <div className="flex flex-col">
                <span className="text-sm font-bold text-black leading-none">{story.subreddit}</span>
                <span className="text-[10px] text-gray-500 font-medium mt-0.5">Posted by {story.author} • 5h ago</span>
                </div>
            </div>
            {/* Added break-words to title and ensure no accidental overflow */}
            <h2 className="text-lg font-extrabold text-black leading-snug tracking-tight line-clamp-4 mb-2 break-words">
                {story.title}
            </h2>
            <div className="mt-3 flex gap-2">
                <div className="h-7 px-3 bg-gray-100 rounded-full flex items-center gap-1.5 border border-gray-200">
                    <span className="text-[#FF4500] text-sm font-black">⬆</span>
                    <span className="text-xs font-bold text-gray-700">12.4k</span>
                    <span className="text-[#7193FF] text-sm font-black">⬇</span>
                </div>
                <div className="h-7 px-3 bg-gray-100 rounded-full flex items-center gap-1.5 border border-gray-200">
                    <span className="text-xs font-bold text-gray-700">💬 845 Comments</span>
                </div>
            </div>
        </div>
    </div>
  );
};

export default RedditCard;