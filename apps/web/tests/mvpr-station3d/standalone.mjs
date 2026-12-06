import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { build, preview } from 'vite';

const [variant = 'after', port = '27541', base] = process.argv.slice(2);
const repo = fileURLToPath(new URL('../../../../', import.meta.url));
const root = resolve(repo, 'packages/station-3d/preview');
const outDir = resolve(repo, `artifacts/mvpr-station3d/standalone-${variant}`);
const command = (args) => execFileSync('git', args, { cwd: repo, encoding: 'utf8' }).trimEnd();
const historical = new Map();
if (base) {
  const changes = command(['diff', '--name-only', base, '--', 'packages/station-3d/src']);
  for (const path of changes.split('\n').filter(Boolean)) {
    historical.set(resolve(repo, path), command(['show', `${base}:${path}`]));
  }
}
const aliases = Object.fromEntries(
  ['umeda', 'kyoto', 'shinjuku'].map((hub) => [
    `@senkiro/data-stations/${hub}`,
    resolve(repo, 'packages/data-stations/src', `${hub}.ts`),
  ]),
);
const configuration = {
  configFile: false,
  root,
  build: { outDir, sourcemap: true },
  resolve: { alias: aliases },
};
await build({
  ...configuration,
  plugins: [
    {
      name: 'station-baseline',
      enforce: 'pre',
      load(id) {
        return historical.get(resolve(id));
      },
    },
    react(),
  ],
});
const server = await preview({
  ...configuration,
  preview: { host: '127.0.0.1', port: Number(port), strictPort: true },
});
server.printUrls();
