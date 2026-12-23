/** The engine's English reasons in the language of the page. */
import type { Locale, PassOption, PassRequirement, PassSectionCoverage } from '@senkiro/contracts';
import type { PassSheet } from './pass-engine.ts';
import { PASS_RULE_COPY, ruleText } from './pass-rule-copy.ts';

/** `original` holds the engine's sentence when there is no translation for it. */
export interface ReasonText {
  text: string;
  original?: string;
}

type Pair = readonly [zh: string, ja: string];

const SAMPLE: Pair = [
  '这段只有示例票价，不拿来比较。',
  'この区間には見本の運賃しかないため、比べません。',
];
const NOT_JOINED: Pair = [
  '这程乘车的区段首尾接不上，无法判断。',
  'この乗車の区間がつながっていないため、判断できません。',
];

const REASONS: Readonly<Record<string, Pair>> = {
  'Inside the area of the pass.': ['在通票范围内。', 'パスの範囲内です。'],
  'Outside the area of the pass.': ['在通票范围外。', 'パスの範囲外です。'],
  'This section is not in the supplied network data.': [
    '线网数据里没有这个区间。',
    'この区間は路線データにありません。',
  ],
  'This line was not checked against the area of the pass.': [
    '还没有核对这条线路是否在通票范围内。',
    'この路線がパスの範囲に入るかどうかは未確認です。',
  ],
  'This section crosses the edge of the pass area; split it at the boundary station.': [
    '这个区间跨过了通票范围的边界。',
    'この区間はパスの範囲の境界をまたいでいます。',
  ],
  'The sections of this ride do not join up.': NOT_JOINED,
  'Express trains are allowed for rides here.': [
    '这个区间内可以乘坐特急。',
    'この区間内では特急に乗れます。',
  ],
  'The terms name only unreserved seats here.': [
    '条款在这个区间只写了自由席。',
    'この区間について、規約には自由席しか書かれていません。',
  ],
  'The terms do not say whether this train is included.': [
    '条款没有写明是否包含这种列车。',
    'この列車が含まれるかどうか、規約に書かれていません。',
  ],
  'The pass is not valid in this Green Car.': [
    '通票不能用于这种绿色车厢。',
    'このグリーン車にはパスを使えません。',
  ],
  'The train category is not one that the terms of the pass name.': [
    '条款没有提到这种列车种别。',
    'この列車種別は規約に出てきません。',
  ],
  'The ticket that goes with the pass is not sold for this class.': [
    '与通票搭配的专用券不发售这个座席等级。',
    'パスと組み合わせるきっぷは、この等級では発売されていません。',
  ],
  'This train needs a separate ticket.': [
    '乘坐这种列车要另购专用券。',
    'この列車には専用のきっぷが別に必要です。',
  ],
  'The pass covers the fare; the charge for the train or seat is extra.': [
    '通票抵基本车费，列车或座席的费用要另付。',
    '運賃はパスに含まれます。列車や座席の料金は別です。',
  ],
  'The ride does not run between the listed stations.': [
    '不是在规定的两站之间全程乘坐。',
    '決められた駅の間を通して乗っていません。',
  ],
  'Only local trains may be used on this section.': [
    '这个区间只能乘坐普通列车。',
    'この区間で乗れるのは普通列車だけです。',
  ],
  'The train category does not say whether the train may be used.': [
    '从列车种别看不出能否乘坐。',
    '列車種別からは、乗れるかどうか分かりません。',
  ],
  'The rides before and after are not in the network data.': [
    '线网数据里没有前后两程乘车。',
    '前後の乗車が路線データにありません。',
  ],
  'Not a ride through from one listed JR line to another on the same day.': [
    '不是同一天内在规定的 JR 线之间通过乘车。',
    '同じ日に、決められたJR線の間を通過する乗車ではありません。',
  ],
  'The option ticket needs a ride on the Hokkaido Shinkansen on the same day.': [
    '选项券要在同一天内乘坐北海道新干线。',
    'オプション券は、同じ日に北海道新幹線に乗る場合のみ使えます。',
  ],
  'The terms or the departure time do not settle whether the pass is still valid.': [
    '按条款和出发时间，无法确定通票当时是否仍有效。',
    '規約と出発時刻からは、パスがまだ有効かどうか決められません。',
  ],
  'The pass is not valid at this time.': [
    '这时不在通票的有效期内。',
    'この時点ではパスの有効期間外です。',
  ],
  'The trip has no day inside the period of use of the pass.': [
    '行程日期不在通票的使用期内。',
    '旅行日がパスの利用期間に入っていません。',
  ],
  'The ride has no sections in the network data, so its coverage is not known.': [
    '线网数据里没有这程乘车的区间，不知道是否包含。',
    'この乗車の区間が路線データにないため、範囲内かどうか分かりません。',
  ],
  'The pass is not on sale on the purchase date.': [
    '购票日不在发售期内。',
    '購入日は発売期間外です。',
  ],
  'Every day of the trip on which the pass could be used is before the purchase.': [
    '能用这张通票的日子都在购票日之前。',
    'このパスを使える日は、すべて購入日より前です。',
  ],
  'No published rule on who may buy it was found.': [
    '没有找到关于购买资格的公开规定。',
    '購入できる人についての公表された規定は見つかりませんでした。',
  ],
  'The sales period is not established.': ['发售期尚未核实。', '発売期間は未確認です。'],
  'The stated facts meet the published conditions.': [
    '按你填写的情况，符合公布的条件。',
    '入力された内容は、公表された条件を満たします。',
  ],
  'No price is published for this sales channel.': [
    '这个购买渠道没有公布价格。',
    'この購入方法の価格は公表されていません。',
  ],
  'No verified price covers this purchase date.': [
    '没有核实到这个购票日的价格。',
    'この購入日の価格は確認できていません。',
  ],
  'The price differs between weekdays and holidays, and the day is not settled.': [
    '平日和周末节假日价格不同，而使用日还没确定。',
    '平日と土休日で価格が違い、利用日が決まっていません。',
  ],
  'The price differs by sales channel, and none was chosen.': [
    '各渠道价格不同，请先选购买渠道。',
    '購入方法によって価格が違います。購入方法を選んでください。',
  ],
  'No price is published for this traveller.': [
    '没有核实到这类旅客的价格。',
    'この旅客区分の価格は確認できていません。',
  ],
  'Only a sample fare exists for this ride, so it is not compared.': SAMPLE,
  'Only a sample fare exists for this stretch, so it is not compared.': SAMPLE,
  'The amount of this ticket is not known.': [
    '不知道这张票的金额。',
    'このきっぷの金額は分かりません。',
  ],
  'No fare was supplied for this ride.': ['没有这程乘车的票价。', 'この乗車の運賃がありません。'],
  'Stored-value IC fares do not cover this Shinkansen journey.': [
    'IC 卡票价不包含新干线，请把这程的票种改成纸质车票。',
    'IC運賃は新幹線には使えません。この乗車のきっぷの種類を紙のきっぷに変えてください。',
  ],
  'The fare does not include every charge of this ride.': [
    '票价没有包含这程乘车的全部费用。',
    'この運賃には、この乗車の料金がすべて含まれていません。',
  ],
  'This train needs an express ticket, and none was chosen.': [
    '这种列车需要特急券，但没有选座席。',
    'この列車には特急券が必要ですが、座席が選ばれていません。',
  ],
  'A ticket also pays for rides outside this trip.': [
    '有一张票还包含这次行程以外的乘车。',
    'この旅程以外の乗車も含むきっぷがあります。',
  ],
  'The fare engine knows adult fares only.': [
    '目前只能计算大人票价。',
    '計算できるのは大人の運賃だけです。',
  ],
  'The fare was worked out for another traveller category than child.': [
    '目前只能计算大人票价，儿童的单买总价未知。',
    '計算できるのは大人の運賃だけです。こどもの合計は分かりません。',
  ],
  'The pass covers only part of this ride, so its charge is not known.': [
    '通票只包含这程的一部分，附加费用无法确定。',
    'パスはこの乗車の一部だけを含むため、料金は分かりません。',
  ],
  'The fare for this stretch alone is not known.': [
    '不知道单买这一段的票价。',
    'この区間だけの運賃は分かりません。',
  ],
  'This train needs its own ticket, and no charge was supplied.': [
    '这种列车需要专用券，但没有金额资料。',
    'この列車には専用のきっぷが必要ですが、金額の資料がありません。',
  ],
  'The amount of this charge is not known.': [
    '不知道这项附加费用的金额。',
    'この料金の金額は分かりません。',
  ],
  'No price is published for this train between these two stations.': [
    '没有公布这两站之间的专用券价格。',
    'この2駅間の専用きっぷの価格は公表されていません。',
  ],
  'The price of the option ticket is not known.': [
    '不知道选项券的价格。',
    'オプション券の価格は分かりません。',
  ],
};

const FALLBACK: Readonly<Record<Locale, string>> = {
  'zh-CN': '无法确定，原因见下方英文原文。',
  ja: '確定できません。理由は下の英語の原文をご覧ください。',
  en: '',
};

function translated(reason: string, lang: Locale): string | null {
  const known = REASONS[reason];
  if (known !== undefined) {
    return known[lang === 'ja' ? 1 : 0];
  }
  const train = /^The pass is not valid on (.+)\.$/.exec(reason)?.[1];
  if (train !== undefined) {
    return lang === 'ja' ? `「${train}」にはパスを使えません。` : `通票不能乘坐「${train}」。`;
  }
  const [, bought, latest] =
    /^Bought on (\S+), the pass has to be started between that day and (\S+)\.$/.exec(reason) ?? [];
  if (bought !== undefined && latest !== undefined) {
    return lang === 'ja'
      ? `${bought}に購入した場合、${latest}までに使い始める必要があります。`
      : `${bought} 购买的话，最晚要在 ${latest} 开始使用。`;
  }
  return null;
}

export function reasonText(reason: string, lang: Locale): ReasonText {
  if (lang === 'en') {
    return { text: reason };
  }
  const text = translated(reason, lang);
  return text === null ? { text: FALLBACK[lang], original: reason } : { text };
}

/** A section's reason; some of them are the sentence of the term itself. */
export function sectionReason(section: PassSectionCoverage, lang: Locale): ReasonText {
  const [cited] = section.explanation;
  if (lang !== 'en' && cited?.reason === section.reason && PASS_RULE_COPY[cited.ruleId]) {
    return { text: ruleText(cited.ruleId, section.reason, lang) };
  }
  return reasonText(section.reason, lang);
}

const OR = { 'zh-CN': '，或者：', ja: ' または：', en: ' Or: ' } as const;
const OPEN = { 'zh-CN': '资格未确认：', ja: '条件が未確認です：', en: 'Not confirmed: ' } as const;

export function requirementsText(alternatives: readonly PassRequirement[], lang: Locale): string {
  return alternatives
    .map(({ citation, summary }) => ruleText(citation.ruleId, summary, lang))
    .join(OR[lang]);
}

/** Who may buy it. The engine joins the English sentences of the conditions into one reason. */
export function eligibilityReason(
  { eligible, reason }: PassOption['eligibility'],
  sheet: Pick<PassSheet, 'requirements'>,
  lang: Locale,
): ReasonText {
  const open = eligible === 'unverified' && reason.startsWith('Not confirmed: ');
  const stated = open ? reason.slice('Not confirmed: '.length) : reason;
  const condition = sheet.requirements?.find((all) => requirementsText(all, 'en') === stated);
  return condition === undefined
    ? reasonText(reason, lang)
    : { text: `${open ? OPEN[lang] : ''}${requirementsText(condition, lang)}` };
}
