/**
 * SENKIRO Atlas encyclopedia entry for the URL selection (`station` › `complex` › `line`,
 * read with `useAppSearch()`). Every fact comes from the bundle; unknown values render as
 * nothing: a row or section with no recorded data is left out entirely rather than shown
 * as "unrecorded" / "unverified" (P3.5-W4-S2; nothing is ever guessed to fill it). A
 * station complex always lists what it explicitly does NOT include.
 */
import {
  HUB_REGION,
  hubFitsRegion,
  type Interchange,
  type Locale,
  type RailLine,
  type SkId,
  type Station,
  type StationComplex,
  type ThroughService,
} from '@senkiro/contracts';
import { formatTemplate, LineSymbol, ProvenanceTag, StationNumberBadge } from '@senkiro/ui-kit';
import { lazy, type ReactNode, Suspense } from 'react';
import { useAppSearch, useMessages, useUpdateSearch } from '../../app/hooks.ts';
import { getHub, hubOpening } from '../../data/hubs.ts';
import type { Messages } from '../../i18n/messages.ts';
import { useShellUi } from '../../state/ui-store.ts';
import { hasCorridorEntry } from '../rail-3d/coverage-ids.ts';
import { lazyWithPreload } from '../rail-3d/lazy-preload.ts';
import styles from './atlas.module.css';
import {
  externalTransferRefsForComplex,
  stationCodeForLine,
  stationDisplayCodes,
  stationLineCodes,
  stationStoppingServices,
} from './atlas-facts.ts';
import { hubForComplex, hubForStation } from './atlas-geojson.ts';
import { type AtlasIndex, complexOperators, exclusionDisplay, nameOf } from './atlas-index.ts';
import { ATLAS_EXTRA_MESSAGES, shortOperatorLabel } from './atlas-messages.ts';
import { useAtlasUi } from './atlas-store.ts';
import { lineSymbolFor, symbolCreditsFor } from './official-symbols.ts';

/** Departures of stations on no regional map (P4-S13). Without the chunk: «not found», as before. */
const StationTimetable = lazy(() =>
  import('../../modules/timetables/StationTimetable.tsx').catch(() => ({
    default: ({ children }: { children: ReactNode }) => children,
  })),
);

type Update = ReturnType<typeof useUpdateSearch>;

interface EntryContext {
  index: AtlasIndex;
  lang: Locale;
  m: Messages;
  update: Update;
  setParentComplexId: (complexId: SkId<'complex'> | null) => void;
}

function stationName(ctx: EntryContext, id: string): string {
  const station = ctx.index.stations.get(id);
  return station === undefined
    ? formatTemplate(ctx.m.atlas.entry.unknownEntity, { id })
    : (nameOf(station.names, ctx.lang) ?? id);
}

function operatorName(ctx: EntryContext, id: string): string {
  const operator = ctx.index.operators.get(id);
  return operator === undefined ? id : (nameOf(operator.names, ctx.lang) ?? id);
}

function lineName(ctx: EntryContext, line: RailLine): string {
  return nameOf(line.names, ctx.lang) ?? line.id;
}

/** Digits after the line prefix, for the badge (`HK-86` → `86`); `null` if it does not fit. */
function codeNumber(code: string | null, prefix: string | null): string | null {
  if (code === null || prefix === null) {
    return null;
  }
  const normalized = code.startsWith(prefix)
    ? code
    : code.startsWith(`JR-${prefix}`)
      ? code.slice(3)
      : null;
  if (normalized === null) {
    return null;
  }
  return normalized.slice(prefix.length).replace(/^[\s-]+/, '') || null;
}

/** `lang` attribute for an exclusion reason; the original `reason` has no declared language. */
function reasonLangAttr(locale: Locale | 'original'): string | undefined {
  return locale === 'original' ? undefined : locale;
}

function goStation(
  ctx: EntryContext,
  id: SkId<'station'>,
  parentComplexId: SkId<'complex'> | null = null,
) {
  ctx.setParentComplexId(parentComplexId);
  ctx.update({ station: id, complex: undefined, line: undefined });
}

function goLine(ctx: EntryContext, id: SkId<'line'>) {
  ctx.setParentComplexId(null);
  ctx.update({ line: id, station: undefined, complex: undefined });
}

function goComplex(ctx: EntryContext, id: SkId<'complex'>) {
  ctx.setParentComplexId(null);
  ctx.update({ complex: id, station: undefined, line: undefined });
}

function LineButton({
  ctx,
  line,
  number,
}: {
  ctx: EntryContext;
  line: RailLine;
  number?: string | null;
}) {
  return (
    <button
      type="button"
      className={styles.badgeButton}
      data-line-link={line.id}
      onClick={() => goLine(ctx, line.id)}
    >
      <LineSymbol
        lineName={lineName(ctx, line)}
        color={line.color}
        prefix={line.stationCodePrefix}
        number={number ?? null}
        symbol={lineSymbolFor(line.id)}
        lang={ctx.lang}
        size="sm"
      />
    </button>
  );
}

function Section({
  title,
  section,
  children,
}: {
  title: string;
  section: string;
  children: ReactNode;
}) {
  return (
    <section className={styles.entrySection} data-entry-section={section}>
      <h4 className={styles.sectionTitle}>{title}</h4>
      {children}
    </section>
  );
}

function ThroughList({ ctx, items }: { ctx: EntryContext; items: readonly ThroughService[] }) {
  const e = ctx.m.atlas.entry;
  if (items.length === 0) {
    return null;
  }
  return (
    <Section title={e.through} section="through">
      <ul className={styles.entryList}>
        {items.map((through) => {
          const from = ctx.index.lines.get(through.fromRailLineId);
          const to = ctx.index.lines.get(through.toRailLineId);
          return (
            <li key={through.id} className={styles.throughItem} data-through-id={through.id}>
              <span className={styles.throughName}>
                {nameOf(through.names, ctx.lang) ?? through.id}
              </span>
              <span className={styles.throughLines}>
                {from === undefined ? (
                  <code>{through.fromRailLineId}</code>
                ) : (
                  <LineButton ctx={ctx} line={from} />
                )}
                <span aria-hidden="true">⇄</span>
                {to === undefined ? (
                  <code>{through.toRailLineId}</code>
                ) : (
                  <LineButton ctx={ctx} line={to} />
                )}
              </span>
              <dl className={styles.miniFacts}>
                <dt>{e.boundary}</dt>
                <dd>
                  <button
                    type="button"
                    className={styles.textButton}
                    onClick={() => goStation(ctx, through.boundaryStationId)}
                  >
                    {stationName(ctx, through.boundaryStationId)}
                  </button>
                </dd>
                <dt>{e.throughOperators}</dt>
                <dd>{through.operatorIds.map((id) => operatorName(ctx, id)).join(' / ')}</dd>
              </dl>
              <ProvenanceTag
                provenance={through.provenance}
                lang={ctx.lang}
                sources={ctx.index.bundle.trackGraph.sources}
              />
            </li>
          );
        })}
      </ul>
    </Section>
  );
}

/** Lines shown (as symbols) by a through-service list. */
function throughLineIds(items: readonly ThroughService[]): string[] {
  return items.flatMap((through) => [through.fromRailLineId, through.toRailLineId]);
}

/**
 * Credit for CC BY / CC BY-SA line symbols shown in this entry (Wikimedia Commons redrawings);
 * public-domain and CC0 symbols and the operators' own files need none.
 */
function SymbolCredits({ ctx, lineIds }: { ctx: EntryContext; lineIds: readonly string[] }) {
  const credits = symbolCreditsFor(lineIds);
  if (credits.length === 0) {
    return null;
  }
  const template = ATLAS_EXTRA_MESSAGES[ctx.lang].facts.symbolCredit;
  return (
    <div className={styles.symbolCredits}>
      {credits.map((credit) => (
        <p key={credit.file} className={styles.hint} data-symbol-credit={credit.file}>
          <a href={credit.commonsPage} target="_blank" rel="noreferrer">
            {formatTemplate(template, { author: credit.author, license: credit.license })}
          </a>
        </p>
      ))}
    </div>
  );
}

function HubButton({
  ctx,
  complex,
  station,
}: {
  ctx: EntryContext;
  complex: StationComplex | undefined;
  station?: Station;
}) {
  const hub =
    station === undefined
      ? hubForComplex(complex?.id ?? '')
      : hubForStation(station.id, complex?.id ?? null);
  if (hub === null || !hubFitsRegion(hub, ctx.index.bundle.region)) {
    return null;
  }
  const pending = getHub(hub).status === 'phase-1-placeholder';
  return (
    <div className={styles.hubAction}>
      <button
        type="button"
        className={styles.primaryButton}
        data-enter-hub={hub}
        onClick={() =>
          ctx.update({
            region: HUB_REGION[hub] ?? ctx.index.bundle.region,
            hub,
            ...hubOpening(station?.id, complex?.id),
            // A station without a complex stays open beside its hub.
            ...(complex === undefined ? {} : { complex: complex.id, station: undefined }),
            line: undefined,
          })
        }
      >
        <span className={styles.hubBadge} aria-hidden="true">
          3D
        </span>
        {ctx.m.atlas.entry.enterHub}
      </button>
      {pending ? <p className={styles.hint}>{ctx.m.atlas.entry.hubPending}</p> : null}
    </div>
  );
}

function InterchangeList({ ctx, items }: { ctx: EntryContext; items: readonly Interchange[] }) {
  const e = ctx.m.atlas.entry;
  if (items.length === 0) {
    return null;
  }
  return (
    <Section title={e.interchanges} section="interchanges">
      <ul className={styles.entryList}>
        {items.map((interchange) => {
          const walking = interchange.walkingMinutes;
          const stepFree = interchange.stepFree;
          return (
            <li
              key={interchange.id}
              className={styles.interchange}
              data-gate-type={interchange.gateType}
            >
              <span className={styles.interchangePair}>
                {stationName(ctx, interchange.fromStationId)} ⇄{' '}
                {stationName(ctx, interchange.toStationId)}
              </span>
              {interchange.gateType === 'unknown' ? null : (
                <span className={styles.gate} data-gate={interchange.gateType}>
                  {e.gate[interchange.gateType]}
                </span>
              )}
              {walking === null && stepFree === null ? null : (
                <dl className={styles.miniFacts}>
                  {walking === null ? null : (
                    <>
                      <dt>{e.walking}</dt>
                      <dd>{formatTemplate(e.minutes, { minutes: String(walking) })}</dd>
                    </>
                  )}
                  {stepFree === null ? null : (
                    <>
                      <dt>{e.stepFree}</dt>
                      <dd>{stepFree ? e.stepFreeValues.yes : e.stepFreeValues.no}</dd>
                    </>
                  )}
                </dl>
              )}
            </li>
          );
        })}
      </ul>
    </Section>
  );
}

function LineEntry({ ctx, line }: { ctx: EntryContext; line: RailLine }) {
  const e = ctx.m.atlas.entry;
  const segments = ctx.index.segmentsByLine.get(line.id) ?? [];
  const known = segments.every((segment) => segment.operatingKm !== null);
  const total = segments.reduce((sum, segment) => sum + (segment.operatingKm ?? 0), 0);
  const kmKnown = known && segments.length > 0;
  return (
    <>
      <header className={styles.entryHead}>
        <span className={styles.kind} data-kind="line">
          {e.kinds.line}
        </span>
        <LineSymbol
          lineName={lineName(ctx, line)}
          color={line.color}
          prefix={line.stationCodePrefix}
          symbol={lineSymbolFor(line.id)}
          lang={ctx.lang}
        />
        <ProvenanceTag
          provenance={line.provenance}
          lang={ctx.lang}
          sources={ctx.index.bundle.trackGraph.sources}
        />
      </header>
      <dl className={styles.miniFacts}>
        <dt>{e.operator}</dt>
        <dd>{operatorName(ctx, line.operatorId)}</dd>
        <dt>{e.lineClass}</dt>
        <dd>{e.lineClasses[line.lineClass]}</dd>
        {line.coverageStatus === 'none' ? null : (
          <>
            <dt>{e.coverage}</dt>
            <dd>{e.coverageStatus[line.coverageStatus]}</dd>
          </>
        )}
        {kmKnown ? (
          <>
            <dt>{e.operatingKm}</dt>
            <dd data-operating-km={total}>
              {formatTemplate(e.operatingKmTotal, {
                km: String(Math.round(total * 10) / 10),
                count: String(segments.length),
              })}
            </dd>
          </>
        ) : null}
      </dl>
      <Section title={e.stationSequence} section="sequence">
        <ol className={styles.sequence}>
          {line.stationIds.map((stationId) => {
            const station = ctx.index.stations.get(stationId);
            return (
              <li key={stationId}>
                <button
                  type="button"
                  className={styles.sequenceStop}
                  data-station-link={stationId}
                  aria-label={formatTemplate(e.jumpStation, {
                    station: stationName(ctx, stationId),
                  })}
                  onClick={() => goStation(ctx, stationId)}
                >
                  <span className={styles.stopDot} aria-hidden="true" />
                  <span>{stationName(ctx, stationId)}</span>
                  {station?.stationCode ? (
                    <code className={styles.code}>{station.stationCode}</code>
                  ) : null}
                </button>
              </li>
            );
          })}
        </ol>
        <p className={styles.hint}>
          {formatTemplate(e.sequenceNote, { count: String(line.stationIds.length) })}
        </p>
      </Section>
      <ThroughList ctx={ctx} items={ctx.index.throughByLine.get(line.id) ?? []} />
      <SymbolCredits
        ctx={ctx}
        lineIds={[line.id, ...throughLineIds(ctx.index.throughByLine.get(line.id) ?? [])]}
      />
    </>
  );
}

function ExternalTransfersSection({ ctx, complexId }: { ctx: EntryContext; complexId: string }) {
  const refs = externalTransferRefsForComplex(complexId);
  if (refs.length === 0) {
    return null;
  }
  const extra = ATLAS_EXTRA_MESSAGES[ctx.lang].facts;
  return (
    <Section title={extra.externalTransfers} section="external-transfers">
      <p className={styles.hint}>{extra.externalNoIdNote}</p>
      <ul className={styles.entryList}>
        {refs.map((ref) => (
          <li
            key={ref.propositionId}
            className={styles.throughItem}
            data-external-ref={ref.propositionId}
          >
            <span className={styles.throughName}>
              {ref.names[ctx.lang]} · <code className={styles.code}>{ref.code}</code>
            </span>
            <span className={styles.meta}>
              {ref.operatorNames[ctx.lang]} · {ref.lineSummary[ctx.lang]}
              {ref.externalKey === null ? '' : ` · ${ref.externalKey}`}
            </span>
            <span className={styles.hint}>{ref.note[ctx.lang]}</span>
          </li>
        ))}
      </ul>
    </Section>
  );
}

interface StationNumber {
  code: string;
  line: RailLine | undefined;
}

/**
 * Verified station numbers with the line each belongs to: the per-line verified codes when
 * recorded, else the station's own code matched to the line whose prefix it carries.
 */
function stationNumbers(
  ctx: EntryContext,
  station: Station,
  lines: readonly RailLine[],
): StationNumber[] {
  const perLine = stationLineCodes(station.id);
  if (perLine.length > 0) {
    return perLine.map((entry) => ({ code: entry.code, line: ctx.index.lines.get(entry.lineId) }));
  }
  return stationDisplayCodes(station).map((code) => ({
    code,
    line:
      lines.find((line) => codeNumber(code, line.stationCodePrefix) !== null) ??
      (lines.length === 1 ? lines[0] : undefined),
  }));
}

function StationNumberBadges({
  ctx,
  numbers,
}: {
  ctx: EntryContext;
  numbers: readonly StationNumber[];
}) {
  if (numbers.length === 0) {
    return null;
  }
  return (
    <span
      className={styles.titleBadges}
      data-station-code={numbers.map((entry) => entry.code).join(' / ')}
    >
      {numbers.map(({ code, line }) => (
        <StationNumberBadge
          key={code}
          code={code}
          number={line === undefined ? null : codeNumber(code, line.stationCodePrefix)}
          color={line?.color ?? ''}
          symbol={line === undefined ? null : lineSymbolFor(line.id)}
          label={`${ctx.m.atlas.entry.stationCode} ${code}`}
        />
      ))}
    </span>
  );
}

/**
 * The 3D corridor entry card, with the coverage table, its copy and the return snapshot,
 * is its own chunk fetched right after this one (P3.5-3D-V2-W0-S2, CR-1: the merged entry
 * chunk must stay under 200 KiB gzip). Should a covered station render before it is in, the
 * station entry waits under the Suspense boundary around it, so it never shows without its
 * card.
 */
const corridorEntryCard = lazyWithPreload(() =>
  import('../rail-3d/CorridorEntryCard.tsx').then((module) => module.CorridorEntryCardForStation),
);
void corridorEntryCard.preload();
const CorridorEntryCard = corridorEntryCard.Component;

const tokyoSandboxInline = lazyWithPreload(() =>
  import('../rail-3d/TokyoSandboxEntry.tsx').then((module) => module.TokyoSandboxEntry),
);
const TokyoSandboxInline = tokyoSandboxInline.Component;

function StationEntry({ ctx, station }: { ctx: EntryContext; station: Station }) {
  const e = ctx.m.atlas.entry;
  const extra = ATLAS_EXTRA_MESSAGES[ctx.lang].facts;
  const lines = ctx.index.linesByStation.get(station.id) ?? [];
  const lineCodes = stationLineCodes(station.id);
  const numbers = stationNumbers(ctx, station, lines);
  const services = stationStoppingServices(station.id);
  const region = ctx.index.bundle.region;
  const corridorEntry = hasCorridorEntry(station.id, region);
  const complex =
    station.stationComplexId === null
      ? undefined
      : ctx.index.complexes.get(station.stationComplexId);
  const interchanges =
    complex === undefined
      ? []
      : (ctx.index.interchangesByComplex.get(complex.id) ?? []).filter(
          (item) => item.fromStationId === station.id || item.toStationId === station.id,
        );
  return (
    <>
      <header className={styles.entryHead}>
        <span className={styles.kind} data-kind="station">
          {e.kinds.station}
        </span>
        <h3 className={styles.entryTitle}>{nameOf(station.names, ctx.lang) ?? station.id}</h3>
        <StationNumberBadges ctx={ctx} numbers={numbers} />
        <ProvenanceTag
          provenance={station.provenance}
          lang={ctx.lang}
          sources={ctx.index.bundle.trackGraph.sources}
        />
      </header>
      <dl className={styles.miniFacts}>
        <dt>{e.operator}</dt>
        <dd>{operatorName(ctx, station.operatorId)}</dd>
        <dt>{extra.regionCoverage}</dt>
        <dd data-station-coverage={ctx.index.bundle.region}>
          {extra.regions[ctx.index.bundle.region]}
        </dd>
      </dl>
      {lineCodes.length > 0 ? (
        <Section title={extra.lineCodes} section="line-codes">
          <ul className={styles.entryList}>
            {lineCodes.map((entry) => {
              const line = ctx.index.lines.get(entry.lineId);
              return (
                <li
                  key={`${entry.lineId}:${entry.code}`}
                  className={styles.lineCodeRow}
                  data-line-code-id={entry.lineId}
                  data-proposition-id={entry.propositionId}
                >
                  <span>{line === undefined ? entry.lineId : lineName(ctx, line)}</span>
                  <code className={styles.stationCode}>{entry.code}</code>
                </li>
              );
            })}
          </ul>
        </Section>
      ) : null}
      {lines.length > 0 ? (
        <Section title={e.lines} section="lines">
          <div className={styles.badges}>
            {lines.map((line) => {
              const lineCode = stationCodeForLine(station.id, line.id);
              return (
                <LineButton
                  key={line.id}
                  ctx={ctx}
                  line={line}
                  number={codeNumber(lineCode ?? station.stationCode, line.stationCodePrefix)}
                />
              );
            })}
          </div>
        </Section>
      ) : null}
      {services === null ? null : (
        <Section title={extra.services} section="services">
          <p className={styles.hint} data-services-date={services.serviceDate}>
            {formatTemplate(extra.servicesDateNote, { date: services.serviceDate })}
          </p>
          <ul className={styles.entryList}>
            {services.rows.map((row) => (
              <li
                key={row.propositionId}
                className={styles.throughItem}
                data-service-row={row.propositionId}
              >
                <span className={styles.throughName}>
                  <code className={styles.code}>{row.propositionId}</code> · {row.names[ctx.lang]}
                </span>
                <span className={styles.meta}>{row.evidence[ctx.lang]}</span>
              </li>
            ))}
          </ul>
          {services.unverifiedNotes.map((note) => (
            <p key={note.en} className={styles.notice} data-service-unverified="">
              {note[ctx.lang]}
            </p>
          ))}
        </Section>
      )}
      {corridorEntry ? (
        <CorridorEntryCard stationId={station.id} region={region} index={ctx.index} />
      ) : null}
      {region === 'kanto' ? (
        <Suspense fallback={null}>
          <TokyoSandboxInline
            variant="inline"
            allOperatorIds={[...ctx.index.operators.values()].map((op) => op.id)}
          />
        </Suspense>
      ) : null}
      {complex === undefined ? null : (
        <Section title={e.complex} section="complex">
          <button
            type="button"
            className={styles.textButton}
            data-complex-link={complex.id}
            onClick={() => goComplex(ctx, complex.id)}
          >
            {nameOf(complex.names, ctx.lang) ?? complex.id}
          </button>
        </Section>
      )}
      <HubButton ctx={ctx} complex={complex} station={station} />
      <InterchangeList ctx={ctx} items={interchanges} />
      {complex === undefined ? null : <ExternalTransfersSection ctx={ctx} complexId={complex.id} />}
      <ThroughList ctx={ctx} items={ctx.index.throughByStation.get(station.id) ?? []} />
      <SymbolCredits
        ctx={ctx}
        lineIds={[
          ...lines.map((line) => line.id),
          ...numbers.flatMap((entry) => (entry.line === undefined ? [] : [entry.line.id])),
          ...throughLineIds(ctx.index.throughByStation.get(station.id) ?? []),
        ]}
      />
    </>
  );
}

function ComplexEntry({ ctx, complex }: { ctx: EntryContext; complex: StationComplex }) {
  const e = ctx.m.atlas.entry;
  const extra = ATLAS_EXTRA_MESSAGES[ctx.lang].facts;
  const name = nameOf(complex.names, ctx.lang) ?? complex.id;
  const operators = complexOperators(ctx.index, complex);
  return (
    <>
      <header className={styles.entryHead}>
        <span className={styles.kind} data-kind="complex">
          {e.kinds.complex}
        </span>
        <h3 className={styles.entryTitle}>{name}</h3>
        <ProvenanceTag
          provenance={complex.provenance}
          lang={ctx.lang}
          sources={ctx.index.bundle.trackGraph.sources}
        />
      </header>
      <p className={styles.hint}>
        {formatTemplate(ctx.m.atlas.search.complexMeta, {
          stations: String(complex.stationIds.length),
          operators: String(operators.length),
        })}
      </p>
      <Section title={extra.operators} section="operators">
        <ul className={styles.operatorChips} data-complex-operators="">
          {operators.map((op) => (
            <li key={op.id} className={styles.operatorBadge}>
              <span
                className={styles.operatorSwatch}
                style={{ color: op.brandColor }}
                aria-hidden="true"
              >
                ■
              </span>
              <span>{shortOperatorLabel(op.id, operatorName(ctx, op.id), ctx.lang)}</span>
            </li>
          ))}
        </ul>
      </Section>
      <HubButton ctx={ctx} complex={complex} />
      <Section
        title={formatTemplate(e.members, { count: String(complex.stationIds.length) })}
        section="members"
      >
        <ul className={styles.entryList}>
          {complex.stationIds.map((stationId) => {
            const station = ctx.index.stations.get(stationId);
            const codes = station === undefined ? [] : stationDisplayCodes(station);
            return (
              <li key={stationId}>
                <button
                  type="button"
                  className={styles.memberButton}
                  data-station-link={stationId}
                  onClick={() => goStation(ctx, stationId, complex.id)}
                >
                  <span>{stationName(ctx, stationId)}</span>
                  <span className={styles.meta}>
                    {station === undefined ? null : operatorName(ctx, station.operatorId)}
                    {codes.length > 0 ? (
                      <>
                        {' · '}
                        <code className={styles.code}>{codes.join(' / ')}</code>
                      </>
                    ) : null}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </Section>
      {complex.explicitlyExcluded.length > 0 ? (
        <section
          className={styles.excluded}
          data-entry-section="excluded"
          role="note"
          aria-label={e.excluded}
        >
          <h4 className={styles.excludedTitle}>{e.excluded}</h4>
          <p className={styles.excludedLead}>{formatTemplate(e.excludedLead, { complex: name })}</p>
          <ul className={styles.entryList}>
            {complex.explicitlyExcluded.map((exclusion) => {
              const shown = exclusionDisplay(ctx.index, exclusion, ctx.lang);
              const linked = shown.station;
              return (
                <li
                  key={`${exclusion.name}-${exclusion.stationId ?? ''}`}
                  data-excluded-station={exclusion.stationId ?? ''}
                >
                  {linked === undefined ? (
                    <strong>{shown.name}</strong>
                  ) : (
                    <button
                      type="button"
                      className={styles.textButton}
                      onClick={() => goStation(ctx, linked.id)}
                    >
                      {shown.name}
                    </button>
                  )}
                  <span className={styles.meta}>
                    {' · '}
                    <span
                      data-exclusion-reason=""
                      data-reason-locale={shown.reasonLocale}
                      lang={reasonLangAttr(shown.reasonLocale)}
                    >
                      {shown.reason}
                    </span>
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}
      <InterchangeList ctx={ctx} items={ctx.index.interchangesByComplex.get(complex.id) ?? []} />
      <ExternalTransfersSection ctx={ctx} complexId={complex.id} />
    </>
  );
}

export function AtlasEncyclopedia({ index }: { index: AtlasIndex }) {
  const { lang, station, complex, line, date } = useAppSearch();
  const m = useMessages();
  const update = useUpdateSearch();
  const setPanelOpen = useShellUi((state) => state.setPanelOpen);
  const parentComplexId = useAtlasUi((ui) => ui.parentComplexId);
  const setParentComplexId = useAtlasUi((ui) => ui.setParentComplexId);
  const ctx: EntryContext = { index, lang, m, update, setParentComplexId };
  const selected = station ?? complex ?? line;
  if (selected === undefined) {
    return null;
  }

  let body: ReactNode;
  let kind: 'station' | 'complex' | 'line';
  if (station !== undefined) {
    kind = 'station';
    const found = index.stations.get(station);
    body =
      found === undefined ? null : (
        <Suspense fallback={null}>
          <StationEntry ctx={ctx} station={found} />
        </Suspense>
      );
  } else if (complex !== undefined) {
    kind = 'complex';
    const found = index.complexes.get(complex);
    body = found === undefined ? null : <ComplexEntry ctx={ctx} complex={found} />;
  } else {
    kind = 'line';
    const found = line === undefined ? undefined : index.lines.get(line);
    body = found === undefined ? null : <LineEntry ctx={ctx} line={found} />;
  }

  const backComplex =
    kind === 'station' &&
    parentComplexId !== null &&
    index.stations.get(selected)?.stationComplexId === parentComplexId
      ? index.complexes.get(parentComplexId)
      : undefined;

  const missing = (
    <p className={styles.notice} role="note" data-entry-missing="">
      {formatTemplate(m.atlas.entry.notFound, { id: selected })}
    </p>
  );

  return (
    <article className={styles.entry} data-atlas-entry={kind} data-entry-id={selected}>
      <button
        type="button"
        className={styles.backButton}
        data-back-to-complex={backComplex?.id}
        onClick={() => {
          setPanelOpen(true);
          if (backComplex !== undefined) {
            setParentComplexId(null);
            update({ complex: backComplex.id, station: undefined, line: undefined });
          } else {
            setParentComplexId(null);
            update({ station: undefined, complex: undefined, line: undefined });
          }
        }}
      >
        {backComplex === undefined
          ? `← ${m.atlas.entry.back}`
          : `← ${formatTemplate(ATLAS_EXTRA_MESSAGES[lang].drilldown.backToComplex, {
              complex: nameOf(backComplex.names, lang) ?? backComplex.id,
            })}`}
      </button>
      {body ??
        (station?.startsWith('sk:station:jp:') ? (
          <Suspense fallback={null}>
            <StationTimetable
              key={station}
              stationId={station}
              lang={lang}
              date={date}
              onDate={(next) => update({ date: next }, { replace: true })}
            >
              {missing}
            </StationTimetable>
          </Suspense>
        ) : (
          missing
        ))}
    </article>
  );
}
