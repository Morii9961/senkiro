import {
  accessGuide,
  cityMap,
  cityText,
  hanshinMap,
  jrArticle,
  kintetsuMap,
  level,
  metroMap,
  nankaiMap,
} from './sources.ts';

/**
 * Street level is 1F and ordinal 0; every operator's printed floor keeps its own number. The one
 * conflict is at OCAT: the city calls the west end of the level passage from the subway B2F and the
 * JR gate floor above it B1F, while the same passage leaves the subway concourse as B1F.
 */
export const levels = [
  level(
    'B3F',
    [kintetsuMap.id, hanshinMap.id, cityMap.id, cityText.id],
    'Kintetsu, Hanshin and Sennichimae Line platforms.',
  ),
  level(
    'B2F',
    [cityMap.id, cityText.id, kintetsuMap.id, jrArticle.id],
    'Midosuji and Yotsubashi Line platforms, JR platforms, and the gates of Kintetsu, Hanshin and the Sennichimae Line. The JR platforms belong to the OCAT building; no source compares their depth with the subway.',
  ),
  level(
    'B1F',
    [cityMap.id, metroMap.id, accessGuide.id],
    'Midosuji and Yotsubashi Line gates and the underground passages. The OCAT passage is drawn here from its east end; the city prints B2F at its west end after the slope.',
  ),
  level(
    'OCAT B1F',
    [cityMap.id, cityText.id],
    'JR gate and Ponte Square. Printed B1F by the city, but one lift stop above the west end of the OCAT passage, so it stands half a floor above the subway B1F here.',
  ),
  level('1F', [cityMap.id, nankaiMap.id], 'Street level.'),
  level('2F', [nankaiMap.id, cityMap.id], 'Nankai Central and South gates.'),
  level('3F', [nankaiMap.id, cityMap.id], 'Nankai platforms and North Gate.'),
];
