/** The break-even comparison: a trip, how the pass is bought, and what each way costs. */
import {
  type Locale,
  PASS_REQUIREMENT_KINDS,
  PASS_SALES_CHANNELS,
  type PassCostItem,
  type PassOption,
  type PassTripLegRef,
  type PassTripRequest,
} from '@senkiro/contracts';
import { formatTemplate, SegmentedControl, VisuallyHidden } from '@senkiro/ui-kit';
import { Fragment, useDeferredValue, useEffect, useId, useState } from 'react';
import { useAppSearch } from '../../app/hooks.ts';
import type { AtlasIndex } from '../atlas/atlas-index.ts';
import { stationName, useRoutePlaces } from '../route/route-places.ts';
import { todayInJapan } from '../route/route-query.ts';
import { AddRecords } from './AddRecords.tsx';
import { AddRoute } from './AddRoute.tsx';
import { Reason, TaskNotice, TicketTypeSelect, Yen } from './PassParts.tsx';
import type { PassComparisonView, PassSheet } from './pass-engine.ts';
import { passName } from './pass-format.ts';
import { type PassCopy, yen } from './pass-messages.ts';
import { eligibilityReason, reasonText, sectionReason } from './pass-reasons.ts';
import styles from './passes.module.css';
import { needsTrain, purchaseDateOf, type TripEntry, tripRequest, useTrip } from './trip-store.ts';
import { usePassTask } from './use-pass-task.ts';

interface PageProps {
  passes: readonly PassSheet[];
  copy: PassCopy;
  lang: Locale;
}

function endsOf({ rides }: TripEntry) {
  return { from: rides[0]?.boardStationId ?? '', to: rides.at(-1)?.alightStationId ?? '' };
}

export function Payback({ passes, copy, lang }: PageProps) {
  const { region } = useAppSearch();
  if (region !== 'kansai') {
    return (
      <p className={styles.text} role="note" data-payback="no-region">
        {copy.trip.kansaiOnly}
      </p>
    );
  }
  return (
    <>
      <Trip copy={copy} lang={lang} />
      <Conditions copy={copy} />
      <Result passes={passes} copy={copy} lang={lang} />
    </>
  );
}

function Trip({ copy, lang }: Omit<PageProps, 'passes'>) {
  const { trip } = copy;
  const { entries, clear } = useTrip();
  const [adding, setAdding] = useState<'route' | 'records' | null>(null);
  const { index } = useRoutePlaces('kansai');
  const toggle = (panel: 'route' | 'records') =>
    setAdding((open) => (open === panel ? null : panel));
  return (
    <section className={styles.block} aria-labelledby="payback-trip" data-payback="trip">
      <h3 id="payback-trip" className={styles.title}>
        {trip.heading}
      </h3>
      <p className={styles.text}>{trip.intro}</p>
      {entries.length === 0 ? (
        <p className={styles.text}>{trip.empty}</p>
      ) : (
        <ul className={styles.rows}>
          {entries.map((entry) => (
            <li key={entry.id}>
              <Entry entry={entry} index={index} copy={copy} lang={lang} />
            </li>
          ))}
        </ul>
      )}
      <div className={styles.actions}>
        <button
          type="button"
          className={styles.action}
          aria-expanded={adding === 'route'}
          onClick={() => toggle('route')}
        >
          {trip.addRoute}
        </button>
        <button
          type="button"
          className={styles.action}
          aria-expanded={adding === 'records'}
          onClick={() => toggle('records')}
        >
          {trip.addRecords}
        </button>
        {entries.length === 0 ? null : (
          <button type="button" className={styles.action} onClick={clear}>
            {trip.clear}
          </button>
        )}
      </div>
      {adding === 'route' ? <AddRoute copy={copy} lang={lang} /> : null}
      {adding === 'records' ? (
        <AddRecords copy={copy} lang={lang} onDone={() => setAdding(null)} />
      ) : null}
    </section>
  );
}

function Entry({
  entry,
  index,
  copy,
  lang,
}: {
  entry: TripEntry;
  index: AtlasIndex | null;
  copy: PassCopy;
  lang: Locale;
}) {
  const { trip } = copy;
  const { change, settle, chooseTrain, remove } = useTrip();
  const hint = useId();
  const { from, to } = endsOf(entry);
  const names = { from: stationName(index, from, lang), to: stationName(index, to, lang) };
  const { trains } = entry;
  const chosen = trains?.findIndex(
    ({ serviceCategory }) => serviceCategory === entry.rides[0]?.serviceCategory,
  );
  return (
    <div className={styles.entry} data-trip-entry={entry.source}>
      <div>
        <p className={styles.entryTitle}>
          {names.from} → {names.to}
        </p>
        <p className={styles.small} lang="ja">
          {entry.rides
            .map(({ serviceCategory }) => serviceCategory)
            .filter((category) => category !== '')
            .join(' → ')}
        </p>
      </div>
      <button
        type="button"
        className={styles.remove}
        aria-label={formatTemplate(trip.remove, { ...names, date: entry.date })}
        onClick={() => remove(entry.id)}
      >
        <span aria-hidden="true">×</span>
      </button>
      <div className={styles.entryFields}>
        <label className={styles.field}>
          {trip.date}
          <input
            type="date"
            className={styles.input}
            value={entry.date}
            onChange={({ target }) =>
              target.value === '' ? undefined : change(entry.id, { date: target.value })
            }
            onBlur={settle}
          />
        </label>
        <label className={styles.field}>
          {trip.time}
          <input
            type="time"
            className={styles.input}
            value={entry.time ?? ''}
            onChange={({ target }) => change(entry.id, { time: target.value || null })}
            onBlur={settle}
          />
        </label>
        <TicketTypeSelect
          value={entry.ticketType}
          onChange={(ticketType) => change(entry.id, { ticketType })}
          lang={lang}
        />
        {trains === undefined || trains.length < 2 ? null : (
          <label className={styles.field}>
            {trip.train}
            <select
              className={styles.input}
              value={chosen === -1 ? '' : chosen}
              aria-describedby={hint}
              aria-invalid={needsTrain(entry)}
              onChange={({ target }) => {
                const train = trains[Number(target.value)];
                if (train !== undefined) {
                  chooseTrain(entry.id, train);
                }
              }}
            >
              <option value="" disabled>
                {trip.chooseTrain}
              </option>
              {trains.map(({ serviceCategory }, position) => (
                <option key={serviceCategory} value={position} lang="ja">
                  {serviceCategory}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      {trains === undefined || trains.length < 2 ? null : (
        <p id={hint} className={styles.small}>
          {trip.trainHint}
        </p>
      )}
    </div>
  );
}

function Conditions({ copy }: { copy: PassCopy }) {
  const { conditions: text } = copy;
  const trip = useTrip();
  const { conditions, setConditions } = trip;
  const answers = [
    { value: 'unstated', label: text.unstated },
    { value: 'yes', label: text.yes },
    { value: 'no', label: text.no },
  ] as const;
  return (
    <section className={styles.block} aria-labelledby="payback-buy" data-payback="conditions">
      <h3 id="payback-buy" className={styles.title}>
        {text.heading}
      </h3>
      <div className={styles.fields}>
        <label className={styles.field}>
          {text.purchaseDate}
          <input
            type="date"
            className={styles.input}
            value={purchaseDateOf(trip, todayInJapan())}
            onChange={({ target }) => setConditions({ purchaseDate: target.value || null })}
          />
        </label>
        <label className={styles.field}>
          {text.channel}
          <select
            className={styles.input}
            value={conditions.channel ?? ''}
            onChange={({ target }) =>
              setConditions({
                channel: PASS_SALES_CHANNELS.find((channel) => channel === target.value) ?? null,
              })
            }
          >
            <option value="">{text.noChannel}</option>
            {PASS_SALES_CHANNELS.map((channel) => (
              <option key={channel} value={channel}>
                {copy.channels[channel]}
              </option>
            ))}
          </select>
        </label>
        <div className={styles.field}>
          {text.category}
          <SegmentedControl
            label={text.category}
            size="sm"
            value={conditions.category}
            options={(['adult', 'child'] as const).map((value) => ({
              value,
              label: copy.product[value],
            }))}
            onValueChange={(category) => setConditions({ category })}
          />
        </div>
      </div>
      <h4 className={styles.subtitle}>{text.statements}</h4>
      <ul className={styles.rows}>
        {PASS_REQUIREMENT_KINDS.map((kind) => {
          const stated = conditions.statements[kind];
          return (
            <li key={kind} data-statement={kind}>
              <span className={styles.itemText}>{text.kinds[kind]}</span>
              <SegmentedControl
                label={text.kinds[kind]}
                size="sm"
                value={stated === undefined ? 'unstated' : stated ? 'yes' : 'no'}
                options={answers}
                onValueChange={(answer) => {
                  const { [kind]: _before, ...others } = conditions.statements;
                  setConditions({
                    statements:
                      answer === 'unstated' ? others : { ...others, [kind]: answer === 'yes' },
                  });
                }}
              />
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** Waits until typing pauses: a date passes through several others on the way. */
function useSettled<T>(value: T, delay: number): T {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return settled;
}

function Result({ passes, copy, lang }: PageProps) {
  const { result } = copy;
  const trip = useTrip();
  const open = trip.entries.filter(needsTrain).length;
  const request = tripRequest(
    trip,
    passes.map(({ id }) => id),
    todayInJapan(),
  );
  const key = useSettled(request === null ? null : JSON.stringify(request), 250);
  const answer = usePassTask(key, async (service) => {
    const asked = JSON.parse(key ?? '') as PassTripRequest;
    return { asked, view: await service.compare(asked) };
  });
  const shown = useDeferredValue(answer);
  return (
    <section className={styles.block} aria-labelledby="payback-result" data-payback="result">
      <h3 id="payback-result" className={styles.title}>
        {result.heading}
      </h3>
      {request === null || key === null ? (
        <p className={styles.text} role="status">
          {open === 0 ? result.waiting : formatTemplate(result.needTrain, { n: String(open) })}
        </p>
      ) : shown.status !== 'ready' ? (
        <TaskNotice
          status={shown.status}
          text={
            shown.status === 'loading'
              ? result.calculating
              : formatTemplate(result.failed, { error: shown.error })
          }
          onRetry={shown.retry}
          copy={copy}
        />
      ) : (
        <Comparison {...shown.value} passes={passes} copy={copy} lang={lang} />
      )}
    </section>
  );
}

/** Whether the pass does, or may do, anything for the trip. */
function isOfUse({ sections }: PassOption): boolean {
  return sections.some(({ status }) => status !== 'not_covered');
}

/** What can be bought and is known to cost least comes first; unknown totals are never first. */
function byCost(a: PassOption, b: PassOption): number {
  const rank = ({ eligibility, cost }: PassOption) =>
    eligibility.eligible === false ? 2 : cost.totalAmountYen === null ? 1 : 0;
  return (
    rank(a) - rank(b) ||
    (a.cost.totalAmountYen ?? Number.MAX_SAFE_INTEGER) -
      (b.cost.totalAmountYen ?? Number.MAX_SAFE_INTEGER)
  );
}

function Comparison({
  asked,
  view: { comparison, sectionEnds },
  passes,
  copy,
  lang,
}: PageProps & { asked: PassTripRequest; view: PassComparisonView }) {
  const { result } = copy;
  const { index } = useRoutePlaces('kansai');
  const sheets = new Map(passes.map((pass) => [pass.id, pass]));
  const station = (id: string) => stationName(index, id, lang);
  const legText = ({ journeyId, legId }: PassTripLegRef) => {
    const journey = asked.journeys.find((candidate) => candidate.journeyId === journeyId);
    const ride = journey?.itinerary.rides.find((candidate) => candidate.legId === legId);
    return ride === undefined || journey === undefined
      ? ''
      : formatTemplate(result.journey, {
          date: journey.itinerary.travelDate,
          from: station(ride.boardStationId),
          to: station(ride.alightStationId),
        });
  };
  const { singleTickets } = comparison;
  // A pass sold in several lengths takes one row; its other versions are folded away below it.
  const families = new Map<string, [PassOption, ...PassOption[]]>();
  for (const option of comparison.options.filter(isOfUse).sort(byCost)) {
    const id = sheets.get(option.passId)?.familyId ?? option.passId;
    const family = families.get(id);
    if (family === undefined) {
      families.set(id, [option]);
    } else {
      family.push(option);
    }
  }
  const useless = comparison.options.filter((option) => !isOfUse(option));
  const items = (list: readonly PassCostItem[]) => (
    <ul className={styles.rows}>
      {list.map((item) => {
        const reason = item.unknownReason === null ? null : reasonText(item.unknownReason, lang);
        const label = itemText(item, copy);
        return (
          <li key={item.itemId} data-cost-item={item.kind}>
            <span className={styles.itemText}>
              {label}
              {item.legs.map((leg) => (
                <span key={`${leg.journeyId} ${leg.legId}`} className={styles.small}>
                  <br />
                  {legText(leg)}
                </span>
              ))}
              {reason === null ? null : (
                <span className={styles.small}>
                  <br />
                  <Reason reason={reason} copy={copy} />
                </span>
              )}
            </span>
            <Yen
              amount={item.amountYen}
              label={label === '' ? result.items : label}
              copy={copy}
              lang={lang}
            />
          </li>
        );
      })}
    </ul>
  );
  const optionRow = (option: PassOption) => {
    const sheet = sheets.get(option.passId);
    if (sheet === undefined) {
      return null;
    }
    const name = passName(sheet, copy, lang);
    const { eligible } = option.eligibility;
    const who = <Reason reason={eligibilityReason(option.eligibility, sheet, lang)} copy={copy} />;
    const first = option.cost.items
      .flatMap(({ kind, explanation }) => (kind === 'pass_price' ? explanation : []))
      .map(({ details }) => /^First day of use: (\S+)$/.exec(details ?? '')?.[1])
      .find((date) => date !== undefined);
    return (
      <article key={option.passId} className={styles.option} data-option={option.passId}>
        <div className={styles.optionHead}>
          <h4 className={styles.entryTitle}>{name}</h4>
          <Yen
            amount={option.cost.totalAmountYen}
            label={`${name} ${result.total}`}
            copy={copy}
            lang={lang}
            large
          />
        </div>
        <Verdict option={option} copy={copy} lang={lang} />
        <p className={styles.small} data-eligible={String(eligible)}>
          {eligible === true
            ? result.eligible
            : eligible === false
              ? result.notEligible
              : result.unverified}
          {eligible === false ? (
            <>
              {' · '}
              {who}
            </>
          ) : null}
          {first === undefined ? null : (
            <>
              {' · '}
              {formatTemplate(result.firstDay, { date: first })}
            </>
          )}
        </p>
        <details className={styles.more}>
          <summary>
            {copy.details}
            <VisuallyHidden> {name}</VisuallyHidden>
          </summary>
          <div className={styles.breakdown}>
            {eligible === 'unverified' ? <p className={styles.text}>{who}</p> : null}
            <div>
              <h5 className={styles.subtitle}>{result.items}</h5>
              {items(option.cost.items)}
            </div>
            <div>
              <h5 className={styles.subtitle}>{result.coverage}</h5>
              <ul className={styles.rows}>
                {option.sections.map((section, position) => {
                  const ends = sectionEnds[option.passId]?.[position];
                  return (
                    <li key={section.segmentIds[0]} data-section={section.status}>
                      <span className={styles.itemText}>
                        {ends == null
                          ? legText(section)
                          : `${station(ends.from)} → ${station(ends.to)}`}
                        <span className={styles.small}>
                          <br />
                          <Reason reason={sectionReason(section, lang)} copy={copy} />
                        </span>
                      </span>
                      <span className={styles.status} data-status={section.status}>
                        {result.status[section.status]}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>
        </details>
      </article>
    );
  };
  return (
    <div data-comparison="">
      <article className={styles.option} data-option="single">
        <div className={styles.optionHead}>
          <h4 className={styles.entryTitle}>{result.singles}</h4>
          <Yen
            amount={singleTickets.totalAmountYen}
            label={result.singles}
            copy={copy}
            lang={lang}
            large
          />
        </div>
        {singleTickets.totalAmountYen === null ? (
          <p className={styles.text}>{result.singlesUnknown}</p>
        ) : null}
        <details className={styles.more}>
          <summary>{copy.details}</summary>
          {items(singleTickets.items)}
        </details>
      </article>
      {[...families.values()].map(([best, ...others]) => (
        <Fragment key={best.passId}>
          {optionRow(best)}
          {others.length === 0 ? null : (
            <details className={styles.more} data-variants="">
              <summary>{formatTemplate(result.variants, { n: String(others.length) })}</summary>
              {others.map(optionRow)}
            </details>
          )}
        </Fragment>
      ))}
      {useless.length === 0 ? null : (
        <details className={styles.more} data-useless="">
          <summary>{formatTemplate(result.noUse, { n: String(useless.length) })}</summary>
          <p className={styles.small}>{result.noUseHint}</p>
          <ul className={styles.rows}>
            {useless.map(({ passId }) => {
              const sheet = sheets.get(passId);
              return <li key={passId}>{sheet === undefined ? '' : passName(sheet, copy, lang)}</li>;
            })}
          </ul>
        </details>
      )}
      <p className={styles.small}>
        ※ {result.disclaimer}
        {asked.journeys.some(({ departureTime }) => departureTime === null)
          ? ` ${result.timeMissing}`
          : ''}
      </p>
    </div>
  );
}

/** The difference in words, or why there is none. An unknown amount never leads to a verdict. */
function Verdict({ option, copy, lang }: { option: PassOption; copy: PassCopy; lang: Locale }) {
  const { result } = copy;
  const { savingYen, cost, eligibility } = option;
  if (savingYen !== null) {
    return (
      <p className={styles.verdict} data-saving={savingYen}>
        {result.difference}
        {lang === 'en' ? ': ' : '：'}
        {savingYen === 0
          ? result.same
          : formatTemplate(savingYen > 0 ? result.saves : result.costs, {
              yen: yen(Math.abs(savingYen)),
            })}
        {eligibility.eligible === true ? null : (
          <span className={styles.small}>
            {lang === 'en' ? ` (${result.ifEligible})` : `（${result.ifEligible}）`}
          </span>
        )}
      </p>
    );
  }
  const unknown = cost.unknownItemIds.length;
  return (
    <p className={styles.verdict} data-saving="">
      {result.cannotCompare}
      <span className={styles.small}>
        {' · '}
        {eligibility.eligible === false
          ? result.notEligible
          : unknown === 0
            ? result.singlesUnknown
            : formatTemplate(result.unknownItems, { n: String(unknown) })}
      </span>
    </p>
  );
}

function itemText({ kind, itemId, supplement }: PassCostItem, copy: PassCopy): string {
  switch (kind) {
    case 'pass_price':
      return copy.result.passPrice;
    case 'supplement':
      return supplement === null ? copy.result.trainCharge : copy.supplements[supplement];
    case 'separate_fare':
      return itemId.startsWith('open:') ? copy.result.open : copy.result.separate;
    default:
      return '';
  }
}
