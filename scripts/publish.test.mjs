import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('./publish.mjs', import.meta.url));
const post = (name) => ({ title: `${name} · día 4`, description: 'fui aunque no quería', hashtags: ['gym', '#constancia'] });
const good = { tiktok: post('tt'), instagram: post('ig'), youtube: post('yt'), coverSeconds: 99 };

function run(t, publish) {
  const dir = mkdtempSync(join(tmpdir(), 'publish-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  mkdirSync(join(dir, 'work'));
  mkdirSync(join(dir, 'out'));
  if (publish !== undefined) writeFileSync(join(dir, 'work/publish.json'), typeof publish === 'string' ? publish : JSON.stringify(publish));
  return { dir, go: () => spawnSync(process.execPath, [script, dir], { encoding: 'utf8' }) };
}

test('writes a copy-paste block per platform, no cover without a video', (t) => {
  const { dir, go } = run(t, good);
  const { status, stderr } = go();
  assert.equal(status, 0, stderr);
  const txt = readFileSync(join(dir, 'out/publish.txt'), 'utf8');
  for (const s of ['TIKTOK', 'INSTAGRAM REELS', 'YOUTUBE SHORTS', 'yt · día 4', 'fui aunque no quería', '#gym #constancia']) assert.ok(txt.includes(s), s);
  assert.equal(existsSync(join(dir, 'out/cover.jpg')), false);
});

test('cover is taken from the video, coverSeconds clamped to its duration', (t) => {
  const { dir, go } = run(t, good);
  const made = spawnSync('ffmpeg', ['-loglevel', 'error', '-f', 'lavfi', '-i', 'testsrc=size=108x192:rate=30:duration=1', '-pix_fmt', 'yuv420p', join(dir, 'out/short.mp4')]);
  assert.equal(made.status, 0);
  const { status, stderr } = go();
  assert.equal(status, 0, stderr);
  assert.ok(existsSync(join(dir, 'out/cover.jpg')));
});

test('bad input fails with a clear message and writes nothing', (t) => {
  for (const [publish, message] of [
    [undefined, /work\/publish\.json/],
    ['{nope', /not valid JSON/],
    [{ ...good, youtube: undefined }, /youtube/],
    [{ ...good, tiktok: { ...post('tt'), title: ' ' } }, /tiktok\.title/],
    [{ ...good, instagram: { ...post('ig'), hashtags: ['a', 'b', 'c', 'd', 'e', 'f'] } }, /instagram\.hashtags/],
    [{ ...good, instagram: { ...post('ig'), hashtags: ['dos palabras'] } }, /instagram\.hashtags/],
    [{ ...good, coverSeconds: -1 }, /coverSeconds/],
  ]) {
    const { dir, go } = run(t, publish);
    const { status, stderr } = go();
    assert.equal(status, 1);
    assert.match(stderr, message);
    assert.doesNotMatch(stderr, /\n\s+at /);
    assert.equal(existsSync(join(dir, 'out/publish.txt')), false);
  }
});
