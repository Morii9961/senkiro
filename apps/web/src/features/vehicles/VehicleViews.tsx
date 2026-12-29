import { type AppTheme, type Locale, resolveLocalizedName } from '@senkiro/contracts';
import type { PackStageState } from '@senkiro/rolling-stock/pack-stage';
import {
  getSeatLayoutBook,
  moreMarks,
  SEAT_LAYOUT_MESSAGES,
  SeatLayoutViewer,
  useOverflow,
} from '@senkiro/rolling-stock/seat-layout';
import { lazy, Suspense, useRef, useState } from 'react';
import { fleetEstimates } from './fleet-estimates.ts';
import { FLEET_MESSAGES } from './fleet-messages.ts';
import { type FleetTrain, fleetTrain, modelledAs, nearestCab, stageCar } from './fleet-models.ts';
import type { VehicleCatalogItem, VehicleStageComponent } from './types.ts';
import styles from './vehicles.module.css';
import { VEHICLES_MESSAGES } from './vehicles-messages.ts';

const PackStage = lazy(() =>
  import('@senkiro/rolling-stock/pack-stage').then(({ PackStage }) => ({ default: PackStage })),
);

type View = 'exterior' | 'saloon' | 'cab' | 'seats';

/** Phones and data saving: the original is large, so it is fetched only when asked for. */
function wantsLessData(): boolean {
  const { connection } = navigator as Navigator & { connection?: { saveData?: boolean } };
  return connection?.saveData === true || isPhone();
}

function isPhone(): boolean {
  return (
    window.matchMedia?.('(max-width: 640px), (pointer: coarse) and (max-width: 960px)').matches ===
    true
  );
}

export interface VehicleViewsProps {
  readonly series: VehicleCatalogItem;
  readonly theme: AppTheme;
  readonly lang: Locale;
  readonly stageComponent: VehicleStageComponent;
  readonly forceFallback: boolean;
  /** Where the resource packs are served; without it only the simplified body is shown. */
  readonly packsUrl?: string | undefined;
}

/** The picture of a train: outside, saloon, cab and seat map, one car at a time. */
export function VehicleViews({
  series,
  theme,
  lang,
  stageComponent: StageComponent,
  forceFallback,
  packsUrl,
}: VehicleViewsProps) {
  const m = VEHICLES_MESSAGES[lang];
  const f = FLEET_MESSAGES[lang];
  const book = getSeatLayoutBook(series.id);
  const train =
    packsUrl && !forceFallback ? fleetTrain(series.id, series.dimensionsMm.trackGaugeMm) : null;

  const [view, setView] = useState<View>('exterior');
  const [carNo, setCarNo] = useState(
    (train?.cars.find((c) => c.model.startsWith('lead')) ?? train?.cars[0])?.no ?? 1,
  );
  const [asked, setAsked] = useState(false);
  const [lessData] = useState(wantsLessData);
  const [light] = useState(isPhone);
  // Why the simplified body stands in. Until the reader asks again the stage is not even mounted.
  const [instead, setInstead] = useState<Pick<PackStageState, 'phase' | 'failure'> | null>(null);

  const seriesName = resolveLocalizedName(series.names, lang).text;
  const car = train && packsUrl ? stageCar(train, carNo, packsUrl, seriesName) : null;
  const detailed = car !== null && instead === null;
  const cabNo = train ? nearestCab(train, carNo) : null;
  const views: View[] = [
    'exterior',
    ...(detailed && car.saloon.length > 0 ? (['saloon'] as const) : []),
    ...(detailed && cabNo !== null ? (['cab'] as const) : []),
    ...(book ? (['seats'] as const) : []),
  ];
  const active = views.includes(view) ? view : 'exterior';

  const onState = ({ phase, failure }: PackStageState) => {
    if (phase === 'failed' || phase === 'empty') {
      setInstead({ phase, failure });
    }
  };
  const openView = (next: View) => {
    if (next === 'cab' && cabNo !== null) {
      setCarNo(cabNo);
    }
    setView(next);
  };
  const openCar = (no: number) => {
    setCarNo(no);
    if (train && active === 'cab' && nearestCab(train, no) !== no) {
      setView('saloon');
    }
  };

  return (
    <figure className={styles.mediaFigure} data-vehicle-model-figure="">
      {views.length > 1 ? (
        // biome-ignore lint/a11y/useSemanticElements: a fieldset would add a frame and a legend
        <div className={styles.viewTabs} role="group" aria-label={f.views}>
          {views.map((id) => (
            <button
              key={id}
              type="button"
              className={styles.viewTab}
              data-vehicle-view={id}
              aria-pressed={id === active}
              onClick={() => openView(id)}
            >
              {f[id]}
            </button>
          ))}
        </div>
      ) : null}

      {active === 'seats' && book ? (
        <SeatLayoutViewer
          book={book}
          locale={lang}
          messages={SEAT_LAYOUT_MESSAGES[lang]}
          defaultCarNo={carNo}
          {...(train?.seatFormationId ? { defaultFormationId: train.seatFormationId } : {})}
          onSelectionChange={(selection) => {
            if (train?.seatFormationId === selection.formationId) {
              setCarNo(selection.carNo);
            }
          }}
        />
      ) : (
        <div className={styles.figureHeader}>
          <span className={styles.modelFigureTag}>{m.modelFigureBadge}</span>
        </div>
      )}

      {car && detailed ? (
        <div hidden={active === 'seats'}>
          <Suspense fallback={<div className={styles.stageLoading}>{f.loading}</div>}>
            <PackStage
              car={car}
              view={active === 'seats' ? 'exterior' : active}
              theme={theme}
              lang={lang}
              autoOriginal={asked || !lessData}
              light={light}
              onState={onState}
            />
          </Suspense>
        </div>
      ) : null}

      {!detailed && active !== 'seats' ? (
        <>
          <StageComponent
            seriesId={series.id}
            theme={theme}
            lang={lang}
            initialPreset="front"
            forceFallback={forceFallback}
          />
          {car && instead ? (
            <div className={styles.stageNotice} role="status" data-vehicle-model-instead="">
              <p>
                {instead.phase === 'empty'
                  ? f.notLoaded
                  : instead.failure === 'webgl'
                    ? f.noGraphics
                    : instead.failure === 'network'
                      ? f.offline
                      : f.unavailable}
              </p>
              {instead.phase === 'empty' ? (
                <button
                  type="button"
                  className={styles.secondaryBtn}
                  onClick={() => {
                    setAsked(true);
                    setInstead(null);
                  }}
                >
                  {f.load((car.original.bytes / 1e6).toFixed(1))}
                </button>
              ) : instead.failure !== 'missing' && instead.failure !== 'webgl' ? (
                <button
                  type="button"
                  className={styles.secondaryBtn}
                  onClick={() => setInstead(null)}
                >
                  {f.retry}
                </button>
              ) : null}
            </div>
          ) : null}
        </>
      ) : null}

      {train && detailed && active !== 'seats' ? (
        <FormationStrip train={train} carNo={carNo} lang={lang} onSelect={openCar} />
      ) : null}

      {active === 'seats' && book ? null : (
        <figcaption className={styles.figureCaption}>
          {train && detailed ? (
            <>
              {train.set ? (
                <p>
                  <strong>{f.shown}</strong>
                  {train.set[lang]}
                </p>
              ) : null}
              {train.notes.map((note) => (
                <p key={note.en}>{note[lang]}</p>
              ))}
              <Basis train={train} lang={lang} />
            </>
          ) : (
            <p>
              <strong>{m.modelFigureCaptionPrefix}</strong>
              {resolveLocalizedName(series.modelNote, lang).text}
            </p>
          )}
        </figcaption>
      )}
    </figure>
  );
}

/** The cars of the real train in their order; the chosen one is on the stage. */
function FormationStrip({
  train,
  carNo,
  lang,
  onSelect,
}: {
  readonly train: FleetTrain;
  readonly carNo: number;
  readonly lang: Locale;
  readonly onSelect: (no: number) => void;
}) {
  const f = FLEET_MESSAGES[lang];
  const current = train.cars.find((c) => c.no === carNo);
  const name = (c: { no: number; number: string }) =>
    `${f.carNo(c.no)}${lang === 'en' ? ' ' : '（'}${lang === 'en' ? `(${c.number})` : `${c.number}）`}`;
  const model = current ? modelledAs(train, current.no) : null;
  const strip = useRef<HTMLDivElement>(null);
  const more = useOverflow(strip);
  return (
    <div className={styles.formation} data-vehicle-formation="">
      {train.ends ? (
        <div className={styles.formationEnds}>
          <span>← {f.towards(train.ends[0][lang])}</span>
          <span>{f.towards(train.ends[1][lang])} →</span>
        </div>
      ) : null}
      {/* biome-ignore lint/a11y/useSemanticElements: a fieldset would add a frame and a legend */}
      <div
        ref={strip}
        className={styles.formationCars}
        role="group"
        aria-label={f.formation}
        {...moreMarks(more)}
      >
        {train.cars.map((c) => {
          const like = modelledAs(train, c.no);
          return (
            <button
              key={c.no}
              type="button"
              className={styles.formationCar}
              data-formation-car={c.no}
              aria-pressed={c.no === carNo}
              onClick={() => onSelect(c.no)}
            >
              <span className={styles.formationNo}>{f.carNo(c.no)}</span>
              <span>{c.number}</span>
              {like ? <span>{f.like(like.no)}</span> : null}
            </button>
          );
        })}
      </div>
      <p className={styles.formationNote} aria-live="polite">
        {current ? <strong>{name(current)}</strong> : null}
        {current && model
          ? ` ${(current.otherType ? f.otherType : f.sameType)(f.carNo(current.no), f.carNo(model.no))}`
          : null}
        {current?.differs ? ` ${current.differs[lang]}` : null}
      </p>
    </div>
  );
}

function Basis({ train, lang }: { readonly train: FleetTrain; readonly lang: Locale }) {
  const f = FLEET_MESSAGES[lang];
  const { measured, assumed, omitted } = fleetEstimates(train.pack, lang);
  const list = (title: string, items: readonly string[]) =>
    items.length > 0 ? (
      <>
        <p>
          <strong>{title}</strong>
        </p>
        <ul>
          {items.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </>
    ) : null;
  return (
    <details className={styles.basis} data-vehicle-basis="">
      <summary>{f.basis}</summary>
      <p>{f.basisIntro}</p>
      {list(f.measured, measured)}
      {list(f.assumed, assumed)}
      {list(f.omitted, omitted)}
    </details>
  );
}
