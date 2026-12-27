// Gather several day projects into one weekly project (discarded clips included, marked) for a 16:9 video.
// Media is hard-linked, the day projects are only read.
import { copyFileSync, existsSync, linkSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const read = (file) => (existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : null);

export function buildWeek(out, days) {
  if (new Set(days.map((d) => basename(resolve(d)))).size !== days.length) throw new Error('two days have the same folder name');
  const target = read(join(out, 'work/analysis.json'));
  if (existsSync(join(out, 'inbox')) || (target && !target.week)) throw new Error(`${out} is not empty and is not a weekly project: choose another folder`);

  // Read and check every day before writing anything
  let episode = 1;
  const clips = days.flatMap((dir) => {
    const day = basename(resolve(dir));
    const analysis = read(join(dir, 'work/analysis.json'));
    if (!analysis) throw new Error(`${dir}/work/analysis.json is missing: run prepare.mjs on that day first`);
    episode = Math.max(episode, read(join(dir, 'work/project.json'))?.episode ?? 1);
    const scored = read(join(dir, 'work/scores.json'))?.clips ?? [];
    const buckets = new Map(scored.map((c) => [c.id, c.bucket]));
    const hidden = new Set(scored.filter((c) => c.gate === 'privacy').map((c) => c.id));
    return analysis.clips.filter((clip) => !hidden.has(clip.id)).map((clip) => {
      const id = `${day}-${clip.id}`;
      const sources = [join(dir, 'public', clip.file), join(dir, clip.sheet)];
      for (const source of sources) if (!existsSync(source)) throw new Error(`${source} is missing: run prepare.mjs on ${dir}`);
      return {
        sources,
        clip: {
          ...clip, id, day, file: `clips/${id}.mp4`, sheet: `work/sheets/${id}.jpg`,
          duplicateOf: (clip.duplicateOf ?? []).map((other) => `${day}-${other}`),
          ...(buckets.has(clip.id) && { bucket: buckets.get(clip.id) }),
        },
      };
    });
  });
  // Capture order; clips without a time go last, keeping the order given
  const time = ({ clip }) => Date.parse(clip.recordedAt) || Infinity;
  clips.sort((a, b) => (time(a) === time(b) ? 0 : time(a) - time(b)));

  for (const d of ['public/clips', 'work/sheets']) mkdirSync(join(out, d), { recursive: true });
  for (const { sources, clip } of clips) {
    [join(out, 'public', clip.file), join(out, clip.sheet)].forEach((dest, i) => {
      rmSync(dest, { force: true }); // drops only this project's link
      try { linkSync(sources[i], dest); } catch { copyFileSync(sources[i], dest); }
    });
  }
  const name = basename(resolve(out));
  writeFileSync(join(out, 'work/analysis.json'), JSON.stringify({ generatedAt: new Date().toISOString(), week: true, clips: clips.map((c) => c.clip) }, null, 2));
  writeFileSync(join(out, 'work/project.json'), JSON.stringify({ name, format: 'weekly', episode }));
  return clips.length;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [out, ...days] = process.argv.slice(2);
  try {
    if (!days.length) throw new Error('Usage: node scripts/week.mjs projects/week-YYYY-WW projects/<day> [projects/<day>...]');
    console.log(`${buildWeek(out, days)} clips from ${days.length} day(s) -> ${out}/work/analysis.json`);
  } catch (err) {
    console.error(err.message);
    process.exit(1);
  }
}
