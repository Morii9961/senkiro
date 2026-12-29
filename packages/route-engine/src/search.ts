import type { RouteQuery, SkId } from '@senkiro/contracts';
import { dayTypeOf, headwayAt } from './calendar.ts';
import type { RouteNetwork } from './network.ts';
import { makeTransfer, type Transfer } from './transfer.ts';

type Headway = { min: number; max: number };

export interface RideChoice {
  run: number;
  board: number;
  alight: number;
  headway: Headway | null;
  transfer: Transfer | null;
}

export interface Arrival {
  station: number;
  line: SkId<'line'> | undefined;

  min: number;
  expected: number | null;
  max: number | null;
  /** Relative service-clock bound for making an exact connection. */
  latest: number | null;
  rides: number;
  requiresSurcharge: boolean;
  stepFree: boolean | null;
  /** Rides that a preferred pass does not pay for in full; 0 without such a preference. */
  extraRides: number;
  frequency: boolean;
  previous: Arrival | null;
  choice: RideChoice | null;
}

interface ActiveRun {
  blockedSections?: Set<number>;
  headway: Headway | null;
  requiresSurcharge: boolean;
}

function validOn(record: { validFrom: string | null; validTo: string | null }, date: string) {
  return (
    (record.validFrom === null || record.validFrom <= date) &&
    (record.validTo === null || date <= record.validTo)
  );
}

function canCarryPassengers(network: RouteNetwork, run: number): boolean {
  const end = network.runOffsets[run + 1] ?? 0;
  let earliestDeparture = Number.POSITIVE_INFINITY;
  for (let stop = network.runOffsets[run] ?? 0; stop < end; stop++) {
    const arrival = network.arrivals[stop] ?? Number.NaN;
    if (Number.isFinite(earliestDeparture) && arrival >= earliestDeparture) {
      return true;
    }
    const departure = network.departures[stop] ?? Number.NaN;
    if (departure < earliestDeparture) {
      earliestDeparture = departure;
    }
  }
  return false;
}

export function activeRuns(network: RouteNetwork, query: RouteQuery, minute: number) {
  const date = query.time.date;
  const day = dayTypeOf(date);
  const exactPatterns = new Set<number>();
  // Match the shared part of two directed patterns even if one is a short turn
  // or skips stops. Never block the reverse direction or an uncovered extension.
  const covered = new Map<SkId<'line'>, Set<number>>();
  function pair(a: number, b: number) {
    return a * network.stationIndex.size + b;
  }
  const enabled = new Map<number, ActiveRun>();
  const calendar = new Map<string, boolean>();
  const shinkansenLines = new Set(
    network.trackGraph.lines
      .filter((line) => line.lineClass === 'shinkansen')
      .map((line) => line.id),
  );

  for (const kind of ['timetable', 'frequency'] as const) {
    for (const [index, run] of network.runs.entries()) {
      if (run.kind !== kind || !canCarryPassengers(network, index)) {
        continue;
      }
      const pattern = network.patterns[run.pattern];
      if (pattern === undefined || !validOn(pattern, date)) {
        continue;
      }
      const fareProducts = pattern.fareProducts;
      const requiresSurcharge =
        fareProducts !== undefined &&
        (fareProducts.required.length > 0 || fareProducts.unsupportedRequired.length > 0);
      if (
        (!query.allowSurchargeTrains && requiresSurcharge) ||
        (!query.allowShinkansen && pattern.railLineIds.some((line) => shinkansenLines.has(line)))
      ) {
        continue;
      }
      if (run.kind === 'timetable') {
        if (!validOn(run.trip, date)) {
          continue;
        }
        const id = run.trip.calendarId;
        const runsToday = calendar.get(id) ?? network.resolveServiceDay?.(id, date) === true;
        calendar.set(id, runsToday);
        if (runsToday) {
          if (!exactPatterns.has(run.pattern)) {
            const first = network.runOffsets[index] ?? 0;
            const end = network.runOffsets[index + 1] ?? 0;
            for (const line of pattern.railLineIds) {
              const pairs = covered.get(line) ?? new Set<number>();
              for (let i = first; i < end; i++) {
                if (!Number.isFinite(network.departures[i])) {
                  continue;
                }
                for (let j = i + 1; j < end; j++) {
                  if (Number.isFinite(network.arrivals[j])) {
                    pairs.add(pair(network.stopStations[i] ?? -1, network.stopStations[j] ?? -1));
                  }
                }
              }
              covered.set(line, pairs);
            }
          }
          exactPatterns.add(run.pattern);
          enabled.set(index, { headway: null, requiresSurcharge });
        }
      } else if (!exactPatterns.has(run.pattern) && validOn(run.frequency, date)) {
        const blockedSections = new Set<number>();
        for (const line of pattern.railLineIds) {
          const pairs = covered.get(line);
          if (!pairs?.size) {
            continue;
          }
          const end = network.runOffsets[index + 1] ?? 0;
          for (let i = network.runOffsets[index] ?? 0; i < end; i++) {
            for (let j = end - 1; j > i; j--) {
              if (pairs.has(pair(network.stopStations[i] ?? -1, network.stopStations[j] ?? -1))) {
                for (let k = i + 1; k <= j; k++) {
                  blockedSections.add(k);
                }
                break;
              }
            }
          }
        }
        enabled.set(index, {
          blockedSections,
          headway: headwayAt(run.frequency.headways, day, minute),
          requiresSurcharge,
        });
      }
    }
  }
  return enabled;
}

function stepFreeAfter(previous: boolean | null, transfer: Transfer | null): boolean | null {
  if (transfer === null) {
    return previous;
  }
  if (previous === false || transfer.stepFree === false) {
    return false;
  }
  return previous === true && transfer.stepFree === true ? true : null;
}

export function stepFreeRank(stepFree: boolean | null): number {
  return stepFree === true ? 0 : stepFree === null ? 1 : 2;
}

function addWait(value: number | null, increment: number, wait: number | undefined): number | null {
  return value === null || wait === undefined ? null : value + increment + wait;
}

function nullableTime(minutes: number | null) {
  return minutes ?? Number.POSITIVE_INFINITY;
}

function dominatesForContinuation(a: Arrival, b: Arrival): boolean {
  // Same round and incoming line share the same subsequent transfer options.
  const aExpected = nullableTime(a.expected);
  const bExpected = nullableTime(b.expected);
  const aMax = nullableTime(a.max);
  const bMax = nullableTime(b.max);
  return (
    a.line === b.line &&
    a.frequency === b.frequency &&
    Number(a.requiresSurcharge) <= Number(b.requiresSurcharge) &&
    stepFreeRank(a.stepFree) <= stepFreeRank(b.stepFree) &&
    a.extraRides <= b.extraRides &&
    a.min <= b.min &&
    aExpected <= bExpected &&
    aMax <= bMax &&
    nullableTime(a.latest) <= nullableTime(b.latest)
  );
}

function loopsBack(label: Arrival, station: number): boolean {
  for (let previous: Arrival | null = label; previous !== null; previous = previous.previous) {
    if (previous.station === station) {
      return true;
    }
  }
  return false;
}

/** Whether a train of this category costs extra on the section in spite of a chosen pass. */
export type NeedsExtraTicket = (serviceCategory: string, segmentId: SkId<'segment'>) => boolean;

/** A marked-station RAPTOR scan. Round k consumes one ride from the previous round. */
export function searchRoutes(
  network: RouteNetwork,
  query: RouteQuery,
  minute: number,
  start: number,
  targets: ReadonlySet<number>,
  enabled: ReadonlyMap<number, ActiveRun>,
  needsExtraTicket?: NeedsExtraTicket,
): Arrival[] {
  const direction = query.time.kind === 'arrive_by' ? -1 : 1;
  const anchor = direction * minute;
  const boardTimes = direction === 1 ? network.departures : network.arrivals;
  const alightTimes = direction === 1 ? network.arrivals : network.departures;
  const found: Arrival[] = [];
  const initial: Arrival = {
    station: start,
    line: undefined,

    min: 0,
    expected: 0,
    max: 0,
    latest: 0,
    rides: 0,
    requiresSurcharge: false,
    stepFree: true,
    extraRides: 0,
    frequency: false,
    previous: null,
    choice: null,
  };
  let marked = new Map([[start, [initial]]]);

  for (let round = 1; round <= query.maxTransfers + 1 && marked.size > 0; round++) {
    const next = new Map<number, Arrival[]>();
    for (const [station, labels] of marked) {
      const scan = (boardStation: number, edge: number | undefined) => {
        const end = network.stationOffsets[boardStation + 1] ?? 0;
        for (let row = network.stationOffsets[boardStation] ?? 0; row < end; row++) {
          const at = network.stationStops[row] ?? -1;
          const startTime = boardTimes[at] ?? Number.NaN;
          const runIndex = network.stopRuns[at] ?? -1;
          const active = enabled.get(runIndex);
          const run = network.runs[runIndex];
          if (!Number.isFinite(startTime) || active === undefined || run === undefined) {
            continue;
          }
          const first = network.runOffsets[runIndex] ?? 0;
          const last = (network.runOffsets[runIndex + 1] ?? 0) - 1;
          const limit = direction === 1 ? last + 1 : first - 1;
          if (at + direction === limit) {
            continue;
          }
          const boardingLine =
            direction === 1
              ? network.rideSections[at + 1]?.firstLine
              : network.rideSections[at]?.lastLine;
          for (const label of labels) {
            if (label.choice?.run === runIndex) {
              continue;
            }
            const transfer =
              round === 1
                ? null
                : direction === 1
                  ? makeTransfer(
                      network,
                      station,
                      boardStation,
                      edge,
                      query,
                      label.line,
                      boardingLine,
                    )
                  : makeTransfer(
                      network,
                      boardStation,
                      station,
                      edge,
                      query,
                      boardingLine,
                      label.line,
                    );
            const stepFree = stepFreeAfter(label.stepFree, transfer);
            if (query.sort === 'step_free' && stepFree === false) {
              continue;
            }
            const allowance = transfer?.allowanceMinutes ?? 0;
            const exact = run.kind === 'timetable';
            if (
              exact &&
              (label.latest === null || direction * startTime < anchor + label.latest + allowance)
            ) {
              continue;
            }

            const headway = active.headway;
            const waitExpected = headway === null ? undefined : (headway.min + headway.max) / 4;
            const category = network.patterns[run.pattern]?.serviceCategory ?? '';
            let rodeTrack = false;
            let isExtra = false;

            for (let stop = at + direction; stop !== limit; stop += direction) {
              const sectionIndex = direction === 1 ? stop : stop + 1;
              if (active.blockedSections?.has(sectionIndex)) {
                break;
              }
              const section = network.rideSections[sectionIndex];
              if (section?.hasTrack) {
                rodeTrack = true;
              }
              if (needsExtraTicket !== undefined && !isExtra) {
                isExtra =
                  section?.segments?.some(({ id }) => needsExtraTicket(category, id)) ?? true;
              }
              const to = network.stopStations[stop] ?? -1;
              const endTime = alightTimes[stop] ?? Number.NaN;
              const rideMinutes = direction * (endTime - startTime);
              if (
                !rodeTrack ||
                !Number.isFinite(rideMinutes) ||
                rideMinutes < 0 ||
                to === boardStation ||
                loopsBack(label, to)
              ) {
                continue;
              }
              const board = Math.min(at, stop);
              const alight = Math.max(at, stop);
              const incremental = rideMinutes + allowance;
              const waitMax = exact ? 0 : headway?.max;
              const latest = exact
                ? direction * endTime - anchor
                : addWait(label.latest, incremental, waitMax);
              const candidate: Arrival = {
                station: to,
                line:
                  direction === 1
                    ? network.rideSections[alight]?.lastLine
                    : network.rideSections[board + 1]?.firstLine,

                min: label.min + incremental,
                expected: addWait(label.expected, incremental, exact ? 0 : waitExpected),
                max: addWait(label.max, incremental, waitMax),
                latest,
                rides: round,
                requiresSurcharge: label.requiresSurcharge || active.requiresSurcharge,
                stepFree,
                extraRides: label.extraRides + Number(isExtra),
                frequency: label.frequency || !exact,
                previous: label,
                choice: { run: runIndex, board, alight, headway, transfer },
              };
              if (targets.has(to)) {
                found.push(candidate);
                if (targets.size === 1) {
                  continue;
                }
              }
              const existing = next.get(to) ?? [];
              if (!existing.some((other) => dominatesForContinuation(other, candidate))) {
                next.set(
                  to,
                  existing
                    .filter((other) => !dominatesForContinuation(candidate, other))
                    .concat(candidate),
                );
              }
            }
          }
        }
      };

      scan(station, undefined);
      if (round > 1) {
        const end = network.transferOffsets[station + 1] ?? 0;
        for (let edge = network.transferOffsets[station] ?? 0; edge < end; edge++) {
          const target = network.transferTargets[edge];
          if (target !== undefined) {
            scan(target, edge);
          }
        }
      }
    }
    marked = next;
  }
  return found;
}
