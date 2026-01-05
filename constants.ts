import { Story, VisualSettings, AudioSettings, CaptionStyle, CaptionPosition, CardAnimation } from './types';

export const MOCK_STORY: Story = {
  title: "TIFU by accidentally joining a cult because I thought it was a yoga class",
  subreddit: "r/tifu",
  author: "u/YogaMistake99",
  content: "So this happened last weekend. I was looking for a new gym and saw a flyer for 'Spiritual Stretching'. Long story short, I'm now a level 3 Awakened One and I own 500 dollars worth of crystals. The stretching was actually pretty good though."
};

// A satisfying, high-quality background video (Abstract Fluid/Ink)
export const DEFAULT_VIDEO_URL = "https://videos.pexels.com/video-files/6954203/6954203-hd_1080_1920_25fps.mp4";

// Default lofi/ambient background track
export const DEFAULT_BG_MUSIC = "https://assets.mixkit.co/music/preview/mixkit-tech-house-vibes-130.mp3";

export const DEFAULT_VISUALS: VisualSettings = {
  videoUrl: DEFAULT_VIDEO_URL,
  captionsEnabled: false, // Default to hidden
  captionStyle: CaptionStyle.CLASSIC,
  captionPosition: CaptionPosition.CENTER,
  fontFamily: 'Montserrat',
  fontSize: 1,
  
  // Default Custom Styling (Matches Classic)
  textColor: '#FFFFFF',
  borderColor: '#000000',
  borderWidth: 4,
  shadowColor: '#000000',
  shadowBlur: 0,
  glowEnabled: false,

  cardAnimation: CardAnimation.SLIDE_OUT,
};

export const DEFAULT_AUDIO: AudioSettings = {
  voiceURI: null,
  pitch: 1,
  rate: 1.1,
  volume: 1,
  maxDuration: 0,
  bgMusicUrl: null,
  bgMusicVolume: 0.2,
  source: 'system',
  geminiAudioData: null,
  geminiVoice: 'Puck', // Default Male
};