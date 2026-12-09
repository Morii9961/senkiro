import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptDir = dirname(fileURLToPath(import.meta.url));
const pythonScript = resolve(scriptDir, 'build-cjk-subsets.py');
const args = process.argv.slice(2);

function hasFontTools(bin, prefixArgs = []) {
  const probe = spawnSync(bin, [...prefixArgs, '-c', 'import fontTools, brotli'], {
    stdio: 'ignore',
  });
  return probe.status === 0;
}

function findPython() {
  const candidates = [];
  if (process.env.SENKIRO_PYTHON) {
    candidates.push([process.env.SENKIRO_PYTHON, []]);
  }
  candidates.push(['python', []], ['python3', []], ['py', ['-3']]);

  if (process.platform === 'win32' && process.env.LOCALAPPDATA) {
    const pyRoot = join(process.env.LOCALAPPDATA, 'Programs', 'Python');
    if (existsSync(pyRoot)) {
      const dirs = readdirSync(pyRoot, { withFileTypes: true })
        .filter((d) => d.isDirectory() && d.name.startsWith('Python3'))
        .map((d) => d.name)
        .sort()
        .reverse();
      for (const dir of dirs) {
        const exe = join(pyRoot, dir, 'python.exe');
        if (existsSync(exe)) {
          candidates.push([exe, []]);
        }
      }
    }
  }

  for (const [bin, prefixArgs] of candidates) {
    if (hasFontTools(bin, prefixArgs)) {
      return [bin, prefixArgs];
    }
  }
  return null;
}

const found = findPython();
if (found === null) {
  process.stderr.write(
    'Unable to locate a Python 3 interpreter with both `fontTools` and `brotli` installed.\n' +
      'Set SENKIRO_PYTHON or install them via: pip install fonttools brotli\n',
  );
  process.exit(1);
}

const [bin, prefixArgs] = found;
const result = spawnSync(bin, [...prefixArgs, pythonScript, ...args], {
  stdio: 'inherit',
});
if ((result.status ?? 1) !== 0) {
  process.exit(result.status ?? 1);
}

if (!args.includes('--check')) {
  const webDir = resolve(scriptDir, '../..');
  const biomeBin = resolve(webDir, '../../node_modules/.bin/biome');
  const cmd = process.platform === 'win32' ? `${biomeBin}.cmd` : biomeBin;
  if (existsSync(cmd)) {
    const fmt = spawnSync(
      cmd,
      ['format', '--write', 'src/assets/fonts/fonts-cjk.css', 'src/assets/fonts/manifest.json'],
      { cwd: webDir, stdio: 'inherit', shell: process.platform === 'win32' },
    );
    if ((fmt.status ?? 1) !== 0) {
      process.exit(fmt.status ?? 1);
    }
  }
}

process.exit(0);
