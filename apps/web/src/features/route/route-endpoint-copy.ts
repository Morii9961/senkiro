import type { Locale } from '@senkiro/contracts';

const zh = {
  from: '从地图选起点',
  to: '从地图选终点',
  cancel: '取消选站',
  confirm: '确认车站',
  hint: '点选地图上的站点或换乘枢纽，再确认实际乘车站。',
  candidates: '候选车站',
  awaiting: '等待选站',
  noMatch: '此处没有可用的路线车站。',
  loading: '正在加载地图…',
  unavailable: '地图暂不可用。仍可在上方搜索车站。',
};

export type RouteEndpointCopy = typeof zh;

export const ENDPOINT_COPY: Record<Locale, RouteEndpointCopy> = {
  'zh-CN': zh,
  ja: {
    from: '地図で出発駅を選ぶ',
    to: '地図で到着駅を選ぶ',
    cancel: '選択を取り消す',
    confirm: '駅を確定',
    hint: '地図上の駅や乗換駅を押し、利用する駅を確定してください。',
    candidates: '駅の候補',
    awaiting: '駅を選んでください',
    noMatch: 'この地点に利用できる駅はありません。',
    loading: '地図を読み込み中…',
    unavailable: '地図を利用できません。上の検索欄で駅を検索できます。',
  },
  en: {
    from: 'Pick origin on map',
    to: 'Pick destination on map',
    cancel: 'Cancel map selection',
    confirm: 'Confirm station',
    hint: 'Select a station or interchange on the map, then confirm the station you will use.',
    candidates: 'Candidate stations',
    awaiting: 'Select a station',
    noMatch: 'No routable station is available here.',
    loading: 'Loading map…',
    unavailable: 'The map is unavailable. You can still search for stations above.',
  },
};
