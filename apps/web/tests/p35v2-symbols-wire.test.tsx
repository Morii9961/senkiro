// @vitest-environment jsdom
/**
 * P3.5-W5-S1 (Morii round 2, item 2, carried past Atlas): every place outside Atlas that shows
 * a line uses the line symbol from the Atlas source table — the operator's own file, else a
 * Commons redrawing, else the SENKIRO strip — and a station shows a number badge only when a
 * verified number is on record, never "?". The Atlas data status credits the CC BY / BY-SA
 * symbols with the same data and wording as the entry footer and the map attribution.
 *
 * Real Kansai data, three lines and four stations:
 * - official: Kintetsu Namba Line (`kintetsu/icon_line_a.svg`), Osaka-Namba A01;
 * - Commons: Hankyu Kobe Line (CC0 HK mark), Juso HK-03, Kobe-sannomiya HK-16;
 * - fallback: Hankyu Senri Line (branch, no file), Awaji HK-63 (code ring, no mark);
 * - no number on record: JR Osaka.
 */
import type {
  JourneyRideInput,
  JourneySnapshot,
  Locale,
  RouteItinerary,
  RouteRideLeg,
  SkId,
} from '@senkiro/contracts';
import { kansaiAtlasBundle, kansaiTrackGraph } from '@senkiro/data-kansai';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { ROLLING_STOCK_CATALOG } from '../../../packages/rolling-stock/src/catalog-entry.ts';
import { buildAtlasIndex } from '../src/features/atlas/atlas-index.ts';
import { ATLAS_EXTRA_MESSAGES } from '../src/features/atlas/atlas-messages.ts';
import { AtlasJourneyEvidenceCard } from '../src/features/atlas/journey/AtlasJourneyEvidenceCard.tsx';
import type { AtlasLightingState } from '../src/features/atlas/journey/atlas-journey-layers.ts';
import {
  LINE_SYMBOL_FALLBACKS,
  LINE_SYMBOL_SOURCES,
  symbolAttributions,
  symbolAttributionText,
} from '../src/features/atlas/official-symbols.ts';
import { JourneyTimeline } from '../src/features/journey/JourneyTimeline.tsx';
import { JourneyWorkspace } from '../src/features/journey/JourneyWorkspace.tsx';
import { ManualRideComposer } from '../src/features/journey/ManualRideComposer.tsx';
import { OFFICIAL_SYMBOL_MESSAGES } from '../src/features/official-symbols/official-symbols-messages.ts';
import { stationNumbersFor } from '../src/features/official-symbols/rail-marks.tsx';
import { AreaComparison } from '../src/features/route/AreaComparison.tsx';
import { ItineraryCard } from '../src/features/route/ItineraryCard.tsx';
import { ItineraryDetail } from '../src/features/route/ItineraryDetail.tsx';
import { PlacePicker } from '../src/features/route/PlacePicker.tsx';
import { ROUTE_COPY } from '../src/features/route/route-messages.ts';
import { VehicleDetailPanel } from '../src/features/vehicles/index.ts';
import { KANSAI_FIXTURE_PROVIDER } from './fixtures/atlas-bundle.ts';
import { DEMO_ROUTE_SCENARIO } from './fixtures/route-scenario.ts';
import {
  createTestQuery,
  MemoryJourneyStoreFixture,
} from './journey-vehicles/journey-test-harness.ts';
import {
  airport,
  fixtureDate,
  fixtureDependencies,
  fixtureVehicles,
  hineno,
  loopDestination,
  loopOrigin,
} from './mvpr-journey/fixtures.ts';
import { renderApp } from './render-app.tsx';

const index = buildAtlasIndex(kansaiAtlasBundle);

const OFFICIAL = 'sk:line:kansai:kintetsu-namba';
const COMMONS = 'sk:line:kansai:hankyu-kobe';
const FALLBACK = 'sk:line:kansai:hankyu-senri';
const SHINKANSEN = 'sk:line:kansai:jr-west-sanyo-shinkansen';

const NAMBA = 'sk:station:kansai:kintetsu-osaka-namba' as SkId<'station'>;
const JUSO = 'sk:station:kansai:hankyu-juso' as SkId<'station'>;
const SANNOMIYA = 'sk:station:kansai:hankyu-kobe-sannomiya' as SkId<'station'>;
const AWAJI = 'sk:station:kansai:hankyu-awaji' as SkId<'station'>;
const JR_OSAKA = 'sk:station:kansai:jr-west-osaka' as SkId<'station'>;

const lineIds = [OFFICIAL, COMMONS, FALLBACK] as const;

/** Questions on whatever surface holds line symbols / station badges. */
function symbolFor(root: ParentNode, lineId: string): HTMLElement {
  const found = root.querySelector<HTMLElement>(`[data-symbol-source][data-line-id="${lineId}"]`);
  if (found === null) {
    throw new Error(`no line symbol for ${lineId}`);
  }
  return found;
}

/** Official file, Commons file, SENKIRO fallback — each line as its source table says. */
function expectThreeKinds(root: ParentNode) {
  const official = symbolFor(root, OFFICIAL);
  expect(official).toHaveAttribute('data-symbol-source', 'official');
  expect(official.querySelector('img')?.getAttribute('src')).toMatch(
    /\/official-symbols\/kintetsu\/icon_line_a\.svg$/,
  );
  const commons = symbolFor(root, COMMONS);
  expect(commons).toHaveAttribute('data-symbol-source', 'official');
  expect(commons.querySelector('img')?.getAttribute('src')).toMatch(
    /\/official-symbols\/commons\/hankyu\/number-prefix-hankyu-kobe-line\.svg$/,
  );
  const fallback = symbolFor(root, FALLBACK);
  expect(fallback).toHaveAttribute('data-symbol-source', 'fallback');
  expect(fallback.querySelector('img')).toBeNull();
  for (const symbol of [official, commons, fallback]) {
    expect(symbol.textContent).not.toContain('?');
  }
}

function badge(root: ParentNode, code: string): HTMLElement | null {
  return root.querySelector<HTMLElement>(`[data-station-number="${code}"]`);
}

describe('P3.5-W5-S1 source table assumptions', () => {
  it('the three sample lines are official, Commons and fallback in the table', () => {
    expect(LINE_SYMBOL_SOURCES[OFFICIAL]?.kind).toBe('official');
    expect(LINE_SYMBOL_SOURCES[COMMONS]?.kind).toBe('commons');
    expect(LINE_SYMBOL_SOURCES[FALLBACK]).toBeUndefined();
    expect(LINE_SYMBOL_FALLBACKS[FALLBACK]).toBeDefined();
    expect(LINE_SYMBOL_SOURCES[SHINKANSEN]).toBeUndefined();
  });

  it('station numbers: on a line only when tied to it; none on record → none', () => {
    const lines = lineIds.map((id) => index.lines.get(id)).filter((line) => line !== undefined);
    const station = (id: string) => {
      const found = index.stations.get(id);
      if (found === undefined) {
        throw new Error(id);
      }
      return found;
    };
    expect(stationNumbersFor(station(NAMBA), lines, [OFFICIAL]).map((n) => n.code)).toEqual([
      'A01',
    ]);
    expect(stationNumbersFor(station(JUSO), lines, [COMMONS]).map((n) => n.code)).toEqual([
      'HK-03',
    ]);
    // Juso's code is an HK number, but not one tied to the Kintetsu line.
    expect(stationNumbersFor(station(JUSO), lines, [OFFICIAL])).toEqual([]);
    expect(stationNumbersFor(station(JR_OSAKA), lines, [OFFICIAL, COMMONS])).toEqual([]);
    expect(stationNumbersFor(station(JR_OSAKA), index.linesByStation.get(JR_OSAKA) ?? [])).toEqual(
      [],
    );
  });
});

// ── Route ────────────────────────────────────────────────────────────────────────────────

const demoItinerary = DEMO_ROUTE_SCENARIO.plans[0]?.itineraries[0] as RouteItinerary;
const foundRide = demoItinerary.legs.find((leg): leg is RouteRideLeg => leg.kind === 'ride');
if (foundRide === undefined) {
  throw new Error('demo itinerary has no ride');
}
const demoRide: RouteRideLeg = foundRide;

function rideOn(id: string, line: string, from: SkId<'station'>, to: SkId<'station'>) {
  return {
    ...demoRide,
    id,
    railLineIds: [line as SkId<'line'>],
    boardStationId: from,
    alightStationId: to,
    stopStationIds: [from, to],
  } satisfies RouteRideLeg;
}

const itinerary: RouteItinerary = {
  ...demoItinerary,
  legs: [
    rideOn('r-official', OFFICIAL, NAMBA, JR_OSAKA),
    rideOn('r-commons', COMMONS, JUSO, SANNOMIYA),
    rideOn('r-fallback', FALLBACK, AWAJI, JR_OSAKA),
  ],
};

function routeProps(lang: Locale) {
  return { index, lang, copy: ROUTE_COPY[lang] };
}

describe('Route — itinerary card and detail (fare tree section)', () => {
  it('the card lists the lines ridden as symbols: official, Commons, fallback', () => {
    render(
      <ItineraryCard
        itinerary={itinerary}
        rank={1}
        fare={{ status: 'ready', fare: null }}
        ticket="ic_card"
        expanded={false}
        detailId="d1"
        onToggle={() => {}}
        pickedOrigin={itinerary.originStationId}
        pickedDestination={itinerary.destinationStationId}
        {...routeProps('zh-CN')}
      />,
    );
    const strip = screen.getByRole('list', { name: ROUTE_COPY['zh-CN'].card.lines });
    expect(within(strip).getAllByRole('listitem')).toHaveLength(3);
    expectThreeKinds(strip);
  });

  it('each ride leg shows its symbol and the verified numbers of its stations', () => {
    const { container } = render(
      <ItineraryDetail
        id="d1"
        itinerary={itinerary}
        rank={1}
        fare={{ status: 'ready', fare: null }}
        alternativeFare={{ status: 'ready', fare: null }}
        travelDate="2026-12-05"
        initialTicket="ic_card"
        ticket="ic_card"
        onTicketChange={() => {}}
        selection={{}}
        onRequired={() => {}}
        onOptional={() => {}}
        onClose={() => {}}
        onOpenTour={() => {}}
        onOpenOrdinaryFare={() => {}}
        {...routeProps('en')}
      />,
    );
    expectThreeKinds(container);
    const leg = (id: string) => container.querySelector(`[data-leg-id="${id}"]`) as HTMLElement;
    const namba = badge(leg('r-official'), 'A01');
    expect(namba).toHaveAttribute('data-symbol-source', 'official');
    expect(namba).toHaveAccessibleName('Station number A01');
    expect(namba?.querySelector('img')?.getAttribute('src')).toMatch(/kintetsu\/icon_line_a/);
    expect(badge(leg('r-commons'), 'HK-03')).toHaveAttribute('data-symbol-source', 'official');
    expect(badge(leg('r-commons'), 'HK-16')).toHaveAttribute('data-symbol-source', 'official');
    const awaji = badge(leg('r-fallback'), 'HK-63');
    expect(awaji).toHaveAttribute('data-symbol-source', 'fallback');
    expect(awaji?.textContent).toBe('HK-63');
    // JR Osaka has no number on record: no badge, no "?".
    for (const id of ['r-official', 'r-fallback']) {
      const osaka = leg(id).querySelector(`[data-leg-station="${JR_OSAKA}"]`) as HTMLElement;
      expect(osaka.querySelector('[data-station-number]')).toBeNull();
      expect(osaka.textContent).not.toContain('?');
    }
    // Template order is kept around the station node ("Board at {station}").
    expect(leg('r-official').querySelector('p')?.textContent).toMatch(/^Board at /);
  });

  it('area comparison shows each service family with its line symbol', () => {
    const itineraries = (DEMO_ROUTE_SCENARIO.plans[0]?.itineraries ?? []).map((item) => ({
      ...item,
      provenance: { ...item.provenance, dataNature: 'derived' as const },
    }));
    const { container } = render(
      <AreaComparison
        itineraries={itineraries}
        fareFor={() => ({ status: 'ready', fare: null })}
        {...routeProps('zh-CN')}
      />,
    );
    const families = container.querySelectorAll('[data-service-family]');
    expect(families).toHaveLength(4);
    const sources = [...families].map((family) =>
      family.querySelector('[data-symbol-source]')?.getAttribute('data-symbol-source'),
    );
    // Shinkansen has no symbol file; the other three families have Commons marks.
    expect(sources).toEqual(['fallback', 'official', 'official', 'official']);
    expect(container.textContent).not.toContain('?');
  });

  it('the place picker badges a numbered station and leaves an unnumbered one bare', () => {
    const places = { index, areas: [], loading: false };
    const { container } = render(
      <PlacePicker
        label="From"
        placeholder=""
        value={undefined}
        onChange={() => {}}
        places={places}
        end="from"
        {...routeProps('en')}
      />,
    );
    const input = screen.getByRole('combobox');
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: '大阪難波' } });
    const namba = container.querySelector(`[data-place-id="${NAMBA}"]`) as HTMLElement;
    expect(badge(namba, 'A01')).toHaveAttribute('data-symbol-source', 'official');
    // The code is shown once, as the badge, not again as text.
    expect(namba.textContent?.match(/A01/g)).toBeNull();
    fireEvent.change(input, { target: { value: '大阪' } });
    const osaka = container.querySelector(`[data-place-id="${JR_OSAKA}"]`) as HTMLElement;
    expect(osaka.querySelector('[data-station-number]')).toBeNull();
    expect(osaka.textContent).not.toContain('?');
  });
});

// ── Journey ──────────────────────────────────────────────────────────────────────────────

function entry(id: string, line: string, from: SkId<'station'>, to: SkId<'station'>) {
  return {
    ride: {
      id: `sk:ride:kansai:${id}`,
      travelDate: '2026-12-01',
      lineId: line,
      originStationId: from,
      destinationStationId: to,
      farePaidYen: null,
      segmentIds: [],
      vehicleSeriesId: null,
      notes: null,
    },
    segments: [],
  } as unknown as JourneyRideInput;
}

describe('Journey — timeline and ride entry', () => {
  it('the timeline shows each ride line as a symbol and badges numbered endpoints', () => {
    const { container } = render(
      <JourneyTimeline
        entries={[
          entry('w5s1-a', OFFICIAL, NAMBA, JR_OSAKA),
          entry('w5s1-b', COMMONS, JUSO, SANNOMIYA),
          entry('w5s1-c', FALLBACK, AWAJI, JR_OSAKA),
        ]}
        trackGraph={kansaiTrackGraph}
        vehicles={[]}
        lang="ja"
        busy={false}
        onEditRide={() => {}}
        onUndoRide={() => {}}
        onDeleteRide={() => {}}
      />,
    );
    expectThreeKinds(container);
    const card = (id: string) =>
      container.querySelector(`[data-ride-id="sk:ride:kansai:${id}"]`) as HTMLElement;
    expect(badge(card('w5s1-a'), 'A01')).toHaveAccessibleName('駅ナンバー A01');
    expect(badge(card('w5s1-b'), 'HK-03')).toHaveAttribute('data-symbol-source', 'official');
    expect(badge(card('w5s1-c'), 'HK-63')).toHaveAttribute('data-symbol-source', 'fallback');
    // JR Osaka (no number): only the origin of each ride carries a badge.
    expect(card('w5s1-a').querySelectorAll('[data-station-number]')).toHaveLength(1);
    expect(card('w5s1-c').querySelectorAll('[data-station-number]')).toHaveLength(1);
  });

  it('the ride composer shows the chosen line as a symbol for each kind', () => {
    const kinds: Record<string, string> = {
      [OFFICIAL]: 'official',
      [COMMONS]: 'official',
      [FALLBACK]: 'fallback',
    };
    for (const lineId of lineIds) {
      const { container, unmount } = render(
        <ManualRideComposer
          trackGraph={kansaiTrackGraph}
          vehicles={[]}
          lang="zh-CN"
          busy={false}
          initialLineId={lineId as SkId<'line'>}
          onConfirmRides={async () => true}
          onSaveEdit={async () => true}
          onCancel={() => {}}
        />,
      );
      const shown = container.querySelector('[data-selected-line-symbol]') as HTMLElement;
      expect(symbolFor(shown, lineId)).toHaveAttribute('data-symbol-source', kinds[lineId]);
      expect(shown.textContent).not.toContain('?');
      unmount();
    }
  });
});

async function mountEntry(originStationId: string, destinationStationId: string) {
  const store = new MemoryJourneyStoreFixture(kansaiTrackGraph);
  const read = await store.readJourney(createTestQuery());
  if (!read.ok) {
    throw new Error('no snapshot');
  }
  return render(
    <JourneyWorkspace
      snapshot={read.value}
      trackGraph={kansaiTrackGraph}
      vehicles={fixtureVehicles}
      lang="zh-CN"
      callbacks={store}
      onRefresh={() => {}}
      initialComposerOpen
      initialDate={fixtureDate}
      initialEndpoints={{
        originStationId: originStationId as SkId<'station'>,
        destinationStationId: destinationStationId as SkId<'station'>,
      }}
      rideEntryDependencies={fixtureDependencies}
    />,
  );
}

const kindOf = (lineId: string) =>
  LINE_SYMBOL_SOURCES[lineId] === undefined ? 'fallback' : 'official';

describe('Journey — station-first ride entry (W4-S4 composer)', () => {
  it('candidate paths show each line as its symbol and keep the text as the radio name', async () => {
    const { container } = await mountEntry(loopOrigin, loopDestination);
    const choices = [...container.querySelectorAll<HTMLElement>('[data-entry-line-ids]')];
    expect(choices.length).toBeGreaterThanOrEqual(2);
    for (const choice of choices) {
      const ids = (choice.getAttribute('data-entry-line-ids') ?? '').split(' ').filter(Boolean);
      expect(ids.length).toBeGreaterThan(0);
      const names: string[] = [];
      for (const id of ids) {
        expect(symbolFor(choice, id)).toHaveAttribute('data-symbol-source', kindOf(id));
        const line = kansaiTrackGraph.lines.find((item) => item.id === id);
        names.push(line?.names.zh ?? line?.names.ja ?? id);
      }
      // The radio is still named by the line text, not by the images.
      const radio = within(choice).getByRole('radio');
      for (const name of names) {
        expect(radio).toHaveAccessibleName(expect.stringContaining(name));
      }
      expect(choice.querySelector('[aria-hidden="true"] [data-symbol-source]')).not.toBeNull();
      expect(choice.textContent).not.toContain('?');
    }
  });

  it('the chosen leg header shows its line symbols', async () => {
    const { container } = await mountEntry(airport, hineno);
    const leg = container.querySelector<HTMLElement>('[data-ride-entry-leg]');
    expect(leg).not.toBeNull();
    const symbols = [...(leg as HTMLElement).querySelectorAll('header [data-symbol-source]')];
    expect(symbols.length).toBeGreaterThan(0);
    for (const symbol of symbols) {
      const id = symbol.getAttribute('data-line-id') ?? '';
      expect(symbol).toHaveAttribute('data-symbol-source', kindOf(id));
    }
  });
});

// ── Footprint evidence card and vehicle detail ──────────────────────────────────────────

describe('Footprint evidence card and vehicle detail', () => {
  it('the evidence card shows the segment lines as symbols', () => {
    const segment = kansaiTrackGraph.segments[0];
    if (segment === undefined) {
      throw new Error('no segment');
    }
    const shown = { ...segment, railLineIds: lineIds.map((id) => id as SkId<'line'>) };
    const lighting = {
      scopedSegments: [],
      litSegmentIds: new Set(),
      segmentEvidence: new Map([[segment.id, { segment: shown, lit: true, rides: [] }]]),
      litMunicipalities: new Map(),
      unresolvedVisits: [],
    } as unknown as AtlasLightingState;
    const { container } = render(
      <AtlasJourneyEvidenceCard
        trackGraph={kansaiTrackGraph}
        lighting={lighting}
        mode="line"
        lang="en"
        selectedSegmentId={segment.id}
        selectedMunicipalityCode={null}
      />,
    );
    expectThreeKinds(container);
  });

  it('the vehicle detail lists assigned lines as symbols', async () => {
    const store = new MemoryJourneyStoreFixture(kansaiTrackGraph);
    const read = await store.readJourney(createTestQuery());
    if (!read.ok) {
      throw new Error('no snapshot');
    }
    const base = ROLLING_STOCK_CATALOG[0];
    if (base === undefined) {
      throw new Error('empty catalog');
    }
    const series = { ...base, assignedLineIds: lineIds.map((id) => id as SkId<'line'>) };
    const { container } = render(
      <VehicleDetailPanel
        series={series}
        snapshot={read.value as JourneySnapshot}
        trackGraph={kansaiTrackGraph}
        theme="light"
        lang="zh-CN"
        stageComponent={() => null}
      />,
    );
    expectThreeKinds(container);
  });
});

// ── Atlas data status credits ───────────────────────────────────────────────────────────

describe('Atlas data status — line symbol credits', () => {
  it.each(['zh-CN', 'ja', 'en'] as const)(
    'credits every CC BY / BY-SA symbol as the entry footer and map do (%s)',
    async (lang) => {
      const user = userEvent.setup();
      await renderApp(`/?lang=${lang}`, { atlasDataSource: KANSAI_FIXTURE_PROVIDER });
      await user.click(screen.getByRole('link', { name: /SENKIRO Atlas/ }));
      const block = await waitFor(() => {
        const found = document.querySelector<HTMLElement>('[data-symbol-credits]');
        expect(found).not.toBeNull();
        return found as HTMLElement;
      });
      expect(
        within(block).getByRole('heading', { name: OFFICIAL_SYMBOL_MESSAGES[lang].creditsHeading }),
      ).toBeInTheDocument();
      const credits = symbolAttributions();
      expect(credits.length).toBeGreaterThan(0);
      // One link per credited file, in table order, each to its Commons page.
      const links = [...block.querySelectorAll<HTMLAnchorElement>('a[data-symbol-credit]')];
      expect(links.map((link) => link.getAttribute('data-symbol-credit'))).toEqual(
        credits.map((credit) => credit.file),
      );
      const template = ATLAS_EXTRA_MESSAGES[lang].facts.symbolCredit;
      const mapText = symbolAttributionText();
      const groups = [...block.querySelectorAll('[data-symbol-credit-group]')];
      credits.forEach((credit, position) => {
        const link = links[position];
        expect(link).toHaveAttribute('href', credit.commonsPage);
        expect(link?.textContent).toMatch(/\.svg$/i);
        // The line holding the link carries the entry-footer wording for that file.
        const line = groups.find((group) => group.contains(link ?? null));
        expect(
          line?.textContent?.startsWith(
            template.replace('{author}', credit.author).replace('{license}', credit.license),
          ),
        ).toBe(true);
        expect(mapText).toContain(`${credit.author} (${credit.license})`);
      });
      // Identical credits are given once, not repeated per file.
      const texts = groups.map((group) => group.firstChild?.textContent);
      expect(new Set(texts).size).toBe(texts.length);
    },
  );
});
