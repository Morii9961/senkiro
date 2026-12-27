/** P4-S11: streets, crossings and public stairs around Shinjuku, from public maps only. */
import { describe, expect, it } from 'vitest';
import { shinjukuHubDataset } from '../src/index.ts';
import { shinjukuStreets } from '../src/shinjuku-streets.ts';

const { levels, places, links, sources } = shinjukuStreets;

describe('streets around Shinjuku', () => {
  it('are part of the hub, outside every paid area and no station’s own', () => {
    const inHub = new Set(shinjukuHubDataset.links.map(({ id }) => id));
    expect(links.every(({ id }) => inHub.has(id))).toBe(true);
    expect(places.every(({ fareZone }) => fareZone === 'unpaid')).toBe(true);
    expect(levels.map(({ stationId }) => stationId)).toEqual([null]);
  });

  it('each name a published source and the day it was read', () => {
    const known = new Set(shinjukuHubDataset.sources.map(({ id }) => id));
    for (const { provenance } of links) {
      expect(provenance.sourceIds.length).toBeGreaterThan(0);
      expect(provenance.sourceIds.every((id) => known.has(id))).toBe(true);
      expect(provenance.lastVerifiedAt).toBe('2026-12-27');
    }
    expect(sources.every(({ url }) => url?.startsWith('https://'))).toBe(true);
  });

  it('leave pavements, slopes and crossings unconfirmed, and call only lifts step-free', () => {
    const streets = links.filter(({ id, kind }) => kind === 'passage' && !id.includes(':landing-'));
    expect(streets.length).toBeGreaterThan(5);
    expect(streets.map(({ stepFree }) => stepFree)).toEqual(streets.map(() => null));
    const free = links.filter(({ kind, stepFree }) => kind !== 'passage' && stepFree === true);
    expect(free.length).toBeGreaterThan(0);
    expect(free.every(({ kind }) => kind === 'elevator')).toBe(true);
  });
});
