import type { AppTheme, Locale, SkId } from '@senkiro/contracts';
import type { StationLiveBoardSnapshot, TokyoHubId } from '@senkiro/rail-3d-core/v2';
import {
  LIGHTING_PRESETS,
  type LightingPresetId,
  QUALITY_TIERS,
  type QualityTier,
} from '@senkiro/rail-3d-scene';
import {
  DIORAMA_SHOT_IDS,
  type DioramaShotId,
  type TrainAnchor,
} from '@senkiro/rail-3d-scene/v2-camera-sim';
import {
  createTokyoV2SceneEngine,
  formatSolarMinutesJst,
  type HeroDioramaAssetState,
  type TokyoV2DioramaId,
  type TokyoV2NetworkStatus,
  type TokyoV2SceneEngineController,
  type TokyoV2SceneMode,
  V2_PRESET_SOLAR_MINUTES_JST,
} from '@senkiro/rail-3d-scene/v2-engine';
import { formatTemplate } from '@senkiro/ui-kit';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  SHINJUKU_1F_LEVEL_ID,
  SHINJUKU_PLATFORM_13_14_ID,
  TOKYO_CORE_SANDBOX_CORRIDOR_ID,
  TOKYO_SANDBOX_HUBS,
} from './coverage.ts';
import { Rail3dAttributionDrawer } from './Rail3dAttributionDrawer.tsx';
import { Rail3dFallbackPanel } from './Rail3dFallbackPanel.tsx';
import styles from './Rail3dViewport.module.css';
import { useRail3dStore } from './rail-3d-store.ts';
import { RAIL_3D_HUD_MESSAGES, type Rail3dFallbackKind } from './runtime/hud-messages.ts';
import { createV2HeroRuntime, type V2HeroRuntime } from './runtime/v2-hero-loaders.ts';
import {
  loadTokyoV2CorridorsAsync,
  RAIL_3D_V2_QA_GLOBAL,
  type Rail3dV2QaHook,
  readLocalTokyoRiddenSegments,
} from './runtime/v2-sandbox-runtime.ts';
import { StationLiveBoardCard } from './StationLiveBoardCard.tsx';

export type V2CockpitView = 'sandbox' | 'diorama_shinjuku' | 'diorama_shibuya';

export interface TokyoV2SandboxViewportProps {
  readonly view: V2CockpitView;
  readonly lang: Locale;
  readonly theme: AppTheme;
  readonly onSwitchToCorridor: () => void;
  readonly onSwitchV2View: (next: V2CockpitView) => void;
  readonly onExitToAtlas: () => void;
  readonly onEnterShinjukuStation: (target: {
    level: string;
    selection: string;
    trackNumber: '14';
  }) => void;
  readonly onOpenShinjukuFallback: () => void;
}

const SIM_RATES = [1, 10, 60] as const;

/**
 * Sandbox only shows a platform departure card for the hub in focus (W4 P1-7): flying to Harajuku
 * must not leave Shinjuku Track 14's board pinned in the corner.
 */
export function isBoardForFocusedHub(
  board: StationLiveBoardSnapshot | null,
  hub: TokyoHubId | null,
): boolean {
  return board !== null && hub !== null && board.stationId === `sk:station:kanto:jr-east-${hub}`;
}

/** Real-fleet status across E235-0 / E233-0 / N700S: all GLB, none, or a partial swap. */
export type V2FleetMode = 'glb' | 'proxy' | 'mixed';

function fleetModeOf(appearance: Readonly<Record<string, 'glb' | 'proxy'>>): V2FleetMode {
  const values = Object.values(appearance);
  if (values.length > 0 && values.every((v) => v === 'glb')) {
    return 'glb';
  }
  return values.some((v) => v === 'glb') ? 'mixed' : 'proxy';
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * SENKIRO 3D v2 Exhibition Timetable Dual-Mode Viewport (`sandbox` + `diorama_shinjuku` / `diorama_shibuya`).
 *
 * Mounts `createTokyoV2SceneEngine()`, wires continuous 00:00–24:00 JST solar axis, 8 Tokyo hub
 * fly-to buttons, click-to-follow train placard, read-only local SQLite Tokyo footprint night glow,
 * free 360° diorama orbit/head-turn, live `StationLiveBoardSnapshot`, and honest Wave 2 slot status.
 */
export function TokyoV2SandboxViewport({
  view,
  lang,
  theme,
  onSwitchToCorridor,
  onSwitchV2View,
  onExitToAtlas,
  onEnterShinjukuStation,
  onOpenShinjukuFallback,
}: TokyoV2SandboxViewportProps) {
  const hud = RAIL_3D_HUD_MESSAGES[lang];
  const v2Copy = hud.v2;
  const injectedFault = useRail3dStore((state) => state.injectedFault);

  const engineMode: TokyoV2SceneMode = view === 'sandbox' ? 'sandbox' : 'diorama';
  const targetDiorama: TokyoV2DioramaId = view === 'diorama_shibuya' ? 'shibuya' : 'shinjuku';

  const [activeHub, setActiveHub] = useState<TokyoHubId | null>('shinjuku');
  const [activeShot, setActiveShot] = useState<DioramaShotId>('aerial');
  const [solarMinutesJst, setSolarMinutesJst] = useState<number>(V2_PRESET_SOLAR_MINUTES_JST.noon);
  const [lightingHint, setLightingHint] = useState<LightingPresetId>('noon');
  const [qualityTier, setQualityTier] = useState<QualityTier>('default');
  const [simPaused, setSimPaused] = useState<boolean>(prefersReducedMotion());
  const [simRate, setSimRate] = useState<number>(1);
  const [footprintEnabled, setFootprintEnabled] = useState<boolean>(true);
  const [footprintLitCount, setFootprintLitCount] = useState<number>(0);
  const [followingTrain, setFollowingTrain] = useState<TrainAnchor | null>(null);
  const [liveBoard, setLiveBoard] = useState<StationLiveBoardSnapshot | null>(null);
  const [heroAssetState, setHeroAssetState] = useState<HeroDioramaAssetState>('plateau_base_only');
  const [networkStatus, setNetworkStatus] = useState<TokyoV2NetworkStatus>('online');
  const [sharedFixturesCount, setSharedFixturesCount] = useState<number>(0);
  const [fleetMode, setFleetMode] = useState<V2FleetMode>('proxy');
  const [attributionOpen, setAttributionOpen] = useState<boolean>(false);
  const [runtimeFallback, setRuntimeFallback] = useState<{
    readonly kind: Rail3dFallbackKind;
    readonly detail?: string | null;
  } | null>(null);
  const [retryToken, setRetryToken] = useState<number>(0);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<TokyoV2SceneEngineController | null>(null);
  const lastWallMsRef = useRef<number>(0);
  const nextWallMs = useCallback((candidate?: number) => {
    const raw =
      candidate !== undefined && Number.isFinite(candidate) ? candidate : performance.now();
    const mono = Math.max(lastWallMsRef.current, raw);
    lastWallMsRef.current = mono;
    return mono;
  }, []);

  const liveRef = useRef({
    engineMode,
    targetDiorama,
    activeHub,
    activeShot,
    solarMinutesJst,
    qualityTier,
    simPaused,
    simRate,
    footprintEnabled,
    onSwitchV2View,
  });
  liveRef.current = {
    engineMode,
    targetDiorama,
    activeHub,
    activeShot,
    solarMinutesJst,
    qualityTier,
    simPaused,
    simRate,
    footprintEnabled,
    onSwitchV2View,
  };

  // Mount the V2 Tokyo 3D master scene engine
  useEffect(() => {
    if (retryToken < 0) {
      return undefined;
    }
    const canvas = canvasRef.current;
    if (canvas === null) {
      return undefined;
    }

    let disposed = false;
    let rafId = 0;
    let lastUiSyncMs = 0;
    let unsubscribeEvents: (() => void) | null = null;
    let heroRuntime: V2HeroRuntime | null = null;
    const fleetAbort = new AbortController();
    setRuntimeFallback(null);

    if (injectedFault === 'runtime_error' || injectedFault === 'bad_tile') {
      setRuntimeFallback({
        kind: injectedFault,
        detail: `Injected V2 fault: ${injectedFault}`,
      });
      return undefined;
    }

    void Promise.all([loadTokyoV2CorridorsAsync(), readLocalTokyoRiddenSegments()])
      .then(([corridors, footprintResult]) => {
        if (disposed || canvasRef.current === null) {
          return;
        }
        const init = liveRef.current;
        const width = Math.max(320, canvas.clientWidth || window.innerWidth || 1280);
        const height = Math.max(240, canvas.clientHeight || window.innerHeight || 720);
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const now0 = nextWallMs();
        const headless =
          injectedFault !== 'webgl2_unavailable' &&
          Reflect.get(globalThis, '__SENKIRO_RAIL_3D_HEADLESS__') === true;

        const engine = createTokyoV2SceneEngine({
          corridors,
          initialMode: init.engineMode,
          initialDiorama: init.targetDiorama,
          initialHub: init.activeHub ?? 'shinjuku',
          initialWallTimeMs: now0,
          initialSolarMinutesJst: init.solarMinutesJst,
          initialQualityTier: init.qualityTier,
          initialSimPaused: init.simPaused,
          initialSimRate: init.simRate,
          initialFootprintRides: footprintResult.rides,
          initialFootprintEnabled: init.footprintEnabled,
          reducedMotion: prefersReducedMotion(),
          headless,
          enableLiveNetworkStreaming: !headless && navigator.onLine !== false,
          canvas,
          width,
          height,
          dpr,
          ...(injectedFault === 'webgl2_unavailable' ? { glContextProbe: null } : {}),
        });
        engineRef.current = engine;

        unsubscribeEvents = engine.onEvent((event) => {
          if (disposed) {
            return;
          }
          if (event.type === 'webgl2_unavailable') {
            setRuntimeFallback({ kind: 'webgl2_unavailable', detail: event.reason });
          } else if (event.type === 'context_lost') {
            setRuntimeFallback({
              kind: 'context_lost',
              detail: `webglcontextlost @ ${Math.round(event.timestampMs)}ms`,
            });
          } else if (event.type === 'context_restored') {
            setRuntimeFallback(null);
          }
        });

        const caps = engine.mount(canvas);
        if (!caps.webgl2Supported) {
          setRuntimeFallback({
            kind: 'webgl2_unavailable',
            detail: 'WebGL2RenderingContext unavailable',
          });
          return;
        }

        // P3.5-3D-V2-W3-S2: real W2 assets attach only once WebGL2 is up. Headless stays inert
        // (parametric InstancedMesh fleet, built-in fixtures, honest plateau_base_only).
        const runtime = createV2HeroRuntime({ headless });
        heroRuntime = runtime;
        engine.setHeroDioramaLoader(runtime.heroDioramaLoader);
        engine.setSharedFixtureProvider(runtime.sharedFixtureProvider);
        void runtime.loadFleetTemplates(fleetAbort.signal).then((templates) => {
          for (const [series, template] of Object.entries(templates)) {
            // After dispose the engine's driver still takes ownership and releases the template.
            if (template) {
              engine.setTrainSeriesGlbTemplate(series, template);
            }
          }
          if (!disposed) {
            setFleetMode(fleetModeOf(engine.getState().trainFleetAppearance));
          }
        });

        const initialSnap = engine.step(now0);
        setActiveHub(initialSnap.activeHub);
        setLightingHint(initialSnap.lightingPresetHint);
        setFootprintLitCount(initialSnap.footprintLitCount);
        setFollowingTrain(initialSnap.followingTrain);
        setLiveBoard(initialSnap.activePlatformBoard);
        setHeroAssetState(initialSnap.heroAssetState);
        setNetworkStatus(initialSnap.networkStatus);

        const qaHook: Rail3dV2QaHook = {
          getState() {
            const s = engine.getState();
            return {
              mode: s.mode,
              activeDiorama: s.activeDiorama,
              heroAssetState: s.heroAssetState,
              activeHub: s.activeHub,
              solarMinutesJst: s.solarMinutesJst,
              solarAltitudeDeg: s.solarAltitudeDeg,
              followingTrainId: s.followingTrain?.trainId ?? null,
              trainCount: s.trainCount,
              footprintEnabled: s.footprintEnabled,
              footprintLitCount: s.footprintLitCount,
              footprintNightGlowGain: s.footprintNightGlowGain,
              networkStatus: s.networkStatus,
              activePlatformBoard: s.activePlatformBoard,
              plateauLoadedTileCount: s.plateauStats.loadedTileCount,
              plateauEstimatedBuildingCount: s.plateauStats.estimatedBuildingCount,
            };
          },
          setMode(nextMode, nextDiorama) {
            if (nextMode === 'sandbox') {
              liveRef.current.onSwitchV2View('sandbox');
            } else {
              liveRef.current.onSwitchV2View(
                nextDiorama === 'shibuya' ? 'diorama_shibuya' : 'diorama_shinjuku',
              );
            }
          },
          flyToHub(hub) {
            engine.flyToHub(hub);
            const s = engine.step(nextWallMs());
            setActiveHub(s.activeHub);
            setFollowingTrain(s.followingTrain);
          },
          setDioramaShot(shot) {
            engine.setDioramaShot(shot);
            setActiveShot(shot);
            engine.step(nextWallMs());
          },
          setSolarMinutesJst(minutes) {
            engine.setSolarMinutesJst(minutes);
            const s = engine.step(nextWallMs());
            setSolarMinutesJst(s.solarMinutesJst);
            setLightingHint(s.lightingPresetHint);
          },
          followTrainById(trainId) {
            const ok = engine.followTrainById(trainId);
            const s = engine.step(nextWallMs());
            setFollowingTrain(s.followingTrain);
            setActiveHub(s.activeHub);
            return ok;
          },
          releaseTrainFollow() {
            engine.releaseTrainFollow();
            const s = engine.step(nextWallMs());
            setFollowingTrain(s.followingTrain);
          },
          setFootprintEnabled(enabled) {
            engine.setFootprintEnabled(enabled);
            setFootprintEnabled(enabled);
          },
          previewFootprintSegments(segmentIds: readonly SkId<'segment'>[]) {
            engine.setFootprintRides(
              segmentIds.map((segmentId, index) => ({
                rideId: `sk:ride:kanto:qa-${index}` as SkId<'ride'>,
                segmentId,
              })),
            );
            const s = engine.step(nextWallMs());
            setFootprintLitCount(s.footprintLitCount);
            return s.footprintLitCount;
          },
        };
        Reflect.set(globalThis, RAIL_3D_V2_QA_GLOBAL, qaHook);

        const handleResize = () => {
          if (disposed || !canvasRef.current || !engineRef.current) {
            return;
          }
          const nextW = Math.max(320, canvasRef.current.clientWidth || window.innerWidth || 1280);
          const nextH = Math.max(240, canvasRef.current.clientHeight || window.innerHeight || 720);
          engineRef.current.setViewport(nextW, nextH, Math.min(window.devicePixelRatio || 1, 2));
        };
        window.addEventListener('resize', handleResize);

        const tick = (rawNow: number) => {
          if (disposed) {
            return;
          }
          const now = nextWallMs(rawNow);
          const snap = engine.step(now);
          if (now - lastUiSyncMs >= 160) {
            lastUiSyncMs = now;
            setFollowingTrain(snap.followingTrain);
            setLiveBoard(snap.activePlatformBoard);
            setHeroAssetState(snap.heroAssetState);
            setNetworkStatus(snap.networkStatus);
            setFootprintLitCount(snap.footprintLitCount);
            setSharedFixturesCount(snap.sharedFixturesCount);
            setFleetMode(fleetModeOf(snap.trainFleetAppearance));
          }
          rafId = window.requestAnimationFrame(tick);
        };
        rafId = window.requestAnimationFrame(tick);

        // Attach cleanup onto ref closure
        const cleanupResize = () => window.removeEventListener('resize', handleResize);
        const prevUnsub = unsubscribeEvents;
        unsubscribeEvents = () => {
          cleanupResize();
          prevUnsub?.();
          if (Reflect.get(globalThis, RAIL_3D_V2_QA_GLOBAL) === qaHook) {
            Reflect.deleteProperty(globalThis, RAIL_3D_V2_QA_GLOBAL);
          }
        };
      })
      .catch((error: unknown) => {
        if (!disposed) {
          setRuntimeFallback({
            kind: 'runtime_error',
            detail: error instanceof Error ? error.message : String(error),
          });
        }
      });

    return () => {
      disposed = true;
      window.cancelAnimationFrame(rafId);
      fleetAbort.abort();
      unsubscribeEvents?.();
      unsubscribeEvents = null;
      if (engineRef.current) {
        engineRef.current.dispose();
        engineRef.current = null;
      }
      // Engine first (hero / fixture / fleet GPU resources), then the Draco worker pool.
      heroRuntime?.dispose();
      heroRuntime = null;
    };
  }, [injectedFault, nextWallMs, retryToken]);

  // Synchronize view mode (`sandbox` / `diorama_shinjuku` / `diorama_shibuya`) into the live engine
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) {
      return;
    }
    if (engineMode === 'diorama') {
      engine.setMode('diorama', { dioramaId: targetDiorama, shot: liveRef.current.activeShot });
    } else {
      engine.setMode('sandbox', { hub: liveRef.current.activeHub ?? 'shinjuku' });
    }
    const snap = engine.step(nextWallMs());
    setActiveHub(snap.activeHub);
    setLiveBoard(snap.activePlatformBoard);
    setHeroAssetState(snap.heroAssetState);
    setFollowingTrain(snap.followingTrain);
  }, [engineMode, nextWallMs, targetDiorama]);

  // Close attribution drawer on Esc before letting overlay exit to Atlas
  useEffect(() => {
    if (!attributionOpen) {
      return undefined;
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setAttributionOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [attributionOpen]);

  const handleHubFlyTo = useCallback(
    (hub: TokyoHubId) => {
      if (view !== 'sandbox') {
        onSwitchV2View('sandbox');
      }
      setActiveHub(hub);
      const engine = engineRef.current;
      if (engine) {
        engine.flyToHub(hub);
        const snap = engine.step(nextWallMs());
        setFollowingTrain(snap.followingTrain);
        setLiveBoard(snap.activePlatformBoard);
      }
    },
    [nextWallMs, onSwitchV2View, view],
  );

  const handleShotSelect = useCallback(
    (shot: DioramaShotId) => {
      setActiveShot(shot);
      const engine = engineRef.current;
      if (engine) {
        engine.setDioramaShot(shot);
        engine.step(nextWallMs());
      }
    },
    [nextWallMs],
  );

  const handleSolarMinutesChange = useCallback(
    (minutes: number) => {
      setSolarMinutesJst(minutes);
      const engine = engineRef.current;
      if (engine) {
        engine.setSolarMinutesJst(minutes);
        const snap = engine.step(nextWallMs());
        setLightingHint(snap.lightingPresetHint);
      }
    },
    [nextWallMs],
  );

  const handleLightingPreset = useCallback(
    (preset: LightingPresetId) => {
      const targetMin = V2_PRESET_SOLAR_MINUTES_JST[preset];
      setSolarMinutesJst(targetMin);
      setLightingHint(preset);
      const engine = engineRef.current;
      if (engine) {
        engine.setLightingPreset(preset);
        engine.step(nextWallMs());
      }
    },
    [nextWallMs],
  );

  const handleQualitySelect = useCallback(
    (tier: QualityTier) => {
      setQualityTier(tier);
      engineRef.current?.setQualityTier(tier);
      engineRef.current?.step(nextWallMs());
    },
    [nextWallMs],
  );

  const handleTogglePlay = useCallback(() => {
    const nextPaused = !simPaused;
    setSimPaused(nextPaused);
    engineRef.current?.setSimPaused(nextWallMs(), nextPaused);
  }, [nextWallMs, simPaused]);

  const handleCycleRate = useCallback(() => {
    const idx = SIM_RATES.indexOf(simRate as (typeof SIM_RATES)[number]);
    const nextRate = SIM_RATES[(idx + 1) % SIM_RATES.length] ?? 1;
    setSimRate(nextRate);
    engineRef.current?.setSimRate(nextWallMs(), nextRate);
  }, [nextWallMs, simRate]);

  const handleToggleFootprint = useCallback(() => {
    const next = !footprintEnabled;
    setFootprintEnabled(next);
    engineRef.current?.setFootprintEnabled(next);
  }, [footprintEnabled]);

  const handleFollowFirstTrain = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) {
      return;
    }
    if (followingTrain) {
      engine.releaseTrainFollow();
      const snap = engine.step(nextWallMs());
      setFollowingTrain(snap.followingTrain);
      return;
    }
    engine.followTrainById('yamanote-inner#0');
    const snap = engine.step(nextWallMs());
    setFollowingTrain(snap.followingTrain);
    setActiveHub(snap.activeHub);
  }, [followingTrain, nextWallMs]);

  const handleResetCamera = useCallback(() => {
    engineRef.current?.resetCamera();
    engineRef.current?.step(nextWallMs());
  }, [nextWallMs]);

  const handleEnterShinjuku = useCallback(() => {
    onEnterShinjukuStation({
      level: SHINJUKU_1F_LEVEL_ID,
      selection: SHINJUKU_PLATFORM_13_14_ID,
      trackNumber: '14',
    });
  }, [onEnterShinjukuStation]);

  const footprintStatusLabel = !footprintEnabled
    ? v2Copy.footprint.offLabel
    : footprintLitCount > 0
      ? formatTemplate(v2Copy.footprint.litCount, { count: String(footprintLitCount) })
      : v2Copy.footprint.emptyCount;

  return (
    <div
      className={styles.viewport}
      data-rail-3d-viewport={TOKYO_CORE_SANDBOX_CORRIDOR_ID}
      data-rail-3d-mode={engineMode}
      data-rail-3d-v2-view={view}
      data-theme={theme}
      data-lighting={lightingHint}
      data-quality={qualityTier}
      data-hero-state={heroAssetState}
      data-rail-3d-fleet={fleetMode}
      data-rail-3d-fixtures={sharedFixturesCount}
      data-footprint-enabled={footprintEnabled ? 'true' : 'false'}
    >
      <canvas
        ref={canvasRef}
        className={styles.canvas}
        data-rail-3d-canvas=""
        tabIndex={0}
        aria-label={v2Copy.sandboxPlacard.title}
      />

      {runtimeFallback !== null ? (
        <Rail3dFallbackPanel
          kind={runtimeFallback.kind}
          detail={runtimeFallback.detail ?? null}
          lang={lang}
          onReturnAtlas={onExitToAtlas}
          onOpenShinjuku={onOpenShinjukuFallback}
          onRetry={() => setRetryToken((value) => value + 1)}
        />
      ) : (
        <>
          <header className={styles.topBar}>
            <div className={styles.placard} data-rail-3d-placard="">
              <div
                className={styles.modeTabRow}
                role="tablist"
                aria-label={v2Copy.modes.groupLabel}
                data-rail-3d-mode-tabs=""
              >
                <button
                  type="button"
                  role="tab"
                  className={styles.modeTab}
                  data-rail-3d-mode-tab="sandbox"
                  aria-selected={view === 'sandbox'}
                  onClick={() => onSwitchV2View('sandbox')}
                >
                  {v2Copy.modes.sandbox}
                </button>
                <button
                  type="button"
                  role="tab"
                  className={styles.modeTab}
                  data-rail-3d-mode-tab="diorama"
                  aria-selected={view !== 'sandbox'}
                  onClick={() => onSwitchToCorridor()}
                >
                  {v2Copy.modes.diorama}
                </button>
              </div>

              {view !== 'sandbox' ? (
                <div className={styles.subModeRow} data-rail-3d-diorama-tabs="">
                  <button
                    type="button"
                    className={styles.segmentButton}
                    data-rail-3d-submode="corridor"
                    aria-pressed={false}
                    onClick={onSwitchToCorridor}
                  >
                    {v2Copy.modes.subCorridor}
                  </button>
                  <button
                    type="button"
                    className={styles.segmentButton}
                    data-rail-3d-submode="diorama_shinjuku"
                    aria-pressed={view === 'diorama_shinjuku'}
                    onClick={() => onSwitchV2View('diorama_shinjuku')}
                  >
                    {v2Copy.modes.subShinjukuDiorama}
                  </button>
                  <button
                    type="button"
                    className={styles.segmentButton}
                    data-rail-3d-submode="diorama_shibuya"
                    aria-pressed={view === 'diorama_shibuya'}
                    onClick={() => onSwitchV2View('diorama_shibuya')}
                  >
                    {v2Copy.modes.subShibuyaDiorama}
                  </button>
                </div>
              ) : null}

              <div className={styles.placardRow}>
                <span className={styles.lineLabel}>{v2Copy.sandboxPlacard.eyebrow}</span>
                <span className={styles.stamp} data-honesty-stamp="simulated">
                  {v2Copy.sandboxPlacard.stampSimulated}
                </span>
              </div>

              <h2 className={styles.routeTitle}>
                {view === 'sandbox'
                  ? v2Copy.sandboxPlacard.title
                  : view === 'diorama_shibuya'
                    ? v2Copy.dioramaPlacard.shibuyaTitle
                    : v2Copy.dioramaPlacard.shinjukuTitle}
              </h2>

              <p
                className={styles.honestyNotice}
                data-rail-3d-hero-notice={view === 'sandbox' ? 'sandbox' : heroAssetState}
              >
                {view === 'sandbox'
                  ? v2Copy.sandboxPlacard.notice
                  : heroAssetState === 'mounted'
                    ? formatTemplate(v2Copy.dioramaPlacard.mountedNotice, {
                        place:
                          targetDiorama === 'shibuya'
                            ? v2Copy.dioramaPlacard.shibuyaPlace
                            : v2Copy.dioramaPlacard.shinjukuPlace,
                      })
                    : v2Copy.dioramaPlacard.baseOnlyNotice}
              </p>

              {networkStatus !== 'online' ? (
                <p className={styles.degradedPill} data-rail-3d-network={networkStatus}>
                  {v2Copy.sandboxPlacard.offlineNotice}
                </p>
              ) : null}
            </div>

            <div className={styles.topRightColumn}>
              <div className={styles.topActions}>
                <button
                  type="button"
                  className={styles.hudButton}
                  data-rail-3d-open-attribution=""
                  aria-expanded={attributionOpen}
                  onClick={() => setAttributionOpen((open) => !open)}
                >
                  {hud.placard.sourcesButton}
                </button>
                <button
                  type="button"
                  className={styles.hudButton}
                  data-rail-3d-exit="atlas"
                  onClick={onExitToAtlas}
                >
                  {hud.placard.exitButton}
                </button>
              </div>

              {followingTrain ? (
                <section
                  className={styles.followCard}
                  data-rail-3d-follow-card={followingTrain.trainId}
                  aria-label={v2Copy.follow.title}
                >
                  <div className={styles.followHead}>
                    <span className={styles.followEyebrow}>{v2Copy.follow.title}</span>
                    <button
                      type="button"
                      className={styles.segmentButton}
                      data-rail-3d-release-follow=""
                      onClick={handleFollowFirstTrain}
                    >
                      {v2Copy.follow.releaseAction}
                    </button>
                  </div>
                  <div className={styles.followTitle}>
                    {followingTrain.state.vehicleSeriesLabel} · {followingTrain.state.carCount}{' '}
                    {v2Copy.follow.carsUnit}
                  </div>
                  <div className={styles.followMeta}>
                    <span>
                      {v2Copy.follow.speedLabel}: {Math.round(followingTrain.speedMps * 3.6)} km/h
                    </span>
                    <span>
                      {followingTrain.state.phase === 'dwelling'
                        ? v2Copy.follow.phaseDwelling
                        : v2Copy.follow.phaseRunning}
                    </span>
                  </div>
                  <p className={styles.followNote}>{v2Copy.follow.modeTag}</p>
                </section>
              ) : null}

              {view !== 'sandbox' || isBoardForFocusedHub(liveBoard, activeHub) ? (
                <StationLiveBoardCard
                  snapshot={liveBoard}
                  lang={lang}
                  compact={view === 'sandbox'}
                />
              ) : null}
            </div>
          </header>

          <div className={styles.bottomStack}>
            <section
              className={styles.controlDock}
              data-rail-3d-controls=""
              aria-label={v2Copy.solar.sliderLabel}
            >
              {view === 'sandbox' ? (
                <div className={styles.hubStripRow}>
                  <fieldset className={styles.controlGroup} aria-label={v2Copy.hubs.groupLabel}>
                    <span className={styles.groupLabel}>{v2Copy.hubs.groupLabel}</span>
                    <div className={styles.hubScrollTrack} data-rail-3d-hub-bar="">
                      {TOKYO_SANDBOX_HUBS.map((hub) => (
                        <button
                          key={hub.id}
                          type="button"
                          className={styles.cameraButton}
                          data-rail-3d-hub={hub.id}
                          aria-pressed={activeHub === hub.id}
                          onClick={() => handleHubFlyTo(hub.id)}
                        >
                          {hub.label[lang]}
                        </button>
                      ))}
                    </div>
                  </fieldset>

                  <div className={styles.hubUtilityActions}>
                    <button
                      type="button"
                      className={styles.segmentButton}
                      data-rail-3d-follow-toggle=""
                      aria-pressed={followingTrain !== null}
                      onClick={handleFollowFirstTrain}
                    >
                      {followingTrain
                        ? v2Copy.follow.releaseAction
                        : v2Copy.follow.followFirstAction}
                    </button>
                    <button
                      type="button"
                      className={styles.hudButton}
                      data-rail-3d-reset-camera=""
                      onClick={handleResetCamera}
                    >
                      {v2Copy.dioramaPlacard.resetCamera}
                    </button>
                  </div>
                </div>
              ) : (
                <div className={styles.hubStripRow}>
                  <fieldset className={styles.controlGroup} aria-label={v2Copy.shots.groupLabel}>
                    <span className={styles.groupLabel}>{v2Copy.shots.groupLabel}</span>
                    <div className={styles.hubScrollTrack} data-rail-3d-shot-bar="">
                      {DIORAMA_SHOT_IDS.map((shot) => (
                        <button
                          key={shot}
                          type="button"
                          className={styles.cameraButton}
                          data-rail-3d-diorama-shot={shot}
                          aria-pressed={activeShot === shot}
                          onClick={() => handleShotSelect(shot)}
                        >
                          {shot === 'platform' && targetDiorama === 'shibuya'
                            ? v2Copy.shots.platformShibuya
                            : v2Copy.shots[shot]}
                        </button>
                      ))}
                    </div>
                  </fieldset>

                  <div className={styles.hubUtilityActions}>
                    <button
                      type="button"
                      className={styles.hudButton}
                      data-rail-3d-reset-camera=""
                      onClick={handleResetCamera}
                    >
                      {v2Copy.dioramaPlacard.resetCamera}
                    </button>
                    {view === 'diorama_shinjuku' ? (
                      <button
                        type="button"
                        className={styles.primarySealButton}
                        data-rail-3d-enter-shinjuku="14"
                        onClick={handleEnterShinjuku}
                      >
                        {v2Copy.dioramaPlacard.enterShinjukuGuide}
                      </button>
                    ) : null}
                  </div>
                </div>
              )}

              <div className={styles.solarRow} data-rail-3d-solar-row="">
                <span className={styles.groupLabel}>{v2Copy.solar.sliderLabel}</span>
                <div className={styles.seekWrap}>
                  <input
                    type="range"
                    className={styles.seekSlider}
                    min={0}
                    max={1440}
                    step={1}
                    value={Math.round(solarMinutesJst)}
                    aria-label={v2Copy.solar.sliderLabel}
                    data-rail-3d-solar-slider=""
                    onChange={(event) => handleSolarMinutesChange(Number(event.target.value))}
                  />
                </div>
                <div className={styles.timeReadout}>
                  <span className={styles.timeFigures} data-rail-3d-solar-readout="">
                    {formatSolarMinutesJst(solarMinutesJst)}
                  </span>
                  <span className={styles.timeStatus}>{v2Copy.solar.jstUnit}</span>
                </div>
                <div className={styles.presetQuickRow}>
                  {LIGHTING_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      className={styles.segmentButton}
                      data-rail-3d-lighting={preset}
                      aria-pressed={lightingHint === preset}
                      onClick={() => handleLightingPreset(preset)}
                    >
                      {hud.lighting.labels[preset]}
                    </button>
                  ))}
                </div>
              </div>

              <div className={styles.controlsRow}>
                <div className={styles.controlGroup}>
                  <button
                    type="button"
                    className={styles.segmentButton}
                    data-rail-3d-footprint-toggle=""
                    aria-pressed={footprintEnabled}
                    onClick={handleToggleFootprint}
                  >
                    {v2Copy.footprint.toggleLabel} · {footprintStatusLabel}
                  </button>

                  <button
                    type="button"
                    className={styles.hudButton}
                    data-rail-3d-sim-play=""
                    aria-pressed={!simPaused}
                    onClick={handleTogglePlay}
                  >
                    {simPaused ? v2Copy.sim.play : v2Copy.sim.pause}
                  </button>

                  <button
                    type="button"
                    className={styles.hudButton}
                    data-rail-3d-sim-rate=""
                    onClick={handleCycleRate}
                  >
                    {v2Copy.sim.speedLabel} {simRate}×
                  </button>
                </div>

                <fieldset className={styles.controlGroup} aria-label={hud.quality.groupLabel}>
                  <span className={styles.groupLabel}>{hud.quality.groupLabel}</span>
                  {QUALITY_TIERS.map((tier) => (
                    <button
                      key={tier}
                      type="button"
                      className={styles.segmentButton}
                      data-rail-3d-quality={tier}
                      aria-pressed={qualityTier === tier}
                      onClick={() => handleQualitySelect(tier)}
                    >
                      {hud.quality.labels[tier]}
                    </button>
                  ))}
                </fieldset>
              </div>
            </section>
          </div>

          <Rail3dAttributionDrawer
            open={attributionOpen}
            lang={lang}
            onClose={() => setAttributionOpen(false)}
          />
        </>
      )}
    </div>
  );
}
