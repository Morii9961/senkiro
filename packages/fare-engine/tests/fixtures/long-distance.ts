import type { FareQuoteRequest, SkId } from '@senkiro/contracts';
import { JAPAN_STATIONS } from '@senkiro/data-japan/stations';
import {
  JR_OPERATORS,
  type JrCompany,
  type LongDistanceFareInput,
  type LongDistanceLeg,
} from '../../src/long-distance/index.ts';

const COMPANY_NAMES: Record<JrCompany, string> = {
  hokkaido: '北海道旅客鉄道',
  east: '東日本旅客鉄道',
  central: '東海旅客鉄道',
  west: '西日本旅客鉄道',
  shikoku: '四国旅客鉄道',
  kyushu: '九州旅客鉄道',
};

const normalized = (name: string) => name.normalize('NFKC').replaceAll('ケ', 'ヶ');

/** The JR station of that name; throws when the company has none or several. */
export function station(name: string, company: JrCompany): SkId<'station'> {
  const found = JAPAN_STATIONS.filter(
    ({ nameJa, operatorNameJa }) =>
      normalized(nameJa) === normalized(name) && operatorNameJa === COMPANY_NAMES[company],
  );
  const [only] = found;
  if (only === undefined || found.length > 1) {
    throw new Error(`${name} matches ${found.length} stations of JR ${company}.`);
  }
  return only.id as SkId<'station'>;
}

/** `S` Shinkansen, `T` conventional trunk line, `L` local line (its last number is the 換算キロ). */
export type RouteLeg =
  | readonly [company: JrCompany, kind: 'S' | 'T', from: string, to: string, km: number]
  | readonly [
      company: JrCompany,
      kind: 'L' | 'S',
      from: string,
      to: string,
      km: number,
      fareKm: number,
    ];

export function legs(...route: RouteLeg[]): LongDistanceLeg[] {
  return route.map(([company, kind, from, to, operatingKm, fareKm]) => {
    const [fromStationId, toStationId] = [station(from, company), station(to, company)];
    const ends = [fromStationId, toStationId].map((id) => id.split(':').at(-1)).sort();
    return {
      segmentId: `sk:segment:test:${kind.toLowerCase()}-${ends.join('-')}`,
      fromStationId,
      toStationId,
      railLineId: `sk:line:test:${company}-${kind.toLowerCase()}`,
      operatorId: JR_OPERATORS[company],
      operatingKm,
      ...(fareKm === undefined ? {} : { fareKm }),
      isShinkansen: kind === 'S',
      lineClass: kind === 'S' ? 'shinkansen' : kind === 'T' ? 'trunk' : 'local_line',
    };
  });
}

export function fareInput(
  route: readonly LongDistanceLeg[],
  options: Partial<Omit<LongDistanceFareInput, 'request' | 'route'>> & {
    request?: Partial<FareQuoteRequest>;
  } = {},
): LongDistanceFareInput {
  const { request, ...rest } = options;
  const [first, last] = [route[0], route.at(-1)];
  if (first === undefined || last === undefined) {
    throw new Error('A test route needs legs.');
  }
  return {
    purchaseDate: '2026-12-22',
    ...rest,
    route,
    request: {
      originStationId: first.fromStationId,
      destinationStationId: last.toStationId,
      travelDate: '2026-12-25',
      ticketType: 'ordinary_paper',
      ...request,
    },
  };
}
