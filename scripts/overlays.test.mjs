import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import styles from '../styles.json' with { type: 'json' };
import { canvas, cropPosition, layout, panX } from '../src/plan.ts';

test('only a weekly plan is horizontal', () => {
  assert.deepEqual(canvas(undefined), { width: 1080, height: 1920 });
  assert.deepEqual(canvas('explainer'), { width: 1080, height: 1920 });
  assert.deepEqual(canvas('weekly'), { width: 1920, height: 1080 });
});

test('text layout follows the canvas; shorts are unchanged', () => {
  assert.deepEqual(layout(1080, 1920, 0.61), { safe: { left: 60, top: 250, width: 900, bottom: 1500 }, hookTop: 520, captionTop: 0.61 * 1920 });
  const wide = layout(1920, 1080, 0.61);
  assert.ok(wide.captionTop > 0.75 * 1080 && wide.captionTop < wide.safe.bottom);
  assert.ok(wide.hookTop < 540 && wide.safe.left + wide.safe.width <= 1920);
});

test('crop centres follow the canvas on both axes', () => {
  assert.equal(cropPosition(0.3), 'clamp(100%, calc(30.00% + 216.00px), 0%) 50%');
  assert.equal(cropPosition(0.3, 0.2, 1920, 1080), 'clamp(100%, calc(30.00% + 384.00px), 0%) clamp(100%, calc(20.00% + 324.00px), 0%)');
});

test('panTo moves the crop centre from cropX over the shot', () => {
  assert.equal(panX({ cropX: 0.2 }, 0.7), 0.2);
  assert.equal(panX({ cropX: 0.2, panTo: 0.8 }, 0), 0.2);
  assert.ok(Math.abs(panX({ cropX: 0.2, panTo: 0.8 }, 0.5) - 0.5) < 1e-9);
  assert.equal(panX({ panTo: 1 }, 1), 1);
});

test('aesthetic captions sit above the platform buttons', () => assert.equal(styles.aesthetic.captionY, 0.61));

test('the retention meter skips a weekly plan instead of applying the short limits', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'weekly-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  mkdirSync(join(dir, 'work'));
  writeFileSync(join(dir, 'work/plan.json'), JSON.stringify({ format: 'weekly', style: 'aesthetic', segments: [{ clip: 'clips/a.mp4', from: 0, to: 300 }], texts: [] }));
  const run = spawnSync(process.execPath, [fileURLToPath(new URL('retention.mjs', import.meta.url)), dir], { encoding: 'utf8' });
  assert.equal(run.status, 0, run.stderr);
  assert.match(run.stdout, /weekly.*skipped/);
  assert.equal(existsSync(join(dir, 'work/retention.json')), false);
});
