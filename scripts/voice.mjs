// ElevenLabs TTS for a project's plan.narration -> public/voice.mp3 + word timings in work/plan.json
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = (file) => fileURLToPath(new URL(`../${file}`, import.meta.url));
if (!process.argv[2] || !existsSync(process.argv[2])) {
  console.error('Usage: node scripts/voice.mjs <projectDir>   (e.g. projects/demo)');
  process.exit(1);
}
process.chdir(process.argv[2]); // every relative path below is project-local

if (existsSync(root('.env'))) {
  for (const line of readFileSync(root('.env'), 'utf8').split('\n')) {
    const m = line.match(/^\s*([\w.]+)\s*=\s*(.*?)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2');
  }
}
const key = process.env.ELEVENLABS_API_KEY;
if (!key) {
  console.error('ELEVENLABS_API_KEY is missing. Copy .env.example to .env and set your ElevenLabs key.');
  process.exit(1);
}

const plan = JSON.parse(readFileSync('work/plan.json', 'utf8'));
const styles = JSON.parse(readFileSync(root('styles.json'), 'utf8'));
const style = styles[plan.style] ?? styles.vlog;
if (!plan.narration?.trim()) {
  console.error('work/plan.json has no "narration" text.');
  process.exit(1);
}

const res = await fetch(
  `https://api.elevenlabs.io/v1/text-to-speech/${style.voiceId}/with-timestamps?output_format=mp3_44100_128`,
  {
    method: 'POST',
    headers: { 'xi-api-key': key, 'content-type': 'application/json' },
    body: JSON.stringify({ text: plan.narration, model_id: 'eleven_multilingual_v2', voice_settings: style.voiceSettings }),
  },
);
if (!res.ok) {
  console.error(`ElevenLabs error ${res.status}: ${await res.text()}`);
  process.exit(1);
}
const { audio_base64, alignment } = await res.json();
mkdirSync('public', { recursive: true });
writeFileSync('public/voice.mp3', Buffer.from(audio_base64, 'base64'));

const { characters, character_start_times_seconds: starts, character_end_times_seconds: ends } = alignment;
const words = [];
let cur = null;
characters.forEach((ch, i) => {
  if (/\s/.test(ch)) {
    cur = null;
  } else if (cur) {
    cur.text += ch;
    cur.end = ends[i];
  } else {
    cur = { text: ch, start: starts[i], end: ends[i] };
    words.push(cur);
  }
});
const duration = ends.at(-1) ?? 0;

plan.voice = { file: 'voice.mp3', duration, words };
writeFileSync('work/plan.json', JSON.stringify(plan, null, 2));

const videoLength = plan.segments.reduce((s, seg) => s + (seg.to - seg.from), 0);
console.log(`voice.mp3: ${duration.toFixed(2)}s, ${words.length} words (voice ${style.voiceId}, style ${plan.style})`);
if (duration > videoLength) {
  console.warn(`! Narration (${duration.toFixed(2)}s) is longer than the segments (${videoLength.toFixed(2)}s): the last clip will freeze.`);
}
