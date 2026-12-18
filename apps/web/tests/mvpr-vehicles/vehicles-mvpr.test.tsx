// @vitest-environment jsdom
import type { SkId } from '@senkiro/contracts';
import { kansaiTrackGraph } from '@senkiro/data-kansai';
import {
  clearPreviewImageCache,
  FEATURED_VEHICLE_SERIES_IDS,
  ROLLING_STOCK_CATALOG,
  RollingStockPreview,
  RollingStockStage,
} from '@senkiro/rolling-stock';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { listLineOrderedSegments } from '../../src/features/journey/index.ts';
import {
  VehicleDetailPanel,
  VehicleGallery,
  type VehicleStageProps,
} from '../../src/features/vehicles/index.ts';
import { VEHICLES_MESSAGES } from '../../src/features/vehicles/vehicles-messages.ts';
import {
  createTestQuery,
  MemoryJourneyStoreFixture,
} from '../journey-vehicles/journey-test-harness.ts';

function MockStage({ seriesId, theme, forceFallback }: VehicleStageProps) {
  return (
    <div
      data-mock-stage={seriesId}
      data-theme={theme}
      data-force-fallback={forceFallback ? 'true' : 'false'}
    >
      Mock Stage ({seriesId})
    </div>
  );
}

describe('P3.5-W1-S5 S4 Vehicle gallery preview, attribution, focus and service boundaries', () => {
  beforeEach(() => {
    clearPreviewImageCache();
  });

  it('never calls onAssignVehicle while browsing, searching, switching series or viewing details', async () => {
    const store = new MemoryJourneyStoreFixture(kansaiTrackGraph);
    const snapRes = await store.readJourney(createTestQuery());
    if (!snapRes.ok) {
      throw new Error('Failed to read journey snapshot');
    }
    const assignSpy = vi.fn();

    render(
      <VehicleGallery
        catalog={ROLLING_STOCK_CATALOG}
        snapshot={snapRes.value}
        trackGraph={kansaiTrackGraph}
        theme="light"
        lang="zh-CN"
        stageComponent={MockStage}
        previewComponent={RollingStockPreview}
        onAssignVehicle={assignSpy}
      />,
    );

    const filter = screen.getByLabelText(/按服务筛选（仅关西机场线）/);
    fireEvent.change(filter, { target: { value: 'jr-west:kanku-rapid' } });

    const search = screen.getByLabelText(/手动检索车型/);
    fireEvent.change(search, { target: { value: '281' } });
    fireEvent.change(search, { target: { value: '' } });
    fireEvent.change(filter, { target: { value: '' } });

    const card223 = document.querySelector<HTMLButtonElement>(
      '[data-series-card="sk:vehicle:jp:jr-west-223"]',
    );
    expect(card223).not.toBeNull();
    if (card223) {
      fireEvent.click(card223);
    }

    const nextBtn = document.querySelector<HTMLButtonElement>('[data-series-next]');
    expect(nextBtn).not.toBeNull();
    if (nextBtn) {
      fireEvent.click(nextBtn);
    }
    const prevBtn = document.querySelector<HTMLButtonElement>('[data-series-prev]');
    expect(prevBtn).not.toBeNull();
    if (prevBtn) {
      fireEvent.click(prevBtn);
    }

    const backBtn = document.querySelector<HTMLButtonElement>('[data-vehicle-back]');
    expect(backBtn).not.toBeNull();
    if (backBtn) {
      fireEvent.click(backBtn);
    }

    expect(assignSpy).not.toHaveBeenCalled();
  });

  it('renders licensed Wikimedia Commons photo, attribution and distinct model caption without the identification table for all 6 featured series', async () => {
    const store = new MemoryJourneyStoreFixture(kansaiTrackGraph);
    const snapRes = await store.readJourney(createTestQuery());
    if (!snapRes.ok) {
      throw new Error('Failed to read journey snapshot');
    }

    render(
      <VehicleGallery
        catalog={ROLLING_STOCK_CATALOG}
        snapshot={snapRes.value}
        trackGraph={kansaiTrackGraph}
        theme="dark"
        lang="zh-CN"
        stageComponent={MockStage}
        previewComponent={RollingStockPreview}
      />,
    );

    const firstCard = document.querySelector<HTMLButtonElement>(
      '[data-series-card="sk:vehicle:jp:jr-west-223"]',
    );
    expect(firstCard).not.toBeNull();
    if (firstCard) {
      fireEvent.click(firstCard);
    }

    const seen = new Set<string>();
    for (let i = 0; i < FEATURED_VEHICLE_SERIES_IDS.length; i += 1) {
      const detail = document.querySelector('[data-vehicle-detail]');
      const seriesId = detail?.getAttribute('data-vehicle-detail') ?? '';
      seen.add(seriesId);

      // Model vs photo separation
      const modelFig = document.querySelector('[data-vehicle-model-figure]');
      expect(modelFig?.textContent).toContain('3D 示意模型（非实拍）');
      const photoFig = document.querySelector('[data-vehicle-photo]');
      expect(photoFig).not.toBeNull();
      expect(photoFig?.textContent).toContain('实拍照片（非 3D 模型）');

      const img = photoFig?.querySelector('img');
      expect(img?.getAttribute('src')).toMatch(
        /^https:\/\/upload\.wikimedia\.org\/wikipedia\/commons\//,
      );

      const attribution = photoFig?.querySelector('[data-photo-attribution]');
      expect(attribution?.textContent).toContain('Wikimedia Commons');
      const links = attribution?.querySelectorAll('a') ?? [];
      expect(links.length).toBeGreaterThanOrEqual(2);
      expect(links[0]?.getAttribute('href')).toMatch(/^https:\/\/creativecommons\.org\/licenses\//);
      expect(links[1]?.getAttribute('href')).toMatch(
        /^https:\/\/commons\.wikimedia\.org\/wiki\/File:/,
      );

      expect(detail?.querySelector('[data-identification-table]')).toBeNull();
      expect(detail?.querySelector('[data-feature-key]')).toBeNull();
      expect(detail?.textContent).not.toContain('外观判别特征表');

      if (seriesId === 'sk:vehicle:jp:jr-west-223' || seriesId === 'sk:vehicle:jp:jr-west-225') {
        expect(document.querySelector('[data-contrast-223-225]')).not.toBeNull();
      } else {
        expect(document.querySelector('[data-contrast-223-225]')).toBeNull();
      }

      const nextBtn = document.querySelector<HTMLButtonElement>('[data-series-next]');
      if (nextBtn) {
        fireEvent.click(nextBtn);
      }
    }

    expect(seen.size).toBe(6);

    // Archived series shows honest empty photo state
    const backBtn = document.querySelector<HTMLButtonElement>('[data-vehicle-back]');
    if (backBtn) {
      fireEvent.click(backBtn);
    }
    fireEvent.click(screen.getByRole('button', { name: '含归档全系列' }));
    const archivedCard = document.querySelector<HTMLButtonElement>(
      '[data-series-card="sk:vehicle:jp:jr-east-e235-0"]',
    );
    expect(archivedCard).not.toBeNull();
    if (archivedCard) {
      fireEvent.click(archivedCard);
    }
    expect(document.querySelector('[data-vehicle-photo-empty]')).not.toBeNull();
  });

  it('restores focus to the originating card and restores scroll position when returning from detail', async () => {
    const store = new MemoryJourneyStoreFixture(kansaiTrackGraph);
    const snapRes = await store.readJourney(createTestQuery());
    if (!snapRes.ok) {
      throw new Error('Failed to read journey snapshot');
    }

    const scroller = document.createElement('div');
    scroller.style.overflowY = 'auto';
    Object.defineProperty(scroller, 'scrollHeight', { value: 1200, configurable: true });
    Object.defineProperty(scroller, 'clientHeight', { value: 500, configurable: true });
    scroller.scrollTop = 260;
    document.body.appendChild(scroller);

    render(
      <VehicleGallery
        catalog={ROLLING_STOCK_CATALOG}
        snapshot={snapRes.value}
        trackGraph={kansaiTrackGraph}
        theme="light"
        lang="zh-CN"
        stageComponent={MockStage}
        previewComponent={RollingStockPreview}
      />,
      { container: scroller },
    );

    const card80000 = document.querySelector<HTMLButtonElement>(
      '[data-series-card="sk:vehicle:jp:kintetsu-80000"]',
    );
    expect(card80000).not.toBeNull();
    if (card80000) {
      fireEvent.click(card80000);
    }

    expect(scroller.scrollTop).toBe(0);
    const nextBtn = document.querySelector<HTMLButtonElement>('[data-series-next]');
    if (nextBtn) {
      fireEvent.click(nextBtn);
    }

    const backBtn = document.querySelector<HTMLButtonElement>('[data-vehicle-back]');
    expect(backBtn).not.toBeNull();
    if (backBtn) {
      fireEvent.click(backBtn);
    }

    const restoredCard = document.querySelector<HTMLButtonElement>(
      '[data-series-card="sk:vehicle:jp:kintetsu-80000"]',
    );
    expect(restoredCard).not.toBeNull();
    expect(document.activeElement).toBe(restoredCard);
    expect(scroller.scrollTop).toBe(260);
    scroller.remove();
  });

  it('separates service candidates from manual search results and displays evidence gaps', async () => {
    const store = new MemoryJourneyStoreFixture(kansaiTrackGraph);
    const snapRes = await store.readJourney(createTestQuery());
    if (!snapRes.ok) {
      throw new Error('Failed to read journey snapshot');
    }

    render(
      <VehicleGallery
        catalog={ROLLING_STOCK_CATALOG}
        snapshot={snapRes.value}
        trackGraph={kansaiTrackGraph}
        theme="light"
        lang="zh-CN"
        stageComponent={MockStage}
        previewComponent={RollingStockPreview}
      />,
    );

    const filter = screen.getByLabelText(/按服务筛选（仅关西机场线）/);
    const search = screen.getByLabelText(/手动检索车型/);

    fireEvent.change(filter, { target: { value: 'jr-west:kanku-rapid' } });
    fireEvent.change(search, { target: { value: '281' } });

    const candidateSection = document.querySelector<HTMLElement>(
      '[data-service-candidates-section]',
    );
    const searchSection = document.querySelector<HTMLElement>('[data-manual-search-section]');
    expect(candidateSection).not.toBeNull();
    expect(searchSection).not.toBeNull();

    if (candidateSection && searchSection) {
      const candidateCards = candidateSection.querySelectorAll('[data-series-card]');
      expect(Array.from(candidateCards).map((el) => el.getAttribute('data-series-card'))).toEqual([
        'sk:vehicle:jp:jr-west-223',
        'sk:vehicle:jp:jr-west-225',
      ]);

      const card281 = searchSection.querySelector('[data-series-card="sk:vehicle:jp:jr-west-281"]');
      expect(card281).not.toBeNull();
      expect(card281?.getAttribute('data-choice-basis')).toBe('manual-search');
      expect(card281?.getAttribute('data-in-service-candidates')).toBe('false');
      expect(within(searchSection).getByText(/手动检索 · 不在该服务候选内/)).toBeInTheDocument();
    }

    fireEvent.change(search, { target: { value: '' } });
    fireEvent.change(filter, { target: { value: 'jr-west:haruka' } });
    expect(document.querySelector('[data-external-candidates]')?.textContent).toContain('271');

    fireEvent.change(filter, { target: { value: 'jr-west:airport-local' } });
    const gapCandidateSection = document.querySelector('[data-service-candidates-section]');
    expect(gapCandidateSection?.querySelectorAll('[data-series-card]')).toHaveLength(0);
    expect(document.querySelector('[data-evidence-gap]')?.textContent).toContain('A-U01');
  });

  it('renders distinct static silhouettes and stays clickable when WebGL is unavailable', async () => {
    const store = new MemoryJourneyStoreFixture(kansaiTrackGraph);
    const snapRes = await store.readJourney(createTestQuery());
    if (!snapRes.ok) {
      throw new Error('Failed to read journey snapshot');
    }

    render(
      <VehicleGallery
        catalog={ROLLING_STOCK_CATALOG}
        snapshot={snapRes.value}
        trackGraph={kansaiTrackGraph}
        theme="light"
        lang="zh-CN"
        stageComponent={RollingStockStage}
        previewComponent={RollingStockPreview}
      />,
    );

    await waitFor(() => {
      const previews = document.querySelectorAll('[data-series-preview]');
      expect(previews).toHaveLength(6);
      for (const p of previews) {
        expect(p.getAttribute('data-preview-mode')).toBe('silhouette');
      }
    });

    const profiles = Array.from(document.querySelectorAll('[data-silhouette-profile]')).map((el) =>
      el.getAttribute('data-silhouette-profile'),
    );
    expect(profiles).toEqual(['flat', 'stepped', 'rounded', 'flat', 'wedge', 'beak']);

    // Clicking a card in non-WebGL mode still opens detail with static SVG stage fallback
    const cardN700s = document.querySelector<HTMLButtonElement>(
      `[data-series-card="${'sk:vehicle:jp:shinkansen-n700s' as SkId<'vehicle'>}"]`,
    );
    expect(cardN700s).not.toBeNull();
    if (cardN700s) {
      fireEvent.click(cardN700s);
    }
    expect(document.querySelector('[data-webgl-fallback] svg')).not.toBeNull();
  });
});

describe('E7 official facts and permissions', () => {
  it.each([
    [
      'zh-CN',
      '官方事实来源与许可',
      '京阪 8000 系车辆简介（Elegant Saloon）',
      '运营方公开规格，仅引用事实，未使用标志或官方图片。',
      '来源原文与署名',
    ],
    [
      'ja',
      '公式出典・ライセンス',
      '車両紹介 8000系（エレガント・サルーン）',
      '事業者の公開仕様。事実のみを参照し、ロゴや公式画像は使用していません。',
      '出典の原文とクレジット',
    ],
    [
      'en',
      'Official sources & license',
      'Keihan 8000 Series vehicle guide (Elegant Saloon)',
      'Public operator specifications. Facts only. No logos or official images are used.',
      'Original source and attribution',
    ],
  ] as const)(
    'localizes %s and preserves the original attribution and links',
    async (lang, heading, title, usage, original) => {
      const series = ROLLING_STOCK_CATALOG.find(({ id }) => id === 'sk:vehicle:jp:keihan-8000');
      const source = series?.sources.find(({ id }) => id === 'sk:source:jp:keihan-8000-official');
      if (!series || !source?.url || !source.licenseUrl) {
        throw new Error('Missing official source');
      }
      const store = new MemoryJourneyStoreFixture(kansaiTrackGraph);
      const snapshot = await store.readJourney(createTestQuery());
      if (!snapshot.ok) {
        throw new Error('Failed to read journey');
      }
      render(
        <VehicleDetailPanel
          series={series}
          snapshot={snapshot.value}
          trackGraph={kansaiTrackGraph}
          theme="light"
          lang={lang}
          stageComponent={MockStage}
        />,
      );
      expect(screen.getByText(heading)).toBeVisible();
      expect(screen.getByText(usage)).toBeVisible();
      expect(screen.getByRole('link', { name: title })).toHaveAttribute('href', source.url);
      const citation = screen.getByRole('link', { name: title }).closest('li');
      if (!citation) {
        throw new Error('Missing official citation');
      }
      expect(
        within(citation)
          .getAllByRole('link')
          .map((link) => link.getAttribute('href')),
      ).toContain(source.licenseUrl);
      fireEvent.click(within(citation).getByText(original));
      expect(within(citation).getByText(source.attributionText, { exact: true })).toBeVisible();
      expect(within(citation).getByText(source.license, { exact: true })).toBeVisible();
      expect(screen.getByText(/^AGPL-3.0-only/, { selector: 'p' })).toBeVisible();
    },
  );
});

describe('W6-S6 (E11) service filter scope notice', () => {
  it.each(['zh-CN', 'ja', 'en'] as const)(
    'shows localized short label and accessible scope hint for %s with empty rides',
    async (lang) => {
      const m = VEHICLES_MESSAGES[lang];
      const store = new MemoryJourneyStoreFixture(kansaiTrackGraph);
      const snapRes = await store.readJourney(createTestQuery());
      if (!snapRes.ok) {
        throw new Error('Failed to read empty journey snapshot');
      }

      render(
        <VehicleGallery
          catalog={ROLLING_STOCK_CATALOG}
          snapshot={snapRes.value}
          trackGraph={kansaiTrackGraph}
          theme="light"
          lang={lang}
          stageComponent={MockStage}
          previewComponent={RollingStockPreview}
        />,
      );

      const filter = screen.getByRole('combobox', { name: m.serviceFilterLabel });
      expect(filter).toHaveValue('');
      const describedBy = filter.getAttribute('aria-describedby');
      expect(describedBy).toBeTruthy();
      const hintEl = describedBy ? document.getElementById(describedBy) : null;
      expect(hintEl).not.toBeNull();
      expect(hintEl).toHaveAttribute('data-service-filter-scope');
      expect(hintEl).toBeVisible();
      expect(hintEl).toHaveTextContent(m.serviceFilterScopeHint);
      expect(document.querySelector('[data-service-candidates-section]')).toBeNull();
      expect(document.querySelectorAll('[data-series-card]')).toHaveLength(
        FEATURED_VEHICLE_SERIES_IDS.length,
      );
    },
  );

  it('does not imply a selected ride when non-airport rides exist and clears filters cleanly', async () => {
    const kyotoLineId = 'sk:line:kansai:jr-west-kyoto' as SkId<'line'>;
    const seg = listLineOrderedSegments(kansaiTrackGraph, kyotoLineId)[0];
    if (!seg) {
      throw new Error('Missing JR Kyoto segment');
    }

    const store = new MemoryJourneyStoreFixture(kansaiTrackGraph);
    await store.confirmRides({
      confirmationKey: 'w6-s6-non-airport-ride',
      travelDate: '2026-12-05',
      legs: [
        {
          ride: {
            id: 'sk:ride:kansai:w6-s6-jr-kyoto',
            travelDate: '2026-12-05',
            originStationId: seg.fromStationId,
            destinationStationId: seg.toStationId,
            segmentIds: [seg.id],
            lineId: kyotoLineId,
            vehicleSeriesId: null,
            trainNumber: null,
            farePaidYen: null,
            notes: null,
            externalIds: {},
            names: { ja: null, ja_kana: null, zh: null, en: null },
            provenance: {
              sourceIds: ['sk:source:user:self-reported'],
              dataNature: 'unknown',
              lastVerifiedAt: null,
            },
            validFrom: null,
            validTo: null,
            createdAt: '2026-12-05T00:00:00Z',
            updatedAt: '2026-12-05T00:00:00Z',
          },
          segments: [
            {
              rideId: 'sk:ride:kansai:w6-s6-jr-kyoto',
              segmentId: seg.id,
              direction: 'forward',
              operatingKm: seg.operatingKm,
            },
          ],
          visits: [
            {
              rideId: 'sk:ride:kansai:w6-s6-jr-kyoto',
              stationId: seg.fromStationId,
              visitKind: 'boarded',
            },
            {
              rideId: 'sk:ride:kansai:w6-s6-jr-kyoto',
              stationId: seg.toStationId,
              visitKind: 'alighted',
            },
          ],
        },
      ],
    });

    const snapRes = await store.readJourney(createTestQuery());
    if (!snapRes.ok) {
      throw new Error('Failed to read journey snapshot');
    }
    const assignSpy = vi.fn();
    const m = VEHICLES_MESSAGES['zh-CN'];

    render(
      <VehicleGallery
        catalog={ROLLING_STOCK_CATALOG}
        snapshot={snapRes.value}
        trackGraph={kansaiTrackGraph}
        theme="light"
        lang="zh-CN"
        stageComponent={MockStage}
        previewComponent={RollingStockPreview}
        onAssignVehicle={assignSpy}
      />,
    );

    const filter = screen.getByRole('combobox', { name: m.serviceFilterLabel });
    expect(filter).toHaveValue('');
    expect(document.querySelector('[data-service-filter-scope]')).toHaveTextContent(
      m.serviceFilterScopeHint,
    );
    expect(document.querySelectorAll('[data-card-ridden="true"]')).toHaveLength(0);

    fireEvent.change(filter, { target: { value: 'jr-west:kanku-rapid' } });
    const candidates = document.querySelector('[data-service-candidates-section]');
    expect(candidates).not.toBeNull();
    expect(
      Array.from(candidates?.querySelectorAll('[data-series-card]') ?? []).map((el) =>
        el.getAttribute('data-series-card'),
      ),
    ).toEqual(['sk:vehicle:jp:jr-west-223', 'sk:vehicle:jp:jr-west-225']);

    fireEvent.change(filter, { target: { value: '' } });
    expect(filter).toHaveValue('');
    expect(document.querySelector('[data-service-candidates-section]')).toBeNull();
    expect(document.querySelectorAll('[data-series-card]')).toHaveLength(
      FEATURED_VEHICLE_SERIES_IDS.length,
    );
    expect(assignSpy).not.toHaveBeenCalled();
  });
});
