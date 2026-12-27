// Narrator for a project's plan.narration -> public/voice.mp3 + word timings in work/plan.json.
// Then the cuts of a daily plan snap to the narration; `--snap-only` does just that with the voice already in the plan.
// ElevenLabs when ELEVENLABS_API_KEY is set; otherwise a draft voice with macOS `say` (timings from whisper).
// Explainer: no synthesis; the user's own speech gives the captions, and pauses become jump cuts.
// Only for legacy narrated plans: a silent daily plan (texts, no narration) has no voice, and --snap-only snaps it to its cards.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { isSilent } from '../src/plan.ts';
import { whisperWords } from './prepare.mjs';
import { cutDaily, cutSpeech, snapCuts } from './snap.mjs';

const root = (file) => fileURLToPath(new URL(`../${file}`, import.meta.url));
if (!process.argv[2] || !existsSync(process.argv[2])) {
  console.error('Usage: node scripts/voice.mjs <projectDir> [--snap-only]   (e.g. projects/demo)');
  process.exit(1);
}
process.chdir(process.argv[2]); // every relative path below is project-local
const plan = JSON.parse(readFileSync('work/plan.json', 'utf8'));
const silent = isSilent(plan);
const snapOnly = process.argv.includes('--snap-only');
if (silent && !snapOnly) {
  console.log('Silent plan (the user\'s own words on screen, no narrator): no voice to make.');
  process.exit(0);
}

if (plan.format === 'explainer') {
  if (!existsSync('work/analysis.json')) {
    console.error('work/analysis.json is missing: run prepare.mjs first.');
    process.exit(1);
  }
  const before = plan.segments.length;
  plan.segments = cutSpeech(plan, JSON.parse(readFileSync('work/analysis.json', 'utf8')).clips);
  const spoken = plan.segments.reduce((n, s) => n + (s.words?.length ?? 0), 0);
  if (!spoken) {
    console.error('No speech was transcribed inside these segments: check the ranges, or use the daily format.');
    process.exit(1);
  }
  writeFileSync('work/plan.json', JSON.stringify(plan, null, 2));
  console.log(`Explainer: ${before} segments -> ${plan.segments.length} shots, ${spoken} caption words from the user's own voice.`);
  process.exit(0);
}

function snapAndSave() {
  const clips = existsSync('work/analysis.json') ? JSON.parse(readFileSync('work/analysis.json', 'utf8')).clips : [];
  plan.segments = cutDaily(plan, clips);
  const before = plan.segments;
  plan.segments = snapCuts(plan, Object.fromEntries(clips.map((c) => [c.file, c.duration])));
  writeFileSync('work/plan.json', JSON.stringify(plan, null, 2));
  console.log(`${plan.segments.filter((s, i) => s.to !== before[i].to).length} of ${before.length} shots adjusted to the ${silent ? 'text cards' : 'narration'}.`);
}

if (snapOnly) {
  if (!silent && !plan.voice?.words?.length) {
    console.error('work/plan.json has no voice timings yet: run voice.mjs without --snap-only first.');
    process.exit(1);
  }
  snapAndSave();
  process.exit(0);
}

if (existsSync(root('.env'))) {
  for (const line of readFileSync(root('.env'), 'utf8').split('\n')) {
    const m = line.match(/^\s*([\w.]+)\s*=\s*(.*?)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2');
  }
}
const key = process.env.ELEVENLABS_API_KEY;
const styles = JSON.parse(readFileSync(root('styles.json'), 'utf8'));
const style = styles[plan.style] ?? Object.values(styles)[0];
const narration = plan.narration?.trim();
if (!narration) {
  console.error('work/plan.json has no "narration" text.');
  process.exit(1);
}
mkdirSync('public', { recursive: true });
const run = (cmd, args) => execFileSync(cmd, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
const mediaSeconds = (file) => Number(run('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file]));

async function elevenLabs() {
  const res = await fetch(
    `https://api.elevenlabs.io/v1/text-to-speech/${style.voiceId}/with-timestamps?output_format=mp3_44100_128`,
    {
      method: 'POST',
      headers: { 'xi-api-key': key, 'content-type': 'application/json' },
      body: JSON.stringify({ text: narration, model_id: 'eleven_multilingual_v2', voice_settings: style.voiceSettings }),
    },
  );
  if (!res.ok) {
    console.error(`ElevenLabs error ${res.status}: ${await res.text()}`);
    process.exit(1);
  }
  const { audio_base64, alignment } = await res.json();
  if (!audio_base64 || !alignment?.characters) {
    console.error('ElevenLabs returned no audio or alignment.');
    process.exit(1);
  }
  writeFileSync('public/voice.mp3', Buffer.from(audio_base64, 'base64'));
  const { characters, character_start_times_seconds: starts, character_end_times_seconds: ends } = alignment;
  const words = [];
  let cur = null;
  characters.forEach((ch, i) => {
    if (/\s/.test(ch)) cur = null;
    else if (cur) Object.assign(cur, { text: cur.text + ch, end: ends[i] });
    else words.push((cur = { text: ch, start: starts[i], end: ends[i] }));
  });
  return { file: 'voice.mp3', duration: ends.at(-1) ?? 0, words };
}

async function draft() {
  let voices;
  try {
    voices = run('say', ['-v', '?']).split('\n').map((l) => l.match(/^(.+?)\s+(es_\w+)\s+#/)).filter(Boolean);
  } catch {}
  const pick = voices?.find((v) => v[1].startsWith('Paulina')) ?? voices?.find((v) => v[2] === 'es_MX') ?? voices?.[0];
  if (!pick) {
    console.error('ELEVENLABS_API_KEY is missing. Copy .env.example to .env and set your ElevenLabs key.');
    process.exit(1);
  }
  const texts = narration.split(/\s+/);
  const speak = (rate) => {
    run('say', ['-v', pick[1], '-r', String(Math.round(rate)), '-o', 'work/voice-draft.aiff', narration]);
    return mediaSeconds('work/voice-draft.aiff');
  };
  // `say -r` is nominal: measure the real pace once and rescale toward 2.8 words/s
  let rate = 175;
  let duration = speak(rate);
  const pace = texts.length / duration;
  if (pace < 2.6 || pace > 3.0) duration = speak((rate *= 2.8 / pace));
  run('ffmpeg', ['-y', '-loglevel', 'error', '-i', 'work/voice-draft.aiff', '-b:a', '128k', 'public/voice.mp3']);
  run('ffmpeg', ['-y', '-loglevel', 'error', '-i', 'work/voice-draft.aiff', '-ac', '1', '-ar', '16000', 'work/voice-draft.wav']);

  // Whisper only supplies timing; caption text always comes from the narration itself
  let heard = [];
  try { heard = await whisperWords('work/voice-draft.wav'); } catch {}
  if (!heard.length) heard = [{ start: 0, end: duration }];
  const at = (p) => {
    const w = heard[Math.min(Math.floor(p), heard.length - 1)];
    return p >= heard.length ? w.end : w.start + (p - Math.floor(p)) * (w.end - w.start);
  };
  const ratio = heard.length / texts.length; // 1 when whisper heard every word; otherwise spread proportionally
  const words = texts.map((text, i) => ({ text, start: +at(i * ratio).toFixed(3), end: +(ratio === 1 ? heard[i].end : at((i + 1) * ratio)).toFixed(3) }));
  for (const f of ['aiff', 'wav', 'json']) rmSync(`work/voice-draft.${f}`, { force: true });
  console.log(`! DRAFT VOICE: macOS say (${pick[1]} ${pick[2]}, rate ${Math.round(rate)}). Set ELEVENLABS_API_KEY in .env for the real narrator.`);
  return { file: 'voice.mp3', duration, words, draft: true };
}

plan.voice = key ? await elevenLabs() : await draft();
writeFileSync('work/plan.json', JSON.stringify(plan, null, 2)); // the paid voice is safe before anything else runs
snapAndSave();

const { duration, words } = plan.voice;
const videoLength = plan.segments.reduce((s, seg) => s + (seg.to - seg.from) / (seg.speed ?? 1), 0);
const spoken = (words.at(-1)?.end ?? duration) - (words[0]?.start ?? 0);
const pace = words.length / Math.max(0.1, spoken);
console.log(`voice.mp3: ${duration.toFixed(2)}s, ${words.length} words, ${pace.toFixed(2)} words/s (style ${plan.style})`);
if (pace < 2.6 || pace > 3.0) console.warn(`! Narration pace is ${pace.toFixed(2)} words/s; aim for 2.6-3.0.`);
const tail = videoLength - (words.at(-1)?.end ?? duration);
if (Math.abs(tail) > 0.7) {
  console.warn(`! Narration ends ${Math.abs(tail).toFixed(1)}s ${tail > 0 ? 'before' : 'after'} the video (${videoLength.toFixed(1)}s): ` +
    (tail > 0 ? 'add narration or trim segments.' : 'trim narration or add segments; the last clip will freeze.'));
}
