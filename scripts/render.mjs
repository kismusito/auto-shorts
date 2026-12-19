// Render a project's work/plan.json with Remotion -> <projectDir>/out/short.mp4
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

if (!process.argv[2] || !existsSync(process.argv[2])) {
  console.error('Usage: node scripts/render.mjs <projectDir>   (e.g. projects/demo)');
  process.exit(1);
}
const dir = resolve(process.argv[2]);
const { status } = spawnSync(
  'npx',
  ['remotion', 'render', 'src/index.ts', 'Short', `${dir}/out/short.mp4`, `--props=${dir}/work/plan.json`, `--public-dir=${dir}/public`],
  { cwd: fileURLToPath(new URL('..', import.meta.url)), stdio: 'inherit' },
);
process.exit(status ?? 1);
