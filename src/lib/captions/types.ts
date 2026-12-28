export type ScriptMode = 'sinhala' | 'mixed' | 'singlish' | 'english';

export type CaptionPacing = 'short_form' | 'standard';

export interface WordTiming {
  word: string;
  start: number; // seconds
  end: number; // seconds
  isBig?: boolean;
}

export interface CaptionCue {
  id: string;
  start: number; // seconds
  end: number; // seconds
  text: string;
  words?: WordTiming[];
}

export type CaptionAlignment = 'left' | 'center' | 'right';

export type CaptionLayoutMode =
  | 'standard'
  | 'hero_bottom'
  | 'hero_middle'
  | 'poster_top'
  | 'inline_hero_first'
  | 'signature'
  | 'one_word';

export type CaptionAnimationMode =
  | 'none'
  | 'pop'
  | 'word_pop'
  | 'slide_up'
  | 'blur_reveal'
  | 'wave'
  | 'rotate_pop'
  | 'fade'
  | 'typewriter';

export type AnimationSpeed = 'calm' | 'normal' | 'snappy';

export type WordRevealMode = 'all' | 'progressive';

export interface CaptionStyle {
  presetId: string;
  // Main (small) text fonts
  fontFamily: string; // Sinhala font for small text
  englishFontFamily: string; // English font for small text
  // Big (hero) word fonts
  bigFontFamily: string; // Sinhala font for big word
  bigEnglishFontFamily: string; // English font for big word
  englishScale: number; // 0.85 .. 1.35 to balance English vs Sinhala height

  fontSize: number; // px relative to 1080p height
  fontWeight: number; // 400 | 600 | 700 | 800
  smallItalic?: boolean;
  bigItalic?: boolean;
  layout: CaptionLayoutMode;
  maxWordsPerScreen?: number; // Hard cap on words visible on screen at once (default 4)
  heroScale: number; // 1.0 .. 2.2 multiplier for Big word
  animation: CaptionAnimationMode;
  animationSpeed: AnimationSpeed;
  wordReveal?: WordRevealMode;

  textColor: string;
  dimInactiveWords?: boolean; // e.g. Orange Block (0.55 opacity on non-active words)
  highlightColor: string;
  highlightBgColor: string;
  highlightMode: 'none' | 'word_color' | 'word_pill';

  // Rich Big-word / studio effects
  gradientColors?: [string, string, string]; // top -> mid -> bottom
  metallicShine?: boolean; // 5-stop specular chrome band
  emboss?: boolean; // bright top highlight + bevel
  vhsChromatic?: boolean; // subtle RGB chromatic split
  glowColor?: string;
  glowBlur?: number; // px relative to 1080p
  glowIntensity?: number; // 0 .. 1
  extrusionDepth?: number; // 3D depth px relative to 1080p
  extrusionColor?: string;
  underlineColor?: string; // Signature red accent bar

  // Outline & Shadow
  strokeColor: string;
  strokeWidth: number; // Small text outline width (px @ 1080p)
  bigStrokeWidth: number; // Big word outline width (0 for clean Poster/Candy/Halo looks!)
  shadowEnabled: boolean;
  shadowColor: string;
  shadowBlur: number;
  bigShadowBlur?: number;
  bigShadowOffsetY?: number;

  // Box background
  backgroundEnabled: boolean;
  backgroundColor: string;
  backgroundOpacity: number;
  backgroundPaddingX: number;
  backgroundPaddingY: number;
  backgroundRadius: number;

  positionY: number; // 10..92 (% from top)
  maxWidthPercent: number; // 45..95 (% of video width)
  alignment: CaptionAlignment;
  uppercase: boolean; // Applied to Big word / English display
}

export interface StylePreset {
  id: string;
  name: string;
  category: 'animated' | 'basic';
  tagline: string;
  previewText: string;
  style: CaptionStyle;
}

export interface FontOption {
  id: string;
  label: string;
  family: string;
  sample: string;
  script: 'sinhala' | 'english';
  category: 'sans' | 'display' | 'serif' | 'script';
}

export interface CreditBalanceSummary {
  freeCredits: number;
  paidCredits: number;
  totalCredits: number;
  totalUsed: number;
}
