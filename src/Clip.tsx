import { AbsoluteFill, Easing, Freeze, OffthreadVideo, interpolate, useCurrentFrame, useVideoConfig } from 'remotion';
import { FPS, cropPosition, panX, type Box, type Segment, type Style } from './plan';

const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;
const MAX_FOCUS = 2.2;

// Eases from the full frame into the box (centered, never past MAX_FOCUS, never showing an edge) and holds
const focusAt = (box: Box, frame: number, W: number, H: number) => {
  const p = interpolate(frame, [3, 13], [0, 1], { ...clamp, easing: Easing.inOut(Easing.cubic) });
  const target = Math.max(1, Math.min(MAX_FOCUS, 1 / box.w, 1 / box.h));
  const scale = 1 + (target - 1) * p;
  const shift = (center: number, size: number) => p * Math.min(0, Math.max(size * (1 - target), size / 2 - center * size * target));
  const tx = shift(box.x + box.w / 2, W);
  const ty = shift(box.y + box.h / 2, H);
  return { p, scale, tx, ty, rect: { left: box.x * W * scale + tx, top: box.y * H * scale + ty, width: box.w * W * scale, height: box.h * H * scale } };
};

export const Clip: React.FC<{
  seg: Segment; src: string; frames: number; index: number; style: Style;
  explainer: boolean; silent: boolean; punch: boolean; nextTransition?: string;
}> = ({ seg, src, frames, index, style, explainer, silent, punch, nextTransition }) => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const zoom = seg.zoom ?? (explainer ? 'none' : style.zoomDefault);
  const amount = zoom === 'none' ? 0 : style.zoomAmount;
  const progress = Math.min(frame / frames, 1);
  const kenBurns = 1 + amount * (zoom === 'out' ? 1 - progress : progress);
  const settle = interpolate(frame, [0, 6], [1 + amount * 0.75, 1], clamp);
  const focus = seg.focus ? focusAt(seg.focus, frame, width, height) : null;
  const accent = seg.nupi ? style.nupiAccent : style.accent;

  // Whip: the outgoing shot slides away and the incoming one slides in, both blurred, scaled so no edge shows
  const whipIn = seg.transition === 'whip' ? interpolate(frame, [0, 4], [1, 0], { ...clamp, easing: Easing.out(Easing.cubic) }) : 0;
  const whipOut = nextTransition === 'whip' ? interpolate(frame, [frames - 3, frames], [0, 1], clamp) : 0;
  const whip = whipIn - whipOut;
  const flash = seg.transition === 'flash' ? interpolate(frame, [0, 4], [0.3, 0], clamp) : 0;
  const dip = Math.max(
    seg.transition === 'dip' ? interpolate(frame, [0, 3], [1, 0], clamp) : 0,
    nextTransition === 'dip' ? interpolate(frame, [frames - 3, frames], [0, 1], clamp) : 0,
  );
  // Silent plans: the real sound of every clip is the soundtrack (ambient shots up front) unless keepAudio is false
  const volume = explainer || seg.ambient ? 1 : silent ? (seg.keepAudio === false ? 0 : 0.6) : seg.keepAudio ? 0.25 : 0;
  const edge = Math.max(0, Math.min(1, frame / 3, (frames - 1 - frame) / 3)); // no click where the sound is cut
  const video = (objectFit: 'cover' | 'contain', sound: number, extra?: React.CSSProperties) => (
    <OffthreadVideo
      src={src}
      trimBefore={Math.round(seg.from * FPS)}
      playbackRate={seg.speed ?? 1}
      muted={sound === 0}
      volume={sound * edge}
      style={{ position: 'absolute', width: '100%', height: '100%', objectFit, ...extra }}
    />
  );

  return (
    <AbsoluteFill>
      <AbsoluteFill style={whip ? { transform: `translateX(${whip * 8.5}%) scale(${1 + Math.abs(whip) * 0.2})`, filter: `blur(${Math.abs(whip) * 10}px)` } : undefined}>
        <AbsoluteFill
          style={focus
            ? { transform: `translate(${focus.tx}px, ${focus.ty}px) scale(${focus.scale})`, transformOrigin: '0 0' }
            : { transform: `scale(${kenBurns * settle * (punch ? 1.08 : 1)})`, transformOrigin: `${50 + ((index % 3) - 1) * 15}% ${index % 2 ? 60 : 40}%` }}
        >
          {/* Holds the last frame when the narration outlasts the clip */}
          <Freeze frame={frames - 1} active={frame >= frames}>
            {seg.fit === 'blur' && video('cover', 0, { filter: 'blur(36px) brightness(0.72)', transform: 'scale(1.15)' })}
            {video(seg.fit === 'blur' ? 'contain' : 'cover', volume, seg.fit === 'blur' ? undefined : { objectPosition: cropPosition(panX(seg, Math.min(1, frame / Math.max(1, frames - 1))), seg.cropY, width, height) })}
          </Freeze>
        </AbsoluteFill>
      </AbsoluteFill>
      {focus && (
        <div
          style={{
            position: 'absolute', ...focus.rect, borderRadius: 40, opacity: focus.p,
            // ring + glow + a slight dim of everything outside the box
            boxShadow: `0 0 0 3px ${accent}, 0 0 44px 6px ${accent}66, 0 0 0 4000px rgba(0,0,0,0.26)`,
          }}
        >
          {seg.nupi && style.nupiChip && (
            <span style={{ position: 'absolute', left: 18, top: -58, padding: '6px 20px', borderRadius: 999, background: accent, color: '#1c140e', fontSize: 30, fontWeight: 600 }}>
              Nupi
            </span>
          )}
        </div>
      )}
      {flash > 0 && <AbsoluteFill style={{ background: '#fff', opacity: flash }} />}
      {dip > 0 && <AbsoluteFill style={{ background: '#000', opacity: dip }} />}
    </AbsoluteFill>
  );
};
