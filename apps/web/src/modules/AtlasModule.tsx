import { resolveLocalizedName } from '@senkiro/contracts';
import { formatTemplate, UnknownValue } from '@senkiro/ui-kit';
import { Fragment, Suspense, useRef } from 'react';
import { useAppSearch, useMessages, useUpdateSearch } from '../app/hooks.ts';
import { AtlasSearch } from '../features/atlas/AtlasSearch.tsx';
import { OperatorFilter } from '../features/atlas/OperatorFilter.tsx';
import { useAtlasBundle } from '../features/atlas/use-atlas-bundle.ts';
import { useWebJourneyState } from '../features/journey/web-journey-state.ts';
import creditStyles from '../features/official-symbols/official-symbols.module.css';
import { OFFICIAL_SYMBOL_MESSAGES } from '../features/official-symbols/official-symbols-messages.ts';
import { symbolCreditGroups } from '../features/official-symbols/rail-marks.tsx';
import { lazyWithPreload } from '../features/rail-3d/lazy-preload.ts';
import { JOURNEY_WEB } from '../i18n/journey-web.ts';
import { useShellSlots } from '../slots/slots.tsx';
import styles from './modules.module.css';

/**
 * The encyclopedia entry is its own chunk, fetched right after the entry chunk instead of
 * inside it (P3.5-3D-V2-W0-S2, CR-1: the merged entry chunk must stay under 200 KiB gzip).
 * Once fetched it renders on the first pass, so the shared module host and the focus
 * restores behave as with a static import; until then the entry waits under Suspense.
 */
const encyclopedia = lazyWithPreload(() =>
  import('../features/atlas/AtlasEncyclopedia.tsx').then((module) => module.AtlasEncyclopedia),
);
void encyclopedia.preload();
const AtlasEncyclopedia = encyclopedia.Component;

/**
 * SENKIRO Atlas panel: region overview, trilingual search, operator filter and data
 * status; when the URL names a station, complex or line, its encyclopedia entry takes the
 * place of search and filter. Without an `atlasDataSource` slot (Wave 1 default) it stays an honest
 * placeholder; every count is shown as "not yet available" rather than guessed.
 *
 * Feedback #3 (P3.5-W2): Atlas explores. It offers no personal-record buttons of its own;
 * a station entry lists only actions about that station, each saying where it leads
 * (Route for planning and fares, Journey for logging a ride boarded there).
 */
export function AtlasModule() {
  const { lang, region, station, complex, line } = useAppSearch();
  const entity = station ?? complex ?? line;
  const m = useMessages();
  const state = useAtlasBundle(region);
  const ready = state.status === 'ready' ? state : null;
  const graph = ready?.bundle.trackGraph;
  const copy = JOURNEY_WEB[lang];
  const update = useUpdateSearch();
  const setRouteDrafts = useWebJourneyState((state) => state.setRouteDrafts);
  const setEntryPrefill = useWebJourneyState((state) => state.setEntryPrefill);
  const stationActionsHeadingRef = useRef<HTMLHeadingElement>(null);
  // Only offer what works here: Route plans only the regions its service publishes.
  const routePlans = useShellSlots().routeService?.regions.includes(region) === true;
  const activeStation =
    station !== undefined && ready?.index.stations.has(station) === true ? station : null;

  const counts = [
    { label: m.atlas.lines, value: graph?.lines.length },
    { label: m.atlas.stations, value: graph?.stations.length },
    { label: m.atlas.complexes, value: graph?.complexes.length },
    { label: m.atlas.throughServices, value: ready?.bundle.throughServices.length },
  ];

  return (
    <div className={styles.stack} data-atlas-panel={state.status}>
      <section className={styles.section}>
        <h3 className={styles.heading}>{m.regions[region].name}</h3>
        <p className={styles.lead}>{m.regions[region].description}</p>
      </section>
      {ready === null ? null : (
        <>
          {ready.preview ? (
            <p className={styles.notice} data-atlas-preview="">
              {m.atlas.previewNotice}
            </p>
          ) : null}
          {entity === undefined ? (
            <>
              <AtlasSearch index={ready.index} region={region} />
              <OperatorFilter index={ready.index} region={region} />
            </>
          ) : (
            // The jump button, the entry and the station actions appear together.
            <Suspense fallback={null}>
              {activeStation !== null ? (
                <button
                  type="button"
                  className={styles.jumpToActions}
                  data-station-actions-jump=""
                  onClick={() => {
                    const heading = stationActionsHeadingRef.current;
                    if (heading !== null) {
                      heading.scrollIntoView?.({ block: 'start' });
                      heading.focus({ preventScroll: true });
                    }
                  }}
                >
                  {copy.jumpToStationActions}
                </button>
              ) : null}
              <AtlasEncyclopedia index={ready.index} />
              {activeStation !== null ? (
                <section className={styles.contextActions} data-station-actions={activeStation}>
                  <h3 ref={stationActionsHeadingRef} tabIndex={-1} className={styles.heading}>
                    {copy.stationActions}
                  </h3>
                  <div className={styles.actions}>
                    {routePlans ? (
                      <>
                        <button
                          type="button"
                          className={styles.button}
                          data-station-action="route-from"
                          onClick={() =>
                            update({ module: 'route', from: activeStation, plan: undefined })
                          }
                        >
                          {copy.planFrom}
                        </button>
                        <button
                          type="button"
                          className={styles.button}
                          data-station-action="route-to"
                          onClick={() =>
                            update({ module: 'route', to: activeStation, plan: undefined })
                          }
                        >
                          {copy.planTo}
                        </button>
                      </>
                    ) : null}
                    {region === 'kansai' && !ready.preview
                      ? (ready.index.linesByStation.get(activeStation) ?? []).map((stationLine) => (
                          // Ride entry starts from a line or service, so each line serving
                          // this station is its own entry with the station already filled.
                          <button
                            key={stationLine.id}
                            type="button"
                            className={styles.button}
                            data-station-action="record"
                            data-line-id={stationLine.id}
                            aria-describedby="sk-atlas-record-hint"
                            onClick={() => {
                              setRouteDrafts(null);
                              setEntryPrefill({
                                originStationId: activeStation,
                                lineId: stationLine.id,
                              });
                              update({ module: 'journey', view: 'record' });
                            }}
                          >
                            {formatTemplate(copy.recordHere, {
                              line: resolveLocalizedName(stationLine.names, lang).text,
                            })}
                          </button>
                        ))
                      : null}
                  </div>
                  {region === 'kansai' && !ready.preview ? (
                    <p id="sk-atlas-record-hint" className={styles.lead}>
                      {copy.recordHereHint}
                    </p>
                  ) : null}
                </section>
              ) : null}
            </Suspense>
          )}
        </>
      )}
      {state.status === 'unconnected' ? (
        <p className={styles.notice}>{m.atlas.notConnected}</p>
      ) : state.status === 'unavailable' ? (
        <p className={styles.notice}>{m.atlas.unavailable}</p>
      ) : state.status === 'loading' ? (
        <p className={styles.notice} role="status">
          {m.atlas.loading}
        </p>
      ) : state.status === 'error' ? (
        <p className={styles.notice} role="alert">
          {formatTemplate(m.atlas.loadError, { error: state.error })}
        </p>
      ) : null}
      {/* Phase 3.5: the data counts and honesty rules stay, folded at the foot of the label. */}
      <details className={styles.about}>
        <summary className={styles.aboutSummary}>
          {m.atlas.dataStatus} · {m.honesty.title}
        </summary>
        <section className={styles.section}>
          <h3 className={styles.heading}>{m.atlas.dataStatus}</h3>
          <dl className={styles.facts}>
            {counts.map(({ label, value }) => (
              <Fragment key={label}>
                <dt>{label}</dt>
                <dd>
                  {value === undefined ? (
                    <UnknownValue lang={lang} kind="pending" label={label} />
                  ) : (
                    <span data-count={value}>{value}</span>
                  )}
                </dd>
              </Fragment>
            ))}
          </dl>
        </section>
        {/* P3.5-W5-S1: CC BY / CC BY-SA line symbols, credited as in entries and the map. */}
        <section className={styles.section} data-symbol-credits="">
          <h3 className={styles.heading}>{OFFICIAL_SYMBOL_MESSAGES[lang].creditsHeading}</h3>
          <ul className={`${styles.rules} ${creditStyles.credits}`}>
            {symbolCreditGroups(lang).map(({ text, files }) => (
              <li key={text} data-symbol-credit-group="">
                {text}
                {files.map(({ source, title }) => (
                  <Fragment key={source.file}>
                    {' · '}
                    <a
                      href={source.commonsPage}
                      target="_blank"
                      rel="noreferrer"
                      data-symbol-credit={source.file}
                    >
                      {title}
                    </a>
                  </Fragment>
                ))}
              </li>
            ))}
          </ul>
        </section>
        <section className={styles.section}>
          <h3 className={styles.heading}>{m.honesty.title}</h3>
          <ul className={styles.rules}>
            {m.honesty.rules.map((rule) => (
              <li key={rule}>{rule}</li>
            ))}
          </ul>
        </section>
      </details>
    </div>
  );
}
