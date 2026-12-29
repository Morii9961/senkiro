import type { FareExplanationStep, SkId, StopoverRefusal } from '@senkiro/contracts';
import { priceFareItems, quoteLongDistanceFare } from './base-fare.ts';
import { type LongDistanceFareInput, resolveBilling } from './billing.ts';
import type { ChargeQuote } from './express-charges.ts';
import { type BillingLeg, type LongDistanceLeg, operatingKmOf } from './route.ts';
import { cite, type LongDistanceRule } from './rules.ts';
import { FARE_CITY_ZONES, type StationId, type SuburbanAreaTag } from './stations.ts';
import { resolveStopover } from './stopover.ts';
import { suburbanAreaOf } from './validity.ts';
import { isDate } from './version.ts';

/**
 * What the rules say about one JR one-way ticket, for whoever draws it. No wording and no layout:
 * abbreviations such as 中央東, the sentence 下車前途無効 and the date format belong to the layout.
 */

/** A value with its rules, or `null` with the reason why the rules give none. */
export type TicketFact<T> =
  | { value: T; reason: null; rules: FareExplanationStep[] }
  | { value: null; reason: string; rules: FareExplanationStep[] };

export interface TicketEnd {
  /** The station the traveller asked for. */
  stationId: StationId;
  /** The name to print: the zone (東京都区内, 東京山手線内, 大阪市内) or the station. */
  name: string;
  /** Tag of the zone when its name is printed (Articles 86 and 87). */
  zoneTag: string | null;
}

export interface TicketViaLine {
  /** Full name of the line, as the caller's catalogue has it. */
  lineName: string;
  isShinkansen: boolean;
  /** Where the fare enters and leaves the line. */
  fromStationId: StationId;
  toStationId: StationId;
}

export interface TicketStopover {
  allowed: boolean;
  refusal: StopoverRefusal | null;
  /** Zones printed on the ticket: leaving at any of their stations ends it (Article 156 (3)). */
  zonesWithoutStopover: string[];
}

export type TicketAmountKind =
  | 'fare'
  | 'student_discount'
  | 'express'
  | 'green_car'
  | 'gran_class'
  | 'reserved_seat';

export interface TicketAmount {
  kind: TicketAmountKind;
  /** Company of a fare part, `null` for the common part and for charges. */
  company: string | null;
  /** Negative for a discount. */
  amount: TicketFact<number>;
}

/** A charge sold together with the fare, from `express-charges.ts`. */
export interface TicketCharge {
  kind: Exclude<TicketAmountKind, 'fare' | 'student_discount'>;
  quote: ChargeQuote;
}

export interface TicketFactsInput {
  fare: LongDistanceFareInput;
  /** First day of validity, `YYYY-MM-DD`. Without it the day of travel. */
  validFrom?: string | undefined;
  charges?: readonly TicketCharge[] | undefined;
  /** Names from the caller's catalogue; `null` = not known. */
  stationName: (stationId: StationId) => string | null;
  lineName: (lineId: SkId<'line'>) => string | null;
}

export interface TicketFacts {
  origin: TicketFact<TicketEnd>;
  destination: TicketFact<TicketEnd>;
  via: TicketFact<TicketViaLine[]>;
  usesShinkansen: TicketFact<boolean>;
  /** The suburban area the whole ticket lies in (Article 156 (2)), `'none'` outside. */
  suburbanArea: TicketFact<SuburbanAreaTag | 'none'>;
  /** Operating km the validity is counted by. */
  billedOperatingKm: TicketFact<number>;
  validityDays: TicketFact<number>;
  validFrom: TicketFact<string>;
  /** Last day, inclusive. */
  validUntil: TicketFact<string>;
  stopover: TicketFact<TicketStopover>;
  /** The traveller has to carry the student certificate. */
  needsStudentCertificate: boolean;
  amounts: TicketAmount[];
  total: TicketFact<number>;
}

const known = <T>(value: T, rules: FareExplanationStep[]): TicketFact<T> => ({
  value,
  reason: null,
  rules,
});

const unknown = (reason: string, rules: FareExplanationStep[]): TicketFact<never> => ({
  value: null,
  reason,
  rules,
});

function lastDay(from: string, days: number): string {
  const day = new Date(`${from}T00:00:00Z`);
  day.setUTCDate(day.getUTCDate() + days - 1);
  return day.toISOString().slice(0, 10);
}

/** The steps that cite one of the given rules. */
const citing = (steps: readonly FareExplanationStep[], ...rules: LongDistanceRule[]) =>
  steps.filter(({ ruleId }) => rules.some((rule) => ruleId === `jr.long-distance.${rule}`));

function viaOf(
  route: readonly (BillingLeg & Partial<LongDistanceLeg>)[],
  lineName: TicketFactsInput['lineName'],
): TicketFact<TicketViaLine[]> {
  const rules = [cite('throughKm')];
  const lines: TicketViaLine[] = [];
  for (const { railLineId, isShinkansen, fromStationId, toStationId } of route) {
    const name = railLineId === undefined ? null : lineName(railLineId);
    if (name === null) {
      return unknown(
        railLineId === undefined
          ? `The fare is counted over a prescribed section ${fromStationId}–${toStationId}, whose line the route does not name.`
          : `No name is known for ${railLineId}.`,
        rules,
      );
    }
    const previous = lines.at(-1);
    if (previous?.lineName === name && previous.isShinkansen === isShinkansen) {
      previous.toStationId = toStationId;
    } else {
      lines.push({ lineName: name, isShinkansen, fromStationId, toStationId });
    }
  }
  return known(lines, rules);
}

function amountsOf(
  { fare, charges = [] }: TicketFactsInput,
  billing: Extract<ReturnType<typeof resolveBilling>, { status: 'OK' }>,
): TicketAmount[] {
  const quote = quoteLongDistanceFare(fare);
  const pricing = priceFareItems(fare, billing);
  const amounts: TicketAmount[] = [];
  if (quote.status !== 'OK' || pricing.status !== 'OK') {
    amounts.push({
      kind: 'fare',
      company: null,
      amount: unknown(quote.statusReason, quote.explanation),
    });
  } else {
    for (const { company, amountYen, rule } of pricing.items) {
      amounts.push({ kind: 'fare', company, amount: known(amountYen, [cite(rule)]) });
    }
    if (fare.discount === 'student') {
      const full = pricing.items.reduce((sum, { amountYen }) => sum + amountYen, 0);
      amounts.push({
        kind: 'student_discount',
        company: null,
        amount: known(
          (quote.totalAmountYen ?? full) - full,
          citing(quote.explanation, 'studentDiscount', 'noDoubleDiscount'),
        ),
      });
    }
  }
  for (const { kind, quote: charge } of charges) {
    amounts.push({
      kind,
      company: null,
      amount:
        charge.amountYen === null
          ? unknown(charge.statusReason, charge.explanation)
          : known(charge.amountYen, charge.explanation),
    });
  }
  return amounts;
}

/** Turns one priced ticket into the facts its face shows. Pure: the same input, the same facts. */
export function ticketFactsOf(input: TicketFactsInput): TicketFacts {
  const { fare, charges = [], stationName, lineName } = input;
  const { request, route, discount } = fare;
  const needsStudentCertificate = discount === 'student';
  const billing = resolveBilling(fare);
  if (billing.status !== 'OK') {
    const none = unknown(billing.reason, billing.explanation);
    return {
      origin: none,
      destination: none,
      via: none,
      usesShinkansen: none,
      suburbanArea: none,
      billedOperatingKm: none,
      validityDays: none,
      validFrom: none,
      validUntil: none,
      stopover: none,
      needsStudentCertificate,
      amounts: [
        { kind: 'fare', company: null, amount: none },
        ...charges.map(
          ({ kind, quote }): TicketAmount => ({
            kind,
            company: null,
            amount:
              quote.amountYen === null
                ? unknown(quote.statusReason, quote.explanation)
                : known(quote.amountYen, quote.explanation),
          }),
        ),
      ],
      total: none,
    };
  }

  const { cityZones } = billing;
  const endOf = (side: 'origin' | 'destination'): TicketFact<TicketEnd> => {
    const stationId = side === 'origin' ? request.originStationId : request.destinationStationId;
    const end = cityZones[side];
    const rules = citing(cityZones.explanation, 'cityZone', 'yamanoteZone');
    if (end?.outcome === 'applied' && end.zone !== null) {
      const { zoneTag } = end.zone;
      const zone = FARE_CITY_ZONES.find((candidate) => candidate.zoneTag === zoneTag);
      const zoneName = zone?.names.ja ?? null;
      return zoneName === null
        ? unknown(`No name is known for ${zoneTag}.`, rules)
        : known({ stationId, name: zoneName, zoneTag }, rules);
    }
    const name = stationName(stationId);
    return name === null
      ? unknown(`No name is known for ${stationId}.`, rules)
      : known({ stationId, name, zoneTag: null }, rules);
  };
  const ends = { origin: endOf('origin'), destination: endOf('destination') };

  const area = suburbanAreaOf(route);
  const stopover = resolveStopover(fare);
  const { validityDays, stopoverAllowed, explanation } = stopover;
  const validityRules = citing(explanation, 'validity');
  const zones = [ends.origin, ends.destination].flatMap(({ value }) =>
    value === null || value.zoneTag === null ? [] : [value.name],
  );

  const start = input.validFrom ?? request.travelDate;
  const startIssue = !isDate(start)
    ? `${start} is not a date.`
    : start < fare.purchaseDate
      ? `The ticket is bought on ${fare.purchaseDate}, after its first day ${start}.`
      : null;

  const amounts = amountsOf(input, billing);
  const open = amounts.find(({ amount }) => amount.value === null);
  const amountRules = amounts.flatMap(({ amount }) => amount.rules);
  return {
    ...ends,
    via: viaOf(billing.route, lineName),
    usesShinkansen: known(
      route.some(({ isShinkansen }) => isShinkansen),
      [cite('throughKm')],
    ),
    suburbanArea: known(area ?? 'none', [cite('stopover')]),
    billedOperatingKm: known(operatingKmOf(billing.route), validityRules),
    validityDays:
      validityDays === null
        ? unknown(stopover.statusReason, explanation)
        : known(validityDays, validityRules),
    validFrom: startIssue === null ? known(start, validityRules) : unknown(startIssue, []),
    validUntil:
      startIssue !== null
        ? unknown(startIssue, validityRules)
        : validityDays === null
          ? unknown(stopover.statusReason, explanation)
          : known(lastDay(start, validityDays), validityRules),
    stopover:
      stopoverAllowed === null
        ? unknown(stopover.statusReason, explanation)
        : known(
            {
              allowed: stopoverAllowed,
              refusal: stopover.refusal,
              zonesWithoutStopover: [...new Set(zones)],
            },
            citing(explanation, 'stopover'),
          ),
    needsStudentCertificate,
    amounts,
    total:
      open === undefined
        ? known(
            amounts.reduce((sum, { amount }) => sum + (amount.value ?? 0), 0),
            amountRules,
          )
        : unknown(open.amount.reason ?? 'One amount is not known.', amountRules),
  };
}
