import type { SkId, StationLevel } from '@senkiro/contracts';
import {
  complexId,
  entity,
  jrCentralMap,
  jrMap,
  metroOtemachiMap,
  metroTokyoMap,
  names,
  toeiMap,
} from './sources.ts';

export type Floor = 'B5F' | 'B4F' | 'B3F' | 'B2F' | 'B1F' | '1F' | 'M2F' | '2F';
export const levelId = (floor: Floor): SkId<'level'> => `sk:level:tokyo:${floor.toLowerCase()}`;

/** Each note keeps what the operators print, because five stations share one set of labels here. */
const floors: readonly {
  floor: Floor;
  ordinal: number;
  sourceIds: string[];
  note: string;
}[] = [
  {
    floor: 'B5F',
    ordinal: -5,
    sourceIds: [jrMap.id],
    note: 'JR East prints B5F for the Sobu and Yokosuka Line platforms.',
  },
  {
    floor: 'B4F',
    ordinal: -4,
    sourceIds: [jrMap.id, metroOtemachiMap.id],
    note: 'JR East prints B4F for the Keiyo Line platforms and for the Sobu Line concourse. The Hanzomon Line platform has no printed label; it lies one floor below its concourse marked B3F.',
  },
  {
    floor: 'B3F',
    ordinal: -3,
    sourceIds: [jrMap.id, metroOtemachiMap.id, toeiMap.id],
    note: 'JR East prints B3F for the Keiyo Line concourse. At Otemachi the Tozai Line platform and the west concourse of the Hanzomon Line are marked B3F.',
  },
  {
    floor: 'B2F',
    ordinal: -2,
    sourceIds: [jrMap.id, metroTokyoMap.id, metroOtemachiMap.id, toeiMap.id],
    note: 'JR East prints B2F for the Keiyo Line gates. At Otemachi the Tozai Line gates and the east concourse of the Hanzomon Line are marked B2F. The Marunouchi Line platform at Tokyo and the Mita and Chiyoda Line platforms at Otemachi have no printed label; each lies one floor below its B1F gates.',
  },
  {
    floor: 'B1F',
    ordinal: -1,
    sourceIds: [jrMap.id, metroTokyoMap.id, metroOtemachiMap.id, toeiMap.id],
    note: 'Marunouchi and Yaesu underground areas of Tokyo Station and passages C, D and E at Otemachi, all marked B1F. The Marunouchi Line platforms at Otemachi have no printed label: they lie half a floor below their gates and one floor above the passage marked B2F, so they share B1F here.',
  },
  {
    floor: '1F',
    ordinal: 0,
    sourceIds: [jrMap.id, jrCentralMap.id],
    note: 'Street level.',
  },
  {
    floor: 'M2F',
    ordinal: 1,
    sourceIds: [jrMap.id, jrCentralMap.id],
    note: 'Mezzanine under the Shinkansen platforms, printed M2F by JR East. The conventional lines do not stop here.',
  },
  {
    floor: '2F',
    ordinal: 2,
    sourceIds: [jrMap.id, jrCentralMap.id],
    note: 'JR East prints 2F for every platform above ground, tracks 1 and 2 of the Chuo Line included. In reality that platform stands higher than the others.',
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
