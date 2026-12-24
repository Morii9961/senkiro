import { names, platformNames, track } from '../hub-kit/hub-builder.ts';
import {
  accessGuide,
  doors,
  metroAccess,
  metroMap,
  sector,
  service,
  wikipedia,
  paid as zoneOf,
} from './sources.ts';
import { hikarieStreet } from './streets.ts';
import { concourse3f } from './upper.ts';

/** Ginza Line: the only gates that Tokyo Metro runs here. The platform is on 3F, above the street. */
export const ginza = sector([metroMap.id, metroAccess.id, accessGuide.id, wikipedia.id]);
const { area, bank, gate, lift, walk } = ginza;
const paid = zoneOf('tokyo-metro');

const services = [service('tokyo-metro-ginza', names('浅草方面', 'Toward Asakusa', '往浅草'))];
const platformDoors = doors('installed', '2020-06', [accessGuide.id]);

export const ginzaPlatform = area(
  'tokyo-metro-ginza-platform-1-2',
  '3F',
  paid,
  'platform',
  platformNames(names('銀座線', 'Ginza Line', '银座线'), ['1', '2']),
  [14, 20, 74, 28],
  {
    tracks: [track('1', 'z+', services, platformDoors), track('2', 'z-', services, platformDoors)],
    note: 'Every train starts here. Only track 1 ends at a buffer; track 2 runs on to the sidings, so the platform is not drawn as a terminal face.',
  },
);

const gateHall = (slug: string, floor: '1F' | '2F' | '3F', label: ReturnType<typeof names>) =>
  area(
    `tokyo-metro-${slug}-hall`,
    floor,
    paid,
    'concourse',
    label,
    floor === '3F' ? [10, 20, 14, 28] : [60, 18, 72, 30],
  );
const scrambleHall = gateHall(
  'scramble-square',
  '3F',
  names(
    '銀座線 スクランブルスクエア方面改札内',
    'Ginza Line, inside the Scramble Square Gate',
    '银座线 Scramble Square 方向检票口内',
  ),
);
const hikarieHall = gateHall(
  'hikarie',
  '2F',
  names(
    '銀座線 ヒカリエ方面改札内',
    'Ginza Line, inside the Hikarie Gate',
    '银座线 Hikarie 方向检票口内',
  ),
);
const meijiHall = gateHall(
  'meiji-dori',
  '1F',
  names(
    '銀座線 明治通り方面改札内',
    'Ginza Line, inside the Meiji-dori Gate',
    '银座线 明治通方向检票口内',
  ),
);
walk('tokyo-metro-platform-scramble-square', ginzaPlatform, scrambleHall);

gate(
  'tokyo-metro-scramble-square-gate',
  concourse3f,
  scrambleHall,
  names(
    '銀座線 スクランブルスクエア方面改札',
    'Ginza Line gate for Scramble Square',
    '银座线 Scramble Square 方向检票口',
  ),
  [10, 24],
  true,
  {
    note: 'Tokyo Metro lists the public lift outside this gate among its barrier-free equipment.',
  },
);
/** The shop floor behind this gate has no plan of its own, so no exit is marked there. */
const hikarieLobby = area(
  'tokyo-metro-hikarie-lobby',
  '2F',
  'unpaid',
  'passage',
  names(
    '銀座線 ヒカリエ方面改札外',
    'Outside the Ginza Line gate for Hikarie',
    '银座线 Hikarie 方向检票口外',
  ),
  [60, 30, 72, 38],
  {
    note: 'Leads into 2F of Shibuya Hikarie. The model stops here: no station plan draws the way on.',
  },
);
gate(
  'tokyo-metro-hikarie-gate',
  hikarieLobby,
  hikarieHall,
  names('銀座線 ヒカリエ方面改札', 'Ginza Line gate for Hikarie', '银座线 Hikarie 方向检票口'),
  [66, 30],
  null,
);
gate(
  'tokyo-metro-meiji-dori-gate',
  hikarieStreet,
  meijiHall,
  names('銀座線 明治通り方面改札', 'Ginza Line gate for Meiji-dori', '银座线 明治通方向检票口'),
  [66, 30],
  true,
);

bank(
  'tokyo-metro-platform-2f',
  hikarieHall,
  ginzaPlatform,
  names('銀座線ホーム〜2階', 'Ginza Line platform–2F', '银座线站台至 2 层'),
  [62, 21],
  [57, 22],
  ['stairs'],
);
bank(
  'tokyo-metro-2f-1f',
  meijiHall,
  hikarieHall,
  names('銀座線 2階〜1階', 'Ginza Line 2F–1F', '银座线 2 层至 1 层'),
  [62, 20],
  [66, 20],
  ['stairs'],
);
bank(
  'tokyo-metro-platform-1f',
  meijiHall,
  ginzaPlatform,
  names('銀座線ホーム〜1階', 'Ginza Line platform–1F', '银座线站台至 1 层'),
  [62, 26],
  [56, 26],
  [{ kind: 'escalator', note: 'Tokyo Metro lists escalators in both directions.' }],
);
const car = [70, 24] as const;
lift('tokyo-metro-lift', names('銀座線 エレベーター', 'Ginza Line lift', '银座线 电梯'), [
  [meijiHall, '1F', car],
  [hikarieHall, '2F', car],
  [ginzaPlatform, '3F', car],
]);
