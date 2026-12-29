import type { Locale } from '@senkiro/contracts';

export interface FleetStrings {
  readonly views: string;
  readonly exterior: string;
  readonly saloon: string;
  readonly cab: string;
  readonly seats: string;
  readonly formation: string;
  readonly carNo: (no: number) => string;
  readonly towards: (place: string) => string;
  /** Under a car that has no model of its own. */
  readonly like: (no: number) => string;
  readonly sameType: (car: string, model: string) => string;
  readonly otherType: (car: string, model: string) => string;
  readonly loading: string;
  readonly unavailable: string;
  readonly offline: string;
  readonly noGraphics: string;
  readonly retry: string;
  readonly notLoaded: string;
  readonly load: (megabytes: string) => string;
  readonly shown: string;
  readonly basis: string;
  readonly basisIntro: string;
  readonly measured: string;
  readonly assumed: string;
  readonly omitted: string;
}

export const FLEET_MESSAGES: Readonly<Record<Locale, FleetStrings>> = {
  'zh-CN': {
    views: '看车的哪里',
    exterior: '外观',
    saloon: '客室',
    cab: '驾驶室',
    seats: '席位图',
    formation: '编组',
    carNo: (no) => `${no} 号车`,
    towards: (place) => `${place}方向`,
    like: (no) => `同 ${no} 号车`,
    sameType: (car, model) => `${car}没有单独建模，与${model}同型，这里看到的是${model}的车模。`,
    otherType: (car, model) =>
      `${car}没有单独建模，车种也与${model}不同，只是外形相近，暂用${model}的车模。`,
    loading: '正在准备车模',
    unavailable: '这款车的详细车模暂时取不到，先看按尺寸画的简化车体。',
    offline: '网络不通，详细车模没有取到，先看按尺寸画的简化车体。',
    noGraphics: '这台设备显示不了详细车模，先看简化车体。',
    retry: '再取一次',
    notLoaded: '详细车模还没有下载，先看按尺寸画的简化车体。',
    load: (megabytes) => `下载详细车模（${megabytes} MB）`,
    shown: '车模画的是：',
    basis: '尺寸从哪里来',
    basisIntro: '车长、车宽与定员等取自公开资料，其余如下。',
    measured: '从照片或侧面图量出',
    assumed: '没有直接资料，属于推定',
    omitted: '有意没有画的',
  },
  ja: {
    views: '見る場所',
    exterior: '外観',
    saloon: '客室',
    cab: '運転台',
    seats: '座席図',
    formation: '編成',
    carNo: (no) => `${no}号車`,
    towards: (place) => `${place}方面`,
    like: (no) => `${no}号車と同じ`,
    sameType: (car, model) =>
      `${car}は個別のモデルがなく、同じ形の${model}のモデルを表示しています。`,
    otherType: (car, model) =>
      `${car}は個別のモデルがありません。車種は違いますが、外形の近い${model}のモデルで代用しています。`,
    loading: 'モデルを準備しています',
    unavailable: '詳しいモデルを取得できないため、寸法から描いた簡略車体を表示しています。',
    offline: '通信できず詳しいモデルを取得できないため、寸法から描いた簡略車体を表示しています。',
    noGraphics: 'この端末では詳しいモデルを表示できないため、簡略車体を表示しています。',
    retry: 'もう一度取得',
    notLoaded: '詳しいモデルはまだ読み込んでいません。寸法から描いた簡略車体を表示しています。',
    load: (megabytes) => `詳しいモデルを読み込む（${megabytes} MB）`,
    shown: 'モデルの対象：',
    basis: '寸法の根拠',
    basisIntro: '車体の長さ・幅や定員などは公開資料、そのほかは次のとおりです。',
    measured: '写真や側面図から測ったもの',
    assumed: '直接の資料がなく推定したもの',
    omitted: '意図して省いたもの',
  },
  en: {
    views: 'Part of the train',
    exterior: 'Exterior',
    saloon: 'Saloon',
    cab: 'Cab',
    seats: 'Seat map',
    formation: 'Formation',
    carNo: (no) => `Car ${no}`,
    towards: (place) => `Towards ${place}`,
    like: (no) => `as car ${no}`,
    sameType: (car, model) =>
      `${car} has no model of its own. It is the same type as ${model}, whose model is shown.`,
    otherType: (car, model) =>
      `${car} has no model of its own and is another type than ${model}. The model of ${model} stands in because it looks similar.`,
    loading: 'Preparing the model',
    unavailable:
      'The detailed model cannot be fetched right now. This is a simplified body drawn from the dimensions.',
    offline:
      'There is no connection, so the detailed model was not fetched. This is a simplified body drawn from the dimensions.',
    noGraphics: 'This device cannot show the detailed model. This is a simplified body.',
    retry: 'Try again',
    notLoaded:
      'The detailed model has not been downloaded yet. This is a simplified body drawn from the dimensions.',
    load: (megabytes) => `Download the detailed model (${megabytes} MB)`,
    shown: 'The model shows: ',
    basis: 'Where the dimensions come from',
    basisIntro: 'Length, width and capacity come from published sources. The rest is as follows.',
    measured: 'Measured on photographs or side elevations',
    assumed: 'Assumed, without a direct source',
    omitted: 'Left out on purpose',
  },
};
