import type { CSSProperties } from 'react';
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { layout, type Style } from './plan';

const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;
const GRAIN =
  `url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='240' height='240'><filter id='n'>` +
  `<feTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' stitchTiles='stitch'/><feColorMatrix type='saturate' values='0'/>` +
  `</filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>")`;

const useLayout = (style: Style) => {
  const { width, height } = useVideoConfig();
  return layout(width, height, style.captionY);
};

export const applyCase = (text: string, style: Style) =>
  style.uppercase ? text.toUpperCase() : style.lowercase ? text.toLowerCase() : text;

export const textStyle = (style: Style, size: number): CSSProperties => ({
  fontSize: size,
  fontWeight: style.fontWeight,
  lineHeight: 1.15,
  WebkitTextStroke: `${Math.round(size * style.strokeWidth)}px ${style.strokeColor}`,
  paintOrder: 'stroke fill',
  textShadow: '0 1px 3px rgba(0,0,0,0.6), 0 4px 18px rgba(0,0,0,0.55)',
});

// Fades in over the first frames and out over the last ones of the enclosing Sequence
export const useFade = (inFrames: number, outFrames: number, from = 0) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  return Math.min(interpolate(frame, [0, inFrames], [from, 1], clamp), interpolate(frame, [durationInFrames - outFrames, durationInFrames], [1, 0], clamp));
};

// On screen and readable from frame 0: it only settles in, it never starts hidden
export const Hook: React.FC<{ text: string; style: Style }> = ({ text, style }) => {
  const frame = useCurrentFrame();
  const opacity = useFade(4, 6, 0.85);
  const rise = interpolate(frame, [0, 4], [14, 0], clamp);
  const { safe, hookTop } = useLayout(style);
  return (
    <div
      style={{
        position: 'absolute', left: safe.left, width: safe.width, top: hookTop, textAlign: 'center', textWrap: 'balance',
        opacity, transform: `translateY(${rise}px)`, color: style.captionColor, ...textStyle(style, style.hookSize),
      }}
    >
      {applyCase(text, style)}
    </div>
  );
};

const quiet = (style: Style): CSSProperties => ({
  position: 'absolute', color: style.captionColor, fontSize: 30, fontWeight: 500, letterSpacing: '0.16em', textShadow: '0 2px 10px rgba(0,0,0,0.6)',
});

export const SeriesMarker: React.FC<{ name: string; episode: number; style: Style }> = ({ name, episode, style }) => {
  const { safe } = useLayout(style);
  return (
    <div style={{ ...quiet(style), left: safe.left, top: safe.top + 8, opacity: 0.9 * useFade(6, 10) }}>
      {`${name ? `${name} · ` : ''}día ${episode}`.toLowerCase()}
    </div>
  );
};

// Time of day, on the series marker's line, at the right edge of the safe area
export const Clock: React.FC<{ text: string; style: Style }> = ({ text, style }) => {
  const { safe } = useLayout(style);
  const { width } = useVideoConfig();
  return (
    <div style={{ ...quiet(style), right: width - safe.left - safe.width, top: safe.top + 8, fontVariantNumeric: 'tabular-nums', opacity: 0.9 * useFade(6, 5) }}>
      {text}
    </div>
  );
};

export const Label: React.FC<{ text: string; style: Style }> = ({ text, style }) => {
  const frame = useCurrentFrame();
  const opacity = useFade(6, 5);
  const { safe } = useLayout(style);
  return (
    <div
      style={{
        position: 'absolute', left: safe.left, top: safe.top + 70, padding: '10px 24px 10px 20px', borderRadius: 999,
        display: 'flex', alignItems: 'center', gap: 14, background: 'rgba(18,14,10,0.42)', color: style.captionColor,
        fontSize: 38, fontWeight: 600, letterSpacing: '0.04em',
        opacity, transform: `translateX(${interpolate(frame, [0, 6], [-16, 0], clamp)}px)`,
      }}
    >
      <span style={{ width: 12, height: 12, borderRadius: 6, background: style.accent }} />
      {applyCase(text, style)}
    </div>
  );
};

// Legacy title card, used only when the plan has no hook
export const Title: React.FC<{ text: string; style: Style }> = ({ text, style }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { hookTop } = useLayout(style);
  const end = Math.round(1.6 * fps);
  if (frame > end) return null;
  const s = spring({ frame, fps, config: { damping: 12 } });
  const opacity = interpolate(frame, [end - 8, end], [1, 0], { extrapolateLeft: 'clamp' });
  return (
    <AbsoluteFill style={{ justifyContent: 'flex-start', paddingTop: hookTop, opacity }}>
      <div style={{ background: style.titleBg, padding: '50px 70px', textAlign: 'center', transform: `translateY(${(1 - s) * 120}px) scale(${0.7 + 0.3 * s})` }}>
        <span style={{ ...textStyle(style, style.captionSize * 1.15), color: style.captionColor }}>{applyCase(text, style)}</span>
      </div>
    </AbsoluteFill>
  );
};

// Vignette + film grain above the footage, below the text
export const Look: React.FC<{ style: Style }> = ({ style }) => {
  const frame = useCurrentFrame();
  return (
    <>
      {style.vignette > 0 && <AbsoluteFill style={{ background: `radial-gradient(ellipse at center, transparent 52%, rgba(0,0,0,${style.vignette}) 100%)` }} />}
      {style.grain > 0 && (
        // One static noise tile, shifted every frame: cheap, and it still reads as moving grain
        <AbsoluteFill style={{ backgroundImage: GRAIN, backgroundPosition: `${(frame * 97) % 240}px ${(frame * 61) % 240}px`, opacity: style.grain, mixBlendMode: 'overlay' }} />
      )}
    </>
  );
};

export const ProgressBar: React.FC<{ color: string }> = ({ color }) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  return <div style={{ position: 'absolute', top: 0, left: 0, height: 6, opacity: 0.85, width: `${(frame / Math.max(1, durationInFrames - 1)) * 100}%`, background: color }} />;
};
