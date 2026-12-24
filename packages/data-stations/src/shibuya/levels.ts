import { jrMap, keioMap, level, metroMap, tokyuMap } from './sources.ts';

/**
 * One floor table for four plans whose dates are up to 15 months apart: Tokyo Metro August 2025, Tokyu
 * 21 August 2026, Keio end of September 2026, JR East November 2026.
 *
 * All four print 1F for the street, so the labels meet there, and no floor needs a name of its own.
 * Three things look alike and are not:
 *
 * - 1F is not flat. The JR gates, the Keio West Gate and the Ginza Line's Meiji-dori Gate each open onto
 *   their own stretch of street, and Shibuya lies in a valley. Only streets that a source joins are joined.
 * - 2F and 3F of the shops around the station do not always match. Shibuya Hikarie stands on a slope, so
 *   its 2F and the deck at Shibuya Scramble Square are not one floor of this table.
 * - The Tokyu plan calls the public ring at the Hikarie Gates B3F and prints B2F at lifts 23, 31 and 32,
 *   which stand on the same ring. The table follows the gates: the ring is B3F.
 */
export const levels = [
  level(
    'B5F',
    -5,
    [tokyuMap.id, metroMap.id],
    'Toyoko and Fukutoshin Line platforms 3–6 (B5F on the Tokyu plan of August 2026).',
  ),
  level(
    'B4F',
    -4,
    [tokyuMap.id, metroMap.id],
    'Hall inside the gates between the two underground stations (B4F on the Tokyu plan of August 2026).',
  ),
  level(
    'B3F',
    -3,
    [tokyuMap.id, metroMap.id],
    'Den-en-toshi and Hanzomon Line platform and the two Shibuya Hikarie Gates (B3F on the Tokyu plan of August 2026). Lifts 23, 31 and 32 print B2F for the same floor.',
  ),
  level(
    'B2F',
    -2,
    [tokyuMap.id, metroMap.id],
    'Dogenzaka, Hachiko (Tokyu), Miyamasuzaka Central and Miyamasuzaka East Gates (B2F on the Tokyu plan of August 2026).',
  ),
  level(
    'B1F',
    -1,
    [tokyuMap.id, metroMap.id],
    'Public passages to the numbered exits, in three parts that are not joined on this floor (B1F on the Tokyu plan of August 2026).',
  ),
  level(
    '1F',
    0,
    [jrMap.id, keioMap.id, tokyuMap.id, metroMap.id],
    'Street level: JR South and Hachiko Gates (JR plan of November 2026), Keio West Gate (Keio plan of September 2026) and the Ginza Line Meiji-dori Gate (Tokyo Metro view of August 2025).',
  ),
  level(
    '2F',
    1,
    [jrMap.id, keioMap.id, metroMap.id],
    'JR platforms 1–4 (JR plan of November 2026), Keio platforms and Central Gate (Keio plan of September 2026), and the Ginza Line gate towards Shibuya Hikarie (Tokyo Metro view of August 2025).',
  ),
  level(
    '3F',
    2,
    [jrMap.id, metroMap.id],
    'JR Central and New South Gates (JR plan of November 2026) and the Ginza Line platform with the gate towards Shibuya Scramble Square (Tokyo Metro view of August 2025).',
  ),
  level(
    '4F',
    3,
    [keioMap.id],
    'Keio Avenue Gate at Shibuya Mark City (4F on the Keio plan of September 2026).',
  ),
];
