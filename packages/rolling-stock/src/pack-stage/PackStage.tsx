import type { AppTheme, Locale } from '@senkiro/contracts';
import { useEffect, useRef, useState } from 'react';
import { PackStageController, type PackStageParts } from './controller.ts';
import { formatMegabytes, PACK_STAGE_MESSAGES } from './messages.ts';
import styles from './PackStage.module.css';
import type { ExteriorAngle, PackStageCar, PackStageState, PackStageView } from './types.ts';

export interface PackStageProps {
  readonly car: PackStageCar;
  readonly view: PackStageView;
  readonly theme: AppTheme;
  readonly lang: Locale;
  /** Fetch the original without being asked. False on phones and with data saving on. */
  readonly autoOriginal: boolean;
  /** Leaves out the mirror image on the floor. */
  readonly light?: boolean;
  /** Told about every step; `failed` and `empty` mean that nothing can be seen. */
  readonly onState?: (state: PackStageState) => void;
  /** Stand-ins for the graphics card and the network, for tests. */
  readonly parts?: PackStageParts;
}

const ANGLES: readonly ExteriorAngle[] = ['quarter', 'side', 'rear', 'roof', 'bogie'];

export function PackStage({
  car,
  view,
  theme,
  lang,
  autoOriginal,
  light = false,
  onState,
  parts,
}: PackStageProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const controllerRef = useRef<PackStageController | null>(null);
  const [state, setState] = useState<PackStageState>({
    phase: 'loading',
    download: null,
    failure: null,
  });
  const [angle, setAngle] = useState<ExteriorAngle>('quarter');
  const [spot, setSpot] = useState<string | null>(null);
  const onStateRef = useRef(onState);
  onStateRef.current = onState;
  const t = PACK_STAGE_MESSAGES[lang];

  useEffect(() => {
    const host = hostRef.current;
    if (!host) {
      return;
    }
    const controller = new PackStageController(host, {
      quality: light ? 'light' : 'full',
      reducedMotion:
        host.ownerDocument.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)').matches ??
        false,
      onState: (next) => {
        setState(next);
        onStateRef.current?.(next);
      },
      ...(parts ? { parts } : {}),
    });
    controllerRef.current = controller;
    return () => {
      controllerRef.current = null;
      controller.dispose();
    };
  }, [light, parts]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: a new controller needs all of it again
  useEffect(() => {
    const controller = controllerRef.current;
    controller?.setTheme(theme);
    controller?.setView(view);
    controller?.setCar(car, { original: autoOriginal });
    controller?.setLabel(t[`${view}Picture`](car.title));
  }, [car, view, theme, autoOriginal, t, light, parts]);

  const spots = view === 'saloon' ? car.saloon : [];
  const activeSpot = spots.some((s) => s.id === spot) ? spot : spots[0]?.id;
  const walks = spots.some((s) => s.walkX);
  const { download } = state;
  const waiting = state.phase === 'loading' || download !== null;
  const offer =
    !download &&
    (state.phase === 'preview' || state.phase === 'empty') &&
    (!autoOriginal || state.failure !== null);
  const tool = (label: string, act: (c: PackStageController) => void) => (
    <button
      type="button"
      className={styles.tool}
      onClick={() => controllerRef.current && act(controllerRef.current)}
    >
      {label}
    </button>
  );

  return (
    <div
      className={styles.root}
      data-pack-stage={state.phase}
      data-pack-view={view}
      data-pack-car={car.key}
    >
      <div className={styles.viewport}>
        <div ref={hostRef} className={styles.canvas} />
        {waiting ? (
          <div className={styles.notice}>
            {download && download.loaded < download.total
              ? `${t.downloading} ${formatMegabytes(download.loaded)} / ${formatMegabytes(download.total)} MB`
              : t.preparing}
            {download ? (
              <div
                className={styles.bar}
                role="progressbar"
                aria-label={t.downloading}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.floor((download.loaded / download.total) * 100)}
              >
                <div
                  className={styles.fill}
                  style={{ transform: `scaleX(${download.loaded / download.total})` }}
                />
              </div>
            ) : null}
          </div>
        ) : state.phase === 'preview' && state.failure ? (
          <p className={styles.notice} role="status">
            {t.originalFailed}
          </p>
        ) : null}
      </div>
      <div className={styles.tools}>
        {view === 'exterior' ? (
          // biome-ignore lint/a11y/useSemanticElements: a fieldset would add a frame and a legend
          <div className={styles.group} role="group" aria-label={t.angleGroup}>
            {ANGLES.map((id) => (
              <button
                key={id}
                type="button"
                className={styles.tool}
                aria-pressed={angle === id}
                onClick={() => {
                  setAngle(id);
                  controllerRef.current?.setAngle(id);
                }}
              >
                {t.angles[id]}
              </button>
            ))}
          </div>
        ) : spots.length > 1 ? (
          // biome-ignore lint/a11y/useSemanticElements: a fieldset would add a frame and a legend
          <div className={styles.group} role="group" aria-label={t.spotGroup}>
            {spots.map((s) => (
              <button
                key={s.id}
                type="button"
                className={styles.tool}
                aria-pressed={activeSpot === s.id}
                onClick={() => {
                  setSpot(s.id);
                  controllerRef.current?.setSpot(s.id);
                }}
              >
                {s.label[lang]}
              </button>
            ))}
          </div>
        ) : null}
        {/* biome-ignore lint/a11y/useSemanticElements: a fieldset would add a frame and a legend */}
        <div className={styles.group} role="group" aria-label={t.moveGroup}>
          {walks ? tool(t.forward, (c) => c.walk(1)) : null}
          {walks ? tool(t.back, (c) => c.walk(-1)) : null}
          {tool(t.zoomIn, (c) => c.zoom(1))}
          {tool(t.zoomOut, (c) => c.zoom(-1))}
          {tool(t.reset, (c) => c.reset())}
        </div>
      </div>
      {offer ? (
        <button
          type="button"
          className={styles.load}
          onClick={() => controllerRef.current?.loadOriginal()}
        >
          {t.loadOriginal(`${formatMegabytes(car.original.bytes)} MB`)}
        </button>
      ) : null}
    </div>
  );
}
