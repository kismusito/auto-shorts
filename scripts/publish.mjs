// Publish package: work/publish.json (the publisher agent's JSON) -> out/publish.txt, plus out/cover.jpg
// when out/short.mp4 exists. The user posts by hand; nothing here talks to any platform.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const PLATFORMS = { tiktok: 'TIKTOK', instagram: 'INSTAGRAM REELS', youtube: 'YOUTUBE SHORTS' };

const fail = (message) => {
  console.error(`publish: ${message}`);
  process.exit(1);
};

if (!process.argv[2] || !existsSync(process.argv[2])) fail('usage: node scripts/publish.mjs <projectDir>');
const dir = resolve(process.argv[2]);
const source = join(dir, 'work/publish.json');
if (!existsSync(source)) fail(`work/publish.json not found in ${dir}`);
let data;
try {
  data = JSON.parse(readFileSync(source, 'utf8'));
} catch (error) {
  fail(`work/publish.json is not valid JSON: ${error.message}`);
}

const text = (value, name) => (typeof value === 'string' && value.trim() ? value.trim() : fail(`${name} must be a non-empty string`));

const blocks = Object.entries(PLATFORMS).map(([key, label]) => {
  const post = data?.[key];
  if (!post) fail(`work/publish.json is missing "${key}"`);
  const tags = post.hashtags;
  // Instagram accepts at most 5; the same cap fits the other two
  if (!Array.isArray(tags) || !tags.length || tags.length > 5 || !tags.every((t) => typeof t === 'string' && /^#?[\p{L}\p{M}\p{N}_]+$/u.test(t))) {
    fail(`${key}.hashtags must be 1 to 5 single words`);
  }
  const hashtags = tags.map((t) => `#${t.replace(/^#/, '')}`).join(' ');
  return `=== ${label} ===\n\nTítulo:\n${text(post.title, `${key}.title`)}\n\nDescripción:\n${text(post.description, `${key}.description`)}\n\n${hashtags}\n`;
});

const at = data.coverSeconds;
if (!Number.isFinite(at) || at < 0) fail('coverSeconds must be a number of seconds, 0 or more');

mkdirSync(join(dir, 'out'), { recursive: true });
writeFileSync(join(dir, 'out/publish.txt'), blocks.join('\n'));
console.log('publish: wrote out/publish.txt');

const video = join(dir, 'out/short.mp4');
if (existsSync(video)) {
  const probe = spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', video], { encoding: 'utf8' });
  const duration = parseFloat(probe.stdout);
  if (!(duration > 0)) fail('cannot read the duration of out/short.mp4 (is ffprobe installed?)');
  // Seeking to the very end yields no frame
  const t = Math.min(at, Math.max(0, duration - 0.1));
  const { status, stderr } = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', String(t), '-i', video, '-frames:v', '1', '-q:v', '2', join(dir, 'out/cover.jpg')], { encoding: 'utf8' });
  if (status !== 0) fail(`ffmpeg could not make the cover: ${stderr?.trim()}`);
  console.log(`publish: wrote out/cover.jpg (${t.toFixed(2)} s)`);
}
