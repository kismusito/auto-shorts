import type { PlayerRef } from '@remotion/player';
import { useEffect, useMemo, useState, type RefObject } from 'react';
import { FPS, timeline, type Plan } from '../../../src/plan';

// One button per segment, sized by its output length; the one under the playhead is highlighted.
export const Timeline = ({ plan, player }: { plan: Plan; player: RefObject<PlayerRef | null> }) => {
  const items = useMemo(() => timeline(plan), [plan]);
  const [active, setActive] = useState(0);
  useEffect(() => {
    const p = player.current;
    if (!p) return;
    const onFrame = (e: { detail: { frame: number } }) => setActive(Math.max(0, items.findLastIndex((it) => it.start <= e.detail.frame)));
    p.addEventListener('frameupdate', onFrame);
    return () => p.removeEventListener('frameupdate', onFrame);
  }, [items, player]);

  return (
    <div className="timeline" role="group" aria-label="Segmentos">
      {items.map(({ seg, start, frames }, i) => {
        const tags = [seg.focus && 'foco', seg.ambient && 'amb', seg.speed && seg.speed !== 1 && `×${seg.speed}`].filter(Boolean);
        return (
          <button key={i} type="button" className={i === active ? 'active' : ''} aria-current={i === active ? 'true' : undefined} style={{ flexGrow: frames }}
            title={`Segundo ${(start / FPS).toFixed(1)} · clip ${seg.clip.replace(/^clips\/|\.mp4$/g, '')}${seg.nupi ? ' · Nupi' : ''}`}
            onClick={() => player.current?.seekTo(start)}>
            <strong>{seg.nupi && <span className="nupi-dot" aria-label="Nupi" />}{seg.label ?? seg.clip.replace(/^clips\/|\.mp4$/g, '')}</strong>
            <small>{(frames / FPS).toFixed(1)} s</small>
            {tags.length > 0 && <span className="tags">{tags.map((t) => <i key={String(t)}>{t}</i>)}</span>}
          </button>
        );
      })}
    </div>
  );
};
