import type { PlatformTrack } from '@senkiro/contracts';
import { names, platformNames, track } from '../nagoya/hub-builder.ts';
import { accessGuide, lines, sector, subwayMap, wikipedia, paid as zoneOf } from './sources.ts';

export const subway = sector([subwayMap.id, accessGuide.id]);
const { area } = subway;
const paid = zoneOf('subway');

const doors: NonNullable<PlatformTrack['platformDoors']> = {
  status: 'installed',
  since: null,
  sourceIds: [accessGuide.id],
  note: 'Low platform gates. The source gives no date. Door positions are schematic.',
};
const label = names('地下鉄', 'Subway', '地铁');

/** The Airport Line runs across the JR tracks, below the central concourse. */
export const airportPlatform = area(
  'subway-airport-platform-1-2',
  'B3F',
  paid,
  'platform',
  platformNames(label, ['1', '2']),
  [5, -64, 11, 50],
  {
    tracks: [
      track(
        '1',
        'x+',
        [
          {
            railLineId: lines.airport,
            towards: names('福岡空港方面', 'Toward Fukuoka Airport', '往福冈机场'),
          },
        ],
        doors,
      ),
      track(
        '2',
        'x-',
        [{ railLineId: lines.airport, towards: names('天神方面', 'Toward Tenjin', '往天神') }],
        doors,
      ),
    ],
  },
);

const tenjinMinami = [
  {
    railLineId: lines.nanakuma,
    towards: names('天神南方面', 'Toward Tenjin-minami', '往天神南'),
  },
];
export const nanakumaPlatform = area(
  'subway-nanakuma-platform-3-4',
  'B5F',
  paid,
  'platform',
  platformNames(label, ['3', '4']),
  [-27, -128, -21, -82],
  {
    tracks: [track('3', 'x+', tenjinMinami, doors), track('4', 'x-', tenjinMinami, doors)],
    terminus: {
      end: 'z+',
      sourceIds: [subwayMap.id, wikipedia.id],
      note: 'The Nanakuma Line ends here; both tracks leave toward Tenjin-minami.',
    },
  },
);
