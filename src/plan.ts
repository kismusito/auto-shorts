import styles from '../styles.json';

export const FPS = 30;
export const W = 1080;
export const H = 1920;
// Safe rectangle for all text (platform UI covers the rest): x 60-960, y 250-1500
export const SAFE = { left: 60, top: 250, width: 900, bottom: 1500 };

export type Word = { text: string; start: number; end: number };
export type Box = { x: number; y: number; w: number; h: number };
export type Segment = {
  clip: string; from: number; to: number;
  speed?: number;
  zoom?: 'in' | 'out' | 'none';
  fit?: 'cover' | 'blur'; // blur: whole frame over a blurred copy of itself (horizontal sources)
  transition?: 'cut' | 'whip' | 'flash' | 'dip';
  label?: string;
  focus?: Box;
  nupi?: boolean;
  keepAudio?: boolean;
  ambient?: boolean;
  words?: Word[]; // explainer captions, times relative to the segment's output start
};
export type Style = (typeof styles)['aesthetic'];
export type Plan = {
  format?: 'daily' | 'explainer';
  style: string;
  series?: { name: string; episode: number };
  hook?: { text: string };
  title?: string;
  segments: Segment[];
  narration?: string;
  music?: { file: string; volume?: number };
  voice?: { file: string; duration: number; words: Word[]; draft?: boolean };
  // Studio preview only: media comes from `assetBase + path` instead of staticFile, and styles.json is passed live
  assetBase?: string;
  styles?: Record<string, Style>;
};

export const getStyle = (plan: Plan): Style => (plan.styles ?? (styles as Record<string, Style>))[plan.style] ?? styles.aesthetic;

export const segFrames = (seg: Segment) => Math.max(1, Math.round(((seg.to - seg.from) / (seg.speed ?? 1)) * FPS));

// Start frame and length of every segment; `punch` alternates on explainer jump cuts inside the same clip
export const timeline = (plan: Plan) => {
  let start = 0;
  let punch = false;
  return plan.segments.map((seg, i) => {
    punch = plan.format === 'explainer' && i > 0 && plan.segments[i - 1].clip === seg.clip ? !punch : false;
    const item = { seg, start, frames: segFrames(seg), punch };
    start += item.frames;
    return item;
  });
};

export const planFrames = (plan: Plan) => {
  const video = plan.segments.reduce((sum, seg) => sum + segFrames(seg), 0);
  const voice = plan.voice && plan.format !== 'explainer' ? Math.ceil((plan.voice.duration + 0.4) * FPS) : 0;
  return Math.max(30, video, voice);
};

// Caption words in absolute seconds: the narrator's (daily) or each segment's own speech (explainer)
export const captionWords = (plan: Plan): Word[] =>
  plan.format === 'explainer'
    ? timeline(plan).flatMap(({ seg, start }) => (seg.words ?? []).map((w) => ({ text: w.text, start: start / FPS + w.start, end: start / FPS + w.end })))
    : plan.voice?.words ?? [];

// Cards of up to `wordsPerCaption` words that fit two lines and never run past the end of a sentence
export const captionCards = (words: Word[], style: Style) => {
  const maxChars = 2 * Math.floor(SAFE.width / (style.captionSize * 0.52));
  const cards: Word[][] = [];
  let cur: Word[] = [];
  for (const w of words) {
    const chars = cur.reduce((n, x) => n + x.text.length + 1, 0);
    if (cur.length && (cur.length >= style.wordsPerCaption || chars + w.text.length > maxChars || /[.?!…]$/.test(cur[cur.length - 1].text))) {
      cards.push(cur);
      cur = [];
    }
    cur.push(w);
  }
  if (cur.length) cards.push(cur);
  return cards;
};

export const hookSeconds = (text: string) => Math.max(1.6, text.length / 17);
