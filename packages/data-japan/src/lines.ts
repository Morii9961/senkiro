/**
 * `@senkiro/data-japan/lines` — every operator and line of KSJ N02-25, as the source spells them.
 * Names stay Japanese: no translation has been checked. Load it on demand.
 */
import { LINE_ROWS, OPERATOR_ROWS } from './generated/national-rail.ts';
import { list, parseTable } from './table.ts';

/** N02_002 事業者種別コード. */
export const OPERATOR_TYPES_JA = {
  '1': '新幹線',
  '2': 'JR在来線',
  '3': '公営鉄道',
  '4': '民営鉄道',
  '5': '第三セクター',
} as const;
export type OperatorTypeCode = keyof typeof OPERATOR_TYPES_JA;

/** N02_001 鉄道区分コード. */
export const RAILWAY_TYPES_JA = {
  '11': '普通鉄道JR',
  '12': '普通鉄道',
  '13': '鋼索鉄道',
  '14': '懸垂式鉄道',
  '15': '跨座式鉄道',
  '16': '案内軌条式鉄道',
  '17': '無軌条鉄道',
  '21': '軌道',
  '22': '懸垂式モノレール',
  '23': '跨座式モノレール',
  '24': '案内軌条式',
  '25': '浮上式',
} as const;
export type RailwayTypeCode = keyof typeof RAILWAY_TYPES_JA;

export interface JapanOperator {
  /** The published operator ID where a catalogue already has one, else from the N02 name. */
  readonly id: string;
  readonly nameJa: string;
}

export interface JapanLine {
  readonly id: string;
  readonly nameJa: string;
  readonly operatorId: string;
  readonly operatorNameJa: string;
  readonly operatorTypes: readonly OperatorTypeCode[];
  readonly railwayTypes: readonly RailwayTypeCode[];
  /** Lines of the Kansai and Kanto catalogues drawn from this N02 line; often none or several. */
  readonly relatedLineIds: readonly string[];
}

export const JAPAN_OPERATORS: readonly JapanOperator[] = parseTable(OPERATOR_ROWS).map(
  ([id = '', nameJa = '']) => ({ id, nameJa }),
);

export const JAPAN_LINES: readonly JapanLine[] = parseTable(LINE_ROWS).map(
  ([id = '', nameJa = '', operator, operatorTypes, railwayTypes, related]) => {
    const owner = JAPAN_OPERATORS[Number(operator)];
    if (owner === undefined) {
      throw new Error(`${id}: unknown operator row ${operator}`);
    }
    return {
      id,
      nameJa,
      operatorId: owner.id,
      operatorNameJa: owner.nameJa,
      operatorTypes: list(operatorTypes) as OperatorTypeCode[],
      railwayTypes: list(railwayTypes) as RailwayTypeCode[],
      relatedLineIds: list(related),
    };
  },
);
