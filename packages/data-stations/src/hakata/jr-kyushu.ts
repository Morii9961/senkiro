import type { LocalizedNames } from '@senkiro/contracts';
import { names, platformNames, track } from '../nagoya/hub-builder.ts';
import { jrKyushuMap, jrMap, lines, sector, wikipedia, paid as zoneOf } from './sources.ts';

/** JR Kyushu: conventional tracks 1–8. North-east (Kokura) is x+, the Hakata Exit side z−. */
export const jrKyushu = sector([jrMap.id, jrKyushuMap.id, wikipedia.id]);
const { area } = jrKyushu;
const paid = zoneOf('jr-kyushu');

const service = (railLineId: (typeof lines)[keyof typeof lines], towards: LocalizedNames) => ({
  railLineId,
  towards,
});
const kokura = service(
  lines.kagoshima,
  names('香椎・黒崎・小倉方面', 'Toward Kashii, Kurosaki, Kokura', '往香椎、黒崎、小仓'),
);
const kurume = service(
  lines.kagoshima,
  names('久留米・大牟田方面', 'Toward Kurume, Omuta', '往久留米、大牟田'),
);
const limitedNagasaki = (...stops: [ja: string, en: string, zh: string]) =>
  service(
    lines.nagasaki,
    names(`特急 ${stops[0]}方面`, `Limited express toward ${stops[1]}`, `特急 往${stops[2]}`),
  );

const jr = names('JR', 'JR', 'JR');

export const islands = [
  {
    id: '1-2',
    z: -28,
    x0: -22,
    tracks: [
      track('1', 'z-', [kokura]),
      track('2', 'z+', [
        kokura,
        service(
          lines.kagoshima,
          names(
            '特急 小倉・門司港方面',
            'Limited express toward Kokura, Mojiko',
            '特急 往小仓、门司港',
          ),
        ),
        service(
          lines.nippo,
          names(
            '特急 大分・佐伯・宮崎方面',
            'Limited express toward Oita, Saiki, Miyazaki',
            '特急 往大分、佐伯、宫崎',
          ),
        ),
      ]),
    ],
  },
  {
    id: '3-4',
    z: -20,
    x0: -33,
    tracks: [
      track('3', 'z-', [
        kokura,
        limitedNagasaki('長崎・佐世保', 'Nagasaki, Sasebo', '长崎、佐世保'),
      ]),
      track('4', 'z+', [
        kokura,
        limitedNagasaki(
          '長崎・佐世保・ハウステンボス',
          'Nagasaki, Sasebo, Huis Ten Bosch',
          '长崎、佐世保、豪斯登堡',
        ),
      ]),
    ],
  },
  {
    id: '5-6',
    z: -12,
    x0: -27,
    tracks: [
      track('5', 'z-', [
        kurume,
        service(
          lines.kyudai,
          names(
            '特急 由布院・大分方面',
            'Limited express toward Yufuin, Oita',
            '特急 往由布院、大分',
          ),
        ),
      ]),
      track('6', 'z+', [kurume]),
    ],
  },
  {
    id: '7-8',
    z: -4,
    x0: -18,
    note: 'Track 8 ends at the Kumamoto end of the platform; track 7 runs through.',
    tracks: [
      track('7', 'z-', [
        kurume,
        service(
          lines.sasaguri,
          names('特急 直方方面', 'Limited express toward Nogata', '特急 往直方'),
        ),
      ]),
      track('8', 'z+', [
        service(
          lines.sasaguri,
          names(
            '篠栗・新飯塚・直方方面',
            'Toward Sasaguri, Shin-Iizuka, Nogata',
            '往篠栗、新饭冢、直方',
          ),
        ),
      ]),
    ],
  },
].map(({ id, z, x0, tracks, note }) => ({
  id,
  z,
  platform: area(
    `jr-kyushu-platform-${id}`,
    '2F',
    paid,
    'platform',
    platformNames(
      jr,
      tracks.map(({ number }) => number),
    ),
    [x0, z - 2, 48, z + 2],
    { tracks, ...(note ? { note } : {}) },
  ),
}));
