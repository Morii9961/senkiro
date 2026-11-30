import { readFileSync } from 'node:fs';
import { createRequire, isBuiltin } from 'node:module';
import { fileURLToPath } from 'node:url';
import { buildIndoorGraph, findStationRoute } from '@senkiro/station-3d/route';
import { describe, expect, it } from 'vitest';
import { COMPLEX, fixtureHub, lk, pl } from './fixtures.ts';

describe('@senkiro/station-3d/route', () => {
  it('keeps React and Three.js out of the recursive import graph', () => {
    const entry = createRequire(import.meta.url).resolve('@senkiro/station-3d/route');
    expect(entry).toBe(fileURLToPath(new URL('../src/route-core.ts', import.meta.url)));
    const visited = new Set<string>();
    const forbidden = /^(react|react-dom|three)(\/|$)/;

    function visit(path: string): void {
      if (visited.has(path)) {
        return;
      }
      visited.add(path);
      const resolve = createRequire(path).resolve;
      const source = readFileSync(path, 'utf8');
      // Match literal import/export specifiers, dynamic imports, and CommonJS requires.
      const imports =
        /(?:\b(?:import|require)\s*\(\s*|\bfrom\s*|^\s*import\s*)['"]([^'"\s]+)['"]/gm;
      for (const [, specifier] of source.matchAll(imports)) {
        if (specifier === undefined) {
          continue;
        }
        expect(specifier, path).not.toMatch(forbidden);
        if (!isBuiltin(specifier)) {
          visit(resolve(specifier));
        }
      }
    }

    visit(entry);
    for (const path of ['graph/build', 'graph/policy', 'route/search', 'route/transfers']) {
      expect(visited).toContain(fileURLToPath(new URL(`../src/${path}.ts`, import.meta.url)));
    }
  });

  it('finds a route on the existing fictional hub fixture', () => {
    const route = findStationRoute(buildIndoorGraph(fixtureHub()), {
      complexId: COMPLEX,
      fromPlaceId: pl('entrance'),
      toPlaceId: pl('a-plat'),
      mode: 'standard',
    });
    expect(route).toMatchObject({ reachable: true, gatePasses: 1, durationMinutes: null });
    expect(route.steps.map((step) => step.linkId)).toEqual([
      lk('entrance-hall'),
      lk('a-gate'),
      lk('a-esc'),
    ]);
  });
});
