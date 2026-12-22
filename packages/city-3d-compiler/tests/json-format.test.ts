import { describe, expect, it } from 'vitest';
import { formatJson } from '../src/compiler/json-format.ts';

describe('manifest JSON text', () => {
  it('keeps short arrays inline, expands objects and long arrays, and loses nothing', () => {
    const value = {
      a: [1, -2.5, 3],
      empty: [],
      none: {},
      nested: [{ b: 'x"y', c: null }],
      long: Array.from({ length: 12 }, (_, i) => `attribution-${i}`),
    };
    const text = formatJson(value);
    expect(JSON.parse(text)).toEqual(value);
    expect(text).toContain('  "a": [1, -2.5, 3],\n  "empty": [],\n  "none": {},\n');
    expect(text).toContain(
      '  "nested": [\n    {\n      "b": "x\\"y",\n      "c": null\n    }\n  ],\n',
    );
    expect(text).toContain('  "long": [\n    "attribution-0",\n');
    expect(Math.max(...text.split('\n').map((l) => l.length))).toBeLessThanOrEqual(100);
    expect(text.endsWith('}\n')).toBe(true);
  });
});
