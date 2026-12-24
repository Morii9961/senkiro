/** «With luggage» and «with a pass»: the controls, and what they say about each itinerary. */
import type { Locale, RouteItinerary, RouteQuery } from '@senkiro/contracts';
import { formatTemplate } from '@senkiro/ui-kit';
import { useId, useState } from 'react';
import { useAppSearch, useUpdateSearch } from '../../app/hooks.ts';
import type { RoutePreferenceParam } from '../../app/search.ts';
import { Reason, TaskNotice, ViewLink } from '../passes/PassParts.tsx';
import { PassSelect } from '../passes/PassSelect.tsx';
import type { PassPlan, PassRouteVerdict } from '../passes/pass-engine.ts';
import { PASS_COPY, type PassCopy, yen } from '../passes/pass-messages.ts';
import { sectionReason } from '../passes/pass-reasons.ts';
import passStyles from '../passes/passes.module.css';
import { useTrip } from '../passes/trip-store.ts';
import { usePassCatalogue } from '../passes/use-pass-task.ts';
import styles from './route.module.css';
import { stationName, useRoutePlaces } from './route-places.ts';
import { fareRequestOf, type SeatSelection } from './route-query.ts';

export function PreferenceBar() {
  const { lang, prefer, pass } = useAppSearch();
  const update = useUpdateSearch();
  const copy = PASS_COPY[lang];
  const { route } = copy;
  const note = useId();
  const choose = (next: RoutePreferenceParam) =>
    update(
      prefer === next
        ? { prefer: undefined, pass: undefined }
        : { prefer: next, pass: undefined, sort: undefined },
    );
  return (
    <>
      <fieldset
        className={styles.sortTabs}
        aria-describedby={prefer === undefined ? undefined : note}
      >
        <legend className={styles.srOnly}>{route.label}</legend>
        {(['luggage', 'pass'] as const).map((value) => (
          <button
            key={value}
            type="button"
            className={styles.sortTab}
            aria-pressed={prefer === value}
            data-prefer={value}
            onClick={() => choose(value)}
          >
            {route[value]}
          </button>
        ))}
      </fieldset>
      {prefer === 'pass' ? <PassPicker /> : null}
      {prefer === undefined ? null : (
        <p id={note} className={styles.sortNote} data-sort-note={prefer}>
          {prefer === 'luggage'
            ? route.luggageNote
            : pass === undefined
              ? route.needPass
              : route.passNote}
        </p>
      )}
    </>
  );
}

function PassPicker() {
  const { lang, pass } = useAppSearch();
  const update = useUpdateSearch();
  const copy = PASS_COPY[lang];
  const catalogue = usePassCatalogue();
  return catalogue.status === 'ready' ? (
    <PassSelect
      label={copy.route.choosePass}
      passes={catalogue.value}
      value={pass}
      onChange={(next) => update({ pass: next })}
      copy={copy}
      lang={lang}
    />
  ) : (
    <TaskNotice
      status={catalogue.status}
      text={
        catalogue.status === 'loading'
          ? copy.loading
          : formatTemplate(copy.failed, { error: catalogue.error })
      }
      onRetry={catalogue.retry}
      copy={copy}
    />
  );
}

/** The facts that put an itinerary in its place and that the card does not show itself. */
export function PreferenceNote({
  plan,
  position,
  lang,
}: {
  plan: PassPlan;
  position: number;
  lang: Locale;
}) {
  const copy = PASS_COPY[lang];
  const verdict = plan.verdicts[position];
  if (verdict !== undefined) {
    return <PassNote verdict={verdict} copy={copy} lang={lang} />;
  }
  const effort = plan.efforts[position];
  if (effort === undefined) {
    return null;
  }
  const { route } = copy;
  const count = (template: string, n: number) =>
    n === 0 ? [] : [formatTemplate(template, { n: String(n) })];
  const { transfers, withSteps, stepsUnknown, levelChanges, levelsUnknown } = effort;
  const facts =
    transfers === 0
      ? [route.luggageDirect]
      : [
          ...count(route.luggageSteps, withSteps),
          ...count(route.luggageStepsUnknown, stepsUnknown),
          ...count(route.luggageLevels, levelChanges),
          ...count(route.luggageLevelsUnknown, levelsUnknown),
          route.luggageWalking,
        ];
  return (
    <p className={styles.sortNote} data-luggage={transfers}>
      {facts.map((fact, index) => (
        <span key={fact} className={passStyles.fact}>
          {index === 0 ? null : ' · '}
          {fact}
        </span>
      ))}
    </p>
  );
}

function PassNote({
  verdict: { status, extraYen, sections, sectionEnds },
  copy,
  lang,
}: {
  verdict: PassRouteVerdict;
  copy: PassCopy;
  lang: Locale;
}) {
  const { route } = copy;
  const { index } = useRoutePlaces('kansai');
  return (
    <div className={passStyles.note} data-pass-verdict={status} data-extra-yen={extraYen ?? ''}>
      <p className={passStyles.status} data-status={status}>
        {route.verdict[status]}
        {status === 'covered' || status === 'outside' ? null : (
          <strong>
            {extraYen === null
              ? route.extraUnknown
              : formatTemplate(route.extraYen, { yen: yen(extraYen) })}
          </strong>
        )}
      </p>
      {status === 'outside'
        ? null
        : sections.map((section, position) => {
            const ends = sectionEnds[position];
            return section.status === 'covered' ? null : (
              <p key={section.segmentIds[0]} className={styles.sortNote}>
                {ends == null
                  ? null
                  : `${stationName(index, ends.from, lang)} → ${stationName(index, ends.to, lang)} · `}
                <Reason reason={sectionReason(section, lang)} copy={copy} />
              </p>
            );
          })}
    </div>
  );
}

/** Takes the itinerary, with the seats chosen here, into the break-even comparison. */
export function AddToTrip({
  itinerary,
  selection,
  query: { time, ticketType },
  lang,
}: {
  itinerary: RouteItinerary;
  selection: SeatSelection;
  query: RouteQuery;
  lang: Locale;
}) {
  const { route } = PASS_COPY[lang];
  const add = useTrip((state) => state.add);
  const [added, setAdded] = useState(false);
  return (
    <p className={passStyles.inlineActions}>
      <button
        type="button"
        className={styles.linkButton}
        data-add-to-trip=""
        onClick={() => {
          add([
            {
              date: time.date,
              // An arrival time says nothing about when a pass counted in hours starts.
              time: time.kind === 'depart_at' ? time.time : null,
              ticketType,
              source: 'route',
              rides: fareRequestOf(itinerary, selection, time.date, ticketType).rides,
            },
          ]);
          setAdded(true);
        }}
      >
        {route.addToTrip}
      </button>
      <span role="status" className={styles.sortNote}>
        {added ? route.addedToTrip : null}
      </span>
      {added ? (
        <ViewLink
          patch={{ module: 'journey', view: 'payback', prefer: undefined, pass: undefined }}
          className={passStyles.link}
        >
          {route.openTrip}
        </ViewLink>
      ) : null}
    </p>
  );
}
