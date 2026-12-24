import { names, platformNames, track } from '../hub-kit/hub-builder.ts';
import {
  accessGuide,
  doors,
  keioMap,
  sector,
  service,
  wikipedia,
  paid as zoneOf,
} from './sources.ts';

/** Keio Inokashira Line at Shibuya Mark City: two tracks that end at the Central Gate side (x+). */
export const keio = sector([keioMap.id, accessGuide.id, wikipedia.id]);
const { area } = keio;
const paid = zoneOf('keio');

const inokashira = names('京王井の頭線', 'Keio Inokashira Line', '京王井之头线');
const services = [service('keio-inokashira', names('吉祥寺方面', 'Toward Kichijoji', '往吉祥寺'))];
const doorSources = [accessGuide.id, wikipedia.id];
const terminus = {
  end: 'x+' as const,
  sourceIds: [keioMap.id, wikipedia.id],
  note: 'Both tracks end here. Buffer and track details are schematic.',
};

export const keioIsland = area(
  'keio-platform-1-2',
  '2F',
  paid,
  'platform',
  platformNames(inokashira, ['1', '2']),
  [-130, 46, -84, 51],
  {
    tracks: [
      track('1', 'z+', services, doors('installed', '2018-12-02', doorSources)),
      track('2', 'z-', services, doors('installed', '2019-02-17', doorSources)),
    ],
    terminus,
  },
);

/** The other side of track 1. Nobody boards here, so the track lists no direction. */
export const keioArrivals = area(
  'keio-platform-1-arrivals',
  '2F',
  paid,
  'platform',
  platformNames(inokashira, ['1'], true),
  [-130, 55, -84, 60],
  {
    tracks: [track('1', 'z-', [], doors('installed', '2023-11-26', doorSources))],
    terminus,
  },
);
