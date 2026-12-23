import { jrCentralMap, jrMap, level } from './sources.ts';

/** JR East prints both labels. Keikyu prints none; its two half floors are in `keikyu.ts`. */
export const levels = [
  level(
    '1F',
    0,
    [jrMap.id],
    'All JR and Shinkansen platforms, the street at the Takanawa and Konan exits, and the Keikyu gate hall. JR East prints 1F.',
  ),
  level(
    '2F',
    1,
    [jrMap.id, jrCentralMap.id],
    'Both JR concourses, the Shinkansen gate floor and the free passage above the tracks. JR East prints 2F.',
  ),
];
