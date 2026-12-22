import type {
  FareExplanationStep,
  PassProductDetail,
  PassSalesChannel,
  RuleCitation,
  SkId,
  SurchargeType,
} from '@senkiro/contracts';
import { placeOf, type StationId } from '../long-distance/stations.ts';
import { LINE_TABLES } from './line-tables.ts';
import { SECTION_TABLES } from './section-tables.ts';
import { SEGMENT_TABLES } from './segment-tables.ts';

export type LineId = SkId<'line'>;
export type SegmentId = SkId<'segment'>;

/** A published term: where it can be read, and what it says in one sentence. */
export interface PassClause extends RuleCitation {
  summary: string;
}

export function stepOf(
  { summary, ...citation }: PassClause,
  status: FareExplanationStep['status'] = 'APPLIED',
  reason: string = summary,
): FareExplanationStep {
  return { ...citation, applied: status === 'APPLIED', status, reason };
}

/** Lines that a pass covers between listed stations; a section is inside when both ends are. */
export interface PassAreaPart {
  lines: ReadonlySet<LineId>;
  stations: ReadonlySet<StationId>;
  /** Stations where the line goes on outside the area. */
  edges: ReadonlySet<StationId>;
}

/** Lines, or parts of lines, that the official sources do not settle. */
export interface PassOpenPart {
  lines: ReadonlySet<LineId>;
  /** `null` for the whole line. */
  stations: ReadonlySet<StationId> | null;
  clause: PassClause;
}

export type ThroughPlace = string;

/**
 * Another railway's section that the pass covers only for a ride through it, or a section that
 * needs the option ticket of the pass.
 */
export interface ThroughCorridor {
  lines: ReadonlySet<LineId>;
  /** The ride on these lines has to run between one of these pairs. */
  pairs: readonly (readonly [ThroughPlace, ThroughPlace])[];
  /** Stations where the traveller may leave and go on later the same day. */
  stops: readonly ThroughPlace[];
  /** JR lines the ride has to come from and go to on the same day, by end station. */
  feeders: Readonly<Record<ThroughPlace, ReadonlySet<LineId>>> | null;
  trains: 'local' | 'local_or_express' | 'any';
  /** The ride needs the option ticket, once for each ride over this corridor. */
  option: 'first_part' | 'second_part' | null;
  clause: PassClause;
}

/** Trains with their own charge, where the product data cannot name the railway. */
export interface ChargedTrains {
  operatorIds: ReadonlySet<SkId<'operator'>>;
  pattern: RegExp;
  clause: PassClause;
}

/** On these lines a train of another category than `pattern` is not settled by the sources. */
export interface KnownTrains {
  lines: ReadonlySet<LineId> | null;
  pattern: RegExp;
  clause: PassClause;
}

/** How the days of use are counted. */
export type PassDayRule =
  /** Each day ends at 24:00. */
  | 'midnight'
  /** Each day runs from 3:00 to 2:59 of the next morning. */
  | 'three_am'
  /** The last day includes its last trains, also after midnight. */
  | 'last_train'
  /** The sources do not say whether trains after midnight still belong to the day. */
  | 'after_midnight_unstated';

export interface PassTerms {
  dayRule: PassDayRule;
  /** First use at most this long after the purchase, by channel. */
  startLimits: Partial<Record<PassSalesChannel | 'any', { months: number } | { days: number }>>;
  lines: ReadonlySet<LineId>;
  parts: readonly PassAreaPart[];

  open: readonly PassOpenPart[];
  corridors: readonly ThroughCorridor[];
  /** Sections where express trains are allowed for rides inside the section. */
  expressSections: readonly { stations: ReadonlySet<StationId>; clause: PassClause }[];
  knownTrains: readonly KnownTrains[];
  /** Categories whose treatment is not published for this pass. */
  openTrains: RegExp | null;
  /** Trains whose Green Car the pass is not valid in, not even with a Green ticket. */
  refusedGreenCars: RegExp | null;
  chargedTrains: readonly ChargedTrains[];
  /** Charges that the pass includes. */
  includedCharges: ReadonlySet<SurchargeType>;
  /** Combined with a train supplement, the product is not sold for these seats. */
  chargesWithoutSupplement: ReadonlySet<SurchargeType>;
  area: PassClause;
  trains: PassClause;
  charges: PassClause;
  validity: PassClause;
  purchase: PassClause;
}

export interface PassDefinition {
  product: PassProductDetail;
  terms: PassTerms;
}

function tableEntries(table: string): [string, string[]][] {
  return table
    .trim()
    .split(/\s+/)
    .map((entry) => {
      const [name = '', ids = ''] = entry.split('=');
      return [name, ids.split(',')];
    });
}

export type LineGroup = keyof typeof LINE_TABLES;

/** Line IDs of a group, all of them or by name; an unknown name is an error in the data. */
export function linesOf(group: LineGroup, names?: string): LineId[] {
  const entries = tableEntries(LINE_TABLES[group]);
  const wanted = names?.split(' ');
  const missing = wanted?.find((name) => !entries.some(([entry]) => entry === name));
  if (missing !== undefined) {
    throw new Error(`${group} has no line ${missing}`);
  }
  return entries
    .filter(([name]) => wanted?.includes(name) ?? true)
    .flatMap(([, ids]) => ids.map((id) => `sk:line:${id}` as LineId));
}

export function lineSet(...groups: readonly LineId[][]): ReadonlySet<LineId> {
  return new Set(groups.flat());
}

export function without(lines: readonly LineId[], left: readonly LineId[]): LineId[] {
  return lines.filter((id) => !left.includes(id));
}

export type SectionTable = keyof typeof SECTION_TABLES;

/** Stations of a section table by name; both companies' IDs of one station share a name. */
export function sectionStations(table: SectionTable): Map<string, StationId[]> {
  return new Map(
    tableEntries(SECTION_TABLES[table]).map(([name, ids]) => [
      name,
      ids.map((id) => `sk:station:${id}` as StationId),
    ]),
  );
}

export function stationSet(table: SectionTable, names?: string): ReadonlySet<StationId> {
  const stations = sectionStations(table);
  const wanted = names?.split(' ') ?? [...stations.keys()];
  return new Set(
    wanted.flatMap((name) => {
      const ids = stations.get(name);
      if (ids === undefined) {
        throw new Error(`${table} has no station ${name}`);
      }
      return ids;
    }),
  );
}

export function areaPart(lines: readonly LineId[], table: SectionTable, edges = ''): PassAreaPart {
  return {
    lines: new Set(lines),
    stations: stationSet(table),
    edges: edges === '' ? new Set() : stationSet(table, edges),
  };
}

export function segmentsOf(...tables: readonly (keyof typeof SEGMENT_TABLES)[]): SegmentId[] {
  return tables.flatMap((table) =>
    SEGMENT_TABLES[table]
      .trim()
      .split(/\s+/)
      .map((id) => `sk:segment:${id}` as SegmentId),
  );
}

const knownLines: ReadonlySet<LineId> = new Set(
  (Object.keys(LINE_TABLES) as LineGroup[]).flatMap((group) => linesOf(group)),
);

/**
 * Whether the line belongs to a catalogue that the pass areas were checked against. The national
 * catalogue is complete, so one of its lines that no table names is simply another railway.
 */
export function isKnownLine(lineId: LineId): boolean {
  return knownLines.has(lineId) || /^sk:line:jp:ksj-/.test(lineId);
}

const throughPlaces: ReadonlyMap<StationId, ThroughPlace> = new Map(
  (['nozomiStops', 'through'] as const).flatMap((table) =>
    [...sectionStations(table)].flatMap(([name, ids]) =>
      ids.map((id) => [placeOf(id), name] as const),
    ),
  ),
);

/** One key per physical station, also where JR and a third-sector railway number it apart. */
export function throughPlaceOf(stationId: StationId): ThroughPlace {
  const place = placeOf(stationId);
  return throughPlaces.get(place) ?? place;
}

const LOCAL = /普通|各停|各駅停車|快速|特快/;
const EXPRESS =
  /特急|急行|新幹線|のぞみ|ひかり|こだま|みずほ|さくら|つばめ|はやぶさ|はやて|やまびこ|なすの|こまち|つばさ|とき|たにがわ|かがやき|はくたか|つるぎ|あさま|かもめ/;

/** What a printed train category says about the kind of JR train. */
export function trainClassOf(category: string): 'local' | 'express' | 'unknown' {
  if (EXPRESS.test(category)) {
    return 'express';
  }
  return LOCAL.test(category) ? 'local' : 'unknown';
}
