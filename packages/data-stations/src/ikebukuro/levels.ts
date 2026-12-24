import { jrMap, level, metroAccess, metroMap, seibuMap, tobuMap, wikipedia } from './sources.ts';

/**
 * All four operators print the ground-level tracks as 1F and the passages below them as B1F, so the
 * labels meet without a conflict. Only the Tokyo Metro mezzanine needs a label of its own.
 */
export const levels = [
  level('B4F', -4, [metroMap.id], 'Fukutoshin Line platform (printed B4F).'),
  level(
    'MB2F',
    -3,
    [metroMap.id, metroAccess.id],
    'Paid mezzanine above the Fukutoshin Line platform. The plan prints B2F on it and the accessibility page calls it 中二階; stairs and a lift lead up from it to the transfer passage, which is also B2F, so it gets its own label. The ordinal only sorts it between B2F and B4F. No plan prints a B3F.',
  ),
  level(
    'B2F',
    -2,
    [metroMap.id],
    'Marunouchi Line platform with the transfer passage at its west end, and the Yurakucho Line platform (printed B2F).',
  ),
  level(
    'B1F',
    -1,
    [jrMap.id, tobuMap.id, seibuMap.id, metroMap.id],
    'Public passages and most gates of all four operators (printed B1F). The West Passage lies lower than the Central Passage although both are printed B1F; the steps between them are kept on this floor.',
  ),
  level(
    '1F',
    0,
    [jrMap.id, tobuMap.id, seibuMap.id, wikipedia.id],
    'Street level with the JR, Tobu and Seibu platforms, the Tobu South Gate and the Seibu ground gates (printed 1F).',
  ),
  level('2F', 1, [jrMap.id], 'JR Metropolitan Gate and its passage above the tracks (printed 2F).'),
];
