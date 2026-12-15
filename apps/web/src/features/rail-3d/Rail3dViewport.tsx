import type { RailSceneCamera } from '@senkiro/contracts';
import {
  createRailSceneEngine,
  LIGHTING_PRESETS,
  type LightingPresetId,
  QUALITY_TIERS,
  type QualityTier,
  type RailSceneEngineController,
  type SideWindowSide,
} from '@senkiro/rail-3d-scene';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Rail3dSlotProps } from '../../slots/slots.tsx';
import {
  getCorridorById,
  SHIN_OKUBO_SHINJUKU_SCENE_VERSION,
  SHINJUKU_1F_LEVEL_ID,
  SHINJUKU_PLATFORM_13_14_ID,
} from './coverage.ts';
import { Rail3dAttributionDrawer } from './Rail3dAttributionDrawer.tsx';
import { Rail3dFallbackPanel } from './Rail3dFallbackPanel.tsx';
import styles from './Rail3dViewport.module.css';
import { useRail3dStore } from './rail-3d-store.ts';
import { createCorridorGlbLoadOptions } from './runtime/asset-loader.ts';
import {
  CORRIDOR_ARRIVAL_DWELL_MS,
  CORRIDOR_ARRIVAL_START_MS,
  CORRIDOR_CHECKPOINTS,
  CORRIDOR_DURATION_MS,
  type CorridorCheckpointId,
  getCorridorManifestData,
  getShinOkuboShinjukuRuntimeBundle,
  RAIL_3D_QA_GLOBAL,
  type Rail3dQaUiSnapshot,
  type Rail3dWindowQaHook,
} from './runtime/corridor-runtime.ts';
import { RAIL_3D_HUD_MESSAGES, type Rail3dFallbackKind } from './runtime/hud-messages.ts';

const CAMERA_ORDER: readonly RailSceneCamera[] = ['forward', 'side_window', 'platform_side'];
const CHECKPOINT_ORDER: readonly CorridorCheckpointId[] = ['K0', 'K1', 'K2', 'K3', 'K4'];

function formatMmSs(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Full-bleed lazy-loaded 3D rail corridor viewport for Shin-Okubo JY16 → Shinjuku JY17 Track 14.
 *
 * Mounts `@senkiro/rail-3d-scene` (real W2-S1 rail + W2-S2 Tokyo city + lazy W1-S3/W1-S4 GLBs),
 * renders the zero-radius Exhibition Timetable HUD, enforces D3D-1 honesty and fault isolation,
 * and exposes the controlled `window.__SENKIRO_RAIL_3D_QA__` regression hook for W3-S2.
 */
export function Rail3dViewport({
  corridor,
  sceneVersion,
  camera,
  lang,
  theme,
  onCameraChange,
  onExitToAtlas,
  onEnterShinjukuStation,
  onOpenShinjukuFallback,
}: Rail3dSlotProps) {
  const copy = RAIL_3D_HUD_MESSAGES[lang];
  const spec = getCorridorById(corridor);
  const injectedFault = useRail3dStore((state) => state.injectedFault);
  const savedPlayback = useRail3dStore((state) => state.savedPlayback);

  const initialCamera: RailSceneCamera = camera ?? savedPlayback?.camera ?? 'forward';
  const initialSide: SideWindowSide = savedPlayback?.sideWindowSide ?? 'left';
  const initialLighting: LightingPresetId = savedPlayback?.lightingPreset ?? 'noon';
  const initialQuality: QualityTier = savedPlayback?.qualityTier ?? 'default';
  const initialScriptTimeMs =
    savedPlayback?.corridorId === corridor
      ? savedPlayback.scriptTimeMs
      : initialCamera === 'platform_side'
        ? CORRIDOR_ARRIVAL_DWELL_MS
        : 0;
  const initialPaused =
    savedPlayback?.corridorId === corridor
      ? savedPlayback.paused
      : initialCamera === 'platform_side' || prefersReducedMotion();

  const [cameraPreset, setCameraPreset] = useState<RailSceneCamera>(initialCamera);
  const [sideWindowSide, setSideWindowSide] = useState<SideWindowSide>(initialSide);
  const [lightingPreset, setLightingPreset] = useState<LightingPresetId>(initialLighting);
  const [qualityTier, setQualityTier] = useState<QualityTier>(initialQuality);
  const [scriptTimeMs, setScriptTimeMs] = useState<number>(initialScriptTimeMs);
  const [paused, setPaused] = useState<boolean>(initialPaused);
  const [attributionOpen, setAttributionOpen] = useState<boolean>(false);
  const [assetDegraded, setAssetDegraded] = useState<boolean>(false);
  const [tileDegraded, setTileDegraded] = useState<boolean>(false);
  const [e235SourceKind, setE235SourceKind] = useState<'glb_draco' | 'parametric_fallback'>(
    'parametric_fallback',
  );
  const [heroLoadedCount, setHeroLoadedCount] = useState<number>(0);
  const [heroFailedCount, setHeroFailedCount] = useState<number>(0);
  const [runtimeFallback, setRuntimeFallback] = useState<{
    readonly kind: Rail3dFallbackKind;
    readonly detail?: string | null;
  } | null>(null);
  const [retryToken, setRetryToken] = useState<number>(0);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<RailSceneEngineController | null>(null);
  const deterministicLockRef = useRef<boolean>(false);
  const lastWallMsRef = useRef<number>(0);
  const nextWallMs = useCallback((candidate?: number) => {
    const raw =
      candidate !== undefined && Number.isFinite(candidate) ? candidate : performance.now();
    const mono = Math.max(lastWallMsRef.current, raw);
    lastWallMsRef.current = mono;
    return mono;
  }, []);
  const stateRef = useRef({
    cameraPreset,
    sideWindowSide,
    lightingPreset,
    qualityTier,
    scriptTimeMs,
    paused,
    e235SourceKind,
    heroLoadedCount,
    heroFailedCount,
  });
  stateRef.current = {
    cameraPreset,
    sideWindowSide,
    lightingPreset,
    qualityTier,
    scriptTimeMs,
    paused,
    e235SourceKind,
    heroLoadedCount,
    heroFailedCount,
  };

  // Validate corridor coverage & scene version before creating WebGL resources.
  const staticFallback = useMemo<{
    readonly kind: Rail3dFallbackKind;
    readonly detail?: string | null;
  } | null>(() => {
    if (injectedFault === 'version_incompatible') {
      return { kind: 'version_incompatible', detail: 'Injected version mismatch fault' };
    }
    if (injectedFault === 'bad_tile') {
      return { kind: 'bad_tile', detail: 'Injected corridor tile integrity fault' };
    }
    if (injectedFault === 'runtime_error') {
      return { kind: 'runtime_error', detail: 'Injected 3D viewport runtime fault' };
    }
    if (spec === null) {
      return { kind: 'unsupported_corridor', detail: corridor };
    }
    if (
      sceneVersion !== undefined &&
      sceneVersion !== '' &&
      sceneVersion !== SHIN_OKUBO_SHINJUKU_SCENE_VERSION
    ) {
      return {
        kind: 'version_incompatible',
        detail: `${sceneVersion} != ${SHIN_OKUBO_SHINJUKU_SCENE_VERSION}`,
      };
    }
    return null;
  }, [corridor, injectedFault, sceneVersion, spec]);

  const activeFallback = staticFallback ?? runtimeFallback;
  const arrived = scriptTimeMs >= CORRIDOR_ARRIVAL_START_MS;

  // Mount & drive the real @senkiro/rail-3d-scene engine.
  useEffect(() => {
    if (retryToken < 0 || staticFallback !== null || spec === null) {
      return undefined;
    }
    const canvas = canvasRef.current;
    if (canvas === null) {
      return undefined;
    }

    let disposed = false;
    let rafId = 0;
    let lastUiSyncMs = 0;
    let disposeGlbLoader: (() => void) | null = null;
    setRuntimeFallback(null);
    setAssetDegraded(false);
    setTileDegraded(false);

    try {
      const bundle = getShinOkuboShinjukuRuntimeBundle();
      const width = Math.max(320, canvas.clientWidth || window.innerWidth || 1280);
      const height = Math.max(240, canvas.clientHeight || window.innerHeight || 720);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const now0 = nextWallMs();

      const headless =
        injectedFault !== 'webgl2_unavailable' &&
        Reflect.get(globalThis, '__SENKIRO_RAIL_3D_HEADLESS__') === true;

      const engine = createRailSceneEngine({
        track: bundle.track,
        consist: bundle.consist,
        timeline: bundle.timeline,
        departureStop: bundle.departureStop,
        arrivalStop: bundle.arrivalStop,
        initialWallTimeMs: now0,
        initialCamera: stateRef.current.cameraPreset,
        initialSideWindowSide: stateRef.current.sideWindowSide,
        initialLightingPreset: stateRef.current.lightingPreset,
        initialQualityTier: stateRef.current.qualityTier,
        reducedMotion: prefersReducedMotion(),
        worldMode: 'procedural_real',
        headless,
        canvas,
        width,
        height,
        dpr,
        ...(injectedFault === 'webgl2_unavailable' ? { glContextProbe: null } : {}),
      });
      engineRef.current = engine;

      const unsubscribe = engine.onEvent((event) => {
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
        } else if (event.type === 'asset_load_degraded') {
          setAssetDegraded(true);
        } else if (event.type === 'tile_budget_degraded') {
          setTileDegraded(true);
        }
      });

      const caps = engine.mount(canvas);
      if (!caps.webgl2Supported) {
        setRuntimeFallback({
          kind: 'webgl2_unavailable',
          detail: 'WebGL2RenderingContext unavailable',
        });
      } else if (injectedFault === 'context_lost') {
        setRuntimeFallback({ kind: 'context_lost', detail: 'Injected WebGL context loss' });
      } else {
        if (stateRef.current.scriptTimeMs > 0) {
          engine.seekScriptTime(now0, stateRef.current.scriptTimeMs);
        }
        engine.setPaused(now0, stateRef.current.paused);
        engine.step(now0);

        if (!headless) {
          // Lazy-load real W1-S3 E235 & W1-S4 R1 hero Draco GLBs dynamically without blocking first frame.
          const glbLoadOptions = createCorridorGlbLoadOptions({
            simulateMissingModel: injectedFault === 'missing_model',
          });
          disposeGlbLoader = glbLoadOptions.disposeLoader;
          void engine
            .loadGlbAssetsAsync(glbLoadOptions)
            .then((result) => {
              if (disposed) {
                return;
              }
              setE235SourceKind(result.e235SourceKind);
              setHeroLoadedCount(result.heroLoadedKeys.length);
              setHeroFailedCount(result.heroFailedKeys.length);
              if (result.e235SourceKind !== 'glb_draco' || result.heroFailedKeys.length > 0) {
                setAssetDegraded(true);
              }
            })
            .catch(() => {
              if (!disposed) {
                setAssetDegraded(true);
              }
            })
            .finally(() => {
              glbLoadOptions.disposeLoader();
              if (disposeGlbLoader === glbLoadOptions.disposeLoader) {
                disposeGlbLoader = null;
              }
            });
        } else if (injectedFault === 'missing_model') {
          setAssetDegraded(true);
        }
      }

      // Mount controlled QA regression hook on window.__SENKIRO_RAIL_3D_QA__ for W3-S2.
      const baseHook = engine.getRegressionHook();
      const qaHook: Rail3dWindowQaHook = {
        applyDeterministicState(config) {
          deterministicLockRef.current = true;
          const stats = baseHook.applyDeterministicState(config);
          if (config.cameraPreset && config.cameraPreset !== 'k0_overview') {
            setCameraPreset(config.cameraPreset);
          }
          if (config.sideWindowSide) {
            setSideWindowSide(config.sideWindowSide);
          }
          if (config.lightingPreset) {
            setLightingPreset(config.lightingPreset);
          }
          if (config.qualityTier) {
            setQualityTier(config.qualityTier);
          }
          setScriptTimeMs(stats.scriptTimeMs);
          setPaused(true);
          return stats;
        },
        unlockDeterministicMode() {
          deterministicLockRef.current = false;
          baseHook.unlockDeterministicMode();
        },
        recordCpuFrameSample(durationMs) {
          baseHook.recordCpuFrameSample(durationMs);
        },
        recordGpuTimerSample(durationMs, disjoint) {
          baseHook.recordGpuTimerSample(durationMs, disjoint);
        },
        resetTelemetrySamples() {
          baseHook.resetTelemetrySamples();
        },
        getTelemetry() {
          return baseHook.getTelemetry();
        },
        getUiState(): Rail3dQaUiSnapshot {
          const s = stateRef.current;
          return {
            corridorId: spec.corridorId,
            sceneVersion: spec.sceneVersion,
            cameraPreset: s.cameraPreset,
            sideWindowSide: s.sideWindowSide,
            lightingPreset: s.lightingPreset,
            qualityTier: s.qualityTier,
            scriptTimeMs: s.scriptTimeMs,
            durationMs: CORRIDOR_DURATION_MS,
            paused: s.paused,
            arrived: s.scriptTimeMs >= CORRIDOR_ARRIVAL_START_MS,
            doorSyncAllowed: false,
            arrivalFidelity: 'schematic',
            fallbackKind: null,
            e235SourceKind: s.e235SourceKind,
            heroLoadedCount: s.heroLoadedCount,
            heroFailedCount: s.heroFailedCount,
            hasAtlasReturnSnapshot: useRail3dStore.getState().returnSnapshot !== null,
          };
        },
        getAtlasReturnSnapshot() {
          return useRail3dStore.getState().returnSnapshot;
        },
        getProvenanceAttributions() {
          return getCorridorManifestData().manifest.attributions;
        },
      };
      Reflect.set(globalThis, RAIL_3D_QA_GLOBAL, qaHook);

      const handleResize = () => {
        if (disposed || !canvasRef.current || !engineRef.current || deterministicLockRef.current) {
          return;
        }
        const nextW = Math.max(320, canvasRef.current.clientWidth || window.innerWidth || 1280);
        const nextH = Math.max(240, canvasRef.current.clientHeight || window.innerHeight || 720);
        engineRef.current.setViewport(nextW, nextH, Math.min(window.devicePixelRatio || 1, 2));
      };
      window.addEventListener('resize', handleResize);

      const handleVisibility = () => {
        if (disposed || !engineRef.current) {
          return;
        }
        engineRef.current.setHidden(nextWallMs(), document.hidden);
      };
      document.addEventListener('visibilitychange', handleVisibility);

      const tick = (rawNow: number) => {
        if (disposed) {
          return;
        }
        const now = nextWallMs(rawNow);
        if (!deterministicLockRef.current && engineRef.current) {
          const snapshot = engineRef.current.step(now);
          if (now - lastUiSyncMs >= 120 || snapshot.scriptTimeMs >= CORRIDOR_DURATION_MS) {
            lastUiSyncMs = now;
            if (snapshot.scriptTimeMs !== stateRef.current.scriptTimeMs) {
              setScriptTimeMs(snapshot.scriptTimeMs);
            }
            if (snapshot.scriptTimeMs >= CORRIDOR_DURATION_MS && !stateRef.current.paused) {
              setPaused(true);
              engineRef.current.setPaused(now, true);
            }
          }
        }
        rafId = window.requestAnimationFrame(tick);
      };
      rafId = window.requestAnimationFrame(tick);

      return () => {
        disposed = true;
        disposeGlbLoader?.();
        disposeGlbLoader = null;
        window.cancelAnimationFrame(rafId);
        window.removeEventListener('resize', handleResize);
        document.removeEventListener('visibilitychange', handleVisibility);
        unsubscribe();
        if (Reflect.get(globalThis, RAIL_3D_QA_GLOBAL) === qaHook) {
          Reflect.deleteProperty(globalThis, RAIL_3D_QA_GLOBAL);
        }
        engine.dispose();
        engineRef.current = null;
      };
    } catch (error) {
      setRuntimeFallback({
        kind: 'runtime_error',
        detail: error instanceof Error ? error.message : String(error),
      });
      return undefined;
    }
  }, [injectedFault, nextWallMs, retryToken, spec, staticFallback]);

  // Close attribution drawer on Esc before letting the overlay exit to Atlas.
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

  // Sync external URL camera prop changes without snapping back local clicks.
  const prevCameraPropRef = useRef(camera);
  useEffect(() => {
    if (camera !== undefined && camera !== prevCameraPropRef.current) {
      prevCameraPropRef.current = camera;
      setCameraPreset(camera);
      engineRef.current?.setCamera(camera, prefersReducedMotion());
    }
  }, [camera]);

  const handleTogglePlay = useCallback(() => {
    const engine = engineRef.current;
    const now = nextWallMs();
    deterministicLockRef.current = false;
    engine?.getRegressionHook().unlockDeterministicMode();
    if (paused && scriptTimeMs >= CORRIDOR_DURATION_MS) {
      setScriptTimeMs(0);
      engine?.seekScriptTime(now, 0);
    }
    const nextPaused = !paused;
    setPaused(nextPaused);
    engine?.setPaused(now, nextPaused);
    engine?.step(now);
  }, [nextWallMs, paused, scriptTimeMs]);

  const handleSeek = useCallback(
    (nextTimeMs: number) => {
      const clamped = Math.max(0, Math.min(CORRIDOR_DURATION_MS, nextTimeMs));
      const now = nextWallMs();
      deterministicLockRef.current = false;
      engineRef.current?.getRegressionHook().unlockDeterministicMode();
      setScriptTimeMs(clamped);
      engineRef.current?.seekScriptTime(now, clamped);
      engineRef.current?.step(now);
    },
    [nextWallMs],
  );

  const handleCheckpoint = useCallback(
    (checkpoint: CorridorCheckpointId) => {
      const targetMs = CORRIDOR_CHECKPOINTS[checkpoint];
      handleSeek(targetMs);
    },
    [handleSeek],
  );

  const handleCameraSelect = useCallback(
    (nextCamera: RailSceneCamera) => {
      prevCameraPropRef.current = nextCamera;
      setCameraPreset(nextCamera);
      engineRef.current?.setCamera(nextCamera, prefersReducedMotion());
      engineRef.current?.step(nextWallMs());
      onCameraChange(nextCamera);
    },
    [nextWallMs, onCameraChange],
  );

  const handleSideWindowToggle = useCallback(
    (side: SideWindowSide) => {
      setSideWindowSide(side);
      engineRef.current?.setSideWindowSide(side, prefersReducedMotion());
      engineRef.current?.step(nextWallMs());
    },
    [nextWallMs],
  );

  const handleLightingSelect = useCallback(
    (preset: LightingPresetId) => {
      setLightingPreset(preset);
      engineRef.current?.setLightingPreset(preset);
      engineRef.current?.step(nextWallMs());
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

  const handleEnterShinjuku = useCallback(() => {
    const stopMoment = arrived ? scriptTimeMs : CORRIDOR_ARRIVAL_DWELL_MS;
    useRail3dStore.getState().setSavedPlayback({
      corridorId: corridor,
      scriptTimeMs: stopMoment,
      camera: 'platform_side',
      sideWindowSide,
      lightingPreset,
      qualityTier,
      paused: true,
    });
    onEnterShinjukuStation({
      level: SHINJUKU_1F_LEVEL_ID,
      selection: SHINJUKU_PLATFORM_13_14_ID,
      trackNumber: '14',
    });
  }, [
    arrived,
    corridor,
    lightingPreset,
    onEnterShinjukuStation,
    qualityTier,
    scriptTimeMs,
    sideWindowSide,
  ]);

  const statusText = arrived
    ? copy.playback.statusArrived
    : paused
      ? copy.playback.statusPaused
      : copy.playback.statusRunning;

  return (
    <div
      className={styles.viewport}
      data-rail-3d-viewport={corridor}
      data-theme={theme}
      data-camera={cameraPreset}
      data-side-window={sideWindowSide}
      data-lighting={lightingPreset}
      data-quality={qualityTier}
      data-arrived={arrived ? 'true' : 'false'}
    >
      <canvas
        ref={canvasRef}
        className={styles.canvas}
        data-rail-3d-canvas=""
        aria-label={copy.placard.routeTitle}
      />

      {activeFallback !== null ? (
        <Rail3dFallbackPanel
          kind={activeFallback.kind}
          detail={activeFallback.detail ?? null}
          lang={lang}
          onReturnAtlas={onExitToAtlas}
          onOpenShinjuku={onOpenShinjukuFallback}
          onRetry={() => setRetryToken((value) => value + 1)}
        />
      ) : (
        <>
          <header className={styles.topBar}>
            <div className={styles.placard} data-rail-3d-placard="">
              <div className={styles.placardRow}>
                <span className={styles.lineLabel}>{copy.placard.lineLabel}</span>
                <span className={styles.stamp} data-honesty-stamp="schematic">
                  {copy.placard.stampSchematic}
                </span>
              </div>
              <h2 className={styles.routeTitle}>{copy.placard.routeTitle}</h2>
              <p className={styles.honestyNotice}>{copy.placard.notice}</p>
              {assetDegraded ? (
                <p className={styles.degradedPill} data-rail-3d-degraded="asset">
                  {copy.placard.assetFallbackNote}
                </p>
              ) : null}
              {tileDegraded ? (
                <p className={styles.degradedPill} data-rail-3d-degraded="tile">
                  {copy.placard.tileDegradedNote}
                </p>
              ) : null}
            </div>

            <div className={styles.topActions}>
              <button
                type="button"
                className={styles.hudButton}
                data-rail-3d-open-attribution=""
                aria-expanded={attributionOpen}
                onClick={() => setAttributionOpen((open) => !open)}
              >
                {copy.placard.sourcesButton}
              </button>
              <button
                type="button"
                className={styles.hudButton}
                data-rail-3d-exit="atlas"
                onClick={onExitToAtlas}
              >
                {copy.placard.exitButton}
              </button>
            </div>
          </header>

          <div className={styles.bottomStack}>
            {arrived || cameraPreset === 'platform_side' ? (
              <section
                className={styles.arrivalBar}
                data-rail-3d-arrival-bar=""
                aria-label={copy.arrival.title}
              >
                <div className={styles.arrivalCopy}>
                  <h3 className={styles.arrivalTitle}>{copy.arrival.title}</h3>
                  <p className={styles.arrivalSubtitle}>{copy.arrival.subtitle}</p>
                </div>
                <div className={styles.arrivalActions}>
                  {cameraPreset !== 'platform_side' ? (
                    <button
                      type="button"
                      className={styles.hudButton}
                      data-rail-3d-inspect-platform=""
                      onClick={() => handleCameraSelect('platform_side')}
                    >
                      {copy.arrival.inspectPlatform}
                    </button>
                  ) : null}
                  <button
                    type="button"
                    className={styles.primarySealButton}
                    data-rail-3d-enter-shinjuku="14"
                    onClick={handleEnterShinjuku}
                  >
                    {copy.arrival.enterStation}
                  </button>
                </div>
              </section>
            ) : null}

            <section
              className={styles.controlDock}
              data-rail-3d-controls=""
              aria-label={copy.playback.seekLabel}
            >
              <div className={styles.timelineRow}>
                <button
                  type="button"
                  className={styles.hudButton}
                  data-rail-3d-play-toggle=""
                  aria-pressed={!paused}
                  onClick={handleTogglePlay}
                >
                  {paused ? copy.playback.play : copy.playback.pause}
                </button>

                <div className={styles.seekWrap}>
                  <input
                    type="range"
                    className={styles.seekSlider}
                    min={0}
                    max={CORRIDOR_DURATION_MS}
                    step={250}
                    value={Math.round(scriptTimeMs)}
                    aria-label={copy.playback.seekLabel}
                    data-rail-3d-seek=""
                    onChange={(event) => handleSeek(Number(event.target.value))}
                  />
                </div>

                <div className={styles.timeReadout}>
                  <span className={styles.timeFigures} data-rail-3d-time="">
                    {formatMmSs(scriptTimeMs)} / {formatMmSs(CORRIDOR_DURATION_MS)}
                  </span>
                  <span className={styles.timeStatus}>{statusText}</span>
                </div>

                <div className={styles.checkpointRow}>
                  {CHECKPOINT_ORDER.map((cp) => (
                    <button
                      key={cp}
                      type="button"
                      className={styles.segmentButton}
                      data-rail-3d-checkpoint={cp}
                      aria-pressed={Math.abs(scriptTimeMs - CORRIDOR_CHECKPOINTS[cp]) < 1500}
                      onClick={() => handleCheckpoint(cp)}
                    >
                      {copy.playback.checkpoints[cp]}
                    </button>
                  ))}
                </div>
              </div>

              <div className={styles.controlsRow}>
                <fieldset className={styles.controlGroup} aria-label={copy.cameras.groupLabel}>
                  <span className={styles.groupLabel}>{copy.cameras.groupLabel}</span>
                  {CAMERA_ORDER.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      className={styles.cameraButton}
                      data-rail-3d-camera={preset}
                      aria-pressed={cameraPreset === preset}
                      onClick={() => handleCameraSelect(preset)}
                    >
                      {copy.cameras.labels[preset]}
                    </button>
                  ))}
                  {cameraPreset === 'side_window' ? (
                    <fieldset
                      className={styles.sideWindowGroup}
                      aria-label={copy.cameras.sideWindowGroupLabel}
                      data-rail-3d-side-window-group=""
                    >
                      {(['left', 'right'] as const).map((side) => (
                        <button
                          key={side}
                          type="button"
                          className={styles.segmentButton}
                          data-rail-3d-side-window={side}
                          aria-pressed={sideWindowSide === side}
                          onClick={() => handleSideWindowToggle(side)}
                        >
                          {copy.cameras.sideWindowSides[side]}
                        </button>
                      ))}
                    </fieldset>
                  ) : null}
                </fieldset>

                <fieldset className={styles.controlGroup} aria-label={copy.lighting.groupLabel}>
                  <span className={styles.groupLabel}>{copy.lighting.groupLabel}</span>
                  {LIGHTING_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      className={styles.segmentButton}
                      data-rail-3d-lighting={preset}
                      aria-pressed={lightingPreset === preset}
                      onClick={() => handleLightingSelect(preset)}
                    >
                      {copy.lighting.labels[preset]}
                    </button>
                  ))}
                </fieldset>

                <fieldset className={styles.controlGroup} aria-label={copy.quality.groupLabel}>
                  <span className={styles.groupLabel}>{copy.quality.groupLabel}</span>
                  {QUALITY_TIERS.map((tier) => (
                    <button
                      key={tier}
                      type="button"
                      className={styles.segmentButton}
                      data-rail-3d-quality={tier}
                      aria-pressed={qualityTier === tier}
                      onClick={() => handleQualitySelect(tier)}
                    >
                      {copy.quality.labels[tier]}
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
