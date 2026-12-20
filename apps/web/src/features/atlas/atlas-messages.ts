/**
 * Atlas-owned trilingual UI copy and short text-only operator labels (official logos/icons
 * without redistribution permission fall back to verified text + brand colour swatch).
 */
import type { AppRegion, Locale } from '@senkiro/contracts';

export interface AtlasExtraMessages {
  chooser: {
    overlapTitle: string;
    crossingTitle: string;
    crossingNote: string;
    cancel: string;
    hint: string;
    reticleLabel: string;
    kinds: { complex: string; station: string; line: string };
  };
  drilldown: {
    backToComplex: string;
  };
  facts: {
    operators: string;
    lineCodes: string;
    services: string;
    servicesDateNote: string;
    serviceEvidence: string;
    externalTransfers: string;
    externalNoIdNote: string;
    regionCoverage: string;
    /** `{author}`, `{license}` placeholders. */
    symbolCredit: string;
    regions: Record<AppRegion, string>;
  };
}

export const ATLAS_EXTRA_MESSAGES: Readonly<Record<Locale, AtlasExtraMessages>> = {
  'zh-CN': {
    chooser: {
      overlapTitle: '同一位置有多个候选对象，请选择',
      crossingTitle: '此处无车站，仅有线路交叉（不生成换乘）',
      crossingNote: '空间相交不表示站内或站外换乘关系。',
      cancel: '取消选择',
      hint: '方向键或 Tab 切换，Enter 确认，Esc 取消',
      reticleLabel: '中心拾取准星（按 Enter 拾取当前位置）',
      kinds: { complex: '复合体', station: '车站', line: '线路' },
    },
    drilldown: {
      backToComplex: '返回 {complex}',
    },
    facts: {
      operators: '运营公司',
      lineCodes: '线路站号',
      services: '停靠服务',
      servicesDateNote: '以下停靠基于 {date} 运营商区间时刻表核实：',
      serviceEvidence: '核实命题',
      externalTransfers: '外部换乘参照（仅证据，库内暂无实体）',
      externalNoIdNote: '当前数据包未收录该站实体 ID，仅列已核实换乘来源。',
      regionCoverage: '预览覆盖',
      symbolCredit: '线路记号：Wikimedia Commons，{author}，{license}',
      regions: { kansai: '京阪神核心圈', kanto: '关东预览区' },
    },
  },
  ja: {
    chooser: {
      overlapTitle: '同じ地点に複数の候補があります',
      crossingTitle: '駅のない立体交差（乗換は生成しません）',
      crossingNote: '路線の平面交差のみでは乗換関係になりません。',
      cancel: '選択しない',
      hint: '矢印キーまたは Tab で移動、Enter で確定、Esc で取消',
      reticleLabel: '中央ピック照準（Enter で中央の駅・路線を選択）',
      kinds: { complex: '複合駅', station: '駅', line: '路線' },
    },
    drilldown: {
      backToComplex: '{complex} に戻る',
    },
    facts: {
      operators: '運行会社',
      lineCodes: '路線別駅番号',
      services: '停車種別・サービス',
      servicesDateNote: '{date} の事業者区間時刻表で停車を確認した代表列車：',
      serviceEvidence: '根拠ID',
      externalTransfers: '外部乗換参照（証拠のみ・未収録）',
      externalNoIdNote: '現行データに駅IDが存在しないため、確認済み参照のみを表示します。',
      regionCoverage: '収録エリア',
      symbolCredit: '路線記号：Wikimedia Commons、{author}、{license}',
      regions: { kansai: '京阪神コア', kanto: '関東プレビュー' },
    },
  },
  en: {
    chooser: {
      overlapTitle: 'Multiple targets at this point',
      crossingTitle: 'Grade-separated crossing (no station or transfer)',
      crossingNote: 'Crossing lines never imply a transfer without a verified station.',
      cancel: 'Cancel',
      hint: 'Arrow keys or Tab to move, Enter to select, Esc to cancel',
      reticleLabel: 'Center pick reticle (press Enter to pick target)',
      kinds: { complex: 'Complex', station: 'Station', line: 'Line' },
    },
    drilldown: {
      backToComplex: 'Back to {complex}',
    },
    facts: {
      operators: 'Operators',
      lineCodes: 'Station numbers by line',
      services: 'Stopping services',
      servicesDateNote: 'Verified against {date} operator line timetables:',
      serviceEvidence: 'Evidence',
      externalTransfers: 'External transfer references (evidence only)',
      externalNoIdNote: 'No internal station ID in this bundle; verified source reference only.',
      regionCoverage: 'Coverage',
      symbolCredit: 'Line symbol: Wikimedia Commons, {author}, {license}',
      regions: { kansai: 'Kansai core', kanto: 'Kanto preview' },
    },
  },
};

interface ShortOperatorEntry {
  zh: string;
  ja: string;
  en: string;
}

const SHORT_OPERATORS: Readonly<Record<string, ShortOperatorEntry>> = {
  'sk:operator:jp:jr-west': { zh: 'JR西日本', ja: 'JR西日本', en: 'JR West' },
  'sk:operator:jp:jr-central': { zh: 'JR东海', ja: 'JR東海', en: 'JR Central' },
  'sk:operator:jp:jr-east': { zh: 'JR东日本', ja: 'JR東日本', en: 'JR East' },
  'sk:operator:jp:hankyu': { zh: '阪急', ja: '阪急', en: 'Hankyu' },
  'sk:operator:jp:keihan': { zh: '京阪', ja: '京阪', en: 'Keihan' },
  'sk:operator:jp:kintetsu': { zh: '近铁', ja: '近鉄', en: 'Kintetsu' },
  'sk:operator:jp:hanshin': { zh: '阪神', ja: '阪神', en: 'Hanshin' },
  'sk:operator:jp:osaka-metro': { zh: 'Osaka Metro', ja: 'Osaka Metro', en: 'Osaka Metro' },
  'sk:operator:jp:kyoto-subway': { zh: '京都市地铁', ja: '京都市地下鉄', en: 'Kyoto Subway' },
  'sk:operator:jp:tokyo-metro': { zh: '东京Metro', ja: '東京メトロ', en: 'Tokyo Metro' },
  'sk:operator:jp:toei': { zh: '都营', ja: '都営', en: 'Toei' },
  'sk:operator:jp:odakyu': { zh: '小田急', ja: '小田急', en: 'Odakyu' },
  'sk:operator:jp:keio': { zh: '京王', ja: '京王', en: 'Keio' },
  'sk:operator:jp:seibu': { zh: '西武', ja: '西武', en: 'Seibu' },
  'sk:operator:jp:tokyu': { zh: '东急', ja: '東急', en: 'Tokyu' },
  'sk:operator:jp:keikyu': { zh: '京急', ja: '京急', en: 'Keikyu' },
  'sk:operator:jp:tobu': { zh: '东武', ja: '東武', en: 'Tobu' },
  'sk:operator:jp:keisei': { zh: '京成', ja: '京成', en: 'Keisei' },
  'sk:operator:jp:yurikamome': { zh: '百合鸥', ja: 'ゆりかもめ', en: 'Yurikamome' },
  'sk:operator:jp:tokyo-monorail': { zh: '东京单轨', ja: '東京モノレール', en: 'Tokyo Monorail' },
  'sk:operator:jp:twr': { zh: '临海线', ja: 'りんかい線', en: 'Rinkai' },
  'sk:operator:jp:mir': { zh: 'TX', ja: 'TX', en: 'TX' },
};

export function shortOperatorLabel(operatorId: string, fallback: string, lang: Locale): string {
  const entry = SHORT_OPERATORS[operatorId];
  if (entry === undefined) {
    return fallback;
  }
  return lang === 'zh-CN' ? entry.zh : lang === 'ja' ? entry.ja : entry.en;
}
