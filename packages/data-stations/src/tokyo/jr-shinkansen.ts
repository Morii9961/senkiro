import { type Bounds, buffer, installed, planned, sector, service, track } from './model.ts';
import { accessGuide, jrCentralMap, jrDoorPlan, jrMap, jrMapEn, names } from './sources.ts';

/**
 * Shinkansen tracks 20–23 of JR East. Their gate area is a fare zone of its own: every way in or out
 * of it passes a gate, also from the JR East conventional lines.
 */
export const jrEastShinkansen = sector(
  [jrMap.id, jrMapEn.id, accessGuide.id, jrDoorPlan.id],
  'jr-east-tokyo',
);
const eastPaid = 'paid:jr-east-shinkansen';

const north = [
  service(
    'jr-east-tohoku-shinkansen',
    names(
      '仙台・新青森・新函館北斗方面',
      'Toward Sendai, Shin-Aomori and Shin-Hakodate-Hokuto',
      '往仙台、新青森、新函馆北斗',
    ),
  ),
  service(
    'jr-east-yamagata-shinkansen',
    names('山形・新庄方面', 'Toward Yamagata and Shinjo', '往山形、新庄'),
  ),
  service('jr-east-akita-shinkansen', names('秋田方面', 'Toward Akita', '往秋田')),
  service(
    'jr-east-joetsu-shinkansen',
    names('越後湯沢・新潟方面', 'Toward Echigo-Yuzawa and Niigata', '往越后汤泽、新潟'),
  ),
  service(
    'jr-east-hokuriku-shinkansen',
    names('長野・金沢・敦賀方面', 'Toward Nagano, Kanazawa and Tsuruga', '往长野、金泽、敦贺'),
  ),
];

function east(a: string, b: string, bounds: Bounds, until: string) {
  return jrEastShinkansen.area(
    `jr-east-shinkansen-platform-${a}-${b}`,
    '2F',
    eastPaid,
    'platform',
    names(
      `JR東日本 新幹線 ${a}・${b}番のりば`,
      `JR East Shinkansen Platforms ${a}·${b}`,
      `JR东日本 新干线 ${a}·${b} 号站台`,
    ),
    bounds,
    {
      tracks: [track(a, 'z-', north, planned(until)), track(b, 'z+', north, planned(until))],
      terminus: buffer('x-', jrMap.id),
    },
  );
}
export const eastIslands = {
  '20-21': east('20', '21', [-40, 6, 64, 10], 'fiscal 2028'),
  '22-23': east('22', '23', [-40, 14, 64, 18], 'fiscal 2029'),
};

/** Tokaido Shinkansen tracks 14–19 of JR Central. */
export const jrCentral = sector([jrCentralMap.id, jrMap.id, accessGuide.id], 'jr-central-tokyo');
const centralPaid = 'paid:jr-central';
const west = service(
  'jr-central-tokaido-shinkansen',
  names('新大阪・博多方面', 'Toward Shin-Osaka and Hakata', '往新大阪、博多'),
);
function central(a: string, b: string, bounds: Bounds, bufferAtNorth: boolean) {
  return jrCentral.area(
    `jr-central-platform-${a}-${b}`,
    '2F',
    centralPaid,
    'platform',
    names(
      `JR東海 新幹線 ${a}・${b}番のりば`,
      `JR Central Shinkansen Platforms ${a}·${b}`,
      `JR东海 新干线 ${a}·${b} 号站台`,
    ),
    bounds,
    {
      tracks: [track(a, 'z-', [west], installed()), track(b, 'z+', [west], installed())],
      ...(bufferAtNorth ? { terminus: buffer('x+', jrMap.id) } : {}),
    },
  );
}
/** JR East draws buffers at the north end of tracks 16–19 only; see `unconfirmed.ts` for 14 and 15. */
export const centralIslands = {
  '14-15': central('14', '15', [-56, 22, 62, 26], false),
  '16-17': central('16', '17', [-56, 30, 62, 34], true),
  '18-19': central('18', '19', [-56, 38, 62, 42], true),
};
