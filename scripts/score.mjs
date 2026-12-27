// Gates and weights for the hook-scorer's subscores -> work/scores.json. With --check-order, lists plan segments
// out of capture order. Only labels clips: nothing is ever deleted.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

// Rubric: docs/research/02-hook-assembly-reframe.md section 3. A starting guess, recalibrate from analytics.
const WEIGHTS = { visual: 25, action: 20, story: 20, emotion: 15, craft: 10, novelty: 10 };
const WEEKLY_SCORE = 40;
const SPEECH_SECONDS = 15; // shortcut: "useful long speech" is just this much transcript; have the model flag it if noise gets in

function gateOf(clip, sub) {
  if (sub.privacy) return ['privacy', sub.privacy];
  if (clip.shake > 6) return ['shake', `shake ${clip.shake} > 6`];
  const light = clip.frames?.length ? clip.frames.reduce((s, f) => s + f.brightness, 0) / clip.frames.length : null;
  if (light !== null && light < 40) return ['dark', `brightness ${Math.round(light)} < 40`];
  return null;
}

export function score(scouts, clips, subs) {
  const scoutById = new Map(scouts.map((s) => [s.id, s]));
  const subById = new Map(subs.map((s) => [s.id, s]));
  const rows = clips.map((clip) => {
    const { id } = clip;
    const scout = scoutById.get(id);
    const sub = subById.get(id);
    if (!scout) throw new Error(`clip ${id}: missing in work/scout.json`);
    if (!sub) throw new Error(`clip ${id}: missing in work/subscores.json`);
    for (const key of [...Object.keys(WEIGHTS), 'open_question']) {
      if (!(typeof sub[key] === 'number' && sub[key] >= 0 && sub[key] <= 5)) throw new Error(`clip ${id}: ${key} must be a number 0-5`);
    }
    const total = Math.round(Object.entries(WEIGHTS).reduce((s, [k, w]) => s + (w * sub[k]) / 5, 0));
    const [gate, why] = gateOf(clip, sub) ?? [null, null];
    return { clip, scout, sub, gate, why, total, bucket: null, reason: null };
  });

  // Best first; a duplicate of an already kept clip is gated, so the best of each group survives
  const ranked = [...rows].sort((a, b) => b.total - a.total || a.clip.id.localeCompare(b.clip.id));
  const kept = [];
  for (const r of ranked) {
    if (r.gate) continue;
    const twin = kept.find((k) => r.clip.duplicateOf?.includes(k.clip.id) || k.clip.duplicateOf?.includes(r.clip.id));
    if (twin) [r.gate, r.why] = ['duplicate', `repeats ${twin.clip.id}`];
    else kept.push(r);
  }

  // Short: the best of each time block, then by score up to 20, and up to 40 only while it is worth it
  const pick = (r, reason) => Object.assign(r, { bucket: 'short', reason });
  const blocks = new Set();
  let short = 0;
  for (const r of kept) {
    if (blocks.has(r.scout.block) || short >= 40) continue;
    blocks.add(r.scout.block);
    pick(r, `best of ${r.scout.block} (${r.total})`);
    short++;
  }
  for (const r of kept) {
    if (r.bucket || short >= 40 || (short >= 20 && r.total < WEEKLY_SCORE)) continue;
    pick(r, `top score (${r.total})`);
    short++;
  }
  for (const r of rows) {
    if (r.bucket) continue;
    const speech = (r.clip.transcript ?? []).reduce((s, t) => s + t.to - t.from, 0);
    const useful = r.total >= WEEKLY_SCORE ? `score ${r.total}` : speech >= SPEECH_SECONDS ? `${Math.round(speech)} s of speech` : null;
    const weekly = useful && r.gate !== 'privacy' && r.gate !== 'duplicate';
    r.bucket = weekly ? 'weekly' : 'discard';
    r.reason = [r.why ?? (weekly ? 'not in the short' : `score ${r.total}, not enough`), weekly ? useful : null].filter(Boolean).join('; ');
  }

  // Hook: ranked apart, never a Nupi (or unidentified) phone screen, paid off by a later clip of the short
  const hooks = rows.filter((r) => r.bucket === 'short' && !r.scout.nupi && !r.scout.phoneClose)
    .map((r) => ({ r, hookScore: Math.round((0.4 * r.sub.visual + 0.3 * r.sub.action + 0.3 * r.sub.open_question) * 100) / 100 }))
    .sort((a, b) => b.hookScore - a.hookScore || a.r.clip.id.localeCompare(b.r.clip.id));
  const order = rows.map((r) => r.clip.id);
  const paid = ({ r }) => order.indexOf(r.sub.payoffClip) > order.indexOf(r.clip.id)
    && rows[order.indexOf(r.sub.payoffClip)].bucket === 'short';
  const best = hooks.find(paid) ?? hooks[0];
  const moment = best?.r.scout.moments?.[0];

  return {
    clips: rows.map(({ clip, scout, sub, gate, total, bucket, reason }) => ({
      id: clip.id, block: scout.block, type: scout.type, what: scout.what, meaning: scout.meaning,
      sub: Object.fromEntries([...Object.keys(WEIGHTS), 'open_question'].map((k) => [k, sub[k]])),
      score: total, moments: scout.moments ?? [], bucket, reason, gate,
    })),
    hook: best ? {
      id: best.r.clip.id, from: moment?.from ?? null, to: moment?.to ?? null,
      payoffClip: paid(best) ? best.r.sub.payoffClip : null, // null: no hook has a payoff, say so
      alternates: hooks.filter((h) => h !== best).slice(0, 2).map((h) => h.r.clip.id),
    } : null,
    hookRanking: hooks.map((h) => ({ id: h.r.clip.id, hookScore: h.hookScore })),
  };
}

// The first segment (cold open) and the last (payoff) may sit anywhere
export function outOfOrder(plan, clips) {
  const byFile = new Map(clips.map((c) => [c.file, c]));
  const before = (a, b) => (a.recordedAt && b.recordedAt
    ? Date.parse(a.recordedAt) < Date.parse(b.recordedAt)
    : a.id.localeCompare(b.id, undefined, { numeric: true }) < 0);
  const late = [];
  let latest;
  plan.segments.forEach((segment, index) => {
    if (index === 0 || index === plan.segments.length - 1) return;
    const clip = byFile.get(segment.clip);
    if (!clip) throw new Error(`segment ${index}: ${segment.clip} is not in work/analysis.json`);
    if (latest && before(clip, latest)) late.push({ index, clip: segment.clip, id: clip.id, after: latest.id });
    else latest = clip;
  });
  return late;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2);
  const dir = args.find((a) => !a.startsWith('--'));
  try {
    if (!dir) throw new Error('Usage: node scripts/score.mjs <projectDir> [--check-order]');
    const read = (name) => JSON.parse(readFileSync(join(dir, 'work', name), 'utf8'));
    const { clips } = read('analysis.json');
    if (args.includes('--check-order')) {
      console.log(JSON.stringify({ outOfOrder: outOfOrder(read('plan.json'), clips) }));
    } else {
      const result = score(read('scout.json'), clips, read('subscores.json'));
      writeFileSync(join(dir, 'work', 'scores.json'), JSON.stringify(result, null, 2));
      const count = (b) => result.clips.filter((c) => c.bucket === b).length;
      console.log(`short ${count('short')}, weekly ${count('weekly')}, discard ${count('discard')}, hook ${result.hook?.id ?? 'none'} -> work/scores.json`);
    }
  } catch (err) {
    console.error(err.message);
    process.exit(1);
  }
}
