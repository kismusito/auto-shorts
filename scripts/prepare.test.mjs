// End to end over tiny generated clips: framing of 3:4 portrait sources, capture-time numbering, local recordedAt.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('prepare.mjs', import.meta.url));

test('import keeps 3:4 whole and numbers clips by capture time', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'prepare-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  mkdirSync(join(dir, 'inbox'));
  const make = (name, size, tags = {}) => execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'lavfi', '-i', `testsrc2=s=${size}:d=1:r=30`,
    '-pix_fmt', 'yuv420p', '-movflags', 'use_metadata_tags',
    ...Object.entries(tags).flatMap(([k, v]) => ['-metadata', `${k}=${v}`]), join(dir, 'inbox', name)]);
  // a.mov: 12:00 local (-05:00) = 17:00Z, after b.mp4's 16:00Z although its wall clock and name come first
  make('a.mov', '360x480', { creation_time: '2026-12-17T17:00:00Z', 'com.apple.quicktime.creationdate': '2026-12-17T12:00:00-0500' });
  make('b.mp4', '640x360', { creation_time: '2026-12-17T16:00:00Z' });
  make('c.mp4', '360x640'); // no time: after the timed ones
  make('d.mp4', '360x640');

  const prepare = () => execFileSync('node', [script, dir], { encoding: 'utf8' });
  const clips = () => JSON.parse(readFileSync(join(dir, 'work/analysis.json'), 'utf8')).clips;
  prepare();
  assert.deepEqual(clips().map((c) => [c.id, c.source, c.width, c.height]), [
    ['01', 'b.mp4', 1920, 1080],
    ['02', 'a.mov', 1080, 1440],
    ['03', 'c.mp4', 1080, 1920],
    ['04', 'd.mp4', 1080, 1920],
  ]);
  assert.equal(clips()[1].recordedAt, '2026-12-17T12:00:00-0500');
  assert.match(prepare(), /4 cached/);

  // Once a plan points at the ids, a clip captured earlier must not renumber them
  writeFileSync(join(dir, 'work/plan.json'), '{}');
  make('e.mp4', '360x640', { creation_time: '2026-12-17T08:00:00Z' });
  prepare();
  assert.deepEqual(clips().map((c) => [c.id, c.source]), [['05', 'e.mp4'], ['01', 'b.mp4'], ['02', 'a.mov'], ['03', 'c.mp4'], ['04', 'd.mp4']]);

  // An id is never handed to another clip: not after its source is removed, nor after a clip fails once
  rmSync(join(dir, 'inbox/e.mp4'));
  prepare();
  make('f.mp4', '360x640');
  writeFileSync(join(dir, 'inbox/a.mov'), '');
  prepare();
  make('a.mov', '360x480', { 'com.apple.quicktime.creationdate': '2026-12-17T12:00:00-0500' });
  prepare();
  assert.deepEqual(Object.fromEntries(clips().map((c) => [c.source, c.id])), { 'b.mp4': '01', 'a.mov': '02', 'c.mp4': '03', 'd.mp4': '04', 'f.mp4': '06' });
});
