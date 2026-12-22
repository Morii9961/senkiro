import { isSkId, type SurchargeType } from '@senkiro/contracts';
import { describe, expect, it } from 'vitest';
import { comparePassTrip } from '../src/passes/index.ts';
import {
  buildTrip,
  type JourneySpec,
  on,
  option,
  type RideSpec,
  ride,
  type Section,
  section,
  statuses,
} from './fixtures/pass-trip.ts';

const DAY = '2026-12-23';
const JRP = 'japan-rail-pass-ordinary-7';
const JRP_GREEN = 'japan-rail-pass-green-7';
const WIDE = 'kansai-wide-area-pass-5';
const ARCH = 'hokuriku-arch-pass-7';
const SANYO = 'sanyo-sanin-area-pass-7';
const LITE = 'kansai-railway-pass-lite-2';
const SUBWAY = 'tokyo-subway-ticket-24h';
const ECO = 'osaka-metro-enjoy-eco-card';
const SEISHUN = 'seishun-18-ticket-5';

const YES = 'covered';
const NO = 'not_covered';
const EXTRA = 'supplement_required';
const OPEN = 'unverified';

type Case = [name: string, pass: string, train: string, over: Section[], expected: string[]];

function check(cases: Case[]) {
  it.each(cases)('%s', (_, pass, train, over, expected) => {
    expect(statuses({ pass, buy: DAY, journeys: [on(DAY, ride(train, over))] })).toEqual(expected);
  });
}

/** Several rides on one day. */
function dayOf(pass: string, ...rides: RideSpec[]): string[] {
  return statuses({ pass, buy: DAY, journeys: [on(DAY, ...rides)] });
}

describe('Japan Rail Pass', () => {
  check([
    ['Hikari on the Tokaido Shinkansen', JRP, 'ひかり', ['海 東海道新幹線 東京 新大阪'], [YES]],
    ['Nozomi needs its own ticket', JRP, 'のぞみ', ['海 東海道新幹線 東京 京都'], [EXTRA]],
    ['Mizuho needs its own ticket', JRP, 'みずほ', ['九 九州新幹線 博多 鹿児島中央'], [EXTRA]],
    ['a Shinkansen of unknown name', JRP, '新幹線', ['海 東海道新幹線 東京 京都'], [OPEN]],
    ['Hayabusa has no extra ticket', JRP, 'はやぶさ', ['東 東北新幹線 東京 新青森'], [YES]],
    [
      'Tokyo Monorail',
      JRP,
      '普通',
      ['東京モノレール 東京モノレール羽田空港線 モノレール浜松町 羽田空港第2ターミナル'],
      [YES],
    ],
    ['Aoimori: Aomori–Hachinohe', JRP, '普通', ['青い森 青い森鉄道線 青森 八戸'], [YES]],
    ['Aoimori: Aomori–Noheji', JRP, '快速', ['青い森 青い森鉄道線 青森 野辺地'], [YES]],
    ['Aoimori: not to Asamushi-Onsen', JRP, '普通', ['青い森 青い森鉄道線 青森 浅虫温泉'], [NO]],
    ['Aoimori: not to Sannohe', JRP, '普通', ['青い森 青い森鉄道線 青森 三戸'], [NO]],
    [
      'IR Ishikawa by limited express',
      JRP,
      '特急能登かがり火',
      ['IR IRいしかわ鉄道線 金沢 津幡'],
      [YES],
    ],
    ['IR Ishikawa: only the whole section', JRP, '普通', ['IR IRいしかわ鉄道線 金沢 森本'], [NO]],
    ['Ainokaze: Toyama–Takaoka', JRP, '普通', ['あいの風 あいの風とやま鉄道線 富山 高岡'], [YES]],
    ['Ainokaze: not to Isurugi', JRP, '普通', ['あいの風 あいの風とやま鉄道線 富山 石動'], [NO]],
    [
      'Hapi-Line: Fukui–Echizen-Hanando',
      JRP,
      '普通',
      ['ハピライン ハピラインふくい線 福井 越前花堂'],
      [YES],
    ],
    ['Hapi-Line: not to Tsuruga', JRP, '普通', ['ハピライン ハピラインふくい線 福井 敦賀'], [NO]],
    [
      'Kinosaki by way of Kyoto Tango Railway',
      JRP,
      '特急はしだて',
      ['西 山陰線 京都 福知山', 'WILLER 宮福線 福知山 宮津'],
      [YES, NO],
    ],
    [
      'Super Hakuto by way of Chizu Express',
      JRP,
      '特急スーパーはくと',
      ['西 山陽線 姫路 上郡', '智頭 智頭線 上郡 智頭', '西 因美線 智頭 鳥取'],
      [YES, NO, YES],
    ],
    ['a private railway', JRP, '特急', ['阪急 京都線 十三 京都河原町'], [NO]],
  ]);

  it('joins two rides over Aoimori Railway at a listed station only', () => {
    const over = (a: string, b: string): Section => `青い森 青い森鉄道線 ${a} ${b}`;
    expect(
      dayOf(JRP, ride('普通', over('青森', '野辺地')), ride('普通', over('野辺地', '八戸'))),
    ).toEqual([YES, YES]);
    // Changing trains at 浅虫温泉 within one journey is still a ride from Aomori to Hachinohe.
    expect(
      dayOf(JRP, ride('普通', over('青森', '浅虫温泉')), ride('普通', over('浅虫温泉', '八戸'))),
    ).toEqual([YES, YES]);
    expect(
      statuses({
        pass: JRP,
        journeys: [
          on(DAY, ride('普通', over('青森', '浅虫温泉'))),
          on(DAY, ride('普通', over('浅虫温泉', '八戸'))),
        ],
      }),
    ).toEqual([NO, NO]);
  });

  it('prices the ticket for Nozomi by its two stops, in either direction', () => {
    const need = (over: Section[], train = 'のぞみ') => {
      const { cost, sections } = option({ pass: JRP, journeys: [on(DAY, ride(train, over))] });
      return cost.items.find(({ itemId }) => itemId === sections[0]?.costItemIds[0])?.amountYen;
    };
    expect(need(['海 東海道新幹線 東京 京都'])).toBe(4960);
    expect(need(['海 東海道新幹線 京都 東京'])).toBe(4960);
    expect(need(['海 東海道新幹線 東京 新大阪', '西 山陽新幹線 新大阪 広島'])).toBe(6500);
    expect(need(['九 九州新幹線 博多 鹿児島中央'], 'みずほ')).toBe(5150);
    // のぞみ does not stop at 三島, so no such ticket exists.
    expect(need(['海 東海道新幹線 東京 三島'])).toBeNull();
  });

  it('asks for the Green charge and the express charge with an ordinary pass', () => {
    const journeys = [
      on(DAY, {
        train: 'ひかり',
        over: ['海 東海道新幹線 東京 新大阪'],
        fare: 8910,
        charges: { limited_express_reserved: 4960, green_car: 5400 },
      }),
    ];
    const ordinary = option({ pass: JRP, journeys, channel: 'official_online' });
    expect(ordinary.sections[0]?.status).toBe(EXTRA);
    expect(ordinary.cost.totalAmountYen).toBe(50000 + 4960 + 5400);
    expect(ordinary.eligibility.requiredSupplements).toEqual([
      'limited_express_reserved',
      'green_car',
    ]);
    const green = option({ pass: JRP_GREEN, journeys, channel: 'official_online' });
    expect(green.sections[0]?.status).toBe(YES);
    expect(green.cost.totalAmountYen).toBe(70000);
  });

  it('does not sell the Nozomi ticket for a Green Car with an ordinary pass', () => {
    const journeys: JourneySpec[] = [
      on(DAY, {
        train: 'のぞみ',
        over: ['海 東海道新幹線 東京 新大阪'],
        charges: { limited_express_reserved: 5810, green_car: 5400 },
      }),
    ];
    expect(statuses({ pass: JRP, journeys })).toEqual([NO]);
    expect(statuses({ pass: JRP_GREEN, journeys })).toEqual([EXTRA]);
  });

  it('needs an extra ticket of unknown price for liners and sleepers', () => {
    const { sections, cost } = option({
      pass: JRP,
      channel: 'official_online',
      journeys: [on(DAY, ride('特急サンライズ瀬戸', '四 予讃線 高松 坂出'))],
    });
    expect(sections[0]?.status).toBe(EXTRA);
    expect(cost.totalAmountYen).toBeNull();
  });
});

describe('Kansai WIDE Area Pass', () => {
  check([
    ['Shin-Osaka–Okayama by Nozomi', WIDE, 'のぞみ', ['西 山陽新幹線 新大阪 岡山'], [YES]],
    [
      'Super Hakuto with Chizu Express',
      WIDE,
      '特急スーパーはくと',
      ['西 山陽線 神戸 上郡', '智頭 智頭線 上郡 智頭', '西 因美線 智頭 鳥取'],
      [YES, YES, YES],
    ],
    ['Kyoto Tango Railway', WIDE, '特急はしだて', ['WILLER 宮福線 福知山 宮津'], [YES]],
    ['Wakayama Electric Railway', WIDE, '普通', ['和歌山電鐵 貴志川線 和歌山 貴志'], [YES]],
    [
      'Marine Liner to Takamatsu',
      WIDE,
      '快速マリンライナー',
      [
        '西 宇野線 岡山 茶屋町',
        '西 本四備讃線 茶屋町 児島',
        '四 本四備讃線 児島 宇多津',
        '四 予讃線 宇多津 高松',
      ],
      [YES, YES, YES, YES],
    ],
    ['Kuroshio to Shingu', WIDE, '特急くろしお', ['西 紀勢線 和歌山 新宮'], [YES]],
    ['beyond Shingu', WIDE, '特急南紀', ['海 紀勢線 新宮 熊野市'], [NO]],
    ['west of Okayama by Shinkansen', WIDE, 'のぞみ', ['西 山陽新幹線 岡山 広島'], [NO]],
    ['Tokaido Shinkansen', WIDE, 'のぞみ', ['海 東海道新幹線 京都 名古屋'], [NO]],
    ['Okayama–Kurashiki, local', WIDE, '普通', ['西 山陽線 岡山 倉敷'], [YES]],
    ['beyond Kurashiki', WIDE, '普通', ['西 山陽線 倉敷 福山'], [NO]],
    ['beyond Tsuruga', WIDE, 'つるぎ', ['西 北陸新幹線 敦賀 福井'], [NO]],
    ['Kurayoshi–Yura', WIDE, '普通', ['西 山陰線 倉吉 由良'], [YES]],
    ['beyond Yura', WIDE, '特急スーパーまつかぜ', ['西 山陰線 由良 米子'], [NO]],
    ['Tsuge–Kameyama is not settled', WIDE, '普通', ['西 関西線 柘植 亀山'], [OPEN]],
    ['Kurashiki–Soja is not settled', WIDE, '普通', ['西 伯備線 倉敷 総社'], [OPEN]],
    [
      'a section across the edge has to be split',
      WIDE,
      'のぞみ',
      ['西 山陽新幹線 相生 広島'],
      [OPEN],
    ],
    ['Sunrise is not covered', WIDE, '特急サンライズ出雲', ['西 山陽線 姫路 岡山'], [NO]],
    ['Midosuji Line', WIDE, '普通', ['大阪市高速 御堂筋線 梅田 難波'], [NO]],
  ]);

  it('covers the fare of a Green Car, not its charges', () => {
    const { sections, cost } = option({
      pass: WIDE,
      journeys: [
        on(DAY, {
          train: '特急くろしお',
          over: ['西 紀勢線 和歌山 白浜'],
          fare: 1980,
          charges: { green_car: 4000 },
        }),
      ],
    });
    expect(sections[0]?.status).toBe(EXTRA);
    expect(cost.totalAmountYen).toBe(12000 + 4000);
  });
});

describe('Hokuriku Arch Pass', () => {
  check([
    [
      'Osaka–Tsuruga',
      ARCH,
      '特急サンダーバード',
      ['西 東海道線 大阪 京都', '西 湖西線 山科 近江塩津', '西 北陸線 近江塩津 敦賀'],
      [OPEN, OPEN, OPEN],
    ],
    [
      'Tsuruga–Tokyo',
      ARCH,
      'かがやき',
      [
        '西 北陸新幹線 敦賀 上越妙高',
        '東 北陸新幹線 上越妙高 高崎',
        '東 上越新幹線 高崎 大宮',
        '東 東北新幹線 大宮 東京',
      ],
      [YES, YES, YES, YES],
    ],
    ['Kanazawa–Tsubata', ARCH, '普通', ['IR IRいしかわ鉄道線 金沢 津幡'], [YES]],
    ['Toyama–Isurugi', ARCH, '普通', ['あいの風 あいの風とやま鉄道線 富山 石動'], [NO]],
    ['Tokaido Shinkansen', ARCH, 'ひかり', ['海 東海道新幹線 東京 名古屋'], [NO]],
    ['Sanyo Shinkansen', ARCH, 'さくら', ['西 山陽新幹線 新大阪 岡山'], [NO]],
    ['Joetsu Shinkansen beyond Takasaki', ARCH, 'とき', ['東 上越新幹線 高崎 新潟'], [NO]],
    ['Tohoku Shinkansen beyond Omiya', ARCH, 'やまびこ', ['東 東北新幹線 大宮 仙台'], [NO]],
    [
      'Hayabusa to Omiya needs an express ticket',
      ARCH,
      'はやぶさ',
      ['東 東北新幹線 東京 大宮'],
      [EXTRA],
    ],
    [
      'Narita Express',
      ARCH,
      '特急成田エクスプレス',
      ['東 総武線 千葉 佐倉', '東 成田線 佐倉 成田空港'],
      [YES, YES],
    ],
    ['Matsumoto', ARCH, '特急しなの', ['東 篠ノ井線 塩尻 松本'], [YES]],
    ['Sunrise is not mentioned', ARCH, '特急サンライズ出雲', ['東 東海道線 東京 横浜'], [OPEN]],
    ['Tatsuno branch is not settled', ARCH, '普通', ['東 中央線 岡谷 辰野'], [OPEN]],
    ['Obama Line', ARCH, '普通', ['西 小浜線 敦賀 小浜'], [YES]],
    ['Keikyu is not listed', ARCH, '快特', ['京浜急行 本線 品川 横浜'], [NO]],
  ]);
});

describe('Sanyo-San’in Area Pass', () => {
  check([
    ['Shin-Osaka–Hakata by Nozomi', SANYO, 'のぞみ', ['西 山陽新幹線 新大阪 博多'], [YES]],
    ['Chizu Express', SANYO, '特急スーパーはくと', ['智頭 智頭線 上郡 智頭'], [YES]],
    ['Kyushu Shinkansen', SANYO, 'さくら', ['九 九州新幹線 博多 熊本'], [NO]],
    ['Tokaido Shinkansen', SANYO, 'のぞみ', ['海 東海道新幹線 新大阪 東京'], [NO]],
    ['Yakumo', SANYO, '特急やくも', ['西 伯備線 倉敷 新見', '西 山陰線 米子 出雲市'], [OPEN, OPEN]],
    ['Wakayama Electric Railway', SANYO, '普通', ['和歌山電鐵 貴志川線 和歌山 貴志'], [NO]],
    ['south of Wakayama', SANYO, '特急くろしお', ['西 紀勢線 和歌山 白浜'], [NO]],
    ['Hakata–Minami Line is not settled', SANYO, 'こだま', ['西 博多南線 博多 博多南'], [OPEN]],
    ['Sunrise is not settled', SANYO, '特急サンライズ出雲', ['西 山陽線 姫路 岡山'], [OPEN]],
  ]);
});

describe('KANSAI RAILWAY PASS LITE', () => {
  check([
    ['Hankyu to Kobe', LITE, '特急', ['阪急 神戸線 大阪梅田 神戸三宮'], [YES]],
    ['Osaka Metro to Yumeshima', LITE, '普通', ['大阪市高速 中央線 本町 夢洲'], [YES]],
    ['Kita-Osaka Kyuko', LITE, '普通', ['北大阪急行 南北線 江坂 千里中央'], [YES]],
    ['JR', LITE, '新快速', ['西 東海道線 大阪 京都'], [NO]],
    ['Kyoto City Subway', LITE, '普通', ['京都市 烏丸線 京都 四条'], [NO]],
    ['Keihan Keishin Line', LITE, '普通', ['京阪 京津線 御陵 びわ湖浜大津'], [NO]],
    ['Randen', LITE, '普通', ['京福 嵐山本線 四条大宮 嵐山'], [NO]],
    ['Kintetsu to Aoyamacho', LITE, '急行', ['近畿日本 大阪線 大阪上本町 青山町'], [YES]],
    ['Kintetsu beyond Aoyamacho', LITE, '急行', ['近畿日本 大阪線 伊賀上津 伊勢中川'], [NO]],
    [
      'Kintetsu limited express costs extra',
      LITE,
      '特急ひのとり',
      ['近畿日本 奈良線 布施 近鉄奈良'],
      [EXTRA],
    ],
    ['Nankai Rapi:t costs extra', LITE, '特急ラピート', ['南海 南海本線 難波 泉佐野'], [EXTRA]],
    [
      'Nankai Southern has unreserved cars',
      LITE,
      '特急サザン',
      ['南海 南海本線 難波 和歌山市'],
      [YES],
    ],
  ]);
});

describe('subway passes', () => {
  check([
    ['Tokyo Metro and Toei', SUBWAY, '普通', ['東京地下鉄 銀座線 浅草 青山一丁目'], [YES]],
    ['Oedo Line', SUBWAY, '普通', ['東京都 大江戸線 青山一丁目 六本木'], [YES]],
    ['Yamanote Line', SUBWAY, '普通', ['東 山手線 新宿 渋谷'], [NO]],
    [
      'Nippori-Toneri Liner',
      SUBWAY,
      '普通',
      ['東京都 日暮里・舎人ライナー 日暮里 見沼代親水公園'],
      [NO],
    ],
    ['Toden', SUBWAY, '普通', ['東京都 荒川線 三ノ輪橋 早稲田'], [NO]],
    ['Umeda–Namba', ECO, '普通', ['大阪市高速 御堂筋線 梅田 難波'], [YES]],
    ['Hankyu', ECO, '準急', ['阪急 千里線 天神橋筋六丁目 淡路'], [NO]],
    ['to Cosmosquare', ECO, '普通', ['大阪市高速 中央線 本町 コスモスクエア'], [YES]],
    ['Cosmosquare–Yumeshima', ECO, '普通', ['大阪市高速 中央線 コスモスクエア 夢洲'], [NO]],
    [
      'Kita-Osaka Kyuko on a through train',
      ECO,
      '普通',
      ['大阪市高速 御堂筋線 梅田 江坂', '北大阪急行 南北線 江坂 千里中央'],
      [YES, NO],
    ],
  ]);
});

describe('Seishun 18 Ticket', () => {
  check([
    ['Tokyo–Atami, local', SEISHUN, '普通', ['東 東海道線 東京 熱海'], [YES]],
    ['Tokyo–Atami, Shinkansen', SEISHUN, 'こだま', ['海 東海道新幹線 東京 熱海'], [NO]],
    ['special rapid', SEISHUN, '新快速', ['西 東海道線 京都 大阪'], [YES]],
    ['limited express', SEISHUN, '特急踊り子', ['東 東海道線 東京 熱海'], [NO]],
    ['unknown train', SEISHUN, '観光列車', ['東 東海道線 東京 熱海'], [OPEN]],
    [
      'limited express Shintoku–Shin-Yubari',
      SEISHUN,
      '特急おおぞら',
      ['北 石勝線 新夕張 新得'],
      [YES],
    ],
    [
      'limited express beyond Shintoku',
      SEISHUN,
      '特急おおぞら',
      ['北 石勝線 新夕張 新得', '北 根室線 新得 帯広'],
      [NO, NO],
    ],
    ['limited express Aomori–Shin-Aomori', SEISHUN, '特急つがる', ['東 奥羽線 新青森 青森'], [YES]],
    ['limited express Haiki–Sasebo', SEISHUN, '特急みどり', ['九 佐世保線 早岐 佐世保'], [YES]],
    ['another railway', SEISHUN, '普通', ['京都市 烏丸線 京都 四条'], [NO]],
  ]);

  const HIROSAKI = ride('普通', '東 奥羽線 弘前 青森');
  const AOIMORI = ride('普通', '青い森 青い森鉄道線 青森 八戸');
  const HACHINOHE = ride('普通', '東 八戸線 八戸 久慈');

  it('covers Aoimori Railway when passing through between listed JR lines', () => {
    expect(dayOf(SEISHUN, HIROSAKI, AOIMORI, HACHINOHE)).toEqual([YES, YES, YES]);
  });

  it('does not cover it when the ride ends there, or on another day', () => {
    expect(dayOf(SEISHUN, HIROSAKI, AOIMORI)).toEqual([YES, NO]);
    expect(dayOf(SEISHUN, AOIMORI, HACHINOHE)).toEqual([NO, YES]);
    expect(
      statuses({
        pass: SEISHUN,
        buy: DAY,
        journeys: [on(DAY, HIROSAKI), on('2026-12-24', AOIMORI, HACHINOHE)],
      }),
    ).toEqual([YES, NO, YES]);
    expect(dayOf(SEISHUN, HIROSAKI, ride('普通', '青い森 青い森鉄道線 青森 浅虫温泉'))).toEqual([
      YES,
      NO,
    ]);
  });

  it('covers Toyama only between the listed lines', () => {
    const toyama = ride('普通', '西 高山線 猪谷 富山');
    const ainokaze = ride('普通', 'あいの風 あいの風とやま鉄道線 富山 高岡');
    expect(dayOf(SEISHUN, toyama, ainokaze, ride('普通', '西 氷見線 高岡 氷見'))).toEqual([
      YES,
      YES,
      YES,
    ]);
    expect(
      dayOf(
        SEISHUN,
        toyama,
        ride('普通', [
          'あいの風 あいの風とやま鉄道線 富山 倶利伽羅',
          'IR IRいしかわ鉄道線 倶利伽羅 津幡',
        ]),
        ride('普通', '西 七尾線 津幡 七尾'),
      ),
    ).toEqual([YES, YES, YES, YES]);
    // 金沢–富山 is no way through between JR lines of the list.
    expect(
      dayOf(
        SEISHUN,
        ride('普通', [
          'IR IRいしかわ鉄道線 金沢 倶利伽羅',
          'あいの風 あいの風とやま鉄道線 倶利伽羅 富山',
        ]),
      ),
    ).toEqual([NO, NO]);
  });

  it('covers Tsuruga–Echizen-Hanando only towards the Etsumi-Hoku Line', () => {
    const obama = ride('普通', '西 小浜線 小浜 敦賀');
    const over = (to: string) => ride('普通', `ハピライン ハピラインふくい線 敦賀 ${to}`);
    expect(
      dayOf(SEISHUN, obama, over('越前花堂'), ride('普通', '西 越美北線 越前花堂 越前大野')),
    ).toEqual([YES, YES, YES]);
    expect(dayOf(SEISHUN, obama, over('福井'))).toEqual([YES, NO]);
  });

  it('adds the option ticket once for one crossing to Hokkaido', () => {
    const shinkansen = ride('はやぶさ', '北 北海道新幹線 新青森 木古内');
    const isaribi = ride('普通', '道南 道南いさりび鉄道線 木古内 五稜郭');
    const total = (...rides: RideSpec[]) =>
      option({ pass: SEISHUN, buy: DAY, journeys: [on(DAY, ...rides)] }).cost;
    expect(dayOf(SEISHUN, shinkansen, isaribi)).toEqual([EXTRA, EXTRA]);
    expect(total(shinkansen, isaribi).totalAmountYen).toBe(12050 + 4650);
    expect(total(shinkansen).totalAmountYen).toBe(12050 + 4650);
    // The Isaribi part alone, or a ride beyond 木古内, is not in the option ticket.
    expect(dayOf(SEISHUN, isaribi)).toEqual([NO]);
    expect(dayOf(SEISHUN, ride('はやぶさ', '北 北海道新幹線 新青森 新函館北斗'))).toEqual([NO]);
  });

  it('allows only unreserved seats of limited express trains on the listed sections', () => {
    const tsugaru = (charge: SurchargeType): JourneySpec =>
      on(DAY, { train: '特急つがる', over: ['東 奥羽線 新青森 青森'], charges: { [charge]: 760 } });
    const status = (charge: SurchargeType) =>
      statuses({ pass: SEISHUN, buy: DAY, journeys: [tsugaru(charge)] });
    expect(status('limited_express_non_reserved')).toEqual([YES]);
    expect(status('limited_express_reserved')).toEqual([OPEN]);
  });

  it('charges for a Green Car but refuses the one of Marine Liner', () => {
    const green = (train: string, section: Section, amount: number): JourneySpec =>
      on(DAY, { train, over: [section], fare: 1980, charges: { green_car: amount } });
    const local = option({
      pass: SEISHUN,
      buy: DAY,
      journeys: [green('普通', '東 東海道線 東京 熱海', 1260)],
    });
    expect(local.sections[0]?.status).toBe(EXTRA);
    expect(local.cost.totalAmountYen).toBe(12050 + 1260);
    expect(
      statuses({
        pass: SEISHUN,
        buy: DAY,
        journeys: [green('快速マリンライナー', '西 宇野線 岡山 茶屋町', 1000)],
      }),
    ).toEqual([NO]);
  });
});

describe('ride data', () => {
  it('names a section of the national catalogue with a valid ID', () => {
    expect(isSkId(section('東 山手線 新宿 渋谷').id, 'segment')).toBe(true);
  });

  it('does not judge a ride without sections', () => {
    const [request, context] = buildTrip({
      pass: JRP,
      channel: 'official_online',
      journeys: [on(DAY, ride('普通', '東 山手線 新宿 渋谷', 170))],
    });
    const [first] = request.journeys[0]?.itinerary.rides ?? [];
    if (first === undefined) {
      throw new Error('no ride');
    }
    first.segmentIds = [];
    const [result] = comparePassTrip(request, context).options;
    expect(result?.sections.map(({ status }) => status)).toEqual([OPEN]);
    expect(result?.cost.totalAmountYen).toBeNull();
    expect(result?.savingYen).toBeNull();
  });

  it('does not judge a section that the network data lack', () => {
    const [request, context] = buildTrip({
      pass: JRP,
      journeys: [on(DAY, ride('普通', '東 山手線 新宿 渋谷', 170))],
    });
    const [result] = comparePassTrip(request, { ...context, getSegment: () => undefined }).options;
    expect(result?.sections.map(({ status }) => status)).toEqual([OPEN]);
  });
  it('does not judge a ride whose sections do not join up', () => {
    expect(
      statuses({
        pass: JRP,
        journeys: [on(DAY, ride('普通', ['東 山手線 新宿 渋谷', '東 山手線 品川 五反田']))],
      }),
    ).toEqual([OPEN, OPEN]);
  });
});
