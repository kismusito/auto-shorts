import styles from '../styles.json' with { type: 'json' }; // the attribute lets Node scripts import this file too

export const FPS = 30;
export const W = 1080;
export const H = 1920;
// Safe rectangle for all text (platform UI covers the rest): x 60-960, y 250-1500
export const SAFE = { left: 60, top: 250, width: 900, bottom: 1500 };

// The weekly video is horizontal; everything else is a 9:16 short
export const canvas = (format?: Plan['format']) => (format === 'weekly' ? { width: H, height: W } : { width: W, height: H });
// Where text goes on a canvas; captionY is the style's, for the vertical one
export const layout = (width: number, height: number, captionY: number) =>
  width > height
    ? { safe: { left: 96, top: 60, width: width - 192, bottom: height - 60 }, hookTop: 320, captionTop: 0.82 * height }
    : { safe: SAFE, hookTop: 520, captionTop: captionY * height };

export type Word = { text: string; start: number; end: number };
export type Box = { x: number; y: number; w: number; h: number };
export type Segment = {
  clip: string; from: number; to: number;
  speed?: number;
  zoom?: 'in' | 'out' | 'none';
  fit?: 'cover' | 'blur'; // blur: whole frame over a blurred copy of itself (horizontal sources)
  cropX?: number; // 0-1, subject centre in the clip's width; with fit "cover" the crop follows it (default 0.5)
  cropY?: number; // the same in its height, for clips taller than the canvas (the weekly 16:9)
  panTo?: number; // 0-1, cropX moves there over the shot
  clock?: string; // "7:42", the clip's local recording time
  transition?: 'cut' | 'whip' | 'flash' | 'dip';
  label?: string;
  focus?: Box;
  nupi?: boolean;
  keepAudio?: boolean;
  speech?: boolean; // daily: the user talking to the camera, so voice.mjs cuts its pauses and fillers
  ambient?: boolean;
  words?: Word[]; // explainer captions, times relative to the segment's output start
};
export type TextCard = { text: string; from: number; to: number }; // seconds of the output timeline
export type Style = (typeof styles)['aesthetic'];
export type Plan = {
  format?: 'daily' | 'explainer' | 'weekly';
  style: string;
  series?: { name: string; episode: number };
  hook?: { text: string };
  title?: string;
  segments: Segment[];
  narration?: string;
  texts?: TextCard[]; // silent daily: the user's own words on screen, no narrator
  music?: { file: string; volume?: number };
  voice?: { file: string; duration: number; words: Word[]; draft?: boolean };
  // Studio preview only: media comes from `assetBase + path` instead of staticFile, and styles.json is passed live
  assetBase?: string;
  styles?: Record<string, Style>;
};

// No AI narrator: the clips' own sound and the user's words as on-screen cards
export const isSilent = (plan: Pick<Plan, 'format' | 'narration' | 'texts'>) => plan.format !== 'explainer' && !plan.narration?.trim() && Array.isArray(plan.texts);

// Cards in order, not overlapping, with text, inside the video (one frame of rounding allowed)
export const validateTexts = (texts: TextCard[], duration: number) =>
  texts.forEach((c, i) => {
    if (typeof c?.text !== 'string' || !c.text.trim()) throw new Error(`text card ${i + 1} is empty`);
    if (!(c.from >= 0 && c.to > c.from && c.to <= duration + 1 / FPS)) throw new Error(`text card ${i + 1} needs 0 ≤ from < to ≤ ${duration.toFixed(2)} s`);
    if (i && c.from < texts[i - 1].to) throw new Error(`text card ${i + 1} starts before card ${i} ends (overlap or out of order)`);
  });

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
  const voice = plan.voice && plan.format !== 'explainer' && !isSilent(plan) ? Math.ceil((plan.voice.duration + 0.4) * FPS) : 0;
  return Math.max(30, video, voice);
};

// Caption words in absolute seconds: the narrator's (daily) or each segment's own speech (explainer)
export const captionWords = (plan: Plan): Word[] =>
  plan.format === 'explainer'
    ? timeline(plan).flatMap(({ seg, start }) => (seg.words ?? []).map((w) => ({ text: w.text, start: start / FPS + w.start, end: start / FPS + w.end })))
    : isSilent(plan) ? [] : plan.voice?.words ?? [];

const CONNECTOR = /^(\p{L}{1,2}|del|los|las|una|con|por|que|sin|para)$/iu;

// Cards of about `wordsPerCaption` words (one more when it avoids an orphan) that fit two lines. Each sentence is split where
// it costs least: one-word cards cost most, then running past a comma or a pause, then a long card,
// a comma after the first word, or ending on "de", "la"...
export const captionCards = (words: Word[], style: Pick<Style, 'wordsPerCaption' | 'captionSize'>) => {
  const maxChars = 2 * Math.floor(SAFE.width / (style.captionSize * 0.52));
  const max = style.wordsPerCaption;
  const ends = (w: Word | undefined, marks: RegExp) => !!w && marks.test(w.text);
  const cost = (card: Word[], whole: boolean) => {
    const breaks = card.slice(1).filter((w, i) => w.start - card[i].end >= 0.4 || (i >= 1 && ends(card[i], /[,;:]$/))).length;
    const last = card[card.length - 1].text;
    return 1 + breaks * 12 + (card.length === 1 && !whole && max > 1 ? 20 : 0) + (card.length > max ? 1.5 : 0) + (CONNECTOR.test(last) ? 1 : 0) + (card.length > 1 && ends(card[0], /[,;:]$/) ? 1.5 : 0);
  };
  const cards: Word[][] = [];
  for (let from = 0, to = 0; from < words.length; from = to) {
    while (!ends(words[to++], /[.?!…]$/) && to < words.length);
    const sentence = words.slice(from, to);
    const best: { cost: number; cards: Word[][] }[] = [{ cost: 0, cards: [] }]; // best split of the first n words
    for (let n = 1; n <= sentence.length; n++) {
      for (let size = 1; size <= Math.min(n, max + 1); size++) {
        const card = sentence.slice(n - size, n);
        if (size > 1 && card.reduce((sum, w) => sum + w.text.length + 1, -1) > maxChars) break;
        const total = best[n - size].cost + cost(card, sentence.length === 1);
        if (!best[n] || total < best[n].cost) best[n] = { cost: total, cards: [...best[n - size].cards, card] };
      }
    }
    cards.push(...best[sentence.length].cards);
  }
  return cards;
};

// object-position that centres (cropX, cropY) of the image in the frame and stops at its edges. Percentages resolve against
// (frame - image), so this holds for any aspect ratio without knowing the clip's size.
const cropAxis = (at: number, size: number) => `clamp(100%, calc(${(at * 100).toFixed(2)}% + ${((0.5 - at) * size).toFixed(2)}px), 0%)`;
export const cropPosition = (cropX = 0.5, cropY = 0.5, width = W, height = H) => `${cropAxis(cropX, width)} ${cropY === 0.5 ? '50%' : cropAxis(cropY, height)}`;

// cropX at `progress` (0-1) of the shot, easing toward panTo
export const panX = ({ cropX = 0.5, panTo }: Pick<Segment, 'cropX' | 'panTo'>, progress: number) =>
  panTo === undefined ? cropX : cropX + (panTo - cropX) * (0.5 - Math.cos(Math.PI * progress) / 2);

// Music multiplier at t seconds: 1 while someone speaks or an ambient shot plays, up to 2 (+6 dB) elsewhere
export const musicGain = (plan: Plan) => {
  const speech = captionWords(plan).map((w) => [w.start, w.end]);
  const ambient = timeline(plan).filter((it) => it.seg.ambient).map((it) => [it.start / FPS, (it.start + it.frames) / FPS]);
  const busy: number[][] = [];
  for (const [from, to] of [...speech, ...ambient].sort((a, b) => a[0] - b[0])) {
    const prev = busy[busy.length - 1];
    if (prev && from - prev[1] < 0.5) prev[1] = Math.max(prev[1], to); // too short to rise and come back: no pumping between words
    else busy.push([from, to]);
  }
  return (t: number) => (speech.length ? 2 ** Math.min(1, ...busy.map(([from, to]) => Math.max(0, (from - t) / 0.15, (t - to) / 0.3))) : 1);
};

export const hookSeconds = (text: string) => Math.max(1.6, text.length / 17);
