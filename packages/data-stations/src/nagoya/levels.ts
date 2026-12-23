import {
  accessGuide,
  aonamiMap,
  jrMap,
  kintetsuMap,
  level,
  meitetsuMap,
  subwayMap,
  wikipedia,
} from './sources.ts';

/**
 * Meitetsu and Kintetsu print different labels for the same heights: Meitetsu's platform floor B2F is
 * Kintetsu's B1F, joined by a transfer gate without stairs. The model follows Kintetsu, because its
 * labels also line up with the subway gate floor. The subway, JR and the Aonami Line print no labels.
 */
export const levels = [
  level(
    'B4F',
    -5,
    [subwayMap.id, wikipedia.id],
    'Sakuradori Line platform. The subway plan prints no label; Wikipedia gives the fourth basement level.',
  ),
  level(
    'B3F',
    -4,
    [subwayMap.id, wikipedia.id, accessGuide.id],
    'Sakuradori Line gates. The subway plan prints no label; the accessibility guide says the second basement level, one less than here.',
  ),
  level(
    'B2F',
    -3,
    [subwayMap.id, wikipedia.id],
    'Higashiyama Line platform. The subway plan prints no label; Wikipedia gives the second basement level.',
  ),
  level(
    'B1F',
    -2,
    [kintetsuMap.id, meitetsuMap.id, subwayMap.id],
    'Kintetsu platforms (printed B1F), Meitetsu platforms (printed B2F), the Higashiyama Line gates and the underground streets (no printed label).',
  ),
  level(
    'M1F',
    -1,
    [kintetsuMap.id, meitetsuMap.id],
    'Kintetsu Front Gate and footbridge (printed M1F) and the Meitetsu gate floor (printed B1F). Steps inside the Meitetsu halls are kept as notes.',
  ),
  level(
    '1F',
    0,
    [kintetsuMap.id, jrMap.id, aonamiMap.id, meitetsuMap.id],
    'Street level: the JR passages, the Shinkansen concourses and the Aonami Line gate. JR and the Aonami Line print no label; Kintetsu and Meitetsu print 1F for this floor.',
  ),
  level(
    '2F',
    1,
    [jrMap.id, aonamiMap.id],
    'Elevated JR, Shinkansen and Aonami Line platforms. Neither operator prints a label, so 2F is the model’s own.',
  ),
];
