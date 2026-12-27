import { AbsoluteFill, Audio, Sequence, Series, interpolate, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { Captions, TextCard } from './Captions';
import { Clip } from './Clip';
import { Clock, Hook, Label, Look, ProgressBar, SeriesMarker, Title } from './Overlays';
import { FPS, captionWords, getStyle, hookSeconds, isSilent, musicGain, timeline, type Plan } from './plan';

export { FPS, getStyle, planFrames } from './plan';
export type { Plan, Segment, Style, Word } from './plan';

const asset = (plan: Plan, path: string) => (plan.assetBase ? plan.assetBase + path : staticFile(path));

export const Short: React.FC<Plan> = (plan) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const style = getStyle(plan);
  const items = timeline(plan);
  const explainer = plan.format === 'explainer';
  const silent = plan.format === 'weekly' || isSilent(plan); // the weekly video is a silent montage
  const extra = Math.max(0, durationInFrames - items.reduce((sum, it) => sum + it.frames, 0));
  const labels = items.filter((it) => it.seg.label);
  // One stamp per run of shots with the same time, so it does not fade at every cut
  const clocks = items.flatMap((it, i) => {
    if (!it.seg.clock || it.seg.clock === items[i - 1]?.seg.clock) return [];
    const after = items.slice(i).find((next) => next.seg.clock !== it.seg.clock);
    return [{ text: it.seg.clock, start: it.start, frames: (after?.start ?? durationInFrames) - it.start }];
  });
  const words = captionWords(plan);
  const musicFade = interpolate(frame, [durationInFrames - FPS / 2, durationInFrames], [1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  return (
    <AbsoluteFill style={{ backgroundColor: 'black', fontFamily: style.fontFamily }}>
      <AbsoluteFill style={{ filter: style.grade }}>
        <Series>
          {items.map(({ seg, frames, punch }, i) => (
            <Series.Sequence key={i} durationInFrames={frames + (i === items.length - 1 ? extra : 0)}>
              <Clip seg={seg} src={asset(plan, seg.clip)} frames={frames} index={i} style={style} explainer={explainer} silent={silent} punch={punch} nextTransition={items[i + 1]?.seg.transition} />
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
      {clocks.map((c) => (
        <Sequence key={c.start} from={c.start} durationInFrames={c.frames} layout="none">
          <Clock text={c.text} style={style} />
        </Sequence>
      ))}
      {plan.voice && !explainer && !silent && <Audio src={asset(plan, plan.voice.file)} />}
      {plan.music && <Audio src={asset(plan, plan.music.file)} loop volume={Math.min(1, (plan.music.volume ?? 0.12) * musicGain(plan)(frame / FPS)) * musicFade} />}
      {words.length > 0 && <Captions words={words} style={style} />}
      {silent && plan.texts?.map((c) => (
        <Sequence key={c.from} from={Math.round(c.from * FPS)} durationInFrames={Math.max(1, Math.round((c.to - c.from) * FPS))} layout="none">
          <TextCard text={c.text} style={style} />
        </Sequence>
      ))}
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
