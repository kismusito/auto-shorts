import { useMemo } from 'react';
import { spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { applyCase, textStyle, useFade } from './Overlays';
import { captionCards, layout, type Style, type Word } from './plan';

// A silent plan's card: the user's own words, in the caption look and place, faded in and out over 6 frames
export const TextCard: React.FC<{ text: string; style: Style }> = ({ text, style }) => {
  const { width, height } = useVideoConfig();
  const { safe, captionTop } = layout(width, height, style.captionY);
  return (
    <div
      style={{
        position: 'absolute', top: captionTop, left: safe.left, width: safe.width, transform: 'translateY(-50%)', textAlign: 'center',
        textWrap: 'balance', color: style.captionColor, opacity: useFade(6, 6), ...textStyle(style, style.captionSize),
      }}
    >
      {applyCase(text, style)}
    </div>
  );
};

export const Captions: React.FC<{ words: Word[]; style: Style }> = ({ words, style }) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const { safe, captionTop } = layout(width, height, style.captionY);
  const t = frame / fps;
  const cards = useMemo(() => captionCards(words, style), [words, style]);
  // A card stays up until the next one starts, but at most 0.5s past its last word
  const idx = cards.findLastIndex((c) => c[0].start <= t);
  const card = cards[idx];
  if (!card || t > Math.min(cards[idx + 1]?.[0].start ?? Infinity, card[card.length - 1].end + 0.5)) return null;
  const active = card.findLastIndex((w) => w.start <= t);
  const pop = Math.min(0.1, style.zoomAmount * 1.25); // calmer styles pop less
  return (
    <div
      style={{
        position: 'absolute', top: captionTop, left: safe.left, width: safe.width, transform: 'translateY(-50%)',
        display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '0 0.4em', ...textStyle(style, style.captionSize),
      }}
    >
      {card.map((w, i) => {
        const s = i === active ? spring({ frame: frame - Math.round(w.start * fps), fps, config: { damping: 10, stiffness: 220 } }) : 0;
        return (
          <span key={i} style={{ color: i === active ? style.highlightColor : style.captionColor, display: 'inline-block', transform: `scale(${1 + pop * s})` }}>
            {applyCase(w.text, style)}
          </span>
        );
      })}
    </div>
  );
};
