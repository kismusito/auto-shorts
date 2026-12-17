import type { CSSProperties } from 'react';
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import type { Style, Word } from './Short';

const applyCase = (text: string, style: Style) =>
  style.uppercase ? text.toUpperCase() : style.lowercase ? text.toLowerCase() : text;

const outlined = (style: Style, size: number): CSSProperties => ({
  fontSize: size,
  fontWeight: 900,
  lineHeight: 1.1,
  WebkitTextStroke: `${Math.round(size * 0.12)}px ${style.strokeColor}`,
  paintOrder: 'stroke fill',
  textShadow: '0 6px 18px rgba(0,0,0,0.55)',
});

export const Title: React.FC<{ text: string; style: Style }> = ({ text, style }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const end = Math.round(1.6 * fps);
  if (frame > end) return null;
  const s = spring({ frame, fps, config: { damping: 12 } });
  const opacity = interpolate(frame, [end - 8, end], [1, 0], { extrapolateLeft: 'clamp' });
  return (
    <AbsoluteFill style={{ justifyContent: 'flex-start', paddingTop: 520, opacity }}>
      <div style={{ background: style.titleBg, padding: '50px 70px', textAlign: 'center', transform: `translateY(${(1 - s) * 120}px) scale(${0.7 + 0.3 * s})` }}>
        <span style={{ ...outlined(style, style.captionSize * 1.15), color: style.captionColor }}>{applyCase(text, style)}</span>
      </div>
    </AbsoluteFill>
  );
};

export const Label: React.FC<{ text: string; style: Style }> = ({ text, style }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame: frame - 4, fps, config: { damping: 14 } });
  return (
    <div
      style={{
        position: 'absolute', top: 170, left: 60, padding: '14px 30px', borderRadius: 999,
        background: style.accent, color: '#111', fontSize: 44, fontWeight: 800,
        transform: `translateX(${(1 - s) * -500}px)`, boxShadow: '0 8px 24px rgba(0,0,0,0.35)',
      }}
    >
      {applyCase(text, style)}
    </div>
  );
};

export const Captions: React.FC<{ words: Word[]; style: Style }> = ({ words, style }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const n = Math.max(1, style.wordsPerCaption);
  const chunks: Word[][] = [];
  for (let i = 0; i < words.length; i += n) chunks.push(words.slice(i, i + n));
  // A chunk stays up until the next one starts, but at most 0.5s past its last word
  const idx = chunks.findLastIndex((c) => c[0].start <= t);
  const chunk = chunks[idx];
  if (!chunk || t > Math.min(chunks[idx + 1]?.[0].start ?? Infinity, chunk[chunk.length - 1].end + 0.5)) return null;
  const active = chunk.findLastIndex((w) => w.start <= t);
  return (
    <div
      style={{
        position: 'absolute', top: style.captionY * 1920, width: '100%', padding: '0 70px', transform: 'translateY(-50%)',
        display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '0 0.5em', ...outlined(style, style.captionSize),
      }}
    >
      {chunk.map((w, i) => {
        const pop = i === active ? spring({ frame: frame - Math.round(w.start * fps), fps, config: { damping: 10, stiffness: 220 } }) : 0;
        return (
          <span key={i} style={{ color: i === active ? style.highlightColor : style.captionColor, display: 'inline-block', transform: `scale(${1 + 0.1 * pop})` }}>
            {applyCase(w.text, style)}
          </span>
        );
      })}
    </div>
  );
};

export const ProgressBar: React.FC<{ color: string }> = ({ color }) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  return <div style={{ position: 'absolute', top: 0, left: 0, height: 10, width: `${(frame / Math.max(1, durationInFrames - 1)) * 100}%`, background: color }} />;
};
