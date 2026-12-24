import { type NameSignFields, type NeighbourFields, stationCode } from '../src/boards/index.ts';

/** `kanji|reading|Latin|code` */
const place = (text: string): NeighbourFields => {
  const [ja = '', reading = '', en = '', code = ''] = text.split('|');
  return {
    name: { ja, en },
    ...(reading ? { reading } : {}),
    ...(code ? { code: stationCode(code) } : {}),
    nameCapitals: en.toUpperCase(),
  };
};

const at = (
  here: string,
  left: string,
  right: string,
  towards: 'left' | 'right',
  lineColorHex: string,
  more: Partial<NameSignFields> = {},
): NameSignFields => ({
  ...place(here),
  ...(left ? { left: place(left) } : {}),
  ...(right ? { right: place(right) } : {}),
  towards,
  lineColorHex,
  line: { ja: '', en: '' },
  ...more,
});

/** The stations in the photographs the signs were measured on, for a direct comparison. */
export const NAME_SIGNS: Readonly<Record<string, NameSignFields>> = {
  'jr-west-white': at(
    '大阪|おおさか|Ōsaka',
    '天満|てんま|Temma',
    '福島|ふくしま|Fukushima',
    'left',
    '#e8203a',
    { zone: '阪' },
  ),
  'jr-west-black': at(
    '京橋|きょうばし|Kyōbashi',
    '大阪城公園|おおさかじょうこうえん|Ōsakajōkōen',
    '桜ノ宮|さくらのみや|Sakuranomiya',
    'right',
    '#e8203a',
    { zone: '阪' },
  ),
  'osaka-metro': at(
    '西中島南方|にしなかじまみなみがた|Nishinakajima-Minamigata|M14',
    '中津|なかつ|Nakatsu|M15',
    '新大阪|しんおおさか|Shin-Osaka|M13',
    'right',
    '#e5171f',
    { lineCode: 'M', line: { ja: '御堂筋線', en: 'Midosuji Line' } },
  ),
  'kyoto-subway-dark': at(
    '四条|しじょう|Shijo|K09',
    '五条||Gojo|K10',
    '烏丸御池||Karasuma Oike|K08',
    'right',
    '#2e7d4a',
  ),
  'kyoto-subway-light': at(
    '烏丸御池|からすまおいけ|Karasuma Oike|T13',
    '京都市役所前||Kyoto Shiyakusho-mae|T12',
    '二条城前||Nijojo-mae|T14',
    'right',
    '#ff5a1c',
  ),
  'nagoya-subway': at(
    '栄|さかえ|Sakae|M05',
    '久屋大通|ひさやおおどおり|Hisaya-odori|M06',
    '矢場町|やばちょう|Yaba-cho|M04',
    'right',
    '#b48ae0',
  ),
  hankyu: at(
    '烏丸|からすま|Karasuma|HK85',
    '京都河原町|きょうと かわらまち|Kyoto-kawaramachi|HK86',
    '大宮|おおみや|Omiya|HK84',
    'right',
    '#1b8f5a',
  ),
  kintetsu: at(
    '永和|かわち えいわ|Kawachi-Eiwa|A07',
    '河内小阪||Kawachi-Kosaka|A08',
    '布施||Fuse|A06',
    'right',
    '#e3175f',
    { namePrefix: '河内' },
  ),
  meitetsu: at(
    '犬山遊園|いぬやまゆうえん|Inuyamayūen|IY16',
    '新鵜沼||Shin Unuma|IY17',
    '犬山||Inuyama|IY15',
    'right',
    '#15803f',
    { nameZh: '犬山游园', nameKo: '이누야마유엔' },
  ),
  keihan: at(
    '天満橋|てんまばし|Temmabashi|KH03',
    '京橋||Kyobashi|KH04',
    '北浜||Kitahama|KH02',
    'right',
    '#1a16b0',
  ),
  'jr-central': at(
    '島田|しまだ|Shimada|CA24',
    '金谷|かなや|Kanaya',
    '六合|ろくごう|Rokugō',
    'right',
    '#f08030',
    { town: '静岡県島田市' },
  ),
  'jr-hokkaido': at(
    '千歳|ちとせ|Chitose|H13',
    '南千歳|みなみちとせ|Minami-Chitose',
    '長都|おさつ|Osatsu',
    'right',
    '#68c043',
  ),
  'tokyo-metro': at(
    '北参道|きたさんどう|Kita-sando|F14',
    '明治神宮前|めいじじんぐうまえ|Meiji-jingumae|F15',
    '新宿三丁目|しんじゅくさんちょうめ|Shinjuku-sanchome|F13',
    'right',
    '#4a2c33',
  ),
  nankai: at(
    '堺東|さかいひがし|Sakaihigashi|NK56',
    '三国ケ丘||Mikunigaoka|NK57',
    '浅香山||Asakayama|NK55',
    'right',
    '#5cc27a',
  ),
  'sapporo-subway': at(
    '豊水すすきの||Hōsui Susukino|H09',
    '学園前||Gakuen mae|H10',
    '大通||Ōdōri|H08',
    'right',
    '#32aee6',
  ),
  minatomirai: at(
    '横浜|よこはま|Yokohama|MM01',
    '新高島||Shin-takashima|MM02',
    '反町||Tammachi|TY20',
    'left',
    '#1d50b4',
    { code2: stationCode('TY21'), lineColor2Hex: '#d8203a', nameZh: '横滨', nameKo: '요코하마' },
  ),
};
