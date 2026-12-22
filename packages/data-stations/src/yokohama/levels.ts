import type { SkId, StationLevel } from '@senkiro/contracts';
import {
  cityMap,
  complexId,
  entity,
  jrMap,
  keikyuMap,
  minatomiraiMap,
  names,
  sotetsuMap,
  subwayMap,
  tokyuMap,
  transferGuide,
} from './sources.ts';

export type Floor = 'B5F' | 'B3F' | 'B2F' | 'B1F' | '1F' | '2F';
export const levelId = (floor: Floor): SkId<'level'> => `sk:level:yokohama:${floor.toLowerCase()}`;

const floors: readonly {
  floor: Floor;
  ordinal: number;
  sourceIds: string[];
  note: string;
}[] = [
  {
    floor: 'B5F',
    ordinal: -5,
    sourceIds: [tokyuMap.id, minatomiraiMap.id],
    note: 'Tokyu and Minatomirai Line platform. B4F is only a landing between flights and is not modelled.',
  },
  {
    floor: 'B3F',
    ordinal: -3,
    sourceIds: [tokyuMap.id, minatomiraiMap.id, subwayMap.id],
    note: 'Tokyu and Minatomirai Line gates, and the municipal subway platform in a separate building.',
  },
  {
    floor: 'B2F',
    ordinal: -2,
    sourceIds: [tokyuMap.id, minatomiraiMap.id, subwayMap.id, cityMap.id],
    note: 'North–south passage, and the municipal subway gates in a separate building.',
  },
  {
    floor: 'B1F',
    ordinal: -1,
    sourceIds: [jrMap.id, cityMap.id, tokyuMap.id, sotetsuMap.id, keikyuMap.id, transferGuide.id],
    note: 'Unified model label for the three east–west passages. JR, Tokyu, Sotetsu, the city and Keikyu’s own plan print B1F; the accessibility guide calls the Keikyu gate floor 1階 in its walking directions.',
  },
  {
    floor: '1F',
    ordinal: 0,
    sourceIds: [jrMap.id, keikyuMap.id, sotetsuMap.id, cityMap.id],
    note: 'Street level with the JR and Keikyu platforms and the Sotetsu 1F gate.',
  },
  {
    floor: '2F',
    ordinal: 1,
    sourceIds: [sotetsuMap.id, cityMap.id],
    note: 'Sotetsu platforms and 2F gate.',
  },
];

export const levels: StationLevel[] = floors.map(({ floor, ordinal, sourceIds, note }) => ({
  ...entity(levelId(floor), names(floor, floor, floor), sourceIds),
  complexId,
  label: floor,
  ordinal,
  elevation: ordinal * 4,
  elevationNote: `${note} Schematic elevation in model units.`,
  stationId: null,
  operatorId: null,
}));
