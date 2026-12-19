// Render a project's work/plan.json with Remotion, then normalize loudness (-14 LUFS, -1 dBTP) -> <projectDir>/out/short.mp4
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, renameSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

if (!process.argv[2] || !existsSync(process.argv[2])) {
  console.error('Usage: node scripts/render.mjs <projectDir>   (e.g. projects/demo)');
  process.exit(1);
}
const dir = resolve(process.argv[2]);
const raw = `${dir}/out/.render.mp4`;
const final = `${dir}/out/short.mp4`;
mkdirSync(`${dir}/out`, { recursive: true });
const { status } = spawnSync(
  'npx',
  ['remotion', 'render', 'src/index.ts', 'Short', raw, `--props=${dir}/work/plan.json`, `--public-dir=${dir}/public`],
  { cwd: fileURLToPath(new URL('..', import.meta.url)), stdio: 'inherit' },
);
if (status !== 0) process.exit(status ?? 1);

const ff = (args) => spawnSync('ffmpeg', ['-hide_banner', '-nostats', ...args], { encoding: 'utf8' });
const hasAudio = spawnSync('ffprobe', ['-v', 'error', '-select_streams', 'a', '-show_entries', 'stream=index', '-of', 'csv=p=0', raw], { encoding: 'utf8' }).stdout.trim() !== '';
// Two-pass loudnorm: measure, then apply linearly so the level lands on target without pumping
const target = 'loudnorm=I=-14:TP=-1:LRA=11';
const measured = hasAudio && ff(['-i', raw, '-vn', '-af', `${target}:print_format=json`, '-f', 'null', '-']).stderr.match(/\{[^{}]*"input_i"[^{}]*\}/)?.[0];
const m = measured ? JSON.parse(measured) : null;
if (m && Number.isFinite(Number(m.input_i))) {
  const filter = `${target}:measured_I=${m.input_i}:measured_TP=${m.input_tp}:measured_LRA=${m.input_lra}:measured_thresh=${m.input_thresh}:offset=${m.target_offset}:linear=true`;
  const res = ff(['-y', '-loglevel', 'error', '-i', raw, '-c:v', 'copy', '-af', filter, '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-movflags', '+faststart', final]);
  if (res.status !== 0) {
    console.error(`loudnorm failed: ${res.stderr.trim().split('\n').pop()}`);
    process.exit(1);
  }
  rmSync(raw);
  console.log(`Loudness ${m.input_i} LUFS -> -14 LUFS: ${final}`);
} else {
  renameSync(raw, final); // no audio stream, or pure silence: nothing to normalize
  console.log(`No audio to normalize: ${final}`);
}
