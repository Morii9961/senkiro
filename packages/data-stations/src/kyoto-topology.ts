import type {
  ConnectionConfidence,
  LocalizedNames,
  PlanPoint,
  PlatformSide,
  PlatformTrack,
  PlatformTrackService,
  SkId,
  StationLevel,
  StationLink,
  StationLinkKind,
  StationPlace,
  StepFree,
} from '@senkiro/contracts';
import {
  centralAccess,
  centralMap,
  checkedAt,
  complexId,
  entity,
  type KyotoOperator,
  kintetsuAccess,
  kintetsuMap,
  lineId,
  names,
  stationBuilding,
  stationId,
  subwayAccess,
  subwayMap,
  westAccess,
  westMap,
} from './kyoto-sources.ts';

const shared = [stationBuilding.id, westMap.id];
const westSources = [westMap.id, westAccess.id];
const centralSources = [centralMap.id, centralAccess.id, westMap.id];
const kintetsuSources = [kintetsuMap.id, kintetsuAccess.id];
const subwaySources = [subwayMap.id, subwayAccess.id];

const floorLabels = {
  b2: 'B2F',
  b1: 'B1F',
  '1f': '1F',
  '2f': '2F',
  '3f': '3F',
} as const;
type Floor = keyof typeof floorLabels;
const levelId = (floor: Floor): SkId<'level'> => `sk:level:kyoto:${floor}`;

function level(floor: Floor, ordinal: number, sourceIds: string[]): StationLevel {
  const label = floorLabels[floor];
  return {
    ...entity(levelId(floor), names(label, label, label), sourceIds),
    complexId,
    label,
    ordinal,
    elevation: ordinal * 8,
    elevationNote:
      'Schematic level separation. B1F groups the subway concourse and JR Underground East Gate, called B2F in the JR West floor plan.',
    stationId: null,
    operatorId: null,
  };
}

export const levels = [
  level('b2', -2, subwaySources),
  level('b1', -1, [...westSources, ...subwaySources]),
  level('1f', 0, shared),
  level('2f', 1, [...shared, centralMap.id, kintetsuMap.id]),
  level('3f', 2, centralSources),
];

type Zone = 'unpaid' | `paid:${KyotoOperator}`;
type Bounds = [west: number, north: number, east: number, south: number];

function place(
  slug: string,
  floor: Floor,
  zone: Zone,
  kind: StationPlace['kind'],
  label: LocalizedNames,
  [x0, z0, x1, z1]: Bounds,
  sourceIds: string[],
  features: Pick<StationPlace, 'tracks' | 'terminus'> = {},
): StationPlace {
  const id: SkId<'place'> = `sk:place:kyoto:${slug}`;
  return {
    ...entity(id, label, sourceIds),
    complexId,
    levelId: levelId(floor),
    stationId: zone === 'unpaid' ? null : stationId(zone.slice('paid:'.length) as KyotoOperator),
    kind,
    fareZone: zone,
    manager: zone === 'unpaid' ? null : 'railway',
    footprint: [{ x0, z0, x1, z1 }],
    anchor: { x: (x0 + x1) / 2, z: (z0 + z1) / 2 },
    existence: 'verified',
    geometryConfidence: 'schematic',
    asOf: checkedAt,
    ...features,
  };
}

function service(line: string, towards: LocalizedNames): PlatformTrackService {
  return { railLineId: lineId(line), towards };
}

function track(
  number: string,
  services: PlatformTrackService[],
  side: PlatformSide,
): PlatformTrack {
  return { number, services, side };
}

const biwako = service(
  'jr-west-biwako',
  names('大津・米原方面', 'Toward Otsu and Maibara', '往大津、米原'),
);
const kosei = service(
  'jr-west-kosei',
  names('堅田・近江今津方面', 'Toward Katata and Omi-Imazu', '往坚田、近江今津'),
);
const jrKyoto = service(
  'jr-west-kyoto',
  names('高槻・大阪・三ノ宮方面', 'Toward Takatsuki, Osaka and Sannomiya', '往高槻、大阪、三宫'),
);
const nara = service(
  'jr-west-nara',
  names('東福寺・宇治・奈良方面', 'Toward Tofukuji, Uji and Nara', '往东福寺、宇治、奈良'),
);
const sagano = service(
  'jr-west-sagano',
  names(
    '嵯峨嵐山・亀岡・園部方面',
    'Toward Saga-Arashiyama, Kameoka and Sonobe',
    '往嵯峨岚山、龟冈、园部',
  ),
);
const haruka = service(
  'jr-west-tokaido-express',
  names('はるか · 関西空港方面', 'Haruka toward Kansai Airport', 'Haruka 特急往关西机场'),
);
const hokuriku = service(
  'jr-west-tokaido-express',
  names('サンダーバード · 敦賀方面', 'Thunderbird toward Tsuruga', '雷鸟号往敦贺'),
);
const sanin = service(
  'jr-west-tokaido-express',
  names('山陰方面の特急', 'Limited express toward San-in', '往山阴方向的特急'),
);
const shinkansenEast = service(
  'jr-central-tokaido-shinkansen',
  names('名古屋・東京方面', 'Toward Nagoya and Tokyo', '往名古屋、东京'),
);
const shinkansenWest = service(
  'jr-central-tokaido-shinkansen',
  names('新大阪・博多方面', 'Toward Shin-Osaka and Hakata', '往新大阪、博多'),
);
const kintetsuKyoto = service(
  'kintetsu-kyoto',
  names(
    '近鉄奈良・橿原神宮前方面',
    'Toward Kintetsu-Nara and Kashiharajingu-mae',
    '往近铁奈良、橿原神宫前',
  ),
);
const subwaySouth = service(
  'kyoto-subway-karasuma',
  names('竹田・奈良方面', 'Toward Takeda and Nara', '往竹田、奈良'),
);
const subwayNorth = service(
  'kyoto-subway-karasuma',
  names('国際会館方面', 'Toward Kokusaikaikan', '往国际会馆'),
);

const unpaid = 'unpaid';
const west = 'paid:jr-west';
const central = 'paid:jr-central';
const kintetsu = 'paid:kintetsu';
const subway = 'paid:kyoto-subway';

function jrPlatform(numbers: string, bounds: Bounds, tracks: PlatformTrack[]) {
  return place(
    `jr-west-platform-${numbers}`,
    '1f',
    west,
    'platform',
    names(
      `JR在来線 ${numbers}番のりば`,
      `JR conventional tracks ${numbers}`,
      `JR在来线 ${numbers} 番站台`,
    ),
    bounds,
    westSources,
    { tracks },
  );
}

function shinkansenPlatform(
  numbers: string,
  z: number,
  towards: PlatformTrackService,
  a: string,
  b: string,
) {
  return place(
    `shinkansen-platform-${numbers}`,
    '3f',
    central,
    'platform',
    names(`新幹線 ${numbers}番のりば`, `Shinkansen tracks ${numbers}`, `新干线 ${numbers} 番站台`),
    [-108, z, 127, z + 9],
    centralSources,
    { tracks: [track(a, [towards], 'z-'), track(b, [towards], 'z+')] },
  );
}

// All footprints, offsets and storey heights are original diagram geometry.
const metroPlatform = place(
  'subway-platform',
  'b2',
  subway,
  'platform',
  names('烏丸線ホーム', 'Karasuma Line island platform', '乌丸线岛式站台'),
  [82, -57, 93, 56],
  subwaySources,
  {
    tracks: [track('1', [subwaySouth], 'x+'), track('2', [subwayNorth], 'x-')],
  },
);

const karasumaUnderpass = place(
  'karasuma-underpass',
  'b1',
  unpaid,
  'passage',
  names('烏丸地下道', 'Karasuma underpass', '乌丸地下通道'),
  [65, -82, 79, -50],
  subwaySources,
);
const subwayPublicHall = place(
  'subway-public-concourse',
  'b1',
  unpaid,
  'concourse',
  names('地下鉄 改札外コンコース', 'Subway public concourse', '地铁闸外站厅'),
  [66, -50, 79, 27],
  subwaySources,
);
const hachijoUnderpass = place(
  'hachijo-underpass',
  'b1',
  unpaid,
  'passage',
  names('八条口地下連絡通路', 'Hachijo underground passage', '八条口地下通道'),
  [66, 27, 90, 68],
  subwaySources,
);
const undergroundEast = place(
  'jr-west-underground-east',
  'b1',
  west,
  'concourse',
  names('JR 地下東口 改札内', 'JR Underground East Gate paid concourse', 'JR 地下东口闸内站厅'),
  [99, -5, 111, 45],
  westSources,
);
const subwayNorthHall = place(
  'subway-north-paid',
  'b1',
  subway,
  'landing',
  names('地下鉄 北改札内', 'Subway North Gate landing', '地铁北闸内平台'),
  [81, -50, 96, -41],
  subwaySources,
);
const subwayCentral1 = place(
  'subway-central-1-paid',
  'b1',
  subway,
  'landing',
  names('地下鉄 中央1改札内', 'Subway Central Gate 1 landing', '地铁中央 1 闸内平台'),
  [81, -33, 96, -23],
  subwaySources,
);
const subwayCentral2 = place(
  'subway-central-2-paid',
  'b1',
  subway,
  'landing',
  names('地下鉄 中央2改札内', 'Subway Central Gate 2 landing', '地铁中央 2 闸内平台'),
  [81, -8, 96, 2],
  subwaySources,
);
const subwaySouthHall = place(
  'subway-south-paid',
  'b1',
  subway,
  'landing',
  names('地下鉄 南改札内', 'Subway South Gate landing', '地铁南闸内平台'),
  [81, 37, 96, 48],
  subwaySources,
);

const karasuma = place(
  'karasuma-entrance',
  '1f',
  unpaid,
  'entrance',
  names('烏丸口', 'Karasuma Entrance', '乌丸口'),
  [-62, -66, 68, -49],
  shared,
);
const metroExit5 = place(
  'subway-exit-5',
  '1f',
  unpaid,
  'entrance',
  names('地下鉄 5番出入口', 'Subway Exit 5', '地铁 5 号出入口'),
  [71, -63, 96, -49],
  subwaySources,
);
const hachijoWest = place(
  'hachijo-west-entrance',
  '1f',
  unpaid,
  'entrance',
  names('八条西口', 'Hachijo West Entrance', '八条西口'),
  [-79, 69, -40, 83],
  shared,
);
const hachijoEast = place(
  'hachijo-east-entrance',
  '1f',
  unpaid,
  'entrance',
  names('八条東口', 'Hachijo East Entrance', '八条东口'),
  [84, 64, 137, 80],
  shared,
);
const astyRoad = place(
  'asty-road',
  '1f',
  unpaid,
  'passage',
  names('アスティロード', 'Asty Road concourse', 'Asty Road 站内通道'),
  [-40, 69, 84, 78],
  shared,
);
const bulletHachijoHall = place(
  'shinkansen-hachijo-paid',
  '1f',
  central,
  'landing',
  names('新幹線 八条口 改札内', 'Shinkansen Hachijo Gate landing', '新干线八条口闸内平台'),
  [1, 52, 21, 65],
  centralSources,
);
const bulletHachijoEast = place(
  'shinkansen-hachijo-east-paid',
  '1f',
  central,
  'landing',
  names('新幹線 八条東口 改札内', 'Shinkansen Hachijo East Gate landing', '新干线八条东口闸内平台'),
  [103, 51, 121, 61],
  centralSources,
);

const p0 = jrPlatform('0', [-43, -42, 141, -35], [track('0', [biwako, kosei, hokuriku], 'z+')]);
const p23 = jrPlatform(
  '2-3',
  [-43, -28, 141, -20],
  [track('2', [biwako, kosei], 'z-'), track('3', [biwako, kosei], 'z+')],
);
const p45 = jrPlatform(
  '4-5',
  [-43, -9, 141, -1],
  [track('4', [jrKyoto], 'z-'), track('5', [jrKyoto], 'z+')],
);
const p67 = jrPlatform(
  '6-7',
  [-43, 10, 141, 18],
  [track('6', [jrKyoto, haruka], 'z-'), track('7', [jrKyoto, haruka], 'z+')],
);
const p89 = jrPlatform(
  '8-9',
  [-36, 28, 132, 36],
  [track('8', [nara], 'z-'), track('9', [nara], 'z+')],
);
const p10 = jrPlatform('10', [-36, 44, 132, 50], [track('10', [nara], 'z-')]);
const p30 = jrPlatform('30', [-136, -42, -52, -35], [track('30', [haruka, sanin], 'z+')]);
const p31 = jrPlatform('31', [-136, -30, -52, -24], [track('31', [sagano, sanin], 'z-')]);
const p3233 = jrPlatform(
  '32-33',
  [-136, -23, -52, -15],
  [track('32', [sagano], 'z-'), track('33', [sagano], 'z+')],
);
const p34 = place(
  'jr-west-platform-34',
  '1f',
  west,
  'platform',
  names('34番 降車専用ホーム', 'Track 34 alighting platform', '34 番下客专用站台'),
  [-136, -10, -52, -4],
  westSources,
  { tracks: [track('34', [], 'z-')] },
);
const saganoHead = place(
  'jr-west-sagano-concourse',
  '1f',
  west,
  'concourse',
  names('嵯峨野線のりば連絡部', 'Sagano platform concourse', '嵯峨野线站台连接区'),
  [-52, -42, -43, -4],
  westSources,
);

const spine = place(
  'north-south-passage',
  '2f',
  unpaid,
  'passage',
  names('南北自由通路', 'North–South Public Passage', '南北自由通道'),
  [-63, -56, -44, 74],
  [...shared, kintetsuMap.id],
);
const westHall = place(
  'jr-west-west-concourse',
  '2f',
  west,
  'concourse',
  names('JR 西口 改札内連絡橋', 'JR West Gate paid footbridge', 'JR 西口闸内跨线桥'),
  [-36, -43, -23, 52],
  westSources,
);
const westEastHall = place(
  'jr-west-east-transfer-landing',
  '2f',
  west,
  'landing',
  names('在来線 東乗換口側', 'Conventional East Transfer landing', '在来线东换乘口内平台'),
  [107, 32, 121, 51],
  westSources,
);
const centralHall = place(
  'shinkansen-concourse',
  '2f',
  central,
  'concourse',
  names('新幹線 改札内コンコース', 'Shinkansen paid concourse', '新干线闸内站厅'),
  [-43, 53, 127, 74],
  centralSources,
);
const kintetsuHall = place(
  'kintetsu-concourse',
  '2f',
  kintetsu,
  'concourse',
  names('近鉄 改札内コンコース', 'Kintetsu paid concourse', '近铁闸内站厅'),
  [-83, 48, -64, 81],
  kintetsuSources,
);
const kintetsuPlatforms = ['1', '2', '3', '4'].map((number, index) => {
  const z = 48 + (3 - index) * 9;
  return place(
    `kintetsu-platform-${number}`,
    '2f',
    kintetsu,
    'platform',
    names(`近鉄 ${number}番のりば`, `Kintetsu track ${number}`, `近铁 ${number} 番站台`),
    [-142, z, -83, z + 5],
    kintetsuSources,
    {
      tracks: [track(number, [kintetsuKyoto], 'z-')],
      terminus: { end: 'x+', sourceIds: kintetsuSources, note: 'Buffers at the concourse end.' },
    },
  );
});

const p1112 = shinkansenPlatform('11-12', 53, shinkansenEast, '11', '12');
const p1314 = shinkansenPlatform('13-14', 70, shinkansenWest, '13', '14');

export const places = [
  metroPlatform,
  karasumaUnderpass,
  subwayPublicHall,
  hachijoUnderpass,
  undergroundEast,
  subwayNorthHall,
  subwayCentral1,
  subwayCentral2,
  subwaySouthHall,
  karasuma,
  metroExit5,
  hachijoWest,
  hachijoEast,
  astyRoad,
  bulletHachijoHall,
  bulletHachijoEast,
  p0,
  p23,
  p45,
  p67,
  p89,
  p10,
  p30,
  p31,
  p3233,
  p34,
  saganoHead,
  spine,
  westHall,
  westEastHall,
  centralHall,
  kintetsuHall,
  ...kintetsuPlatforms,
  p1112,
  p1314,
];

const linkNames = {
  passage: names('連絡通路', 'Connecting passage', '连接通道'),
  stairs: names('階段', 'Stairs', '楼梯'),
  escalator: names('エスカレーター', 'Escalator', '扶梯'),
  elevator: names('エレベーター', 'Elevator', '电梯'),
};

function link(
  slug: string,
  kind: StationLinkKind,
  from: StationPlace,
  to: StationPlace,
  sourceIds: string[],
  label: LocalizedNames,
  stepFree: StepFree,
  details: Pick<StationLink, 'gateKind' | 'position' | 'hoursNote' | 'declaredSpan'> = {},
  connection: ConnectionConfidence = 'verified',
): StationLink {
  const id: SkId<'link'> = `sk:link:kyoto:${slug}`;
  return {
    ...entity(id, label, sourceIds),
    ...(connection === 'inferred'
      ? { provenance: { sourceIds, dataNature: 'derived', lastVerifiedAt: null } }
      : {}),
    complexId,
    kind,
    fromPlaceId: from.id,
    toPlaceId: to.id,
    direction: kind === 'escalator' ? 'unknown' : 'both',
    connection,
    stepFree,
    hasSteps: stepFree === null ? null : !stepFree,
    ...details,
  };
}

function walk(slug: string, from: StationPlace, to: StationPlace, sourceIds: string[]) {
  return link(slug, 'passage', from, to, sourceIds, linkNames.passage, true);
}

function lift(
  slug: string,
  from: StationPlace,
  to: StationPlace,
  position: PlanPoint,
  sourceIds: string[],
) {
  return link(slug, 'elevator', from, to, sourceIds, linkNames.elevator, true, { position });
}

function gate(
  slug: string,
  kind: 'ticket' | 'transfer',
  from: StationPlace,
  to: StationPlace,
  label: LocalizedNames,
  position: PlanPoint,
  sourceIds: string[],
  stepFree: StepFree,
  hoursNote?: string,
) {
  return link(slug, 'gate', from, to, sourceIds, label, stepFree, {
    gateKind: kind,
    position,
    ...(hoursNote === undefined ? {} : { hoursNote }),
  });
}

export const links: StationLink[] = [
  // Public movement uses two north–south paths on the station side of the street.
  walk('karasuma-to-exit-5', karasuma, metroExit5, subwaySources),
  walk('karasuma-underpass-to-subway', karasumaUnderpass, subwayPublicHall, subwaySources),
  walk('subway-to-hachijo-underpass', subwayPublicHall, hachijoUnderpass, subwaySources),
  walk('hachijo-west-to-asty-road', hachijoWest, astyRoad, shared),
  walk('asty-road-to-hachijo-east', astyRoad, hachijoEast, shared),
  lift('public-karasuma-bridge-lift', karasuma, spine, { x: -51, z: -52 }, [
    ...westSources,
    kintetsuMap.id,
  ]),
  lift('public-hachijo-west-bridge-lift', hachijoWest, spine, { x: -54, z: 72 }, [
    ...westSources,
    stationBuilding.id,
  ]),
  lift('subway-exit-5-lift', metroExit5, subwayPublicHall, { x: 76, z: -49 }, subwaySources),
  lift('hachijo-underground-lift', hachijoUnderpass, hachijoEast, { x: 87, z: 65 }, [
    ...subwaySources,
    westMap.id,
  ]),
  link(
    'public-karasuma-bridge-stairs',
    'stairs',
    karasuma,
    spine,
    shared,
    linkNames.stairs,
    false,
    { position: { x: -58, z: -53 } },
  ),

  // JR West. Each island has its own elevator to the paid West Gate footbridge.
  gate(
    'jr-west-central-gate',
    'ticket',
    karasuma,
    p0,
    names('JR 中央口改札', 'JR Central Gate', 'JR 中央口检票闸'),
    { x: -2, z: -44 },
    westSources,
    true,
  ),
  gate(
    'jr-west-west-gate',
    'ticket',
    spine,
    westHall,
    names('JR 西口改札', 'JR West Gate', 'JR 西口检票闸'),
    { x: -40, z: -6 },
    westSources,
    true,
  ),
  gate(
    'jr-west-underground-east-gate',
    'ticket',
    subwayPublicHall,
    undergroundEast,
    names('JR 地下東口改札', 'JR Underground East Gate', 'JR 地下东口检票闸'),
    { x: 97, z: -1 },
    westSources,
    null,
  ),
  gate(
    'jr-west-hachijo-east-gate',
    'ticket',
    hachijoEast,
    p10,
    names('JR 八条東口改札', 'JR Hachijo East Gate', 'JR 八条东口检票闸'),
    { x: 127, z: 54 },
    westSources,
    null,
    '06:50–23:00 JST',
  ),
  lift('jr-west-platform-0-lift', p0, westHall, { x: -28, z: -38 }, westSources),
  lift('jr-west-platform-2-3-lift', p23, westHall, { x: -28, z: -24 }, westSources),
  lift('jr-west-platform-4-5-lift', p45, westHall, { x: -28, z: -5 }, westSources),
  lift('jr-west-platform-6-7-lift', p67, westHall, { x: -28, z: 14 }, westSources),
  lift('jr-west-platform-8-9-lift', p89, westHall, { x: -28, z: 31 }, westSources),
  lift('jr-west-platform-10-lift', p10, westHall, { x: -28, z: 47 }, westSources),
  link(
    'jr-west-platform-2-3-escalator',
    'escalator',
    p23,
    westHall,
    westSources,
    linkNames.escalator,
    false,
    { position: { x: -34, z: -24 } },
  ),
  link(
    'jr-west-underground-east-stairs',
    'stairs',
    undergroundEast,
    p0,
    westSources,
    linkNames.stairs,
    false,
    { position: { x: 106, z: -36 } },
  ),
  link(
    'jr-west-east-transfer-stairs',
    'stairs',
    p10,
    westEastHall,
    westSources,
    linkNames.stairs,
    false,
    { position: { x: 114, z: 47 } },
  ),
  link(
    'jr-west-underground-transfer-escalator',
    'escalator',
    undergroundEast,
    westEastHall,
    westSources,
    linkNames.escalator,
    false,
    {
      position: { x: 109, z: 35 },
      declaredSpan: [undergroundEast.levelId, westEastHall.levelId],
    },
  ),
  walk('jr-west-0-to-sagano', p0, saganoHead, westSources),
  walk('jr-west-sagano-to-30', saganoHead, p30, westSources),
  walk('jr-west-sagano-to-31', saganoHead, p31, westSources),
  walk('jr-west-sagano-to-32-33', saganoHead, p3233, westSources),
  // JR West lists 34 as alighting only and leaves it out of the step-free gate table.
  link(
    'jr-west-sagano-to-34',
    'passage',
    saganoHead,
    p34,
    westSources,
    linkNames.passage,
    null,
    {},
    'inferred',
  ),

  // Shinkansen paid area. Only these two documented transfer gates connect both JR domains.
  gate(
    'shinkansen-central-gate',
    'ticket',
    spine,
    centralHall,
    names('新幹線 中央口改札', 'Shinkansen Central Gate', '新干线中央口检票闸'),
    { x: -44, z: 60 },
    centralSources,
    true,
  ),
  gate(
    'shinkansen-hachijo-gate',
    'ticket',
    astyRoad,
    bulletHachijoHall,
    names('新幹線 八条口改札', 'Shinkansen Hachijo Gate', '新干线八条口检票闸'),
    { x: 12, z: 67 },
    centralSources,
    true,
  ),
  gate(
    'shinkansen-hachijo-east-gate',
    'ticket',
    hachijoEast,
    bulletHachijoEast,
    names('新幹線 八条東口改札', 'Shinkansen Hachijo East Gate', '新干线八条东口检票闸'),
    { x: 113, z: 62 },
    centralSources,
    null,
  ),
  gate(
    'shinkansen-central-transfer-gate',
    'transfer',
    westHall,
    centralHall,
    names('新幹線 中央乗換口', 'Shinkansen Central Transfer Gate', '新干线中央换乘检票闸'),
    { x: -26, z: 52 },
    [...westSources, centralMap.id],
    true,
  ),
  gate(
    'shinkansen-east-transfer-gate',
    'transfer',
    westEastHall,
    centralHall,
    names('新幹線 東乗換口', 'Shinkansen East Transfer Gate', '新干线东换乘检票闸'),
    { x: 113, z: 52 },
    centralSources,
    null,
  ),
  lift(
    'shinkansen-hachijo-to-concourse-lift',
    bulletHachijoHall,
    centralHall,
    { x: 12, z: 58 },
    centralSources,
  ),
  link(
    'shinkansen-hachijo-east-escalator',
    'escalator',
    bulletHachijoEast,
    centralHall,
    centralSources,
    linkNames.escalator,
    false,
    { position: { x: 115, z: 57 } },
  ),
  lift('shinkansen-11-12-lift', centralHall, p1112, { x: -7, z: 57 }, centralSources),
  lift('shinkansen-13-14-lift', centralHall, p1314, { x: 32, z: 71 }, centralSources),

  gate(
    'kintetsu-gate',
    'ticket',
    spine,
    kintetsuHall,
    names('近鉄改札口', 'Kintetsu Ticket Gate', '近铁检票闸'),
    { x: -64, z: 63 },
    kintetsuSources,
    true,
  ),
  ...kintetsuPlatforms.map((platform, index) =>
    walk(`kintetsu-concourse-to-${index + 1}`, kintetsuHall, platform, kintetsuSources),
  ),

  // The municipal diagram shows the two elevators on the Central 1 and South paid sides.
  gate(
    'subway-north-gate',
    'ticket',
    subwayPublicHall,
    subwayNorthHall,
    names('地下鉄 北改札', 'Subway North Gate', '地铁北检票闸'),
    { x: 80, z: -46 },
    subwaySources,
    null,
  ),
  gate(
    'subway-central-1-gate',
    'ticket',
    subwayPublicHall,
    subwayCentral1,
    names('地下鉄 中央1改札', 'Subway Central Gate 1', '地铁中央 1 检票闸'),
    { x: 80, z: -26 },
    subwaySources,
    true,
  ),
  gate(
    'subway-central-2-gate',
    'ticket',
    subwayPublicHall,
    subwayCentral2,
    names('地下鉄 中央2改札', 'Subway Central Gate 2', '地铁中央 2 检票闸'),
    { x: 80, z: -3 },
    subwaySources,
    null,
  ),
  gate(
    'subway-south-gate',
    'ticket',
    hachijoUnderpass,
    subwaySouthHall,
    names('地下鉄 南改札', 'Subway South Gate', '地铁南检票闸'),
    { x: 80, z: 42 },
    subwaySources,
    true,
  ),
  link(
    'subway-north-stairs',
    'stairs',
    subwayNorthHall,
    metroPlatform,
    subwaySources,
    linkNames.stairs,
    false,
    { position: { x: 88, z: -46 } },
  ),
  lift('subway-central-1-lift', subwayCentral1, metroPlatform, { x: 88, z: -29 }, subwaySources),
  link(
    'subway-central-2-stairs',
    'stairs',
    subwayCentral2,
    metroPlatform,
    subwaySources,
    linkNames.stairs,
    false,
    { position: { x: 88, z: -3 } },
  ),
  lift('subway-south-lift', subwaySouthHall, metroPlatform, { x: 88, z: 43 }, subwaySources),
];
