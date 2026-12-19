import { AbsoluteFill, Audio, Sequence, Series, interpolate, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { Captions } from './Captions';
import { Clip } from './Clip';
import { Hook, Label, Look, ProgressBar, SeriesMarker, Title } from './Overlays';
import { FPS, captionWords, getStyle, hookSeconds, musicGain, timeline, type Plan } from './plan';

export { FPS, getStyle, planFrames } from './plan';
export type { Plan, Segment, Style, Word } from './plan';

const asset = (plan: Plan, path: string) => (plan.assetBase ? plan.assetBase + path : staticFile(path));

export const Short: React.FC<Plan> = (plan) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const style = getStyle(plan);
  const items = timeline(plan);
  const explainer = plan.format === 'explainer';
  const extra = Math.max(0, durationInFrames - items.reduce((sum, it) => sum + it.frames, 0));
  const labels = items.filter((it) => it.seg.label);
  const words = captionWords(plan);
  const musicFade = interpolate(frame, [durationInFrames - FPS / 2, durationInFrames], [1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  return (
    <AbsoluteFill style={{ backgroundColor: 'black', fontFamily: style.fontFamily }}>
      <AbsoluteFill style={{ filter: style.grade }}>
        <Series>
          {items.map(({ seg, frames, punch }, i) => (
            <Series.Sequence key={i} durationInFrames={frames + (i === items.length - 1 ? extra : 0)}>
              <Clip seg={seg} src={asset(plan, seg.clip)} frames={frames} index={i} style={style} explainer={explainer} punch={punch} nextTransition={items[i + 1]?.seg.transition} />
            </Series.Sequence>
          ))}
        </Series>
      </AbsoluteFill>
      <Look style={style} />
      {labels.map(({ seg, start, frames }, i) => (
        // At least 1 s on screen, even over a shorter shot, but never over the next label
        <Sequence key={start} from={start} durationInFrames={Math.max(1, Math.min(Math.max(frames, FPS), (labels[i + 1]?.start ?? durationInFrames) - start))} layout="none">
          <Label text={seg.label!} style={style} />
        </Sequence>
      ))}
      {plan.voice && !explainer && <Audio src={asset(plan, plan.voice.file)} />}
      {plan.music && <Audio src={asset(plan, plan.music.file)} loop volume={Math.min(1, (plan.music.volume ?? 0.12) * musicGain(plan)(frame / FPS)) * musicFade} />}
      {words.length > 0 && <Captions words={words} style={style} />}
      {plan.hook?.text ? (
        <Sequence durationInFrames={Math.ceil(hookSeconds(plan.hook.text) * FPS)} layout="none">
          <Hook text={plan.hook.text} style={style} />
        </Sequence>
      ) : (
        plan.title && <Title text={plan.title} style={style} />
      )}
      {plan.series && (
        <Sequence durationInFrames={Math.round(2.5 * FPS)} layout="none">
          <SeriesMarker {...plan.series} style={style} />
        </Sequence>
      )}
      <ProgressBar color={style.accent} />
    </AbsoluteFill>
  );
};
