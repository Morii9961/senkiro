import { describe, expect, it } from 'vitest';
import { cityPackUrl, packModelsUrl } from '../../src/modules/rail-3d/pack-url.ts';

const PAGE = 'https://example.test/app/?region=kanto';

describe('cityPackUrl', () => {
  it('reads the pack the site ships when nothing is mounted', () => {
    expect(cityPackUrl('some-city', '/app/world-3d', PAGE)).toBe(
      'https://example.test/app/world-3d/packs/some-city',
    );
    expect(cityPackUrl('some-city', '/world-3d', PAGE, '  ')).toBe(
      'https://example.test/world-3d/packs/some-city',
    );
  });

  it('mounts a pack from another host, with or without a closing slash', () => {
    for (const base of ['https://packs.example.test/v3', 'https://packs.example.test/v3/']) {
      expect(cityPackUrl('some-city', '/world-3d', PAGE, base)).toBe(
        'https://packs.example.test/v3/some-city',
      );
    }
  });

  it('refuses anything but HTTP', () => {
    expect(() => cityPackUrl('some-city', '/world-3d', PAGE, 'file:///packs')).toThrow(/HTTP/);
  });
});

describe('packModelsUrl', () => {
  it('finds the model packs beside the other models of the site, or at the root of the host', () => {
    expect(packModelsUrl('/app/world-3d', PAGE)).toBe('https://example.test/app/world-3d/models');
    expect(packModelsUrl('/world-3d', PAGE, 'https://packs.example.test/v3')).toBe(
      'https://packs.example.test/v3/',
    );
    expect(() => packModelsUrl('/world-3d', PAGE, 'data:text/plain,')).toThrow(/HTTP/);
  });
});
