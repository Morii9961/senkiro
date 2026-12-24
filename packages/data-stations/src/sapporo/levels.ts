import { jrMap, jrTohoWay, level, odoriMap, sapporoMap, wikipedia } from './sources.ts';

/**
 * The operators count differently. The Namboku Line gates (B1) lie one flight below the basement that
 * JR also calls B1, at the depth of the neighbouring buildings' second basement, and a sloping corridor
 * without stairs joins them to the Toho Line gates, which are called B2. The model keeps the labels that
 * Odori prints on its plan and calls the shallower JR basement M1F.
 */
export const levels = [
  level('B4F', -5, [odoriMap.id], 'Toho Line platforms at Odori (printed B4).'),
  level(
    'B3F',
    -4,
    [odoriMap.id],
    'Tozai Line platform and the Toho Line North Gate at Odori (printed B3).',
  ),
  level(
    'B2F',
    -3,
    [odoriMap.id, wikipedia.id],
    'Namboku Line platforms, the Tozai Line concourse and the passage to the Toho Line at Odori (printed B2). At Sapporo the Namboku Line platform (B2 according to Wikipedia) and the deeper Toho Line platform (B3).',
  ),
  level(
    'B1F',
    -2,
    [odoriMap.id, sapporoMap.id, jrTohoWay.id, wikipedia.id],
    'Main concourse at Odori (printed B1), the underground walkway and the Namboku Line gates at Sapporo (B1). The Toho Line gates at Sapporo (printed B2F by JR) are on this level too, because the corridor to them has no stairs.',
  ),
  level(
    'M1F',
    -1,
    [jrMap.id, wikipedia.id],
    'The basement under the JR station and the Apia and Stellar Place shops (printed B1 by JR). It lies above the subway gates, so the model cannot use the same label for both.',
  ),
  level('1F', 0, [jrMap.id], 'Street level and the JR gates (printed 1F by JR).'),
  level(
    '2F',
    1,
    [jrMap.id, wikipedia.id],
    'Elevated JR platforms. The operator prints no floor label, so 2F is the model’s own.',
  ),
];
