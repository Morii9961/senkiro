import { readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const SRC = fileURLToPath(new URL('../src', import.meta.url));

describe('browser boundary', () => {
  it('keeps Node APIs and the offline compiler out of the streaming and worker entries', () => {
    const seen = new Set<string>();
    const visit = (file: string): void => {
      if (seen.has(file)) {
        return;
      }
      seen.add(file);
      const text = readFileSync(file, 'utf8');
      for (const m of text.matchAll(/(?:from|import)\s+'([^']+)'/g)) {
        const spec = m[1] as string;
        expect(spec, file).not.toMatch(/^node:|jpeg-js|earcut/);
        if (spec.startsWith('.')) {
          const target = join(file, '..', spec);
          expect(relative(SRC, target), file).not.toMatch(/^compiler/);
          visit(target);
        }
      }
    };
    visit(join(SRC, 'streaming/index.ts'));
    visit(join(SRC, 'streaming/city-tile.worker.ts'));
    expect(seen.size).toBeGreaterThan(6);
  });
});
