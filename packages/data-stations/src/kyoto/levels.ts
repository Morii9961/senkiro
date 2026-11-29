import type { SkId, StationLevel } from '@senkiro/contracts';
import {
  centralMap,
  complexId,
  entity,
  kintetsuMap,
  names,
  stationBuilding,
  subwayMap,
  westAccess,
  westMap,
} from './sources.ts';

export const floors = ['B2F', 'B1F', '1F', '2F', '3F'] as const;
export type Floor = (typeof floors)[number];
export const levelId = (floor: Floor): SkId<'level'> => `sk:level:kyoto:${floor.toLowerCase()}`;
const floorSources: Record<Floor, string[]> = {
  B2F: [subwayMap.id],
  B1F: [subwayMap.id, westAccess.id, westMap.id, stationBuilding.id],
  '1F': [stationBuilding.id, westMap.id, centralMap.id],
  '2F': [stationBuilding.id, westMap.id, centralMap.id, kintetsuMap.id],
  '3F': [westMap.id, centralMap.id],
};

export const levels: StationLevel[] = floors.map((floor, index) => ({
  ...entity(levelId(floor), names(floor, floor, floor), floorSources[floor]),
  complexId,
  label: floor,
  ordinal: index - 2,
  elevation: (index - 2) * 4,
  elevationNote:
    floor === 'B1F'
      ? 'Unified model label. JR West’s floor plan calls the Underground East Gate level B2F.'
      : 'Schematic elevation in model units.',
  stationId: null,
  operatorId: null,
}));
