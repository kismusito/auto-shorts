import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { outOfOrder, score } from './score.mjs';

const clip = (id, over = {}) => ({ id, file: `clips/${id}.mp4`, shake: 1, frames: [{ brightness: 120 }], duplicateOf: [], transcript: [], recordedAt: null, ...over });
const scout = (id, over = {}) => ({ id, block: 'mañana', what: 'x', moments: [{ from: 1, to: 2 }], phoneClose: false, nupi: null, ...over });
const sub = (id, n, over = {}) => ({ id, visual: n, action: n, story: n, emotion: n, craft: n, novelty: n, open_question: n, payoffClip: null, privacy: null, ...over });
const by = (r) => Object.fromEntries(r.clips.map((c) => [c.id, c]));

test('weights and gates', () => {
  const analysis = [clip('01'), clip('02', { shake: 7 }), clip('03', { frames: [{ brightness: 20 }] }), clip('04', { duplicateOf: ['01'] }),
    clip('05'), clip('06', { shake: 9, transcript: [{ from: 0, to: 20, text: 'a' }] })];
  const ids = analysis.map((c) => c.id);
  const subs = [sub('01', 4, { visual: 5 }), sub('02', 5), sub('03', 2), sub('04', 3), sub('05', 5, { privacy: 'cuenta bancaria legible' }), sub('06', 1)];
  const c = by(score(ids.map((i) => scout(i)), analysis, subs));
  assert.equal(c['01'].score, 85);
  assert.equal(c['01'].bucket, 'short');
  assert.deepEqual([c['02'].gate, c['02'].bucket], ['shake', 'weekly']);
  assert.deepEqual([c['03'].gate, c['03'].bucket], ['dark', 'weekly']); // score 40
  assert.deepEqual([c['04'].gate, c['04'].bucket], ['duplicate', 'discard']);
  assert.deepEqual([c['05'].gate, c['05'].bucket], ['privacy', 'discard']);
  assert.deepEqual([c['06'].gate, c['06'].bucket], ['shake', 'weekly']); // long speech
  assert.ok(Object.values(c).every((x) => x.reason));
});

test('short keeps at most 40, one per block; weak extras are not short', () => {
  const ids = Array.from({ length: 50 }, (_, i) => String(i + 1).padStart(2, '0'));
  const scouts = ids.map((i) => scout(i, i === '50' ? { block: 'noche' } : {}));
  const c = by(score(scouts, ids.map((i) => clip(i)), ids.map((i) => sub(i, i === '50' ? 0 : 3))));
  assert.equal(Object.values(c).filter((x) => x.bucket === 'short').length, 40);
  assert.equal(c['50'].bucket, 'short');
  const weak = score(ids.map((i) => scout(i)), ids.map((i) => clip(i)), ids.map((i) => sub(i, 1)));
  assert.equal(weak.clips.filter((x) => x.bucket === 'short').length, 20);
  assert.equal(weak.clips.filter((x) => x.bucket === 'discard').length, 30);
});

test('hook: ranked apart, never Nupi, paid off by a later clip', () => {
  const ids = ['01', '02', '03', '04'];
  const subs = [sub('01', 5), sub('02', 4), sub('03', 3, { payoffClip: '04' }), sub('04', 2, { payoffClip: '01' })];
  const r = score(ids.map((i) => scout(i, i === '01' ? { phoneClose: true } : {})), ids.map((i) => clip(i)), subs);
  assert.deepEqual(r.hookRanking.map((h) => h.id), ['02', '03', '04']);
  assert.deepEqual(r.hook, { id: '03', from: 1, to: 2, payoffClip: '04', alternates: ['02', '04'] });
});

test('bad model output is refused', () => {
  assert.throws(() => score([scout('01')], [clip('01')], []), /01/);
  assert.throws(() => score([scout('01')], [clip('01')], [sub('01', 6)]), /01.*visual/);
  assert.throws(() => score([], [clip('01')], [sub('01', 3)]), /scout/);
});

test('chronology ignores cold open and payoff; id order when no time', () => {
  const plan = (ids) => ({ segments: ids.map((i) => ({ clip: `clips/${i}.mp4` })) });
  const analysis = ['01', '02', '03', '09'].map((i) => clip(i));
  assert.deepEqual(outOfOrder(plan(['09', '01', '02', '03', '01']), analysis), []);
  assert.deepEqual(outOfOrder(plan(['09', '01', '03', '02', '09']), analysis).map((s) => [s.index, s.id, s.after]), [[3, '02', '03']]);
  const timed = [clip('01', { recordedAt: '2026-01-01T10:00:00Z' }), clip('02', { recordedAt: '2026-01-01T09:00:00Z' }), clip('03')];
  assert.deepEqual(outOfOrder(plan(['03', '01', '02', '03']), timed).map((s) => s.id), ['02']);
});

test('CLI writes scores.json, deletes nothing, checks order', () => {
  const dir = mkdtempSync(join(tmpdir(), 'score-'));
  try {
    mkdirSync(join(dir, 'work'));
    const put = (name, data) => writeFileSync(join(dir, 'work', name), JSON.stringify(data));
    put('scout.json', [scout('01')]);
    put('analysis.json', { clips: [clip('01')] });
    put('subscores.json', [sub('01', 3)]);
    put('plan.json', { segments: [{ clip: 'clips/01.mp4' }] });
    const cli = fileURLToPath(new URL('./score.mjs', import.meta.url));
    execFileSync(process.execPath, [cli, dir]);
    assert.equal(JSON.parse(readFileSync(join(dir, 'work/scores.json'), 'utf8')).clips[0].score, 60);
    for (const f of ['scout.json', 'analysis.json', 'subscores.json']) assert.ok(existsSync(join(dir, 'work', f)));
    assert.deepEqual(JSON.parse(execFileSync(process.execPath, [cli, dir, '--check-order'])), { outOfOrder: [] });
    assert.equal(spawnSync(process.execPath, [cli]).status, 1);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
