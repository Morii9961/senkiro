import type {
  Locale,
  Operator,
  SkId,
  SourceRecord,
  StationRouteFound,
  StationRouteResult,
  StationRouteStep,
  StationRouteViaPaidArea,
} from '@senkiro/contracts';
import { useState } from 'react';
import type { IndoorGraph } from '../graph/build.ts';
import {
  confirmedWayNotice,
  linkWayLabel,
  nameText,
  placeKindLabel,
  t,
  viaPaidAreaNotice,
} from '../i18n.ts';
import { floorLabel } from '../plan2d/layout.ts';
import { AccessSymbol } from '../plan2d/symbols.tsx';
import { SourcesDialog } from './SourcesDialog.tsx';
import styles from './StationExplorer.module.css';

function StepIcon({ kind, entrance }: { kind: StationRouteStep['kind']; entrance: boolean }) {
  const drawing = entrance ? (
    <AccessSymbol kind="entrance" />
  ) : kind === 'gate' ? (
    <path d="M1 11V2h3v9m4 0V2h3v9M4 6h4" fill="none" stroke="currentColor" />
  ) : kind === 'passage' ? (
    <path d="M1 6h10m-4-4 4 4-4 4" fill="none" stroke="currentColor" />
  ) : (
    <AccessSymbol kind={kind} />
  );
  return (
    <svg viewBox="0 0 12 12" width={14} height={14} aria-hidden="true">
      {drawing}
    </svg>
  );
}

/** The usual `step_free` route and the fully confirmed one beside it; `showing` = the latter. */
export interface ConfirmedWay {
  usual: StationRouteFound;
  confirmed: StationRouteFound;
  showing: boolean;
  onToggle: () => void;
}

export function RoutePanel({
  route,
  graph,
  operators,
  sources,
  locale,
  active,
  stepFree,
  confirmedWay,
  onStep,
}: {
  route: StationRouteResult | null;
  graph: IndoorGraph;
  operators: readonly Operator[];
  sources: readonly SourceRecord[];
  locale: Locale;
  active: number | null;
  stepFree: boolean;
  confirmedWay?: ConfirmedWay | undefined;
  onStep: (step: StationRouteStep) => void;
}) {
  const [showSources, setShowSources] = useState(false);
  const levels = [...graph.levels.values()];
  // Localized like the floor buttons: English shows «M2F», never «中2F» (P1-S4).
  const floorName = (id: SkId<'level'> | undefined) => {
    const level = id === undefined ? undefined : graph.levels.get(id);
    return level ? floorLabel(levels, level.ordinal, locale) : undefined;
  };
  const companyNames = (ids: readonly SkId<'operator'>[]) =>
    operators.flatMap(({ id, names }) => (ids.includes(id) ? (nameText(names, locale) ?? []) : []));
  const viaNotice = ({ operatorIds, reason }: StationRouteViaPaidArea) =>
    viaPaidAreaNotice(locale, companyNames(operatorIds), reason);
  // One line per company and reason, however often the route enters.
  const viaNotices = new Map(
    (route?.reachable ? (route.viaPaidAreas ?? []) : []).map((area) => [viaNotice(area), area]),
  );
  const drawnBy = new Set(
    [...viaNotices.values()].flatMap(({ drawnWay }) => drawnWay?.sourceIds ?? []),
  );
  const drawnSources = sources.filter(({ id }) => drawnBy.has(id));
  const usualZones = confirmedWay?.usual.viaPaidAreas?.map(({ fareZone }) => fareZone) ?? [];
  const extraAreas =
    confirmedWay?.confirmed.viaPaidAreas?.filter(
      ({ fareZone }) => !usualZones.includes(fareZone),
    ) ?? [];
  const offer =
    confirmedWay &&
    confirmedWayNotice(locale, confirmedWay.showing, {
      gates: confirmedWay.confirmed.gatePasses,
      usualGates: confirmedWay.usual.gatePasses,
      companies: extraAreas.length
        ? companyNames(extraAreas.flatMap(({ operatorIds }) => operatorIds))
        : null,
    });
  return (
    <div aria-live="polite" data-station-route-mode={route?.mode} data-reachable={route?.reachable}>
      {route?.reachable ? (
        <>
          <p className={styles.floorSequence}>
            {route.levelSequence.map((level, index) => (
              <span
                key={`${level}:${route.levelSequence.slice(0, index + 1).filter((id) => id === level).length}`}
              >
                {index > 0 ? <span aria-hidden="true">› </span> : null}
                <span className={styles.badge}>{floorName(level)}</span>
              </span>
            ))}
          </p>
          <dl className={styles.routeSummary}>
            <div>
              <dt>{t(locale, 'steps')}</dt>
              <dd>{route.steps.length}</dd>
            </div>
            <div>
              <dt>{t(locale, 'levelChanges')}</dt>
              <dd>{route.levelChanges}</dd>
            </div>
            <div>
              <dt>{t(locale, 'gatePasses')}</dt>
              <dd>{route.gatePasses}</dd>
            </div>
            <div>
              <dt>{t(locale, 'verticalMoves')}</dt>
              <dd>
                {
                  route.steps.filter(
                    ({ kind }) => kind === 'elevator' || kind === 'escalator' || kind === 'stairs',
                  ).length
                }
              </dd>
            </div>
          </dl>
          <p className={styles.routeNotice}>
            {route.distanceMeters === null && route.durationMinutes === null
              ? t(locale, 'unmeasuredWalk')
              : `${t(locale, 'distance')} ${route.distanceMeters === null ? t(locale, 'unknown') : `${route.distanceMeters} m`} · ${t(locale, 'duration')} ${route.durationMinutes === null ? t(locale, 'unknown') : `${route.durationMinutes} min`}`}
          </p>
          {route.inferredLinkCount ? (
            <p className={styles.routeNotice}>
              {t(locale, 'inferredLinks')} {route.inferredLinkCount}
            </p>
          ) : null}
          {stepFree && route.unconfirmedStepFreeCount ? (
            <p className={styles.routeNotice}>
              {t(locale, 'unconfirmedStepFree')} {route.unconfirmedStepFreeCount}
            </p>
          ) : null}
          {[...viaNotices].map(([notice, { reason, drawnWay }]) => (
            <p key={notice} className={styles.routeNotice} data-route-via-paid-area={reason ?? ''}>
              {notice}
              {drawnWay && drawnSources.length ? (
                <>
                  {' '}
                  <button
                    type="button"
                    className={styles.wayToggle}
                    onClick={() => setShowSources(true)}
                  >
                    {t(locale, 'showSources')}
                  </button>
                </>
              ) : null}
            </p>
          ))}
          {showSources && drawnSources.length ? (
            <SourcesDialog
              sources={drawnSources}
              locale={locale}
              onClose={() => setShowSources(false)}
            />
          ) : null}
          {confirmedWay && offer ? (
            <p className={styles.routeNotice} data-route-confirmed-way={confirmedWay.showing}>
              {offer.text}{' '}
              <button type="button" className={styles.wayToggle} onClick={confirmedWay.onToggle}>
                {offer.action}
              </button>
            </p>
          ) : null}
          <ol className={styles.steps}>
            {route.steps.map((step) => {
              const from = graph.nodes.get(step.fromPlaceId);
              const to = graph.nodes.get(step.toPlaceId);
              const facility = graph.outgoing
                .get(step.fromPlaceId)
                ?.find(({ link }) => link.id === step.linkId)?.link;
              const target = to
                ? (nameText(to.place.names, locale) ?? placeKindLabel(locale, to.place.kind))
                : t(locale, 'unknown');
              const link = facility ? nameText(facility.names, locale) : null;
              const name = step.kind === 'passage' ? target : (link ?? target);
              const fromFloor = floorName(from?.level.id);
              const toFloor = floorName(to?.level.id);
              const floor =
                fromFloor === toFloor ? toFloor : [fromFloor, toFloor].filter(Boolean).join(' → ');
              const way = linkWayLabel(locale, step.kind, facility?.ways, stepFree);
              const via = route.viaPaidAreas?.find(({ stepIndex }) => stepIndex === step.index);
              const instruction =
                locale === 'zh-CN'
                  ? step.kind === 'passage'
                    ? `步行至 ${name}`
                    : step.kind === 'gate'
                      ? `通过 ${name}`
                      : `经 ${name}`
                  : locale === 'ja'
                    ? step.kind === 'passage'
                      ? `${name}へ進む`
                      : `${name}を通る`
                    : step.kind === 'passage'
                      ? `Walk to ${name}`
                      : step.kind === 'gate'
                        ? `Pass through ${name}`
                        : `Take ${name}`;
              return (
                <li key={step.linkId}>
                  <button
                    type="button"
                    data-route-step={step.index}
                    aria-pressed={active === step.index}
                    onClick={() => onStep(step)}
                  >
                    <span className={styles.stepIcon}>
                      <StepIcon
                        kind={step.kind}
                        entrance={from?.place.kind === 'entrance' || to?.place.kind === 'entrance'}
                      />
                    </span>
                    <span className={styles.stepBody}>
                      <span>{instruction}</span>
                      <span className={styles.stepMeta}>
                        {floor ? <span className={styles.badge}>{floor}</span> : null}
                        <span className={styles.badge}>{way}</span>
                        {step.connection === 'inferred' || (stepFree && step.stepFree === null) ? (
                          <span className={styles.unverified}>{t(locale, 'unverified')}</span>
                        ) : null}
                      </span>
                      {via ? (
                        <span className={styles.stepNotice}>
                          {viaPaidAreaNotice(locale, companyNames(via.operatorIds))}
                        </span>
                      ) : null}
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        </>
      ) : route && !route.reachable ? (
        <p className={styles.routeNotice}>{t(locale, `reason.${route.reason}`)}</p>
      ) : null}
    </div>
  );
}
