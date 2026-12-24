import { jrMap, level, subwayMap } from './sources.ts';

/**
 * JR prints 1F to 3F and the subway B1F to B5F; both call the street 1F, so the labels meet without a
 * conflict. JR's 中2F lies between 1F and 2F and is called M2F here, as in the other hubs.
 */
export const levels = [
  level('B5F', -5, [subwayMap.id], 'Nanakuma Line platform (printed B5F).'),
  level(
    'B4F',
    -4,
    [subwayMap.id],
    'Nanakuma Line gate and the transfer passage to the Airport Line (printed B4F).',
  ),
  level(
    'B3F',
    -3,
    [subwayMap.id],
    'Airport Line platform, and a small public landing on the way up from the Nanakuma Line gate (printed B3F).',
  ),
  level(
    'B2F',
    -2,
    [subwayMap.id],
    'Subway Central Gate, and the public hall between the Nanakuma Line gate and the west concourse (printed B2F).',
  ),
  level(
    'B1F',
    -1,
    [subwayMap.id],
    'Subway Hakata Gate and Chikushi Gate, with the public passages to the numbered exits (printed B1F).',
  ),
  level(
    '1F',
    0,
    [jrMap.id, subwayMap.id],
    'Street level: the JR central concourse, the Central, North and Shinkansen Central Gates and both forecourts (printed 1F).',
  ),
  level('M2F', 1, [jrMap.id], 'The two passages below the conventional platforms (printed 中2F).'),
  level(
    '2F',
    2,
    [jrMap.id],
    'Conventional platforms 1–8 and the Shinkansen concourse (printed 2F).',
  ),
  level(
    '3F',
    3,
    [jrMap.id],
    'Shinkansen platforms 11–16 and the hall behind the JR Hakata City gate (printed 3F).',
  ),
];
