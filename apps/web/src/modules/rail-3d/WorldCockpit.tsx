/**
 * The V3 world and its control deck: one continuous scene, six views, four stations, the sun, the
 * run and the person's own footprint. Everything the deck shows is read from the running world.
 */
import {
  type LoadProgress,
  type QualityTier,
  SIX_VIEW_MODES,
  type SixViewMode,
  WorldRuntime,
  WorldRuntimeError,
  type WorldSnapshot,
} from '@senkiro/world-3d-runtime';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  getCorridorById,
  isTokyoSandboxCorridor,
  SHINJUKU_1F_LEVEL_ID,
  SHINJUKU_PLATFORM_13_14_ID,
  TOKYO_CORE_SANDBOX_SCENE_VERSION,
} from '../../features/rail-3d/coverage.ts';
import { Rail3dFallbackPanel } from '../../features/rail-3d/Rail3dFallbackPanel.tsx';
import { useRail3dStore } from '../../features/rail-3d/rail-3d-store.ts';
import type { Rail3dFallbackKind } from '../../features/rail-3d/runtime/hud-messages.ts';
import type { Rail3dSlotProps } from '../../slots/slots.tsx';
import styles from './cockpit.module.css';
import { fill, WORLD_3D_MESSAGES } from './messages.ts';
import { publishQaHook, retireQaHook } from './qa-hook.ts';
import { type RiddenRead, readRiddenSegments } from './ridden-segments.ts';
import { SourcesDrawer } from './SourcesDrawer.tsx';
import { EXPLORER_HUB_ID, WORLD_CITY, worldSource } from './world-source.ts';

const PRESETS = [
  ['noon', 12],
  ['sunset', 16.6],
  ['blue', 17.45],
  ['night', 19.5],
] as const;
const QUALITIES: readonly QualityTier[] = ['compat', 'default', 'high'];
const RATES = [1, 2, 4] as const;
const CARS = Array.from({ length: 11 }, (_, i) => i + 1);

const DECK_GROUPS = ['view', 'car', 'hub', 'sun', 'run', 'quality'] as const;
type DeckGroup = (typeof DECK_GROUPS)[number];
const GROUND_GROUPS = DECK_GROUPS.filter((g) => g !== 'car');

/**
 * On a phone the deck shows one group at a time; these buttons bring each into view, and a swipe
 * does the same. Hidden where the whole deck fits.
 */
function DeckJump({
  groups,
  label,
  labels,
}: {
  readonly groups: readonly DeckGroup[];
  readonly label: string;
  readonly labels: Readonly<Record<DeckGroup, string>>;
}) {
  const nav = useRef<HTMLElement>(null);
  const [current, setCurrent] = useState<DeckGroup>('view');
  useEffect(() => {
    const strip = nav.current?.parentElement?.querySelector<HTMLElement>('[data-world-3d-groups]');
    if (!strip) {
      return undefined;
    }
    const onScroll = () => {
      const at = Math.round(strip.scrollLeft / Math.max(1, strip.clientWidth));
      setCurrent(groups[Math.min(groups.length - 1, at)] ?? 'view');
    };
    onScroll();
    strip.addEventListener('scroll', onScroll, { passive: true });
    return () => strip.removeEventListener('scroll', onScroll);
  }, [groups]);
  return (
    <nav ref={nav} className={styles.jump} aria-label={label}>
      {groups.map((g) => (
        <button
          key={g}
          type="button"
          data-world-3d-jump={g}
          aria-current={current === g}
          onClick={() => {
            const strip =
              nav.current?.parentElement?.querySelector<HTMLElement>('[data-world-3d-groups]');
            if (strip) {
              strip.scrollLeft = groups.indexOf(g) * strip.clientWidth;
            }
          }}
        >
          {labels[g]}
        </button>
      ))}
    </nav>
  );
}

/** Where the person left the world, so coming back from the station continues there. */
const resume: {
  hour: number;
  mode: SixViewMode;
  quality: QualityTier;
  hub: string;
  motionBlur?: boolean;
} = {
  hour: 12,
  mode: 'free_fly',
  quality: 'default',
  hub: EXPLORER_HUB_ID,
};

/** A `camera` in the link, such as "back to the train" from the station, picks the first view. */
const LINKED_VIEW: Readonly<Record<NonNullable<Rail3dSlotProps['camera']>, SixViewMode>> = {
  forward: 'cab_look',
  side_window: 'door_window',
  platform_side: 'platform_walk',
};

interface Fault {
  readonly kind: Rail3dFallbackKind;
  readonly detail: string;
}

function faultOf(error: Error): Fault {
  if (error instanceof WorldRuntimeError) {
    if (error.code === 'WEBGL2_UNAVAILABLE') {
      return { kind: 'webgl2_unavailable', detail: error.message };
    }
    if (error.code === 'CONTEXT_LOST') {
      return { kind: 'context_lost', detail: error.message };
    }
    if (error.code === 'ASSET_MISSING' && error.detail?.includes('/packs/')) {
      return { kind: 'bad_tile', detail: error.message };
    }
  }
  return { kind: 'runtime_error', detail: error.message };
}

function initialFault({ corridor, sceneVersion }: Rail3dSlotProps): Fault | null {
  const injected = useRail3dStore.getState().injectedFault;
  if (injected !== null) {
    return {
      kind: injected === 'missing_model' ? 'runtime_error' : injected,
      detail: `Injected: ${injected}`,
    };
  }
  const known = isTokyoSandboxCorridor(corridor)
    ? TOKYO_CORE_SANDBOX_SCENE_VERSION
    : getCorridorById(corridor)?.sceneVersion;
  if (sceneVersion && known && sceneVersion !== known) {
    return { kind: 'version_incompatible', detail: `${sceneVersion} != ${known}` };
  }
  return null;
}

const clock = (hour: number): string => {
  const m = Math.floor(hour * 60 + 1e-6) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
};

const prefersReducedMotion = (): boolean =>
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

export function WorldCockpit(props: Rail3dSlotProps) {
  const { corridor, camera, lang, onExitToAtlas, onEnterShinjukuStation, onOpenShinjukuFallback } =
    props;
  const m = WORLD_3D_MESSAGES[lang];
  const host = useRef<HTMLDivElement>(null);
  const runtime = useRef<WorldRuntime | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [fault, setFault] = useState<Fault | null>(() => initialFault(props));
  const [progress, setProgress] = useState<LoadProgress>({ stage: 'materials', fraction: 0 });
  const [state, setState] = useState<WorldSnapshot | null>(null);
  const [drawer, setDrawer] = useState(false);
  const [hud, setHud] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);
  const [ridden, setRidden] = useState<RiddenRead | null>(null);
  const [footprints, setFootprints] = useState(false);
  const [curtainMounted, setCurtainMounted] = useState(true);
  const [leavingToStation, setLeavingToStation] = useState(false);
  const leavingTimerRef = useRef<number | null>(null);

  const enterStation = useCallback(() => {
    if (leavingTimerRef.current !== null) {
      return;
    }
    const commit = () => {
      leavingTimerRef.current = null;
      onEnterShinjukuStation({
        level: SHINJUKU_1F_LEVEL_ID,
        selection: SHINJUKU_PLATFORM_13_14_ID,
        trackNumber: '14',
      });
    };
    if (prefersReducedMotion()) {
      commit();
      return;
    }
    setLeavingToStation(true);
    leavingTimerRef.current = window.setTimeout(commit, 200);
  }, [onEnterShinjukuStation]);

  useEffect(
    () => () => {
      if (leavingTimerRef.current !== null) {
        window.clearTimeout(leavingTimerRef.current);
        leavingTimerRef.current = null;
      }
    },
    [],
  );
  const onSocket = useRef<(hubId: string) => void>(() => undefined);
  onSocket.current = (hubId) => {
    if (hubId === EXPLORER_HUB_ID) {
      enterStation();
      return;
    }
    const hub = WORLD_CITY.stationHeroAnchors.find((a) => a.anchorId === hubId);
    setNotice(
      fill(m.noStation, { station: lang === 'en' ? (hub?.name.en ?? '') : (hub?.name.ja ?? '') }),
    );
  };

  const blocked = fault !== null;
  // biome-ignore lint/correctness/useExhaustiveDependencies: `attempt` asks for a fresh world.
  useEffect(() => {
    const parent = host.current;
    if (blocked || parent === null) {
      return undefined;
    }
    // A lost or released context cannot be reused, so every mount gets its own canvas.
    const canvas = document.createElement('canvas');
    canvas.className = styles.canvas ?? '';
    canvas.tabIndex = 0;
    canvas.setAttribute('data-rail-3d-canvas', '');
    parent.prepend(canvas);
    let world: WorldRuntime | null = null;
    let cancelled = false;
    let resize: ResizeObserver | null = null;
    const end = () => {
      resize?.disconnect();
      if (world) {
        const s = world.snapshot();
        resume.hour = s.localHour;
        resume.mode = s.viewMode;
        resume.quality = s.quality;
        resume.motionBlur = s.motionBlur;
        resume.hub = s.nearestHubId ?? resume.hub;
        retireQaHook(world.dispose());
      }
      world = null;
      runtime.current = null;
      canvas.remove();
    };
    WorldRuntime.create({
      canvas,
      ...worldSource(),
      quality: resume.quality,
      ...(resume.motionBlur === undefined ? {} : { motionBlur: resume.motionBlur }),
      localHour: resume.hour,
      startMode: camera ? LINKED_VIEW[camera] : resume.mode,
      // A link with a view comes from the station explorer, which only this hub has.
      startHubId: camera ? EXPLORER_HUB_ID : resume.hub,
      reducedMotion: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false,
      events: {
        onProgress: (p) => {
          if (!cancelled) {
            setProgress(p);
          }
        },
        onStationExplorer: (hubId) => onSocket.current(hubId),
        onError: (error) => {
          if (!cancelled) {
            setFault(faultOf(error));
          }
        },
      },
    }).then(
      (created) => {
        world = created;
        if (cancelled) {
          end();
          return;
        }
        runtime.current = created;
        resize = new ResizeObserver(() => created.resize());
        resize.observe(parent);
        publishQaHook(created);
        created.start();
      },
      (error: unknown) => {
        if (!cancelled) {
          setFault(faultOf(error instanceof Error ? error : new Error(String(error))));
        }
      },
    );
    return () => {
      cancelled = true;
      end();
    };
  }, [attempt, blocked]);

  useEffect(() => {
    if (blocked) {
      return undefined;
    }
    const timer = setInterval(() => {
      if (runtime.current) {
        setState(runtime.current.snapshot());
      }
    }, 250);
    return () => clearInterval(timer);
  }, [blocked]);

  useEffect(() => {
    let live = true;
    void readRiddenSegments().then((read) => {
      if (live) {
        setRidden(read);
      }
    });
    return () => {
      live = false;
    };
  }, []);
  const ready = state?.ready === true;
  useEffect(() => {
    if (!ready) {
      setCurtainMounted(true);
      return undefined;
    }
    if (prefersReducedMotion()) {
      setCurtainMounted(false);
      return undefined;
    }
    const timer = window.setTimeout(() => setCurtainMounted(false), 440);
    return () => window.clearTimeout(timer);
  }, [ready]);

  const nearbyStair = state?.nearbyStair ?? null;
  useEffect(() => {
    if (!ready || state?.viewMode !== 'platform_walk' || nearbyStair === null || leavingToStation) {
      return undefined;
    }
    const onKey = (event: KeyboardEvent) => {
      if (
        event.defaultPrevented ||
        event.repeat ||
        event.ctrlKey ||
        event.metaKey ||
        event.altKey
      ) {
        return;
      }
      if (event.key !== 'e' && event.key !== 'E') {
        return;
      }
      const target = event.target as HTMLElement | null;
      if (target && /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)) {
        return;
      }
      event.preventDefault();
      runtime.current?.enterNearbyStair();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [ready, state?.viewMode, nearbyStair, leavingToStation]);
  useEffect(() => {
    if (ready && ridden) {
      runtime.current?.setFootprints(ridden.segments);
      runtime.current?.setFootprintsVisible(footprints);
    }
  }, [ready, ridden, footprints]);

  // Esc closes the drawer first; otherwise the shell's own Esc leaves for the map.
  useEffect(() => {
    if (!drawer) {
      return undefined;
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setDrawer(false);
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [drawer]);
  useEffect(() => {
    if (notice === null) {
      return undefined;
    }
    const timer = setTimeout(() => setNotice(null), 5000);
    return () => clearTimeout(timer);
  }, [notice]);

  if (fault !== null) {
    return (
      <div className={styles.viewport} data-rail-3d-viewport={corridor}>
        <Rail3dFallbackPanel
          kind={fault.kind}
          detail={fault.detail}
          lang={lang}
          onReturnAtlas={onExitToAtlas}
          onOpenShinjuku={onOpenShinjukuFallback}
          onRetry={() => {
            setFault(null);
            setState(null);
            setProgress({ stage: 'materials', fraction: 0 });
            setAttempt((n) => n + 1);
          }}
        />
      </div>
    );
  }

  const act = (f: (world: WorldRuntime) => void) => () => {
    if (runtime.current) {
      f(runtime.current);
      setState(runtime.current.snapshot());
    }
  };
  const mode = state?.viewMode ?? resume.mode;
  const hour = state?.localHour ?? resume.hour;
  const t = state?.telemetry;
  const board = state?.board;
  const dwelling = board?.phase === 'dwelling';
  const doorsOpen = t && (t.doorsLeft !== 'closed' || t.doorsRight !== 'closed');
  const aboard = mode === 'interior_roam' || mode === 'door_window' || mode === 'chase_360';

  return (
    <div
      ref={host}
      className={styles.viewport}
      data-rail-3d-viewport={corridor}
      data-world-3d=""
      data-world-3d-ready={ready}
      data-view-mode={mode}
      data-drawer={drawer ? 'open' : undefined}
    >
      {curtainMounted ? (
        <div
          className={styles.loading}
          role="status"
          data-world-3d-loading={ready ? undefined : progress.stage}
          data-leaving={ready ? 'true' : undefined}
        >
          <p className={styles.loadingTitle}>{m.title}</p>
          <div className={styles.loadingTrack}>
            <span style={{ transform: `scaleX(${progress.fraction})` }} />
          </div>
          <p className={styles.loadingStage}>
            {m.loading[progress.stage]}
            <span>{Math.round(progress.fraction * 100)}%</span>
          </p>
        </div>
      ) : null}

      {leavingToStation ? <div className={styles.transitionVeil} aria-hidden="true" /> : null}

      <header className={styles.top}>
        {hud && board ? (
          <section className={styles.board} data-rail-3d-live-board="" aria-label={m.title}>
            <div className={styles.boardHead}>
              <span>{board.trackRef ? fill(m.board.track, { n: board.trackRef }) : m.title}</span>
              <span className={styles.demo}>{m.demo}</span>
            </div>
            <p className={styles.boardStation}>
              <small>
                {dwelling
                  ? m.board.stopped
                  : board.phase === 'approaching'
                    ? m.board.arriving
                    : m.board.next}
              </small>
              <strong>{lang === 'en' ? board.stationEn : board.stationJa}</strong>
            </p>
            <dl className={styles.boardFacts}>
              <div>
                <dt>{m.board.speed}</dt>
                <dd>{Math.round(t?.speedKmh ?? 0)} km/h</dd>
              </div>
              <div>
                <dt>{m.board.doors}</dt>
                <dd>{doorsOpen ? m.board.doorsOpen : m.board.doorsClosed}</dd>
              </div>
              <div className={styles.boardWide}>
                <dd>
                  {dwelling
                    ? fill(m.board.departs, { n: Math.ceil(board.dwellRemainingS ?? 0) })
                    : fill(m.board.distance, { n: Math.round(board.distanceM ?? 0) })}
                </dd>
              </div>
            </dl>
          </section>
        ) : (
          <span />
        )}
        <nav className={styles.topActions}>
          {hud ? (
            <>
              <button
                type="button"
                className={styles.primary}
                data-rail-3d-enter-shinjuku="14"
                onClick={enterStation}
              >
                {m.enterStation}
              </button>
              <button
                type="button"
                className={styles.button}
                data-rail-3d-open-attribution=""
                aria-expanded={drawer}
                onClick={() => setDrawer((v) => !v)}
              >
                {m.sources}
              </button>
            </>
          ) : null}
          <button
            type="button"
            className={styles.button}
            data-world-3d-hud-toggle=""
            aria-pressed={!hud}
            onClick={() => setHud((v) => !v)}
          >
            {hud ? m.hideHud : m.showHud}
          </button>
          <button
            type="button"
            className={styles.button}
            data-rail-3d-exit="atlas"
            onClick={onExitToAtlas}
          >
            {m.exit} <kbd>Esc</kbd>
          </button>
        </nav>
      </header>

      {notice ? (
        <p className={styles.notice} role="status" data-world-3d-notice="">
          {notice}
        </p>
      ) : null}

      {ready && mode === 'platform_walk' && nearbyStair && !leavingToStation ? (
        <div
          className={styles.stairPrompt}
          role="status"
          data-world-3d-stair-prompt={nearbyStair.anchorId}
        >
          <span className={styles.stairPromptText}>
            {fill(m.stairPrompt, {
              station: (() => {
                const hub = WORLD_CITY.stationHeroAnchors.find(
                  (a) => a.anchorId === nearbyStair.anchorId,
                );
                return lang === 'en' ? (hub?.name.en ?? '') : (hub?.name.ja ?? '');
              })(),
            })}
          </span>
          <button
            type="button"
            className={styles.stairPromptAction}
            data-world-3d-stair-enter={nearbyStair.anchorId}
            onClick={() => runtime.current?.enterNearbyStair()}
          >
            {m.stairAction} <kbd>E</kbd>
          </button>
        </div>
      ) : null}

      {hud && ready ? (
        <section className={styles.deck} data-rail-3d-controls="" aria-label={m.title}>
          <DeckJump
            groups={aboard ? DECK_GROUPS : GROUND_GROUPS}
            label={m.title}
            labels={m.groups}
          />
          <div className={styles.groups} data-world-3d-groups="">
            <fieldset className={styles.group} data-group="view">
              <legend>{m.groups.view}</legend>
              <div className={styles.row}>
                {SIX_VIEW_MODES.map((v) => (
                  <button
                    key={v}
                    type="button"
                    className={styles.tab}
                    data-world-3d-view={v}
                    aria-pressed={mode === v}
                    onClick={act((w) => w.setViewMode(v))}
                  >
                    {m.views[v]}
                  </button>
                ))}
                <button
                  type="button"
                  className={styles.tab}
                  data-world-3d-reset=""
                  onClick={act((w) => w.resetView())}
                >
                  {m.reset}
                </button>
              </div>
              <p className={styles.hint}>{m.viewHints[mode]}</p>
            </fieldset>

            {aboard ? (
              <fieldset className={styles.group} data-group="car">
                <legend>{m.groups.car}</legend>
                <div className={styles.row}>
                  {CARS.map((n) => (
                    <button
                      key={n}
                      type="button"
                      className={styles.car}
                      data-world-3d-car={n}
                      aria-label={fill(m.carLabel, { n })}
                      aria-pressed={state?.carNumber === n}
                      onClick={act((w) => w.selectCar(n))}
                    >
                      {n}
                    </button>
                  ))}
                </div>
                {mode === 'interior_roam' ? (
                  <div className={styles.row}>
                    <button
                      type="button"
                      className={styles.tab}
                      data-world-3d-seat={state?.seated ? 'stand' : 'sit'}
                      onClick={act((w) => (state?.seated ? w.stand() : w.sit('L')))}
                    >
                      {state?.seated ? m.stand : m.sit}
                    </button>
                  </div>
                ) : null}
                {mode === 'door_window' ? (
                  <div className={styles.row}>
                    {(['L', 'R'] as const).map((side) => (
                      <button
                        key={side}
                        type="button"
                        className={styles.tab}
                        data-world-3d-window={side}
                        aria-pressed={state?.doorSide === side}
                        onClick={act((w) => w.setDoorSide(side))}
                      >
                        {side === 'L' ? m.leftWindow : m.rightWindow}
                      </button>
                    ))}
                  </div>
                ) : null}
              </fieldset>
            ) : null}

            <fieldset className={styles.group} data-group="hub">
              <legend>{m.groups.hub}</legend>
              <div className={styles.row}>
                {WORLD_CITY.stationHeroAnchors.map((a) => (
                  <button
                    key={a.anchorId}
                    type="button"
                    className={styles.tab}
                    data-rail-3d-hub={a.anchorId}
                    aria-pressed={state?.nearestHubId === a.anchorId}
                    onClick={act((w) => w.flyToHub(a.anchorId))}
                  >
                    {lang === 'en' ? a.name.en : a.name.ja}
                  </button>
                ))}
              </div>
            </fieldset>

            <fieldset className={styles.group} data-group="sun">
              <legend>{m.groups.sun}</legend>
              <label className={styles.slider}>
                <output data-rail-3d-solar-readout="">{clock(hour)}</output>
                <input
                  type="range"
                  min={0}
                  max={1439}
                  step={1}
                  value={Math.floor(hour * 60) % 1440}
                  aria-label={m.time}
                  aria-valuetext={clock(hour)}
                  data-rail-3d-solar-slider=""
                  onChange={(e) => {
                    const next = Number(e.currentTarget.value) / 60;
                    act((w) => w.setLocalHour(next))();
                  }}
                />
              </label>
              <div className={styles.row}>
                {PRESETS.map(([id, h]) => (
                  <button
                    key={id}
                    type="button"
                    className={styles.tab}
                    data-world-3d-sun={id}
                    aria-pressed={Math.abs(hour - h) < 0.1}
                    onClick={act((w) => w.setLocalHour(h))}
                  >
                    {m.presets[id]}
                  </button>
                ))}
              </div>
            </fieldset>

            <fieldset className={styles.group} data-group="run">
              <legend>{m.groups.run}</legend>
              <div className={styles.row}>
                <button
                  type="button"
                  className={styles.tab}
                  data-world-3d-pause=""
                  aria-pressed={state?.paused === true}
                  onClick={act((w) => w.setPaused(!state?.paused))}
                >
                  {state?.paused ? m.resume : m.pause}
                </button>
                {RATES.map((r) => (
                  <button
                    key={r}
                    type="button"
                    className={styles.tab}
                    data-world-3d-rate={r}
                    aria-label={`${m.rate} ${r}×`}
                    aria-pressed={state?.runRate === r}
                    onClick={act((w) => w.setRunRate(r))}
                  >
                    {r}×
                  </button>
                ))}
              </div>
              <div className={styles.row}>
                <button
                  type="button"
                  className={styles.tab}
                  data-world-3d-footprints=""
                  aria-pressed={footprints}
                  disabled={ridden === null || ridden.segments.length === 0}
                  onClick={() => setFootprints((v) => !v)}
                >
                  {m.footprints}
                </button>
                <span
                  className={styles.hint}
                  data-world-3d-footprint-state={ridden?.source ?? 'loading'}
                >
                  {ridden === null
                    ? ''
                    : ridden.source === 'unavailable'
                      ? m.footprintsUnavailable
                      : ridden.segments.length === 0
                        ? m.footprintsNone
                        : fill(m.footprintsCount, { n: ridden.segments.length })}
                </span>
              </div>
            </fieldset>

            <fieldset className={styles.group} data-group="quality">
              <legend>{m.groups.quality}</legend>
              <div className={styles.row}>
                {QUALITIES.map((q) => (
                  <button
                    key={q}
                    type="button"
                    className={styles.tab}
                    data-world-3d-quality={q}
                    aria-pressed={state?.quality === q}
                    onClick={act((w) => w.setQuality(q))}
                  >
                    {m.quality[q]}
                  </button>
                ))}
              </div>
              <div className={styles.row}>
                {state?.quality === 'high' ? (
                  <button
                    type="button"
                    className={styles.tab}
                    data-world-3d-motion-blur=""
                    aria-pressed={state.motionBlur}
                    onClick={act((w) => w.setMotionBlur(!state.motionBlur))}
                  >
                    {m.motionBlur}
                  </button>
                ) : null}
                <span className={styles.hint}>{Math.round(state?.fps ?? 0)} fps</span>
              </div>
            </fieldset>
          </div>
        </section>
      ) : null}

      <SourcesDrawer open={drawer} lang={lang} onClose={() => setDrawer(false)} />
    </div>
  );
}
