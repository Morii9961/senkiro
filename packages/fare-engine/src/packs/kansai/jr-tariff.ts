import type { FareRule, TariffLookupResult } from '@senkiro/contracts';

const limits = [
  3, 6, 10, 15, 20, 25, 30, 35, 40, 45, 50, 60, 70, 80, 90, 100, 120, 140, 160, 180, 200,
];
const mainLine = [
  150, 190, 200, 240, 330, 420, 510, 590, 680, 770, 860, 990, 1170, 1340, 1520, 1690, 1980, 2310,
  2640, 3080, 3410,
];
const electricArea = [
  150, 180, 200, 240, 320, 410, 490, 580, 660, 750, 840, 960, 1120, 1300, 1460, 1640, 1880, 2210,
  2540, 2870, 3200,
];

export function jrDistanceFare(km: number, electric: boolean, rule: FareRule): TariffLookupResult {
  const index = limits.findIndex((limit) => Math.ceil(km) <= limit);
  const amountYen = (electric ? electricArea : mainLine)[index];
  return amountYen === undefined
    ? { status: 'MISSING_DATA', amountYen: null, reason: 'No verified JR distance band.' }
    : { status: 'OK', amountYen, ruleId: rule.ruleId };
}

const station = {
  osaka: 'jr-west-osaka',
  kyoto: 'jr-west-kyoto',
  nishioji: 'jr-west-ksj-006096',
  katsuragawa: 'jr-west-ksj-006152',
  mukomachi: 'jr-west-ksj-006178',
  nagaokakyo: 'jr-west-ksj-006258',
  yamazaki: 'jr-west-ksj-006329',
  shimamoto: 'jr-west-ksj-006359',
  takatsuki: 'jr-west-ksj-006432',
  settsuTonda: 'jr-west-ksj-006467',
  sojiji: 'jr-west-ksj-006498',
  ibaraki: 'jr-west-ksj-006567',
  senrioka: 'jr-west-ksj-006672',
  kishibe: 'jr-west-ksj-006721',
  suita: 'jr-west-ksj-006779',
  higashiYodogawa: 'jr-west-ksj-006878',
  shinOsaka: 'jr-west-shinosaka',
  nishinomiya: 'jr-west-ksj-006881',
  sakuraShukugawa: 'jr-west-ksj-006880',
  ashiya: 'jr-west-ksj-006908',
  konanYamate: 'jr-west-ksj-006926',
  settsuMotoyama: 'jr-west-ksj-006941',
  sumiyoshi: 'jr-west-ksj-006974',
  rokkomichi: 'jr-west-ksj-007004',
  maya: 'jr-west-ksj-007033',
  nada: 'jr-west-ksj-007046',
  sannomiya: 'jr-west-sannomiya',
} as const;

type Station = keyof typeof station;
const fareGroups: readonly [Station, number, readonly Station[]][] = [
  ['osaka', 580, ['kyoto', 'nishioji', 'katsuragawa', 'mukomachi']],
  ['osaka', 290, ['takatsuki', 'settsuTonda']],
  ['osaka', 280, ['sojiji']],
  ['osaka', 420, ['sannomiya', 'nada', 'maya', 'rokkomichi']],
  ['osaka', 410, ['sumiyoshi', 'settsuMotoyama', 'konanYamate']],
  ['osaka', 320, ['ashiya', 'sakuraShukugawa', 'nishinomiya']],
  ['shinOsaka', 580, ['kyoto', 'nishioji', 'katsuragawa', 'mukomachi']],
  ['shinOsaka', 490, ['nagaokakyo']],
  ['shinOsaka', 410, ['yamazaki', 'shimamoto']],
  ['shinOsaka', 280, ['takatsuki']],
  ['higashiYodogawa', 580, ['kyoto', 'nishioji', 'katsuragawa', 'mukomachi']],
  ['higashiYodogawa', 490, ['nagaokakyo']],
  ['higashiYodogawa', 410, ['yamazaki', 'shimamoto']],
  ['higashiYodogawa', 280, ['takatsuki']],
  ['suita', 580, ['kyoto', 'nishioji']],
  ['suita', 490, ['katsuragawa', 'mukomachi', 'nagaokakyo']],
  ['suita', 410, ['yamazaki']],
  ['kishibe', 580, ['kyoto', 'nishioji']],
  ['kishibe', 490, ['katsuragawa', 'mukomachi']],
  ['kishibe', 410, ['nagaokakyo']],
  ['senrioka', 580, ['kyoto']],
  ['senrioka', 490, ['nishioji', 'katsuragawa']],
  ['senrioka', 410, ['mukomachi', 'nagaokakyo']],
  ['ibaraki', 490, ['kyoto', 'nishioji']],
  ['ibaraki', 410, ['katsuragawa', 'mukomachi']],
  ['sojiji', 490, ['kyoto']],
  ['sojiji', 410, ['nishioji', 'katsuragawa']],
  ['settsuTonda', 410, ['kyoto', 'nishioji']],
  ['takatsuki', 410, ['kyoto']],
  ['kishibe', 730, ['sannomiya']],
  ['senrioka', 730, ['sannomiya']],
  ['ibaraki', 730, ['sannomiya', 'nada', 'maya', 'rokkomichi']],
  ['sojiji', 830, ['sannomiya']],
  ['settsuTonda', 830, ['sannomiya', 'nada', 'maya']],
  ['takatsuki', 830, ['sannomiya', 'nada', 'maya', 'rokkomichi']],
  ['nagaokakyo', 1110, ['sannomiya', 'nada']],
  ['mukomachi', 1110, ['sannomiya', 'nada', 'maya', 'rokkomichi', 'sumiyoshi']],
  ['katsuragawa', 1110, ['sannomiya', 'nada', 'maya', 'rokkomichi', 'sumiyoshi']],
  [
    'nishioji',
    1110,
    ['sannomiya', 'nada', 'maya', 'rokkomichi', 'sumiyoshi', 'settsuMotoyama', 'konanYamate'],
  ],
  [
    'kyoto',
    1110,
    [
      'sannomiya',
      'nada',
      'maya',
      'rokkomichi',
      'sumiyoshi',
      'settsuMotoyama',
      'konanYamate',
      'ashiya',
    ],
  ],
];

function pairKey(a: string, b: string): string {
  return a < b ? `${a}/${b}` : `${b}/${a}`;
}

const specificFares = new Map<string, number>();
for (const [from, yen, destinations] of fareGroups) {
  for (const to of destinations) {
    specificFares.set(
      pairKey(`sk:station:kansai:${station[from]}`, `sk:station:kansai:${station[to]}`),
      yen,
    );
  }
}

export function jrSpecificFare(from: string, to: string): number | undefined {
  return specificFares.get(pairKey(from, to));
}
