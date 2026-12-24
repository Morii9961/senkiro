import { names, platformNames, track } from '../hub-kit/hub-builder.ts';
import {
  accessGuide,
  doors,
  metroAccess,
  metroMap,
  sector,
  service,
  wikipedia,
  paid as zoneOf,
} from './sources.ts';

/** Ginza Line: the only gates that Tokyo Metro runs here. The platform is on 3F, above the street. */
export const ginza = sector([metroMap.id, metroAccess.id, accessGuide.id, wikipedia.id]);
const { area } = ginza;
const paid = zoneOf('tokyo-metro');

const services = [service('tokyo-metro-ginza', names('浅草方面', 'Toward Asakusa', '往浅草'))];
const platformDoors = doors('installed', '2020-06', [accessGuide.id]);

export const ginzaPlatform = area(
  'tokyo-metro-ginza-platform-1-2',
  '3F',
  paid,
  'platform',
  platformNames(names('銀座線', 'Ginza Line', '银座线'), ['1', '2']),
  [14, 20, 74, 28],
  {
    tracks: [track('1', 'z+', services, platformDoors), track('2', 'z-', services, platformDoors)],
    note: 'Every train starts here. Only track 1 ends at a buffer; track 2 runs on to the sidings, so the platform is not drawn as a terminal face.',
  },
);
