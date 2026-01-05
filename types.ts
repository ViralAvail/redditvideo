export interface Story {
  title: string;
  subreddit: string;
  author: string;
  content: string;
}

export enum CaptionStyle {
  CLASSIC = 'Classic',
  NEON = 'Neon',
  CLEAN = 'Clean',
  CUSTOM = 'Custom' // New Custom Mode
}

export enum CaptionPosition {
  TOP = 'Top',
  CENTER = 'Center',
  BOTTOM = 'Bottom'
}

export enum CardAnimation {
  NONE = 'None',         // Doesn't show
  STATIC = 'Static',     // Stays on screen
  SLIDE_OUT = 'Slide Out', // Slides up/left
  FADE_OUT = 'Fade Out',   // Fades away
  POP_OUT = 'Pop Out'      // Scales down
}

export interface VisualSettings {
  videoUrl: string;
  captionsEnabled: boolean; // New Flag
  captionStyle: CaptionStyle;
  captionPosition: CaptionPosition;
  fontFamily: string;
  fontSize: number;
  
  // New Subtitle Options
  textColor: string;
  borderColor: string;
  borderWidth: number;
  shadowColor: string;
  shadowBlur: number;
  glowEnabled: boolean;
  
  // New Story Options
  cardAnimation: CardAnimation;
}

export interface AudioSettings {
  voiceURI: string | null;
  pitch: number;
  rate: number;
  volume: number;
  maxDuration: number;
  bgMusicUrl: string | null;
  bgMusicVolume: number;
  source: 'system' | 'gemini';
  geminiAudioData: string | null;
  geminiVoice: string;
}

export interface AppState {
  story: Story;
  visuals: VisualSettings;
  audio: AudioSettings;
  isGenerating: boolean;
}