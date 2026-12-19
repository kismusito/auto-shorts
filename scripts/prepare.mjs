// Normalize a project's inbox clips to 1080x1920/30fps, transcribe them and build contact sheets -> work/analysis.json
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const MODEL = fileURLToPath(new URL('../models/ggml-small.bin', import.meta.url));
if (!process.argv[2] || !existsSync(process.argv[2])) {
  console.error('Usage: node scripts/prepare.mjs <projectDir>   (e.g. projects/demo)');
  process.exit(1);
}
process.chdir(process.argv[2]); // every relative path below is project-local
const SHEET_FRAMES = 8;
const run = (cmd, args) => execFileSync(cmd, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
const ffmpeg = (...args) => run('ffmpeg', ['-y', '-loglevel', 'error', ...args]);
const probe = (file, ...args) => run('ffprobe', ['-v', 'error', ...args, '-of', 'csv=p=0', file]).trim();

rmSync('public/clips', { recursive: true, force: true });
for (const dir of ['public/clips', 'work/audio', 'work/sheets']) mkdirSync(dir, { recursive: true });

const sources = readdirSync('inbox')
  .filter((f) => /\.(mp4|mov|m4v|webm)$/i.test(f))
  .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
if (!sources.length) {
  console.error('No clips in inbox/ (mp4, mov, m4v, webm).');
  process.exit(1);
}

const hasDrawtext = /\bdrawtext\b/.test(run('ffmpeg', ['-hide_banner', '-filters']));
const hasModel = existsSync(MODEL);
if (!hasModel) console.warn(`! models/ggml-small.bin not found: transcripts will be empty.`);

function transcribe(id, file) {
  const base = `work/audio/${id}`;
  try {
    ffmpeg('-i', file, '-vn', '-ac', '1', '-ar', '16000', `${base}.wav`);
    run('whisper-cli', ['-m', MODEL, '-l', 'es', '-f', `${base}.wav`, '-oj', '-of', base]);
    return JSON.parse(readFileSync(`${base}.json`, 'utf8')).transcription
      .map((t) => ({ from: t.offsets.from / 1000, to: t.offsets.to / 1000, text: t.text.trim() }))
      .filter((t) => t.text);
  } catch (err) {
    console.warn(`! whisper failed on ${id} (${String(err.stderr || err.message).trim().split('\n').pop()}): empty transcript.`);
    return [];
  }
}

function contactSheet(id, file, duration) {
  const times = Array.from({ length: SHEET_FRAMES }, (_, k) => +(((k + 0.5) * duration) / SHEET_FRAMES).toFixed(2));
  times.forEach((t, k) => {
    const stamp = hasDrawtext ? `,drawtext=text='${t}s':x=8:y=8:fontsize=28:fontcolor=white:box=1:boxcolor=black@0.6` : '';
    ffmpeg('-ss', String(t), '-i', file, '-frames:v', '1', '-vf', `scale=270:-2${stamp}`, `work/sheets/${id}_${k}.jpg`);
  });
  ffmpeg('-i', `work/sheets/${id}_%d.jpg`, '-vf', 'tile=4x2', '-frames:v', '1', `work/sheets/${id}.jpg`);
  times.forEach((_, k) => rmSync(`work/sheets/${id}_${k}.jpg`));
  return times;
}

const clips = sources.map((name, i) => {
  const id = String(i + 1).padStart(2, '0');
  const src = `inbox/${name}`;
  const out = `public/clips/${id}.mp4`;
  const hasAudio = probe(src, '-select_streams', 'a', '-show_entries', 'stream=index') !== '';
  const silent = hasAudio ? [] : ['-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=stereo', '-map', '0:v:0', '-map', '1:a', '-shortest'];
  ffmpeg('-i', src, ...silent,
    '-vf', 'scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,setsar=1,fps=30',
    '-c:v', 'libx264', '-crf', '20', '-preset', 'veryfast', '-pix_fmt', 'yuv420p',
    '-c:a', 'aac', '-ar', '48000', '-ac', '2', out);
  const duration = +Number(probe(out, '-show_entries', 'format=duration')).toFixed(2);
  const transcript = hasAudio && hasModel ? transcribe(id, out) : [];
  const sheetTimes = contactSheet(id, out, duration);
  console.log(`${id}  ${name}  ${duration}s  audio:${hasAudio ? 'yes' : 'no'}  transcript:${transcript.length} lines`);
  return { id, source: name, file: `clips/${id}.mp4`, duration, hasAudio, transcript, sheet: `work/sheets/${id}.jpg`, sheetTimes };
});

writeFileSync('work/analysis.json', JSON.stringify({ generatedAt: new Date().toISOString(), clips }, null, 2));
console.log(`\n${clips.length} clips -> work/analysis.json${hasDrawtext ? '' : ' (no drawtext: sheet frame times are in sheetTimes)'}`);
