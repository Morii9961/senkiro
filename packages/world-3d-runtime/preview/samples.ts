import type { BoardFields, TrainFields } from '../src/boards/fields.ts';
import { BOARD_LAYOUTS, jrEastBoard, jrEastBoardFields } from '../src/boards/index.ts';
import { jrWestIslandBoard, jrWestLoopBoard } from '../src/boards/jr-west.ts';
import type { BoardLayout } from '../src/boards/layout.ts';
import { stationCode } from '../src/boards/name-sign-fields.ts';
import { osakaMetroBoard } from '../src/boards/osaka-metro.ts';

// Trains and times here are made up for the preview. Station and line names are real.

export interface Sample {
  readonly layout: BoardLayout;
  readonly note?: string;
  readonly fields: Omit<BoardFields, 'phase'>;
}

const GREEN = '#4dff1e';
const AMBER = '#ff9a2e';
const RED = '#ff2436';

const local = { type: { ja: '普通', en: 'Local' }, typeColour: GREEN };
const loopTrain = (
  hour: string,
  minute: string,
  more: Partial<TrainFields> & Pick<TrainFields, 'destination'>,
): TrainFields => ({ hour, minute, ...local, mark: '○', from: '1', to: '8', ...more });

const tennoji = { ja: '天王寺', en: 'Tennōji' };
const viaKyobashi = {
  destination: { ja: '京橋・鶴橋', en: 'For Kyōbashi\n・Tsuruhashi' },
  destinationWord: '方面',
};

const kyoto = (
  hour: string,
  minute: string,
  more: Partial<TrainFields> & Pick<TrainFields, 'destination'>,
): TrainFields => ({ hour, minute, ...local, mark: '⬆', from: '1', to: '12', ...more });

const midosuji: Sample['fields'] = {
  track: '1',
  header: {
    lineCode: 'M',
    lineColorHex: '#e5171f',
    line: { ja: '御堂筋線', en: 'Midosuji Line' },
    direction: { ja: 'なかもず', en: 'Nakamozu' },
  },
  rows: [
    {
      hour: '14',
      minute: '27',
      ...local,
      destination: { ja: 'なかもず', en: 'Nakamozu' },
      destinationReading: 'なかもず',
      destinationCode: stationCode('M30'),
    },
    {
      hour: '14',
      minute: '31',
      ...local,
      destination: { ja: '天王寺', en: 'Tennoji' },
      destinationReading: 'てんのうじ',
      destinationCode: stationCode('M23'),
    },
  ],
};

const layout = (id: string): BoardLayout => {
  const found = BOARD_LAYOUTS[id];
  if (!found) {
    throw new Error(`no board ${id}`);
  }
  return found;
};

type Pair = readonly [ja: string, en: string];
const pair = ([ja, en]: Pair) => ({ ja, en });

const header = (lineCode: string, lineColorHex: string, line: Pair, direction: Pair) => ({
  lineCode,
  lineColorHex,
  line: pair(line),
  direction: pair(direction),
});

const train = (
  hour: string,
  minute: string,
  type: Pair,
  destination: Pair,
  more: Partial<TrainFields> = {},
): TrainFields => ({
  hour,
  minute,
  type: pair(type),
  typeColour: GREEN,
  destination: pair(destination),
  ...more,
});

export const BOARDS: readonly Sample[] = [
  {
    layout: jrEastBoard,
    note: '山手線内回り（V3-W4迁入）',
    fields: jrEastBoardFields({
      trackNumber: '14',
      lineCode: 'JY',
      line: { ja: '山手線（内回り）', en: 'Yamanote Line' },
      header: { ja: '原宿・渋谷・品川', en: 'Harajuku, Shibuya & Shinagawa' },
      lineColorHex: '#80c241',
      phase: 'idle',
      rows: [
        {
          time: '12:02',
          line: { ja: '山手線', en: 'Yamanote Line' },
          direction: { ja: '渋谷・品川', en: 'Shibuya & Shinagawa' },
          cars: { ja: '11両', en: '11 cars' },
          doors: { ja: '4ドア', en: '4 doors' },
        },
        {
          time: '12:06',
          line: { ja: '山手線', en: 'Yamanote Line' },
          direction: { ja: '渋谷・品川', en: 'Shibuya & Shinagawa' },
          cars: { ja: '11両', en: '11 cars' },
          doors: { ja: '4ドア', en: '4 doors' },
        },
      ],
    }),
  },
  {
    layout: jrWestLoopBoard,
    note: '番号が左',
    fields: {
      left: '1',
      header: {
        lineCode: 'O',
        lineColorHex: '#dd1f38',
        line: { ja: '大阪環状線（内回り）', en: 'Ōsaka Loop Line' },
        direction: {
          ja: '西九条・新今宮・天王寺・ユニバーサルシティ・奈良・関西空港・和歌山',
          en: 'Nishikujō, Shin-Imamiya, Tennōji, Universal-city, Nara, Kansai-airport, Wakayama',
        },
        through: [
          { letter: 'P', colorHex: '#1b3f9c', inkHex: '#ffffff' },
          { letter: 'Q', colorHex: '#17876d', inkHex: '#ffffff' },
          { letter: 'R', colorHex: '#f39a1e', inkHex: '#101214' },
          { letter: 'S', colorHex: '#1a57b0', inkHex: '#ffffff' },
        ],
      },
      previous: { ja: '天満', en: 'Temma' },
      earlier: { ja: '桜ノ宮', en: 'Sakuranomiya' },
      rows: [
        loopTrain('21', '54', {
          type: { ja: '快速', en: 'Rapid' },
          typeColour: AMBER,
          mark: '△',
          destination: { ja: '東岸和田', en: 'Higashi-\nKishiwada' },
        }),
        loopTrain('22', '02', {
          destination: { ja: '西九条・新今宮', en: 'For Nishikujō\n・Shin-Imamiya' },
          destinationWord: '方面',
        }),
        loopTrain('22', '09', {
          type: { ja: '関空快速', en: 'Airport Rapid' },
          typeColour: AMBER,
          mark: '△',
          destination: { ja: '関西空港', en: 'Kansai-airport' },
        }),
        loopTrain('22', '12', {
          type: { ja: '区間快速', en: 'R.Rapid' },
          typeColour: AMBER,
          mark: '△',
          destination: { ja: '奈良', en: 'Nara' },
        }),
        loopTrain('22', '20', {
          destination: { ja: '西九条・新今宮', en: 'For Nishikujō\n・Shin-Imamiya' },
          destinationWord: '方面',
        }),
      ],
    },
  },
  {
    layout: jrWestLoopBoard,
    fields: {
      right: '2',
      header: {
        lineCode: 'O',
        lineColorHex: '#dd1f38',
        line: { ja: '大阪環状線（外回り）', en: 'Ōsaka Loop Line' },
        direction: { ja: '京橋・鶴橋', en: 'Kyōbashi, Tsuruhashi' },
      },
      previous: { ja: '福島', en: 'Fukushima' },
      earlier: { ja: '野田', en: 'Noda' },
      rows: [
        loopTrain('17', '33', viaKyobashi),
        loopTrain('17', '37', { destination: tennoji }),
        loopTrain('17', '41', { destination: tennoji, mark: '△' }),
        loopTrain('17', '45', { destination: tennoji, mark: '△' }),
        loopTrain('17', '48', viaKyobashi),
      ],
    },
  },
  {
    layout: jrWestIslandBoard,
    fields: {
      left: '3',
      right: '2',
      header: {
        lineCode: 'B',
        lineColorHex: '#3aa9e8',
        line: { ja: '湖西線', en: 'Kosei Line' },
        direction: { ja: '堅田・近江今津', en: 'Katata, Ōmi-Imazu' },
      },
      header2: {
        lineCode: 'A',
        lineColorHex: '#1668e0',
        line: { ja: '琵琶湖線', en: 'Biwako Line' },
        direction: { ja: '大津・草津・米原', en: 'Ōtsu, Kusatsu, Maibara' },
      },
      rows: [
        kyoto('20', '02', {
          type: { ja: '新快速', en: 'Special\nRapid' },
          typeColour: RED,
          mark: '△',
          via: { ja: '米原', en: '' },
          viaWord: '方面',
          destination: { ja: '長浜', en: 'Maibara\nNagahama' },
          delay: { ja: '遅れ約10分', en: '10minutes\nbehind' },
          side: 'right',
        }),
        kyoto('20', '12', {
          from: '3',
          to: '8',
          destination: { ja: '近江舞子', en: 'Omi-Maiko' },
          side: 'left',
        }),
        kyoto('20', '16', {
          from: '3',
          to: '10',
          destination: { ja: '米原', en: 'Maibara' },
          side: 'right',
        }),
        kyoto('20', '27', {
          from: '3',
          to: '10',
          destination: { ja: '近江今津', en: 'Omi-Imazu' },
          side: 'left',
        }),
        kyoto('20', '31', {
          type: { ja: '快速', en: 'Rapid' },
          typeColour: AMBER,
          destination: { ja: '野洲', en: 'Yasu' },
          side: 'right',
        }),
      ],
    },
  },
  {
    layout: osakaMetroBoard,
    fields: {
      ...midosuji,
      here: { ja: '心斎橋', en: 'Shinsaibashi' },
      hereReading: 'しんさいばし',
      hereCode: stationCode('M19'),
      previous: { ja: '本町', en: 'Hommachi' },
      previousReading: 'ほんまち',
      previousCode: stationCode('M18'),
    },
  },
  { layout: osakaMetroBoard, note: '无在线位置', fields: midosuji },
  ...(['left', 'right'] as const).map((side) => ({
    layout: layout(`minatomirai-${side}`),
    fields: {
      track: side === 'left' ? '1' : '2',
      clock: '19:50',
      header: header(
        'MM',
        '#1d50b4',
        ['みなとみらい線', 'Minatomirai Line'],
        side === 'left'
          ? ['元町・中華街', 'Motomachi-Chūkagai']
          : ['横浜 渋谷 池袋', 'Yokohama, Shibuya, Ikebukuro'],
      ),
      rows:
        side === 'left'
          ? [
              train('19', '51', ['急行', 'EXP'], ['元町・中華街', 'Motomachi'], {
                typeGround: '#ff1f3a',
                cars: '10',
              }),
              train('19', '56', ['各停', 'LOCAL'], ['元町・中華街', 'Motomachi'], { cars: '8' }),
            ]
          : [
              train('19', '54', ['各停', 'LOCAL'], ['和光市', 'Wakōshi'], { cars: '8' }),
              train('19', '59', ['急行', 'EXP'], ['和光市', 'Wakōshi'], {
                typeGround: '#ff1f3a',
                cars: '10',
              }),
            ],
    },
  })),
  {
    layout: layout('nagoya-subway'),
    fields: {
      track: '1',
      clock: '22:43',
      header: header(
        'H',
        '#f5c300',
        ['東山線', 'Higashiyama Line'],
        ['栄・藤が丘', 'Sakae・Fujigaoka'],
      ),
      rows: [
        train('22', '50', ['普通', 'Local'], ['藤が丘', 'Fujigaoka']),
        train('22', '59', ['普通', 'Local'], ['藤が丘', 'Fujigaoka']),
      ],
    },
  },
  {
    layout: layout('meitetsu'),
    fields: {
      left: '3',
      clock: '5:47',
      header: header(
        'NH',
        '#d6203a',
        ['名古屋本線', 'Nagoya Line'],
        ['豊橋・河和', 'Toyohashi, Kōwa'],
      ),
      rows: [
        train('5', '47', ['準急', 'Semi Exp.'], ['豊橋', 'Toyohashi'], {
          typeShort: '準',
          typeColour: '#1f7a3c',
          destinationColour: '#4a5fd8',
          name: { ja: '東岡崎から急行', en: '' },
          cars: '8',
        }),
        train('5', '54', ['普通', 'Local'], ['伊奈', 'Ina'], {
          typeShort: '普',
          typeColour: '#15140f',
          destinationColour: '#d8c83a',
          cars: '4',
        }),
        train('5', '58', ['急行', 'Express'], ['河和', 'Kōwa'], {
          typeShort: '急',
          typeColour: '#33409a',
          destinationColour: '#2fae4e',
          name: { ja: '知多半田から普通', en: '' },
          cars: '6',
        }),
      ],
    },
  },
  {
    layout: layout('sapporo-subway'),
    fields: {
      track: '2',
      header: header('T', '#f08300', ['東西線', 'Tozai Line'], ['新さっぽろ', 'Shin Sapporo']),
      rows: [
        train('18', '13', ['普通', 'Local'], ['新さっぽろ', 'Shin Sapporo'], {
          destinationCode: stationCode('T19'),
          destinationColour: '#f08300',
        }),
        train('18', '20', ['普通', 'Local'], ['新さっぽろ', 'Shin Sapporo'], {
          destinationCode: stationCode('T19'),
          destinationColour: '#f08300',
        }),
      ],
    },
  },
  {
    layout: layout('hankyu'),
    fields: {
      track: '3',
      previous: { ja: '烏丸', en: 'Karasuma' },
      header: header('HK', '#1b8f5a', ['京都線', 'Kyoto Line'], ['大阪梅田', 'Osaka-umeda']),
      rows: [
        train('9', '32', ['準特急', 'Rapid\nLimitedExp.'], ['大阪梅田', 'Osaka-umeda'], {
          typeGround: '#e01f3a',
        }),
      ],
    },
  },
  {
    layout: layout('kintetsu'),
    fields: {
      track: '1',
      header: header('B', '#f0a000', ['京都線', 'Kyoto Line'], ['大和西大寺', 'Yamato-Saidaiji']),
      rows: [
        train('9', '15', ['特急', 'Ltd. Exp.'], ['賢島', 'Kashikojima'], {
          typeGround: '#d8321e',
          name: { ja: '伊勢志摩ライナー', en: 'Ise-Shima\nLiner' },
          destinationCode: stationCode('M93'),
          destinationColour: '#2a9fd0',
          cars: '6',
          stops: [
            '丹波橋　大和西大寺　大和八木　名張　伊勢中川　松阪',
            '伊勢市　宇治山田　五十鈴川　鳥羽　志摩磯部　鵜方',
          ],
        }),
      ],
    },
  },
  {
    layout: layout('kyoto-subway'),
    fields: {
      track: '1',
      header: {
        ...header(
          'K',
          '#14a06a',
          ['烏丸線', 'Karasuma Line'],
          ['竹田・新田辺', 'Takeda, Shin-Tanabe'],
        ),
        direction2: { ja: '近鉄奈良', en: 'Kintetsu-Nara' },
        next: stationCode('K13'),
        last: stationCode('K15'),
      },
      here: { ja: '九条', en: 'Kujo' },
      hereCode: stationCode('K12'),
      previous: { ja: '京都', en: 'Kyoto' },
      previousCode: stationCode('K11'),
      earlier: { ja: '五条', en: 'Gojo' },
      earlierCode: stationCode('K10'),
      rows: [
        train('16', '06', ['普通', 'Local'], ['竹田', 'Takeda'], {
          destinationReading: 'たけだ',
          destinationCode: stationCode('K15'),
          destinationColour: '#14b07a',
          destinationInk: '#ffffff',
        }),
        train('16', '14', ['普通', 'Local'], ['新田辺', 'Shin-Tanabe'], {
          typeReading: 'ふつう',
          destinationReading: 'しんたなべ',
          destinationCode: stationCode('B16'),
          destinationColour: '#f7d63a',
          destinationInk: '#26282a',
        }),
      ],
    },
  },
];
