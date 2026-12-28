import type { Locale } from '@senkiro/contracts';
import { type P4FleetCar, p4Fleet } from '@senkiro/rail-3d-assets/p4-fleet';
import { fleetLodPath, p4FleetLod } from '@senkiro/rail-3d-assets/p4-fleet-lod';
import type { InteriorSpot, PackStageCar } from '@senkiro/rolling-stock/pack-stage';

/**
 * How the cars of the modelled trains stand in the real formation, and where one can stand inside.
 * Which trains there are, their sizes and addresses come from the manifests; what is written here
 * is what a manifest does not say. A train of the manifest without an entry here is shown all the
 * same, see `fromManifest`.
 */
export type Text = Readonly<Record<Locale, string>>;

const say = (zh: string, ja: string, en: string): Text => ({ 'zh-CN': zh, ja, en });

interface FleetCar {
  /** Car number on the train. */
  readonly no: number;
  readonly number: string;
  /** Key of the car in the manifest whose model is shown. */
  readonly model: string;
  /** The model belongs to another type of car, not only to another car of the same type. */
  readonly otherType?: true;
  /** What the model shows differently from this car. */
  readonly differs?: Text;
}

interface CarInside {
  readonly saloon: readonly InteriorSpot[];
  readonly cab?: InteriorSpot;
}

export interface FleetTrain {
  readonly pack: string;
  /** What train the models show. */
  readonly set?: Text;
  readonly gaugeM: number;
  /** Colour of the saloon lamps, where they are not white. */
  readonly lampColor?: string;
  readonly ends?: readonly [left: Text, right: Text];
  /** In the order they are coupled, from the left end. */
  readonly cars: readonly FleetCar[];
  readonly inside: Readonly<Record<string, CarInside>>;
  /** Formation of the same train in the seat layout book. */
  readonly seatFormationId?: string;
  readonly notes: readonly Text[];
}

const SALOON = say('客室', '客室', 'Saloon');
const UPPER = say('二层', '2階', 'Upper deck');
const LOWER = say('一层', '1階', 'Lower deck');
const CAB = say('驾驶室', '運転台', 'Cab');

/** Eyes and lenses of the review pictures of each model, see `shots.json` next to its source. */
const cab = (
  eye: InteriorSpot['eye'],
  look: InteriorSpot['look'],
  lensMm: number,
  ceilingY: number,
) => ({
  id: 'cab',
  label: CAB,
  eye,
  look,
  lensMm,
  walkX: null,
  ceilingY,
});
const saloon = (
  eye: InteriorSpot['eye'],
  look: InteriorSpot['look'],
  lensMm: number,
  walkX: InteriorSpot['walkX'],
  ceilingY: number,
): InteriorSpot => ({ id: 'saloon', label: SALOON, eye, look, lensMm, walkX, ceilingY });

const jrEastLead: CarInside = {
  saloon: [saloon([6.6, 2.62, 0.05], [-4, 2.1, 0], 20, [-9.2, 7.2], 3.23)],
  cab: cab([7.98, 2.66, -0.3], [9.4, 2.1, -0.42], 17, 3.27),
};
const jrEastMid: CarInside = {
  saloon: [saloon([6.6, 2.62, 0.05], [-4, 2.1, 0], 20, [-9.2, 9.2], 3.23)],
};
const green235: CarInside = {
  saloon: [
    { ...saloon([-4, 3.68, 0], [4, 3.05, 0], 20, [-4.2, 4.2], 3.84), id: 'upper', label: UPPER },
    { ...saloon([-4, 1.8, 0], [4, 1.25, 0], 20, [-4.2, 4.2], 2.08), id: 'lower', label: LOWER },
  ],
};
const green233: CarInside = {
  saloon: [
    {
      ...saloon([4.3, 3.62, 0.02], [-4, 2.92, 0], 20, [-4.6, 4.6], 3.83),
      id: 'upper',
      label: UPPER,
    },
    {
      ...saloon([4.3, 1.78, 0.02], [-4, 1.1, 0], 20, [-4.6, 4.6], 2.08),
      id: 'lower',
      label: LOWER,
    },
  ],
};
const hankyuLead: CarInside = {
  saloon: [saloon([6.35, 2.66, 0.05], [-4, 2.02, 0], 20, [-8.5, 7.2], 3.45)],
  cab: cab([8, 2.62, -0.6], [8.95, 2.02, -0.9], 20, 3.43),
};
const hankyuPrivace: CarInside = {
  saloon: [saloon([1.55, 2.6, 0], [8.5, 2.1, 0.1], 20, [-8.4, 8.4], 3.4)],
};
const hankyuMid: CarInside = {
  saloon: [saloon([6.35, 2.66, 0.05], [-4, 2.02, 0], 20, [-8.5, 8.5], 3.45)],
};
const hankyu2300Lead: CarInside = {
  saloon: hankyuLead.saloon,
  cab: cab([7.8, 2.55, -0.6], [8.65, 1.98, -0.84], 20, 3.43),
};
const jr323Lead: CarInside = {
  saloon: [saloon([6.4, 2.62, 0.05], [-4.5, 2.08, 0], 20, [-9.1, 7.2], 3.25)],
  cab: cab([7.95, 2.66, -0.32], [9.38, 2.08, -0.38], 17, 3.27),
};
const jr323Mid: CarInside = {
  saloon: [saloon([6.4, 2.62, 0.05], [-4.5, 2.08, 0], 20, [-9.1, 9.1], 3.25)],
};
const jrWestLead: CarInside = {
  saloon: [saloon([0.3, 2.62, 0], [-6.5, 1.95, 0], 22, [-9.1, 7.5], 3.3)],
  cab: cab([8.12, 2.56, -0.6], [9.16, 2, -0.8], 20, 3.28),
};
const jrWestMid: CarInside = {
  saloon: [saloon([0.3, 2.62, 0], [-6.5, 1.95, 0], 22, [-9.1, 9.1], 3.3)],
};
const e259End: CarInside = {
  saloon: [saloon([3.95, 2.7, 0], [-2.5, 2.05, 0], 20, [-6.4, 4.2], 3.42)],
  cab: cab([8.7, 3.78, -0.3], [10, 3.38, -0.24], 17, 3.93),
};
const e259Mid: CarInside = {
  saloon: [saloon([3.95, 2.7, 0], [-2.5, 2.05, 0], 20, [-6.4, 6.4], 3.42)],
};
const e353Mid: CarInside = {
  saloon: [saloon([4.2, 2.55, 0], [-7, 1.92, 0], 21, [-6, 8.6], 3.33)],
};
const e353Lead: CarInside = {
  saloon: [saloon([4.2, 2.55, 0], [-7, 1.92, 0], 21, [-8.6, 4.4], 3.33)],
  cab: cab([8.96, 3.4, -0.44], [9.52, 3.22, -0.34], 18, 3.87),
};
const keihanMid: CarInside = {
  saloon: [saloon([3.8, 2.55, 0], [-5, 1.95, 0], 22, [-8, 8], 3.37)],
};
const keihanLead: CarInside = {
  saloon: [saloon([3.8, 2.55, 0], [-5, 1.95, 0], 22, [-8, 6.6], 3.37)],
  cab: cab([7.82, 2.5, -0.78], [8.6, 1.98, -0.82], 22, 3.42),
};
const keihanDoubleDeck: CarInside = {
  saloon: [
    {
      ...saloon([-3.2, 3.25, 0], [3.2, 2.85, 0], 20, [-3.4, 3.4], 3.81),
      id: 'upper',
      label: UPPER,
    },
    { ...saloon([-3, 1.55, 0], [3, 1.25, 0], 20, [-3.2, 3.2], 1.99), id: 'lower', label: LOWER },
  ],
};
const keihanPremium: CarInside = {
  saloon: [saloon([-6.5, 2.45, 0], [4, 2, 0], 22, [-7.5, 5], 3.38)],
};

const n700sSaloon = (walkX: InteriorSpot['walkX']): CarInside => ({
  saloon: [saloon([-8.1, 2.56, 0], [7.53, 2.33, 0], 22, walkX, 3.38)],
});
const n700sLead: CarInside = {
  saloon: [saloon([-8.1, 2.56, 0], [2, 2.33, 0], 22, [-9, 1.5], 3.38)],
  cab: cab([6.72, 3.02, 0.06], [7.6, 2.62, 0], 17, 3.52),
};
const n700sMid = n700sSaloon([-9, 9]);
const y500Lead: CarInside = {
  saloon: [saloon([6.1, 2.35, 0], [-4.5, 2.22, 0], 21, [-9.1, 7], 3.27)],
  cab: cab([8.58, 2.5, -0.36], [9.52, 2.04, -0.48], 18, 3.27),
};
const y500Mid: CarInside = {
  saloon: [saloon([6.1, 2.35, 0], [-4.5, 2.22, 0], 21, [-9.1, 9.1], 3.27)],
};
const hanshinLead: CarInside = {
  saloon: [saloon([6, 2.58, 0.05], [-4.5, 2.02, 0], 20, [-8.7, 6.6], 3.26)],
  cab: cab([7.55, 2.6, -0.45], [8.92, 2.06, -0.4], 17, 2.84),
};
const hanshinMid: CarInside = {
  saloon: [saloon([6, 2.58, 0.05], [-4.5, 2.02, 0], 20, [-8.7, 8.7], 3.26)],
};
const om400Lead: CarInside = {
  saloon: [saloon([3.8, 2.35, 0], [-7.5, 1.9, 0], 20, [-8.3, 6.6], 3.32)],
  cab: cab([7.88, 2.38, -0.05], [8.62, 2.18, 0.14], 16, 3.43),
};
const om400Mid: CarInside = {
  saloon: [saloon([3.8, 2.35, 0], [-7.5, 1.9, 0], 20, [-8.3, 8.3], 3.32)],
};

const SHARED_LETTERING = say(
  '同型的车厢共用一个车模，车身上写的是被借用那一节的车号。',
  '同じ形の車両は一つのモデルを共用するため、車体の番号は元の車両のものです。',
  'Cars of one type share a model, so the number on the body is that of the car it was made from.',
);

export const FLEET_TRAINS: Readonly<Record<string, FleetTrain>> = {
  'sk:vehicle:jp:jr-east-e235-1000': {
    pack: 'jr-east-e235-1000',
    set: say(
      '基本编成 F-01，2020 年出厂时的样子',
      '基本編成 F-01、2020年の落成時',
      'Basic set F-01 as delivered in 2020',
    ),
    gaugeM: 1.067,
    ends: [
      say('逗子、久里浜', '逗子・久里浜', 'Zushi, Kurihama'),
      say('千叶、成田机场', '千葉・成田空港', 'Chiba, Narita Airport'),
    ],
    cars: [
      { no: 1, number: 'クハE234-1001', model: 'lead' },
      { no: 2, number: 'モハE234-1301', model: 'mid' },
      {
        no: 3,
        number: 'モハE235-1301',
        model: 'mid-pantograph',
        differs: say(
          '实车有 2 台受电弓，车模只有 1 台。',
          '実車はパンタグラフ2基、モデルは1基です。',
          'The real car has two pantographs, the model has one.',
        ),
      },
      { no: 4, number: 'サロE234-1001', model: 'green-4' },
      { no: 5, number: 'サロE235-1001', model: 'green-5' },
      {
        no: 6,
        number: 'モハE234-1201',
        model: 'mid',
        differs: say(
          '实车有无障碍厕所，车模里没有。',
          '実車には車いす対応トイレがありますが、モデルにはありません。',
          'The real car has an accessible toilet that the model lacks.',
        ),
      },
      { no: 7, number: 'モハE235-1201', model: 'mid-pantograph' },
      { no: 8, number: 'サハE235-1001', model: 'mid', otherType: true },
      { no: 9, number: 'モハE234-1001', model: 'mid' },
      { no: 10, number: 'モハE235-1001', model: 'mid-pantograph' },
      {
        no: 11,
        number: 'クハE235-1001',
        model: 'lead',
        otherType: true,
        differs: say(
          '实车没有厕所，车模里有。',
          '実車にはトイレがありませんが、モデルにはあります。',
          'The real car has no toilet, the model has one.',
        ),
      },
    ],
    inside: {
      lead: jrEastLead,
      mid: jrEastMid,
      'mid-pantograph': jrEastMid,
      'green-4': green235,
      'green-5': green235,
    },
    seatFormationId: 'e235-1000-11car',
    notes: [SHARED_LETTERING],
  },
  'sk:vehicle:jp:jr-east-e233-0': {
    pack: 'jr-east-e233-0',
    set: say(
      'T24 编成，编入绿色车厢后的 12 辆',
      'T24編成、グリーン車組込み後の12両',
      'Set T24 with its Green cars, 12 cars',
    ),
    gaugeM: 1.067,
    ends: [
      say('东京', '東京', 'Tokyo'),
      say('高尾、大月、青梅', '高尾・大月・青梅', 'Takao, Otsuki, Ome'),
    ],
    cars: [
      { no: 1, number: 'クハE233-24', model: 'lead' },
      { no: 2, number: 'モハE233-24', model: 'mid-pantograph-spare' },
      { no: 3, number: 'モハE232-24', model: 'mid' },
      { no: 4, number: 'サロE233-2', model: 'green-4' },
      { no: 5, number: 'サロE232-2', model: 'green-5' },
      { no: 6, number: 'サハE233-524', model: 'mid-toilet' },
      { no: 7, number: 'モハE233-224', model: 'mid-pantograph' },
      { no: 8, number: 'モハE232-224', model: 'mid' },
      { no: 9, number: 'サハE233-24', model: 'mid', otherType: true },
      { no: 10, number: 'モハE233-424', model: 'mid-pantograph' },
      { no: 11, number: 'モハE232-424', model: 'mid' },
      { no: 12, number: 'クハE232-24', model: 'lead-rear' },
    ],
    inside: {
      lead: jrEastLead,
      'lead-rear': jrEastLead,
      mid: jrEastMid,
      'mid-toilet': jrEastMid,
      'mid-pantograph': jrEastMid,
      'mid-pantograph-spare': jrEastMid,
      'green-4': green233,
      'green-5': green233,
    },
    seatFormationId: 'e233-0-12car',
    notes: [SHARED_LETTERING],
  },
  'sk:vehicle:jp:hankyu-9300': {
    pack: 'hankyu-9300',
    set: say(
      '9304 编成，4 号车换成 PRiVACE 车厢后的 8 辆',
      '9304編成、4号車が PRiVACE に替わった後の8両',
      'Set 9304 with its PRiVACE car, 8 cars',
    ),
    gaugeM: 1.435,
    lampColor: '#ffe8cb',
    ends: [
      say('大阪梅田', '大阪梅田', 'Osaka-umeda'),
      say('京都河原町', '京都河原町', 'Kyoto-kawaramachi'),
    ],
    cars: [
      { no: 1, number: '9304', model: 'lead' },
      { no: 2, number: '9854', model: 'mid-siv' },
      { no: 3, number: '9874', model: 'mid' },
      { no: 4, number: '2359', model: 'privace' },
      { no: 5, number: '9894', model: 'mid' },
      { no: 6, number: '9864', model: 'mid-siv' },
      { no: 7, number: '9804', model: 'mid-pantograph' },
      { no: 8, number: '9404', model: 'lead-rear' },
    ],
    inside: {
      lead: hankyuLead,
      'lead-rear': hankyuLead,
      mid: hankyuMid,
      'mid-siv': hankyuMid,
      privace: hankyuPrivace,
      'mid-pantograph': hankyuMid,
    },
    seatFormationId: 'hankyu-9300-privace-8car',
    notes: [
      say(
        '4 号车原来是 9884，2025 年 8 月 29 日起换成 PRiVACE 车厢 2359。',
        '4号車はもと9884で、2025年8月29日から PRiVACE の2359に替わっています。',
        'Car 4 was 9884 until the PRiVACE car 2359 took its place on 29 August 2025.',
      ),
      SHARED_LETTERING,
    ],
  },
  'sk:vehicle:jp:jr-west-225': {
    pack: 'jr-west-225-100',
    set: say(
      '225 系 100 番台 I12 编成（网干），新快速 8 辆',
      '225系100番台 I12編成（網干）、新快速8両',
      '225-100 subseries, set I12 (Aboshi), 8-car Special Rapid',
    ),
    gaugeM: 1.067,
    ends: [
      say('敦贺、长滨', '敦賀・長浜', 'Tsuruga, Nagahama'),
      say('姬路、播州赤穗', '姫路・播州赤穂', 'Himeji, Banshu-Ako'),
    ],
    cars: [
      { no: 8, number: 'クモハ225-109', model: 'lead-rear' },
      { no: 7, number: 'モハ224-121', model: 'mid' },
      { no: 6, number: 'モハ224-122', model: 'mid' },
      { no: 5, number: 'モハ225-613', model: 'mid-panto' },
      { no: 4, number: 'モハ224-123', model: 'mid' },
      { no: 3, number: 'モハ224-124', model: 'mid' },
      { no: 2, number: 'モハ225-414', model: 'mid-2panto' },
      { no: 1, number: 'クモハ224-109', model: 'lead' },
    ],
    inside: {
      lead: jrWestLead,
      'lead-rear': jrWestLead,
      mid: jrWestMid,
      'mid-panto': jrWestMid,
      'mid-2panto': jrWestMid,
    },
    seatFormationId: '225-100-8car',
    notes: [
      say(
        '这是 2016 年起的 100 番台，车头与 0 番台不同；0 番台没有单独的车模。',
        '2016年からの100番台です。前面は0番台と異なり、0番台のモデルはありません。',
        'This is the 100 subseries of 2016 on. Its front differs from the 0 subseries, which has no model here.',
      ),
      SHARED_LETTERING,
    ],
  },
  'sk:vehicle:jp:jr-east-e259': {
    pack: 'jr-east-e259',
    set: say(
      'Ne003 编成，2023 年起的新涂装',
      'Ne003編成、2023年からの新塗装',
      'Set Ne003 in the livery used since 2023',
    ),
    gaugeM: 1.067,
    ends: [
      say('东京', '東京', 'Tokyo'),
      say('成田机场、铫子', '成田空港・銚子', 'Narita Airport, Choshi'),
    ],
    cars: [
      { no: 1, number: 'クハE258-3', model: 'kuha' },
      { no: 2, number: 'モハE258-3', model: 'moha258' },
      { no: 3, number: 'モハE259-3', model: 'moha259' },
      { no: 4, number: 'モハE258-503', model: 'moha258' },
      { no: 5, number: 'モハE259-503', model: 'moha259-500' },
      { no: 6, number: 'クロE259-3', model: 'kuro' },
    ],
    inside: {
      kuha: e259End,
      moha258: e259Mid,
      moha259: e259Mid,
      'moha259-500': e259Mid,
      kuro: {
        ...e259End,
        saloon: [saloon([4.05, 2.7, 0], [-2.5, 2.05, 0], 20, [-6.4, 4.2], 3.42)],
      },
    },
    seatFormationId: 'e259-6car',
    notes: [SHARED_LETTERING],
  },
  'sk:vehicle:jp:jr-east-e233-3000': {
    pack: 'jr-east-e233-3000',
    set: say(
      'U626 编成 10 辆，加挂 5 辆附属编成，湘南新宿线',
      'U626編成10両と付属編成5両、湘南新宿ライン',
      'Set U626 of 10 cars with a 5-car set, Shonan-Shinjuku Line',
    ),
    gaugeM: 1.067,
    ends: [
      say('小田原、沼津', '小田原・沼津', 'Odawara, Numazu'),
      say('东京、宇都宫、高崎', '東京・宇都宮・高崎', 'Tokyo, Utsunomiya, Takasaki'),
    ],
    cars: [
      { no: 1, number: 'クハE232-3026', model: 'lead' },
      { no: 2, number: 'モハE232-3426', model: 'mid-cross' },
      { no: 3, number: 'モハE233-3026', model: 'mid-pantograph-spare' },
      { no: 4, number: 'サロE232-3026', model: 'green-4' },
      { no: 5, number: 'サロE233-3026', model: 'green-5' },
      { no: 6, number: 'モハE232-3826', model: 'mid-toilet' },
      { no: 7, number: 'モハE233-3426', model: 'mid-pantograph' },
      { no: 8, number: 'モハE232-3026', model: 'mid' },
      { no: 9, number: 'モハE233-3226', model: 'mid-pantograph-cross' },
      { no: 10, number: 'クハE233-3026', model: 'lead-rear' },
      { no: 11, number: 'クハE232-3526', model: 'lead-long' },
      { no: 12, number: 'モハE232-3600', model: 'mid' },
      { no: 13, number: 'モハE233-3600', model: 'mid-pantograph-spare' },
      { no: 14, number: 'サハE233-3026', model: 'trailer-cross' },
      { no: 15, number: 'クハE233-3526', model: 'lead-rear-15' },
    ],
    inside: {
      lead: jrEastLead,
      'lead-long': jrEastLead,
      'lead-rear': jrEastLead,
      'lead-rear-15': jrEastLead,
      mid: jrEastMid,
      'mid-cross': jrEastMid,
      'mid-toilet': jrEastMid,
      'mid-pantograph': jrEastMid,
      'mid-pantograph-spare': jrEastMid,
      'mid-pantograph-cross': jrEastMid,
      'trailer-cross': jrEastMid,
      'green-4': green233,
      'green-5': green233,
    },
    seatFormationId: 'e233-3000-10car',
    notes: [
      say(
        '12、13 号车的真实车号没有查到，写的是所属的番台。',
        '12・13号車の実際の番号は未確認のため、番台で示しています。',
        'The real numbers of cars 12 and 13 were not found; their subseries is given.',
      ),
      SHARED_LETTERING,
    ],
  },
  'sk:vehicle:jp:hankyu-2300': {
    pack: 'hankyu-2300',
    set: say(
      '2300 编成，8 辆，4 号车是 PRiVACE 车厢',
      '2300編成8両、4号車は PRiVACE',
      'Set 2300 of 8 cars, car 4 is the PRiVACE car',
    ),
    gaugeM: 1.435,
    lampColor: '#ffe8cb',
    ends: [
      say('大阪梅田', '大阪梅田', 'Osaka-umeda'),
      say('京都河原町', '京都河原町', 'Kyoto-kawaramachi'),
    ],
    cars: [
      { no: 1, number: '2300', model: 'lead' },
      { no: 2, number: '2800', model: 'mid-pantograph' },
      { no: 3, number: '2900', model: 'mid-siv' },
      { no: 4, number: '2350', model: 'privace' },
      { no: 5, number: '2450', model: 'mid' },
      { no: 6, number: '2850', model: 'mid-pantograph' },
      { no: 7, number: '2950', model: 'mid-siv' },
      { no: 8, number: '2400', model: 'lead-rear' },
    ],
    inside: {
      lead: hankyu2300Lead,
      'lead-rear': hankyu2300Lead,
      mid: hankyuMid,
      'mid-siv': hankyuMid,
      'mid-pantograph': hankyuMid,
      privace: hankyuPrivace,
    },
    seatFormationId: 'hankyu-2300-8car',
    notes: [SHARED_LETTERING],
  },
  'sk:vehicle:jp:jr-west-323': {
    pack: 'jr-west-323',
    set: say(
      'LS21 编成，大阪环状线 8 辆',
      'LS21編成、大阪環状線8両',
      'Set LS21, Osaka Loop Line, 8 cars',
    ),
    gaugeM: 1.067,
    ends: [
      say('西九条、樱岛', '西九条・桜島', 'Nishikujo, Sakurajima'),
      say('天满、京桥', '天満・京橋', 'Temma, Kyobashi'),
    ],
    cars: [
      { no: 1, number: 'クモハ322-21', model: 'lead' },
      { no: 2, number: 'モハ323-21', model: 'mid-pantograph-spare' },
      { no: 3, number: 'モハ322-5', model: 'mid' },
      { no: 4, number: 'モハ322-7', model: 'mid-women' },
      { no: 5, number: 'モハ323-503', model: 'mid-pantograph' },
      { no: 6, number: 'モハ322', model: 'mid' },
      { no: 7, number: 'モハ322', model: 'mid' },
      { no: 8, number: 'クモハ323-21', model: 'lead-rear' },
    ],
    inside: {
      lead: jr323Lead,
      'lead-rear': jr323Lead,
      mid: jr323Mid,
      'mid-women': jr323Mid,
      'mid-pantograph': jr323Mid,
      'mid-pantograph-spare': jr323Mid,
    },
    seatFormationId: '323-8car',
    notes: [
      say(
        '3、4、5 号车的车号取自其他编成的照片，不是 LS21 里的真实车号。',
        '3・4・5号車の番号は別の編成の写真によるもので、LS21の実際の番号ではありません。',
        'The numbers of cars 3, 4 and 5 are those of other photographed sets, not the ones in LS21.',
      ),
      SHARED_LETTERING,
    ],
  },
  'sk:vehicle:jp:jr-east-e353': {
    pack: 'jr-east-e353',
    set: say(
      'S102 编成，「梓」「甲斐路」的基本编成 9 辆（4 至 12 号车）',
      'S102編成、「あずさ」「かいじ」の基本編成9両（4〜12号車）',
      'Set S102, the 9-car basic set of the Azusa and Kaiji (cars 4 to 12)',
    ),
    gaugeM: 1.067,
    lampColor: '#fff5e0',
    ends: [
      say('东京、新宿', '東京・新宿', 'Tokyo, Shinjuku'),
      say('松本、南小谷', '松本・南小谷', 'Matsumoto, Minami-Otari'),
    ],
    cars: [
      {
        no: 4,
        number: 'クハE353-2',
        model: 'lead',
        otherType: true,
        differs: say(
          '实车每侧比车模多一扇客门，少一扇窗。',
          '実車は片側の客用扉がモデルより1か所多く、窓が1枚少なくなっています。',
          'The real car has one more passenger door and one window less on each side than the model.',
        ),
      },
      { no: 5, number: 'モハE353-502', model: 'mid-pantograph-twin' },
      { no: 6, number: 'モハE352-500', model: 'mid', otherType: true },
      { no: 7, number: 'モハE353-2002', model: 'mid-pantograph' },
      { no: 8, number: 'サハE353-2', model: 'mid' },
      { no: 9, number: 'サロE353-2', model: 'green' },
      { no: 10, number: 'モハE353-2', model: 'mid-pantograph' },
      { no: 11, number: 'モハE352-0', model: 'mid', otherType: true },
      { no: 12, number: 'クハE352-2', model: 'lead' },
    ],
    inside: {
      lead: e353Lead,
      mid: e353Mid,
      'mid-pantograph': e353Mid,
      'mid-pantograph-twin': e353Mid,
      green: { saloon: [saloon([-2.5, 2.55, 0], [7.5, 1.92, 0], 21, [-3, 8.6], 3.33)] },
    },
    seatFormationId: 'e353-9car',
    notes: [
      say(
        '6、11 号车的真实车号没有查到，写的是所属的番台。',
        '6・11号車の実際の番号は未確認のため、番台で示しています。',
        'The real numbers of cars 6 and 11 were not found; their subseries is given.',
      ),
      SHARED_LETTERING,
    ],
  },
  'sk:vehicle:jp:keihan-8000': {
    pack: 'keihan-8000',
    set: say(
      '8001 编成，8 辆，4 号车是双层车，6 号车是 Premium Car',
      '8001編成8両、4号車は2階建て車両、6号車はプレミアムカー',
      'Set 8001 of 8 cars, car 4 is the double-decker and car 6 the Premium Car',
    ),
    gaugeM: 1.435,
    lampColor: '#fff5e4',
    ends: [say('出町柳', '出町柳', 'Demachiyanagi'), say('淀屋桥', '淀屋橋', 'Yodoyabashi')],
    cars: [
      { no: 1, number: '8001', model: 'lead' },
      { no: 2, number: '8101', model: 'mid-siv' },
      { no: 3, number: '8501', model: 'mid' },
      { no: 4, number: '8801', model: 'dd' },
      { no: 5, number: '8750', model: 'mid', otherType: true },
      { no: 6, number: '8551', model: 'premium' },
      { no: 7, number: '8151', model: 'mid-pantograph' },
      { no: 8, number: '8051', model: 'lead-rear' },
    ],
    inside: {
      lead: keihanLead,
      'lead-rear': keihanLead,
      mid: keihanMid,
      'mid-siv': keihanMid,
      'mid-pantograph': keihanMid,
      dd: keihanDoubleDeck,
      premium: keihanPremium,
    },
    seatFormationId: 'keihan-8000-8car',
    notes: [
      say(
        '5 号车的真实车号没有核实，写的是所属的形式。',
        '5号車の実際の番号は未確認のため、形式で示しています。',
        'The real number of car 5 was not confirmed; its type is given.',
      ),
      SHARED_LETTERING,
    ],
  },
  'sk:vehicle:jp:shinkansen-n700s': {
    pack: 'jr-central-n700s',
    set: say('J27 编成，16 辆', 'J27編成、16両', 'Set J27 of 16 cars'),
    gaugeM: 1.435,
    ends: [say('博多', '博多', 'Hakata'), say('东京', '東京', 'Tokyo')],
    cars: [
      { no: 1, number: '743-27', model: 'lead-1' },
      { no: 2, number: '747-27', model: 'ordinary-2' },
      { no: 3, number: '746-527', model: 'ordinary-3' },
      { no: 4, number: '745-27', model: 'ordinary-4' },
      { no: 5, number: '745-327', model: 'pantograph-5' },
      { no: 6, number: '746-27', model: 'ordinary-6' },
      { no: 7, number: '747-427', model: 'ordinary-7' },
      { no: 8, number: '735-27', model: 'green-8' },
      { no: 9, number: '736-27', model: 'green-9' },
      { no: 10, number: '737-27', model: 'green-10' },
      { no: 11, number: '746-727', model: 'accessible-11' },
      { no: 12, number: '745-627', model: 'pantograph-12' },
      { no: 13, number: '745-527', model: 'ordinary-13' },
      { no: 14, number: '746-227', model: 'ordinary-14' },
      { no: 15, number: '747-527', model: 'ordinary-15' },
      { no: 16, number: '744-27', model: 'lead-16' },
    ],
    inside: {
      'lead-1': n700sLead,
      'ordinary-2': n700sMid,
      'ordinary-3': n700sMid,
      'ordinary-4': n700sMid,
      'pantograph-5': n700sMid,
      'ordinary-6': n700sMid,
      'ordinary-7': n700sMid,
      'green-8': n700sMid,
      'green-9': n700sMid,
      'green-10': n700sMid,
      'accessible-11': n700sMid,
      'pantograph-12': n700sMid,
      'ordinary-13': n700sMid,
      'ordinary-14': n700sMid,
      'ordinary-15': n700sMid,
      'lead-16': n700sLead,
    },
    seatFormationId: 'n700s-16car',
    notes: [],
  },
  'sk:vehicle:jp:yokohama-y500': {
    pack: 'yokohama-y500',
    set: say('Y512 编成，8 辆', 'Y512編成8両', 'Set Y512 of 8 cars'),
    gaugeM: 1.067,
    ends: [
      say('涩谷', '渋谷', 'Shibuya'),
      say('元町·中华街', '元町・中華街', 'Motomachi-Chukagai'),
    ],
    cars: [
      { no: 1, number: 'クハY512', model: 'lead' },
      { no: 2, number: 'デハY542', model: 'mid-siv-wc' },
      { no: 3, number: 'デハY552', model: 'mid-panto' },
      { no: 4, number: 'サハY562', model: 'mid-cp' },
      { no: 5, number: 'サハY572', model: 'mid-cp' },
      { no: 6, number: 'デハY582', model: 'mid-siv' },
      { no: 7, number: 'デハY592', model: 'mid-panto-wc' },
      { no: 8, number: 'クハY502', model: 'lead-rear' },
    ],
    inside: {
      lead: y500Lead,
      'lead-rear': y500Lead,
      'mid-siv-wc': y500Mid,
      'mid-panto': y500Mid,
      'mid-cp': y500Mid,
      'mid-siv': y500Mid,
      'mid-panto-wc': y500Mid,
    },
    seatFormationId: 'y500-8car',
    notes: [SHARED_LETTERING],
  },
  'sk:vehicle:jp:hanshin-1000': {
    pack: 'hanshin-1000',
    set: say(
      '1202 编成，基本编成 6 辆，朱红色涂装',
      '1202編成、基本編成6両、朱色の塗装',
      'Set 1202, 6-car basic set in the vermilion livery',
    ),
    gaugeM: 1.435,
    ends: [
      say('大阪梅田、近铁奈良', '大阪梅田・近鉄奈良', 'Osaka-umeda, Kintetsu-Nara'),
      say('神户三宫', '神戸三宮', 'Kobe-sannomiya'),
    ],
    cars: [
      { no: 1, number: '1202', model: 'lead' },
      { no: 2, number: '1002', model: 'mid-panto-m1' },
      { no: 3, number: '1102', model: 'mid-panto-m2' },
      { no: 4, number: '1302', model: 'mid' },
      { no: 5, number: '1052', model: 'mid-panto-m3' },
      { no: 6, number: '1252', model: 'lead-rear' },
    ],
    inside: {
      lead: hanshinLead,
      'lead-rear': hanshinLead,
      mid: hanshinMid,
      'mid-panto-m1': hanshinMid,
      'mid-panto-m2': hanshinMid,
      'mid-panto-m3': hanshinMid,
    },
    seatFormationId: 'hanshin-1000-6car',
    notes: [
      say(
        '原来的橙色涂装没有单独的车模。',
        '登場時のオレンジ色の塗装のモデルはありません。',
        'There is no model in the original orange livery.',
      ),
    ],
  },
  'sk:vehicle:jp:osaka-metro-400': {
    pack: 'osaka-metro-400',
    set: say('01 编成，中央线 6 辆', '01編成、中央線6両', 'Set 01, Chuo Line, 6 cars'),
    gaugeM: 1.435,
    ends: [
      say('长田、学研奈良登美丘', '長田・学研奈良登美ヶ丘', 'Nagata, Gakken Nara-Tomigaoka'),
      say('宇宙广场、梦洲', 'コスモスクエア・夢洲', 'Cosmosquare, Yumeshima'),
    ],
    cars: [
      { no: 1, number: '409-01', model: 'lead', otherType: true },
      { no: 2, number: '402-01', model: 'mid' },
      { no: 3, number: '403-01', model: 'mid-shoe', otherType: true },
      { no: 4, number: '408-01', model: 'cross' },
      { no: 5, number: '401-01', model: 'mid-shoe' },
      { no: 6, number: '406-01', model: 'lead' },
    ],
    inside: {
      lead: om400Lead,
      mid: om400Mid,
      'mid-shoe': om400Mid,
      cross: { saloon: [saloon([4.4, 2.4, 0], [-5, 1.95, 0], 20, [-8.3, 8.3], 3.32)] },
    },
    seatFormationId: 'om400-6car',
    notes: [SHARED_LETTERING],
  },
};

const ONLY_MODELLED = say(
  '这里只列出做了车模的车厢，可以看外观；同型的其他车厢没有列。',
  'モデルのある車両だけを並べ、外観をご覧いただけます。同じ形のほかの車両は載せていません。',
  'Only the cars that have a model are listed, to be seen from outside; others of the same type are left out.',
);
const fromManifests = new Map<string, FleetTrain>();

/**
 * A train nobody has written an entry for: its modelled cars, from outside. Where one can stand
 * inside and which way the train points is not in the manifest, so neither is offered.
 */
function fromManifest(pack: string, gaugeMm: number | null): FleetTrain | null {
  const series = p4Fleet[pack];
  if (!series || gaugeMm === null) {
    return null;
  }
  const known = fromManifests.get(pack);
  if (known) {
    return known;
  }
  const train: FleetTrain = {
    pack,
    gaugeM: gaugeMm / 1000,
    cars: Object.entries(series.cars)
      .map(([model, car]) => ({ no: car.position, number: car.number, model }))
      .sort((a, b) => a.no - b.no),
    inside: {},
    notes: [ONLY_MODELLED],
  };
  fromManifests.set(pack, train);
  return train;
}

/** The modelled train of a catalog entry. The packs are named like the entries. */
export function fleetTrain(vehicleId: string, gaugeMm: number | null = null): FleetTrain | null {
  const train = FLEET_TRAINS[vehicleId];
  if (train) {
    return p4Fleet[train.pack] ? train : null;
  }
  return fromManifest(vehicleId.replace(/^sk:vehicle:jp:/, ''), gaugeMm);
}

function manifestCar(train: FleetTrain, no: number): { car: FleetCar; model: P4FleetCar } | null {
  const car = train.cars.find((c) => c.no === no);
  const model = car && p4Fleet[train.pack]?.cars[car.model];
  return car && model ? { car, model } : null;
}

/** The car whose own number is on the model, when that is another one than `no`. */
export function modelledAs(train: FleetTrain, no: number): FleetCar | null {
  const found = manifestCar(train, no);
  if (!found || found.car.number === found.model.number) {
    return null;
  }
  return train.cars.find((c) => c.number === found.model.number) ?? null;
}

const files = new WeakMap<FleetTrain, Map<string, PackStageCar>>();

/** Everything the stage needs to show one car, with addresses below `packsUrl`. */
export function stageCar(
  train: FleetTrain,
  no: number,
  packsUrl: string,
  seriesName: string,
): PackStageCar | null {
  const found = manifestCar(train, no);
  const series = p4Fleet[train.pack];
  if (!found || !series) {
    return null;
  }
  const { car, model } = found;
  const title = `${seriesName} ${car.number}`;
  const known = files.get(train) ?? new Map<string, PackStageCar>();
  files.set(train, known);
  const cacheKey = `${packsUrl} ${title}`;
  const ready = known.get(cacheKey);
  if (ready) {
    return ready;
  }
  const name = model.file.replace(/\.glb$/, '');
  const at = (path: string) => `${packsUrl.replace(/\/$/, '')}/${path}`;
  const lod = p4FleetLod[train.pack]?.cars[car.model]?.mid;
  const lodPath = fleetLodPath({ series: train.pack, version: series.version }, name, 'mid');
  const inside = train.inside[car.model];
  const made: PackStageCar = {
    // Cars that share a model share the key, so that going from one to the other loads nothing.
    key: `${train.pack}/${series.version}/${car.model}`,
    title,
    original: {
      url: at(`${series.packId}/${series.version}/${model.file}`),
      bytes: model.bytes,
      sha256: model.sha256,
    },
    preview: lod && lodPath ? { url: at(lodPath), bytes: lod.bytes, sha256: lod.sha256 } : null,
    lengthM: model.bodyLengthM,
    widthM: model.bodyWidthM,
    topM: model.topM,
    gaugeM: train.gaugeM,
    bogieCentersM: model.bogieCentersM,
    saloon: inside?.saloon ?? [],
    cab: inside?.cab ?? null,
    ...(train.lampColor ? { lampColor: train.lampColor } : {}),
  };
  known.set(cacheKey, made);
  return made;
}

/** The car with a cab that stands closest to `no`. */
export function nearestCab(train: FleetTrain, no: number): number | null {
  const withCab = train.cars.filter((c) => train.inside[c.model]?.cab);
  withCab.sort((a, b) => Math.abs(a.no - no) - Math.abs(b.no - no));
  return withCab[0]?.no ?? null;
}
