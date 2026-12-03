import {
  type AppTheme,
  computeJourneyCoverage,
  type JourneyRideInput,
  type JourneySnapshot,
  type Locale,
  type SkId,
} from '@senkiro/contracts';
import { kansaiTrackGraph } from '@senkiro/data-kansai';
import {
  getKansaiStationMunicipalityEvidence,
  KANSAI_MUNICIPALITY_VERSION,
} from '@senkiro/data-kansai/municipalities';
import '@senkiro/ui-kit/base.css';
import '@senkiro/ui-kit/tokens.css';
import { StrictMode, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { AtlasJourneyPanel } from '../../../apps/web/src/features/atlas/journey/index.ts';
import {
  JourneyWorkspace,
  listLineOrderedSegments,
} from '../../../apps/web/src/features/journey/index.ts';
import { VehicleDetailPanel } from '../../../apps/web/src/features/vehicles/index.ts';
import {
  type CameraPreset,
  type LodMode,
  ROLLING_STOCK_CATALOG,
  type RollingStockControllerStats,
  RollingStockGlbCache,
  RollingStockStage,
} from '../src/index.ts';
import './preview.css';

declare global {
  interface Window {
    __rollingStockPreview?: {
      ready: boolean;
      stats: RollingStockControllerStats | null;
      cacheStats: ReturnType<RollingStockGlbCache['getStats']>;
    };
  }
}

const params = new URLSearchParams(window.location.search);
const scene = params.get('scene') ?? 'vehicle-showcase';
const theme = (params.get('theme') === 'dark' ? 'dark' : 'light') as AppTheme;
const langParam = params.get('lang');
const lang = (langParam === 'ja' || langParam === 'en' ? langParam : 'zh-CN') as Locale;
const seriesId = (params.get('series') ?? 'sk:vehicle:jp:jr-west-223') as SkId<'vehicle'>;
const preset = (params.get('preset') ?? 'showcase') as CameraPreset;
const lodMode = (params.get('lod') ?? 'auto') as LodMode;
const forceFallback = params.get('forceFallback') === '1';

document.documentElement.setAttribute('data-theme', theme);
document.documentElement.setAttribute('lang', lang);

const sharedCache = new RollingStockGlbCache();
window.__rollingStockPreview = {
  ready: scene !== 'vehicle-showcase',
  stats: null,
  cacheStats: sharedCache.getStats(),
};

function buildFixtureSnapshot(): {
  snapshot: JourneySnapshot;
  litSegmentId: SkId<'segment'> | null;
} {
  const kyotoSegs = listLineOrderedSegments(
    kansaiTrackGraph,
    'sk:line:kansai:jr-west-kyoto' as SkId<'line'>,
  );
  const tanimachiSegs = listLineOrderedSegments(
    kansaiTrackGraph,
    'sk:line:kansai:osaka-metro-tanimachi' as SkId<'line'>,
  );
  const s1 = kyotoSegs[0];
  const s2 = kyotoSegs[1];
  const t1 = tanimachiSegs[0];

  const rides: JourneyRideInput[] = [];
  if (s1 && s2) {
    const osakaEv = getKansaiStationMunicipalityEvidence(
      'sk:station:kansai:jr-west-osaka',
      '2026-12-03',
      KANSAI_MUNICIPALITY_VERSION,
    );
    const kyotoEv = getKansaiStationMunicipalityEvidence(
      'sk:station:kansai:jr-west-kyoto',
      '2026-12-03',
      KANSAI_MUNICIPALITY_VERSION,
    );
    rides.push({
      ride: {
        id: 'sk:ride:kansai:fixture-kyoto-1',
        travelDate: '2026-12-03',
        originStationId: 'sk:station:kansai:jr-west-osaka',
        destinationStationId: 'sk:station:kansai:jr-west-kyoto',
        segmentIds: [s1.id, s2.id],
        lineId: 'sk:line:kansai:jr-west-kyoto',
        vehicleSeriesId: 'sk:vehicle:jp:jr-west-225',
        trainNumber: '3456M',
        farePaidYen: 580,
        notes: '新快速 JR京都線（大阪→京都・代表区段夹具演示）',
        externalIds: {},
        names: { ja: null, ja_kana: null, zh: null, en: null },
        provenance: {
          sourceIds: ['sk:source:user:self-reported'],
          dataNature: 'unknown',
          lastVerifiedAt: null,
        },
        validFrom: null,
        validTo: null,
        createdAt: '2026-12-03T08:00:00Z',
        updatedAt: '2026-12-03T08:00:00Z',
      },
      segments: [
        {
          rideId: 'sk:ride:kansai:fixture-kyoto-1',
          segmentId: s1.id,
          direction: 'forward',
          operatingKm: s1.operatingKm,
        },
        {
          rideId: 'sk:ride:kansai:fixture-kyoto-1',
          segmentId: s2.id,
          direction: 'forward',
          operatingKm: s2.operatingKm,
        },
      ],
      visits: [
        {
          rideId: 'sk:ride:kansai:fixture-kyoto-1',
          stationId: 'sk:station:kansai:jr-west-osaka',
          visitKind: 'boarded',
        },
        {
          rideId: 'sk:ride:kansai:fixture-kyoto-1',
          stationId: 'sk:station:kansai:jr-west-kyoto',
          visitKind: 'alighted',
        },
      ],
      municipalities: [osakaEv, kyotoEv].filter(
        (item): item is NonNullable<typeof item> => item !== null,
      ),
    });
  }

  if (t1) {
    rides.push({
      ride: {
        id: 'sk:ride:kansai:fixture-metro-free',
        travelDate: '2026-12-02',
        originStationId: t1.fromStationId,
        destinationStationId: t1.toStationId,
        segmentIds: [t1.id],
        lineId: 'sk:line:kansai:osaka-metro-tanimachi',
        vehicleSeriesId: null,
        trainNumber: null,
        farePaidYen: 0,
        notes: '谷町線（0日元免费乘车＋未披露营业公里区段演示）',
        externalIds: {},
        names: { ja: null, ja_kana: null, zh: null, en: null },
        provenance: {
          sourceIds: ['sk:source:user:self-reported'],
          dataNature: 'unknown',
          lastVerifiedAt: null,
        },
        validFrom: null,
        validTo: null,
        createdAt: '2026-12-02T10:00:00Z',
        updatedAt: '2026-12-02T10:00:00Z',
      },
      segments: [
        {
          rideId: 'sk:ride:kansai:fixture-metro-free',
          segmentId: t1.id,
          direction: 'forward',
          operatingKm: t1.operatingKm,
        },
      ],
      visits: [
        {
          rideId: 'sk:ride:kansai:fixture-metro-free',
          stationId: t1.fromStationId,
          visitKind: 'boarded',
        },
        {
          rideId: 'sk:ride:kansai:fixture-metro-free',
          stationId: 'sk:station:kansai:kintetsu-takeda',
          visitKind: 'transferred',
        },
        {
          rideId: 'sk:ride:kansai:fixture-metro-free',
          stationId: 'sk:station:kansai:jr-central-kyoto',
          visitKind: 'alighted',
        },
      ],
    });
  }

  const litSegs = rides.flatMap((r) => r.ride.segmentIds);
  const coverage = computeJourneyCoverage(kansaiTrackGraph.segments, litSegs);
  return {
    litSegmentId: s1?.id ?? null,
    snapshot: {
      query: {
        region: 'kansai',
        trackVersion: 'kansai-v1',
        municipalityVersion: KANSAI_MUNICIPALITY_VERSION,
        catalogDate: '2026-12-03',
      },
      timeline: rides,
      coverage,
      counts: {
        riddenSegments: coverage.riddenSegments,
        visitedStations: 4,
        municipalities: 2,
        prefectures: 2,
        vehicleSeries: 1,
      },
      highlights: {
        segmentIds: litSegs,
        stationIds: [
          'sk:station:kansai:jr-west-osaka',
          'sk:station:kansai:jr-west-kyoto',
          'sk:station:kansai:kintetsu-takeda',
          'sk:station:kansai:jr-central-kyoto',
        ],
        municipalityCodes: ['27127', '26106'],
        prefectureCodes: ['27', '26'],
        vehicleSeriesIds: ['sk:vehicle:jp:jr-west-225'],
      },
    },
  };
}

function PreviewApp() {
  const [{ snapshot, litSegmentId }] = useState(() => buildFixtureSnapshot());
  const seriesItem =
    ROLLING_STOCK_CATALOG.find((item) => item.id === seriesId) ?? ROLLING_STOCK_CATALOG[0];

  const handleStageStats = (stats: RollingStockControllerStats) => {
    window.__rollingStockPreview = {
      ready: stats.framesRendered > 0 || !stats.webglAvailable,
      stats,
      cacheStats: sharedCache.getStats(),
    };
  };

  return (
    <main className="fixtureShell">
      <div className="fixtureBanner">
        <span className="fixtureTag">
          LOCAL COMPONENT FIXTURE (P3-S3 · Component Verification Only)
        </span>
        <span>
          scene={scene} · theme={theme} · lang={lang}
        </span>
      </div>

      {scene === 'vehicle-showcase' ? (
        <RollingStockStage
          seriesId={seriesId}
          theme={theme}
          lang={lang}
          initialPreset={preset}
          initialLodMode={lodMode}
          forceFallback={forceFallback}
          glbCache={sharedCache}
          onStatsChange={handleStageStats}
        />
      ) : null}

      {scene === 'atlas-partial' ? (
        <AtlasJourneyPanel
          trackGraph={kansaiTrackGraph}
          snapshot={snapshot}
          lang={lang}
          theme={theme}
          initialMode="line"
          initialSelectedSegmentId={litSegmentId}
        />
      ) : null}

      {scene === 'atlas-municipality' ? (
        <AtlasJourneyPanel
          trackGraph={kansaiTrackGraph}
          snapshot={snapshot}
          lang={lang}
          theme={theme}
          initialMode="municipality"
          initialSelectedMunicipalityCode="26106"
          initialShowSources
        />
      ) : null}

      {scene === 'journey-timeline' ? (
        <JourneyWorkspace
          snapshot={snapshot}
          trackGraph={kansaiTrackGraph}
          vehicles={ROLLING_STOCK_CATALOG}
          lang={lang}
          callbacks={{
            confirmRides: async () => ({ ok: true, value: { rideIds: [] } }),
            editRide: async () => ({ ok: true, value: { rideIds: [] } }),
            undoRide: async () => ({ ok: true, value: { rideIds: [] } }),
            deleteRide: async () => ({ ok: true, value: { rideIds: [] } }),
          }}
          onRefresh={() => {}}
        />
      ) : null}

      {scene === 'manual-segment' ? (
        <JourneyWorkspace
          snapshot={snapshot}
          trackGraph={kansaiTrackGraph}
          vehicles={ROLLING_STOCK_CATALOG}
          lang={lang}
          initialComposerOpen
          callbacks={{
            confirmRides: async () => ({ ok: true, value: { rideIds: [] } }),
            editRide: async () => ({ ok: true, value: { rideIds: [] } }),
            undoRide: async () => ({ ok: true, value: { rideIds: [] } }),
            deleteRide: async () => ({ ok: true, value: { rideIds: [] } }),
          }}
          onRefresh={() => {}}
        />
      ) : null}

      {scene === 'review-drafts' ? (
        <JourneyWorkspace
          snapshot={snapshot}
          trackGraph={kansaiTrackGraph}
          vehicles={ROLLING_STOCK_CATALOG}
          lang={lang}
          initialRouteDrafts={{
            travelDate: '2026-12-03',
            drafts: [
              {
                travelDate: '2026-12-03',
                originStationId: 'sk:station:kansai:hankyu-ksj-006010',
                destinationStationId: 'sk:station:kansai:hankyu-ksj-005967',
                segmentIds: [
                  'sk:segment:kansai:hankyu-arashiyama-hankyu-ksj-005967-hankyu-ksj-006010',
                ],
                lineId: 'sk:line:kansai:hankyu-arashiyama',
                vehicleSeriesId: null,
                trainNumber: 'A1205',
                farePaidYen: 170,
                notes: null,
                externalIds: {},
                names: { ja: '嵐山線', ja_kana: null, zh: '岚山线', en: 'Arashiyama Line' },
                provenance: {
                  sourceIds: ['sk:source:hankyu:timetable'],
                  dataNature: 'derived',
                  lastVerifiedAt: '2026-12-01',
                },
                validFrom: '2026-01-01',
                validTo: null,
              },
              {
                travelDate: '2026-12-03',
                originStationId: 'sk:station:kansai:hankyu-ksj-006010',
                destinationStationId: 'sk:station:kansai:hankyu-ksj-005967',
                segmentIds: [
                  'sk:segment:kansai:hankyu-arashiyama-hankyu-ksj-005967-hankyu-ksj-006010',
                ],
                lineId: 'sk:line:kansai:hankyu-arashiyama',
                vehicleSeriesId: null,
                trainNumber: 'SYN-01',
                farePaidYen: 170,
                notes: null,
                externalIds: {},
                names: { ja: '合成候補', ja_kana: null, zh: '合成方案', en: 'Synthetic' },
                provenance: {
                  sourceIds: ['sk:source:synthetic:demo'],
                  dataNature: 'synthetic',
                  lastVerifiedAt: null,
                },
                validFrom: null,
                validTo: null,
              },
            ],
            skipped: [{ legId: 'leg-kintetsu-through-3', reason: 'missing-segments' }],
          }}
          callbacks={{
            confirmRides: async () => ({ ok: true, value: { rideIds: [] } }),
            editRide: async () => ({ ok: true, value: { rideIds: [] } }),
            undoRide: async () => ({ ok: true, value: { rideIds: [] } }),
            deleteRide: async () => ({ ok: true, value: { rideIds: [] } }),
          }}
          onRefresh={() => {}}
        />
      ) : null}

      {scene === 'vehicle-detail' && seriesItem ? (
        <VehicleDetailPanel
          series={seriesItem}
          snapshot={snapshot}
          trackGraph={kansaiTrackGraph}
          theme={theme}
          lang={lang}
          forceFallback={forceFallback}
          stageComponent={(props) => (
            <RollingStockStage
              seriesId={props.seriesId}
              theme={props.theme}
              lang={props.lang}
              forceFallback={props.forceFallback ?? false}
              glbCache={sharedCache}
              onStatsChange={handleStageStats}
            />
          )}
          onAssignVehicle={() => {}}
        />
      ) : null}
    </main>
  );
}

const rootEl = document.getElementById('root');
if (rootEl) {
  createRoot(rootEl).render(
    <StrictMode>
      <PreviewApp />
    </StrictMode>,
  );
}
