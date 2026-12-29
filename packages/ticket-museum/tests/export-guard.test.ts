import {
  COMMEMORATIVE_TEMPLATE_IDS,
  COMMEMORATIVE_WATERMARK,
  type CommemorativeTemplateId,
  type CommemorativeTicket,
  ContractViolationError,
  type JourneyPosterInput,
  type JourneySnapshot,
  makeLocalizedNames,
  type Provenance,
} from '@senkiro/contracts';
import { describe, expect, it } from 'vitest';
import {
  createSvgBlob,
  exportPosterPng,
  exportPosterSvg,
  exportTicketPng,
  exportTicketSvg,
  inspectRenderedSvgSafety,
  MUSEUM_MARK,
  type RenderedSvgArtifact,
  rasterizeSvgToPng,
  renderPosterSvg,
  renderTicketSvg,
} from '../src/index.ts';

const PROVENANCE: Provenance = {
  sourceIds: ['sk:source:kansai:jr-west-eki'],
  dataNature: 'official',
  lastVerifiedAt: '2026-12-03',
};

function makeTicket(
  templateId: CommemorativeTemplateId = 'jnr-seiji',
  overrides: Record<string, unknown> = {},
): CommemorativeTicket {
  return {
    id: `sk:ticket:kansai:export-test-${templateId}`,
    externalIds: {},
    names: makeLocalizedNames({ ja: '京都 → 大阪' }),
    provenance: PROVENANCE,
    validFrom: '2026-12-03',
    validTo: null,
    rideId: 'sk:ride:kansai:export-ride-1',
    templateId,
    displayOrigin: makeLocalizedNames({ ja: '京都', en: 'Kyoto', zh: '京都' }),
    displayDestination: makeLocalizedNames({ ja: '大阪', en: 'Osaka', zh: '大阪' }),
    travelDate: '2026-12-03',
    seatClassLabel: null,
    fareProductKind: null,
    face: null,
    partSet: null,
    nonValidWatermark: COMMEMORATIVE_WATERMARK,
    allowsBarcode: false,
    ...overrides,
  } as CommemorativeTicket;
}

function makePosterInput(ticket: CommemorativeTicket): JourneyPosterInput {
  const rideId = 'sk:ride:kansai:export-ride-1' as const;
  const snapshot: JourneySnapshot = {
    query: {
      region: 'kansai',
      trackVersion: 'kansai-2026-12-03',
      municipalityVersion: 'estat-a002005212020-v1',
      catalogDate: '2026-12-03',
    },
    timeline: [
      {
        ride: {
          id: rideId,
          externalIds: {},
          names: makeLocalizedNames({ ja: '京都 → 大阪' }),
          provenance: PROVENANCE,
          validFrom: '2026-12-03',
          validTo: null,
          travelDate: '2026-12-03',
          originStationId: 'sk:station:kansai:jr-west-kyoto',
          destinationStationId: 'sk:station:kansai:jr-west-osaka',
          segmentIds: ['sk:segment:kansai:s1'],
          lineId: 'sk:line:kansai:jr-west-kyoto',
          vehicleSeriesId: null,
          trainNumber: null,
          farePaidYen: 580,
          notes: null,
          createdAt: '2026-12-03T10:00:00Z',
          updatedAt: '2026-12-03T10:00:00Z',
        },
        segments: [
          {
            rideId,
            segmentId: 'sk:segment:kansai:s1',
            direction: 'forward',
            operatingKm: 42.8,
          },
        ],
        visits: [
          { rideId, stationId: 'sk:station:kansai:jr-west-kyoto', visitKind: 'boarded' },
          { rideId, stationId: 'sk:station:kansai:jr-west-osaka', visitKind: 'alighted' },
        ],
      },
    ],
    coverage: {
      totalSegments: 10,
      riddenSegments: 1,
      segmentRatio: 0.1,
      isComplete: false,
      knownTotalKm: 100,
      knownRiddenKm: 42.8,
      unknownKmSegments: 0,
      knownKmRatio: 0.428,
    },
    counts: {
      riddenSegments: 1,
      visitedStations: 2,
      municipalities: 2,
      prefectures: 2,
      vehicleSeries: 0,
    },
    highlights: {
      segmentIds: ['sk:segment:kansai:s1'],
      stationIds: ['sk:station:kansai:jr-west-kyoto', 'sk:station:kansai:jr-west-osaka'],
      municipalityCodes: ['26106', '27127'],
      prefectureCodes: ['26', '27'],
      vehicleSeriesIds: [],
    },
  };
  return {
    ticket: ticket as CommemorativeTicket & { rideId: `sk:ride:${string}:${string}` },
    snapshot,
  };
}

describe('sealed SVG & PNG export guards', () => {
  it('seals all 3 valid ticket templates and valid poster as frozen exportable artifacts', async () => {
    for (const templateId of COMMEMORATIVE_TEMPLATE_IDS) {
      const ticket = makeTicket(templateId);
      const rendered = renderTicketSvg(ticket, { locale: 'ja', theme: 'light' });
      expect(Object.isFrozen(rendered)).toBe(true);
      const blob = createSvgBlob(rendered);
      expect(blob.type).toBe('image/svg+xml;charset=utf-8');
      const directBlob = exportTicketSvg(ticket, { locale: 'zh-CN', theme: 'dark' });
      expect(await directBlob.text()).toContain(MUSEUM_MARK);
    }

    const posterInput = makePosterInput(makeTicket('kansai-maroon'));
    const posterRendered = renderPosterSvg(posterInput, { locale: 'en', theme: 'light' });
    expect(Object.isFrozen(posterRendered)).toBe(true);
    const posterBlob = createSvgBlob(posterRendered);
    expect(await posterBlob.text()).toContain(MUSEUM_MARK);
    const directPosterBlob = exportPosterSvg(posterInput, { locale: 'ja', theme: 'dark' });
    expect(await directPosterBlob.text()).toContain(MUSEUM_MARK);
  });

  it('rejects unverified plain objects, spread clones, and proxies on both SVG and PNG export', async () => {
    const valid = renderTicketSvg(makeTicket('jnr-seiji'), { locale: 'ja' });

    const unverifiedRawCopy: RenderedSvgArtifact = {
      svg: valid.svg,
      width: valid.width,
      height: valid.height,
      watermark: COMMEMORATIVE_WATERMARK,
      allowsBarcode: false,
    };
    const spreadClone: RenderedSvgArtifact = { ...valid };
    const proxied = new Proxy(valid, {});

    for (const candidate of [unverifiedRawCopy, spreadClone, proxied]) {
      expect(() => createSvgBlob(candidate)).toThrow(ContractViolationError);
      await expect(rasterizeSvgToPng(candidate)).rejects.toThrow(ContractViolationError);
    }

    // Direct tampering on sealed frozen object also fails
    expect(() => {
      (valid as { svg: string }).svg = '<svg/>';
    }).toThrow();
  });

  it('rejects hidden, out-of-bounds, comment-only, or stripped watermarks in inspectRenderedSvgSafety and exports', async () => {
    const hiddenVariants = [
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 860 460"><!-- ${MUSEUM_MARK} --></svg>`,
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 860 460"><desc>${MUSEUM_MARK}</desc></svg>`,
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 860 460"><text x="430" y="430" font-size="16" opacity="0">${MUSEUM_MARK}</text></svg>`,
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 860 460"><text x="430" y="430" font-size="16" display="none">${MUSEUM_MARK}</text></svg>`,
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 860 460"><text x="430" y="430" font-size="16" visibility="hidden">${MUSEUM_MARK}</text></svg>`,
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 860 460"><text x="430" y="430" font-size="16" fill="none">${MUSEUM_MARK}</text></svg>`,
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 860 460"><text x="430" y="430" font-size="0">${MUSEUM_MARK}</text></svg>`,
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 860 460"><text x="430" y="9999" font-size="16">${MUSEUM_MARK}</text></svg>`,
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 860 460"><text x="430" y="430" font-size="16">${COMMEMORATIVE_WATERMARK}</text></svg>`,
      // Printer dots: outside the ticket, too small, and under a transparent group.
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 860 460"><g data-museum-mark="${MUSEUM_MARK}" aria-label="x"><path d="M700 470h150v1h-150z" fill="#231a1c"/></g></svg>`,
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 860 460"><g data-museum-mark="${MUSEUM_MARK}" aria-label="x"><path d="M700 400h15v1h-15z" fill="#231a1c"/></g></svg>`,
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 860 460"><g data-museum-mark="${MUSEUM_MARK}" aria-label="x" opacity="0"><path d="M600 400h150v1h-150z" fill="#231a1c"/></g></svg>`,
    ];

    for (const svg of hiddenVariants) {
      expect(inspectRenderedSvgSafety(svg).ok, svg).toBe(false);
      const forged: RenderedSvgArtifact = {
        svg,
        width: 860,
        height: 460,
        watermark: COMMEMORATIVE_WATERMARK,
        allowsBarcode: false,
      };
      expect(() => createSvgBlob(forged)).toThrow(ContractViolationError);
      await expect(rasterizeSvgToPng(forged)).rejects.toThrow(ContractViolationError);
    }
  });

  it('rejects disallowed PNG export options and forged ticket/poster inputs', async () => {
    const valid = renderTicketSvg(makeTicket('showa-b-ticket'), { locale: 'ja' });

    await expect(
      rasterizeSvgToPng(valid, { scale: 2, hideWatermark: true } as unknown as { scale: 2 }),
    ).rejects.toThrow(ContractViolationError);
    await expect(rasterizeSvgToPng(valid, { scale: 3 } as unknown as { scale: 2 })).rejects.toThrow(
      ContractViolationError,
    );
    await expect(rasterizeSvgToPng(valid, { scale: 0 } as unknown as { scale: 2 })).rejects.toThrow(
      ContractViolationError,
    );

    const forgedTicket = makeTicket('kansai-maroon', { nonValidWatermark: 'SAMPLE' });
    expect(() => exportTicketSvg(forgedTicket, { locale: 'en' })).toThrow(ContractViolationError);
    await expect(exportTicketPng(forgedTicket, { locale: 'en' })).rejects.toThrow(
      ContractViolationError,
    );

    const forgedPoster = makePosterInput(makeTicket('jnr-seiji', { pdf417: 'bad' }));
    expect(() => exportPosterSvg(forgedPoster, { locale: 'en' })).toThrow(ContractViolationError);
    await expect(exportPosterPng(forgedPoster, { locale: 'en' })).rejects.toThrow(
      ContractViolationError,
    );
  });
});
