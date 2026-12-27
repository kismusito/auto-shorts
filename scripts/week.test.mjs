import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { buildWeek } from './week.mjs';

const json = (file) => JSON.parse(readFileSync(file, 'utf8'));

function day(root, name, episode, clips, scores) {
  const dir = join(root, name);
  for (const d of ['work/sheets', 'public/clips']) mkdirSync(join(dir, d), { recursive: true });
  const list = clips.map(([id, recordedAt, extra]) => {
    writeFileSync(join(dir, `public/clips/${id}.mp4`), `${name}-${id}`);
    writeFileSync(join(dir, `work/sheets/${id}.jpg`), 'jpg');
    return { id, recordedAt, file: `clips/${id}.mp4`, sheet: `work/sheets/${id}.jpg`, ...extra };
  });
  writeFileSync(join(dir, 'work/analysis.json'), JSON.stringify({ clips: list }));
  writeFileSync(join(dir, 'work/project.json'), JSON.stringify({ name, format: 'daily', episode }));
  if (scores) writeFileSync(join(dir, 'work/scores.json'), JSON.stringify({ clips: scores }));
  return dir;
}

test('a week is a normal project made of every day clip, discards included, in capture order', (t) => {
  const root = mkdtempSync(join(tmpdir(), 'week-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const b = day(root, 'dia-2', 2, [['01', '2026-12-22T08:00:00-0500', { duplicateOf: ['02'] }], ['02', null]]);
  const a = day(root, 'dia-1', 1, [['01', '2026-12-21T09:00:00-0500']], [{ id: '01', bucket: 'discard' }]);
  const before = readFileSync(join(a, 'work/analysis.json'), 'utf8');
  const out = join(root, 'week-2026-52');

  buildWeek(out, [b, a]);
  buildWeek(out, [b, a]); // running it again is fine

  const { clips } = json(join(out, 'work/analysis.json'));
  assert.deepEqual(clips.map((c) => [c.id, c.file, c.sheet, c.bucket]), [
    ['dia-1-01', 'clips/dia-1-01.mp4', 'work/sheets/dia-1-01.jpg', 'discard'],
    ['dia-2-01', 'clips/dia-2-01.mp4', 'work/sheets/dia-2-01.jpg', undefined],
    ['dia-2-02', 'clips/dia-2-02.mp4', 'work/sheets/dia-2-02.jpg', undefined],
  ]);
  assert.deepEqual(clips[1].duplicateOf, ['dia-2-02']);
  assert.equal(readFileSync(join(out, 'public/clips/dia-1-01.mp4'), 'utf8'), 'dia-1-01');
  assert.equal(statSync(join(out, 'public/clips/dia-1-01.mp4')).ino, statSync(join(a, 'public/clips/01.mp4')).ino);
  assert.ok(existsSync(join(out, 'work/sheets/dia-1-01.jpg')));
  assert.deepEqual(json(join(out, 'work/project.json')), { name: 'week-2026-52', format: 'weekly', episode: 2 });
  assert.equal(readFileSync(join(a, 'work/analysis.json'), 'utf8'), before);

  assert.throws(() => buildWeek(a, [b]), /not a weekly project/); // never write over a day
  const fresh = join(root, 'dia-3');
  mkdirSync(join(fresh, 'inbox'), { recursive: true }); // a day that was not prepared yet
  assert.throws(() => buildWeek(fresh, [b]), /not a weekly project/);

  const c = day(root, 'dia-4', 4, [['01', null], ['02', null]], [{ id: '01', gate: 'privacy', bucket: 'discard' }]);
  buildWeek(join(root, 'private-week'), [c]);
  assert.deepEqual(json(join(root, 'private-week/work/analysis.json')).clips.map((x) => x.id), ['dia-4-02']);
  assert.equal(readFileSync(join(a, 'work/analysis.json'), 'utf8'), before);
  assert.throws(() => buildWeek(join(root, 'other'), [join(root, 'missing')]), /analysis\.json/);
  assert.equal(existsSync(join(root, 'other')), false);
});
