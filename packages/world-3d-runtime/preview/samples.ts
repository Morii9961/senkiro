import type { BoardFields, TrainFields } from '../src/boards/fields.ts';
import { jrWestIslandBoard, jrWestLoopBoard } from '../src/boards/jr-west.ts';
import type { BoardLayout } from '../src/boards/layout.ts';

// Trains and times here are made up for the preview. Station and line names are real.

export interface Sample {
  readonly layout: BoardLayout;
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

export const BOARDS: readonly Sample[] = [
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
];
