import { AbsoluteFill, Audio, Freeze, OffthreadVideo, Series, interpolate, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import styles from '../styles.json';
import { Captions, Label, ProgressBar, Title } from './Overlays';

export const FPS = 30;

export type Word = { text: string; start: number; end: number };
export type Segment = { clip: string; from: number; to: number; zoom?: 'in' | 'out' | 'none'; keepAudio?: boolean; label?: string };
export type Plan = {
  style: string;
  title?: string;
  segments: Segment[];
  narration?: string;
  voice?: { file: string; duration: number; words: Word[] };
  // Studio preview only: media comes from `assetBase + path` instead of staticFile, and styles.json is passed live
  assetBase?: string;
  styles?: Record<string, Style>;
};
export type Style = (typeof styles)['vlog'] & { lowercase?: boolean };

export const getStyle = (plan: Plan): Style => (plan.styles ?? (styles as Record<string, Style>))[plan.style] ?? styles.vlog;
const asset = (plan: Plan, path: string) => (plan.assetBase ? plan.assetBase + path : staticFile(path));
const segFrames = (seg: Segment) => Math.max(1, Math.round((seg.to - seg.from) * FPS));

export const planFrames = (plan: Plan) => {
  const video = plan.segments.reduce((sum, seg) => sum + segFrames(seg), 0);
  const voice = plan.voice ? Math.ceil((plan.voice.duration + 0.4) * FPS) : 0;
  return Math.max(30, video, voice);
};

const Clip: React.FC<{ seg: Segment; src: string; frames: number; index: number; style: Style }> = ({ seg, src, frames, index, style }) => {
  const frame = useCurrentFrame();
  const zoom = seg.zoom ?? style.zoomDefault;
  const amount = zoom === 'none' ? 0 : style.zoomAmount;
  const progress = Math.min(frame / frames, 1);
  const kenBurns = 1 + amount * (zoom === 'out' ? 1 - progress : progress);
  const punch = amount > 0 ? interpolate(frame, [0, 6], [1.06, 1], { extrapolateRight: 'clamp' }) : 1;
  const origin = `${50 + ((index % 3) - 1) * 15}% ${index % 2 ? 60 : 40}%`;
  const start = Math.round(seg.from * FPS);
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{ transform: `scale(${kenBurns * punch})`, transformOrigin: origin }}>
        {/* Holds the last frame when the narration outlasts the clip */}
        <Freeze frame={frames - 1} active={frame >= frames}>
          <OffthreadVideo
            src={src}
            trimBefore={start}
            trimAfter={start + frames}
            muted={!seg.keepAudio}
            volume={0.25}
            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
          />
        </Freeze>
      </AbsoluteFill>
      {seg.label && <Label text={seg.label} style={style} />}
    </AbsoluteFill>
  );
};

export const Short: React.FC<Plan> = (plan) => {
  const { durationInFrames } = useVideoConfig();
  const style = getStyle(plan);
  const frames = plan.segments.map(segFrames);
  const extra = Math.max(0, durationInFrames - frames.reduce((a, b) => a + b, 0));
  return (
    <AbsoluteFill style={{ backgroundColor: 'black', fontFamily: style.fontFamily }}>
      <Series>
        {plan.segments.map((seg, i) => (
          <Series.Sequence key={i} durationInFrames={frames[i] + (i === frames.length - 1 ? extra : 0)}>
            <Clip seg={seg} src={asset(plan, seg.clip)} frames={frames[i]} index={i} style={style} />
          </Series.Sequence>
        ))}
      </Series>
      {plan.voice && <Audio src={asset(plan, plan.voice.file)} />}
      {plan.voice && <Captions words={plan.voice.words} style={style} />}
      {plan.title && <Title text={plan.title} style={style} />}
      <ProgressBar color={style.accent} />
    </AbsoluteFill>
  );
};
