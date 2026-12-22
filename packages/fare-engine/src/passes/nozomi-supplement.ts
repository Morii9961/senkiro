import type { PassSupplementAmount, PassTravellerCategory } from '@senkiro/contracts';
import { sectionStations } from './terms.ts';

/** Stops in line order. Row n of a table holds the price from stop n+1 to stops 0…n. */
const STOPS =
  '東京 品川 新横浜 名古屋 京都 新大阪 新神戸 西明石 姫路 岡山 福山 広島 徳山 新山口 小倉 博多 久留米 熊本 川内 鹿児島中央';

/** NOZOMI MIZUHO Ticket of the Japan Rail Pass; `-` where no such train runs between the two. */
const PRICES: Record<PassTravellerCategory, string> = {
  adult: `
-
- -
4180 4180 4180
4960 4960 4620 2530
4960 4960 4960 2530 -
4960 4960 4960 3400 - -
5390 5390 4960 3400 - - -
5390 5390 5390 3400 2530 - - -
5930 5930 5930 4170 3400 2530 2530 - -
5930 5930 5930 4620 3400 3400 3400 - 2530 -
6500 6500 6500 4960 4170 4170 4170 - 3400 2530 2530
7040 7040 7040 5390 4620 4620 4170 - - 3400 - -
7600 7600 7040 5390 4960 4620 4620 - - 3400 - 2530 -
8140 8140 7600 5930 4960 4960 4960 - 4620 4170 4170 3400 2530 -
8140 8140 8140 6500 5390 4960 4960 - 4960 4620 4170 3400 2530 2530 -
- - - - - 5830 5830 - 5830 5490 5040 4270 - - 1860 -
- - - - - 7850 7850 - 7850 7510 7060 6290 - 5420 3880 2890 2010
- - - - - 9390 9390 - 9390 9050 - 7830 - - 5420 4430 4430 2890
- - - - - 10110 10110 - 10110 9770 9320 8550 - 7680 6140 5150 5150 3700 -
`,
  child: `
-
- -
2090 2090 2090
2480 2480 2310 1260
2480 2480 2480 1260 -
2480 2480 2480 1700 - -
2690 2690 2480 1700 - - -
2690 2690 2690 1700 1260 - - -
2960 2960 2960 2080 1700 1260 1260 - -
2960 2960 2960 2310 1700 1700 1700 - 1260 -
3250 3250 3250 2480 2080 2080 2080 - 1700 1260 1260
3520 3520 3520 2690 2310 2310 2080 - - 1700 - -
3800 3800 3520 2690 2480 2310 2310 - - 1700 - 1260 -
4070 4070 3800 2960 2480 2480 2480 - 2310 2080 2080 1700 1260 -
4070 4070 4070 3250 2690 2480 2480 - 2480 2310 2080 1700 1260 1260 -
- - - - - 2910 2910 - 2910 2740 2510 2130 - - 920 -
- - - - - 3920 3920 - 3920 3750 3520 3140 - 2700 1930 1440 1000
- - - - - 4690 4690 - 4690 4520 - 3910 - - 2700 2210 2210 1440
- - - - - 5050 5050 - 5050 4880 4650 4270 - 3830 3060 2570 2570 1850 -
`,
};

export function nozomiSupplementAmounts(): PassSupplementAmount[] {
  const ids = sectionStations('nozomiStops');
  const stops = STOPS.split(' ').flatMap((name) => ids.get(name)?.slice(0, 1) ?? []);
  return Object.entries(PRICES).flatMap(([category, table]) =>
    table
      .trim()
      .split('\n')
      .flatMap((row, index) =>
        row.split(' ').flatMap((cell, column): PassSupplementAmount[] => {
          const from = stops[column];
          const to = stops[index + 1];
          return cell === '-' || from === undefined || to === undefined
            ? []
            : [
                {
                  fromStationId: from,
                  toStationId: to,
                  travellerCategory: category as PassTravellerCategory,
                  amountYen: Number(cell),
                },
              ];
        }),
      ),
  );
}
