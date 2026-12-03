import {
  COMMEMORATIVE_WATERMARK,
  type JourneyTicketCandidate,
  makeLocalizedNames,
  type Provenance,
} from '@senkiro/contracts';
import { describe, expect, it } from 'vitest';
import {
  buildCommemorativeTicketFromCandidate,
  resolveTicketDisplayEndpoints,
} from '../src/index.ts';

const PROVENANCE: Provenance = {
  sourceIds: ['sk:source:kansai:jr-west-eki'],
  dataNature: 'official',
  lastVerifiedAt: '2026-12-03',
};

function makeCandidate(
  originStationId: `sk:station:${string}:${string}`,
  destinationStationId: `sk:station:${string}:${string}`,
  originName: string,
  destName: string,
): JourneyTicketCandidate {
  return {
    ride: {
      id: 'sk:ride:kansai:zone-test',
      externalIds: {},
      names: makeLocalizedNames({ ja: `${originName} → ${destName}` }),
      provenance: PROVENANCE,
      validFrom: '2026-12-03',
      validTo: null,
      travelDate: '2026-12-03',
      originStationId,
      destinationStationId,
      segmentIds: ['sk:segment:kansai:test-1'],
      lineId: 'sk:line:kansai:jr-west-kyoto',
      vehicleSeriesId: null,
      trainNumber: null,
      farePaidYen: 580,
      notes: null,
      createdAt: '2026-12-03T10:00:00Z',
      updatedAt: '2026-12-03T10:00:00Z',
    },
    originNames: makeLocalizedNames({ ja: originName, en: originName, zh: originName }),
    destinationNames: makeLocalizedNames({ ja: destName, en: destName, zh: destName }),
  };
}

describe('JR Article 86 city-zone display resolution', () => {
  it('uses actual station names for intra-Kansai JR trips <= 200 km', () => {
    const candidate = makeCandidate(
      'sk:station:kansai:jr-west-osaka',
      'sk:station:kansai:jr-west-kyoto',
      '大阪',
      '京都駅（JR西日本）',
    );
    const resolved = resolveTicketDisplayEndpoints({
      candidate,
      operatorScope: 'jr',
      oneWayOperatingKm: 42.8,
    });
    expect(resolved.originZoneApplied).toBe(false);
    expect(resolved.destinationZoneApplied).toBe(false);
    expect(resolved.displayOrigin.ja).toBe('大阪');
    expect(resolved.displayDestination.ja).toBe('京都駅（JR西日本）');
    expect(resolved.appliedRuleRef).toBeNull();
  });

  it('never applies JR city zones to private railways or unknown operating km', () => {
    const privateCandidate = makeCandidate(
      'sk:station:kansai:hankyu-tenjimbashisuji-rokuchome',
      'sk:station:kansai:hanshin-ksj-006975',
      '天神橋筋六丁目（阪急）',
      '鳴尾・武庫川女子大前',
    );
    const privateResolved = resolveTicketDisplayEndpoints({
      candidate: privateCandidate,
      operatorScope: 'private',
      oneWayOperatingKm: 320,
    });
    expect(privateResolved.originZoneApplied).toBe(false);
    expect(privateResolved.displayOrigin.ja).toBe('天神橋筋六丁目（阪急）');

    const jrUnknownKm = makeCandidate(
      'sk:station:kansai:jr-central-kyoto',
      'sk:station:kansai:jr-central-shinosaka',
      '京都駅（東海道新幹線）',
      '新大阪（東海道新幹線）',
    );
    const unknownResolved = resolveTicketDisplayEndpoints({
      candidate: jrUnknownKm,
      operatorScope: 'jr',
      oneWayOperatingKm: null,
    });
    expect(unknownResolved.originZoneApplied).toBe(false);
    expect(unknownResolved.displayOrigin.ja).toBe('京都駅（東海道新幹線）');
  });

  it('applies verified city-zone labels only when JR > 200 km and station membership is verified', () => {
    const candidate = makeCandidate(
      'sk:station:kansai:jr-central-shinosaka',
      'sk:station:kansai:jr-west-himeji',
      '新大阪（東海道新幹線）',
      '姫路',
    );
    const ticket = buildCommemorativeTicketFromCandidate({
      ticketId: 'sk:ticket:kansai:city-zone-1',
      templateId: 'jnr-seiji',
      candidate,
      operatorScope: 'jr',
      oneWayOperatingKm: 245,
      seatClassLabel: null,
    });
    expect(ticket.displayOrigin.ja).toBe('大阪市内');
    expect(ticket.displayOrigin.en).toBe('Osaka City Zone');
    // Himeji is outside the Osaka/Kyoto/Kobe city zones, so actual station name is preserved.
    expect(ticket.displayDestination.ja).toBe('姫路');
    // Underlying ride evidence IDs remain untouched.
    expect(candidate.ride.originStationId).toBe('sk:station:kansai:jr-central-shinosaka');
    expect(ticket.nonValidWatermark).toBe(COMMEMORATIVE_WATERMARK);
    expect(ticket.allowsBarcode).toBe(false);
  });
});
