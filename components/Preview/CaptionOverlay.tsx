import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CaptionStyle, CaptionPosition, VisualSettings } from '../../types';

interface CaptionOverlayProps {
  word: string;
  wordId: string;
  visuals: VisualSettings;
}

const CaptionOverlay: React.FC<CaptionOverlayProps> = ({ word, wordId, visuals }) => {
  const show = !!word && word.trim().length > 0;
  const baseSize = 3.5 * visuals.fontSize;

  const getPositionClass = () => {
    switch (visuals.captionPosition) {
      case CaptionPosition.TOP: return 'top-[25%]';
      case CaptionPosition.BOTTOM: return 'bottom-[25%]';
      default: return 'top-1/2 -translate-y-1/2';
    }
  };

  const getStyleClasses = () => {
    switch (visuals.captionStyle) {
      case CaptionStyle.NEON:
        return 'drop-shadow-[0_0_10px_rgba(255,255,255,0.8)] shadow-orange-500';
      case CaptionStyle.CLEAN:
        return 'text-black bg-white/95 px-8 py-4 rounded-3xl shadow-2xl border-4 border-black/10';
      case CaptionStyle.CLASSIC:
         return 'drop-shadow-xl';
      default:
        return '';
    }
  };

  // Construct Custom Styles
  const customStyles: React.CSSProperties = {
      fontFamily: visuals.fontFamily || 'Montserrat',
      fontSize: `${baseSize}rem`,
      maxWidth: '100%',
      // FIX: Strict word wrapping logic
      whiteSpace: 'pre-wrap', 
      wordBreak: 'keep-all',  // Prevents splitting words like "beaut-iful"
      overflowWrap: 'break-word', // Only split if a single word is wider than container
  };

  if (visuals.captionStyle === CaptionStyle.CUSTOM || visuals.captionStyle === CaptionStyle.CLASSIC) {
      // Overwrite for customization
      // Use the picker values if Custom, else use defaults if Classic (but we allow overriding Classic too via the new UI)
      customStyles.color = visuals.textColor;
      customStyles.WebkitTextStroke = `${visuals.borderWidth}px ${visuals.borderColor}`;
      
      // Shadow construction
      if (visuals.glowEnabled) {
         customStyles.textShadow = `0 0 ${visuals.shadowBlur}px ${visuals.shadowColor}, 0 0 ${visuals.shadowBlur * 2}px ${visuals.shadowColor}`;
      } else {
         customStyles.textShadow = `${visuals.shadowBlur/2}px ${visuals.shadowBlur/2}px ${visuals.shadowBlur}px ${visuals.shadowColor}`;
      }
  }

  // Sentiment Engine for overrides
  const renderSentiment = (text: string) => {
    // If specific style is locked (Clean), don't colorize
    if (visuals.captionStyle === CaptionStyle.CLEAN) return <span className="text-black">{text}</span>;

    return text.split(' ').map((part, i) => {
      const clean = part.toLowerCase().replace(/[^a-z]/g, '');
      let color = visuals.textColor; // Default to user selection
      
      // Negative / Danger 
      if (['dead', 'death', 'kill', 'blood', 'danger', 'hell', 'wtf', 'tifu', 'fuck', 'shit', 'idiot', 'hate'].includes(clean)) {
        color = '#ef4444'; // Red
      }
      // Positive / Money 
      else if (['money', 'cash', 'dollars', 'rich', 'win', 'won', 'success', 'love', 'good', 'profit'].includes(clean)) {
        color = '#4ade80'; // Green
      }
      
      return (
        <span key={i} style={{ color }}>
          {part}{' '}
        </span>
      );
    });
  };

  return (
    <div className={`absolute ${getPositionClass()} left-0 right-0 flex justify-center items-center z-50 pointer-events-none px-6 w-full`}>
      <AnimatePresence mode="popLayout">
        {show && (
          <motion.span
            id="caption-overlay-text"
            data-raw-text={word}
            key={wordId || (word + Date.now())} 
            initial={{ opacity: 0, scale: 0.8, rotate: -2 }}
            animate={{ opacity: 1, scale: 1, rotate: 0 }}
            exit={{ opacity: 0, scale: 1.2, position: 'absolute' }}
            transition={{ type: "spring", stiffness: 400, damping: 20 }}
            className={`text-center font-black uppercase tracking-tight leading-none ${getStyleClasses()}`}
            style={customStyles}
          >
            {renderSentiment(word)}
          </motion.span>
        )}
      </AnimatePresence>
    </div>
  );
};

export default CaptionOverlay;