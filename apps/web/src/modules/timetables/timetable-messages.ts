import type { Locale } from '@senkiro/contracts';
import type { TimetableOperator } from './catalog.ts';
import type { DayKind } from './service-day.ts';

export interface TimetableCopy {
  operators: Record<TimetableOperator, string>;
  /** Marks real train times wherever they appear. */
  exact: string;
  exactHint: string;
  lookupLead: string;
  from: string;
  to: string;
  choose: string;
  swap: string;
  date: string;
  departAfter: string;
  loading: string;
  unavailable: string;
  retry: string;
  officialPage: string;
  needStations: string;
  sameStation: string;
  noDirect: string;
  noneLeft: string;
  nextTrain: string;
  lastTrain: string;
  firstTrain: string;
  following: string;
  allDay: string;
  towards: string;
  nextStop: string;
  nextDay: string;
  minutes: string;
  departs: string;
  arrives: string;
  timeAtStation: string;
  station: string;
  noTime: string;
  singleTimes: string;
  missingArrivals: string;
  boardOnly: string;
  throughNote: string;
  day: Record<DayKind, string>;
  dayLabel: string;
  dayButtons: string;
  newYear: string;
  newYearUnverified: string;
  excluded: string;
  expired: string;
  stale: string;
  noService: string;
  earlyHours: string;
  heading: string;
  hour: string;
  minutesColumn: string;
  noMoreToday: string;
  legend: string;
  sourceHeading: string;
  checkedOn: string;
  validFrom: string;
  validFromUnknown: string;
  license: string;
  version: string;
  finderHeading: string;
  finderLead: string;
  finderResults: string;
  offMap: string;
}

export const TIMETABLE_COPY: Record<Locale, TimetableCopy> = {
  'zh-CN': {
    operators: {
      toei: '都营交通',
      kobe: '神户市营地铁',
      nagoya: '名古屋市营地铁',
      fukuoka: '福冈市地铁',
    },
    exact: '真实班次',
    exactHint: '每一班都取自运营方公布的时刻表，不是按发车间隔估算的。',
    lookupLead: '目前只查{operator}的直达车，不含换乘。其他公司没有逐班资料，请用「路线与票价」。',
    from: '出发站',
    to: '到达站',
    choose: '选择车站',
    swap: '交换出发站和到达站',
    date: '日期',
    departAfter: '几点以后出发',
    loading: '正在下载时刻表…',
    unavailable:
      '没能读到{operator}的时刻表，可能是离线，也可能是这里没有放资料包。时刻表读到之前不显示任何班次，其他功能照常可用。',
    retry: '重新下载',
    officialPage: '去运营方页面查看',
    needStations: '选择出发站和到达站后显示班次。',
    sameStation: '出发站和到达站相同。',
    noDirect: '这两站之间没有直达车。这里暂时不算换乘。',
    noneLeft: '{time} 以后没有直达车了。',
    nextTrain: '下一班',
    lastTrain: '末班车',
    firstTrain: '首班车',
    following: '之后的班次',
    allDay: '当天全部 {n} 班',
    towards: '往{station}方向',
    nextStop: '下一站 {station}',
    nextDay: '次日',
    minutes: '{min} 分钟',
    departs: '发车',
    arrives: '到达',
    timeAtStation: '时刻',
    station: '车站',
    noTime: '资料未写',
    singleTimes: '{operator}的资料每站只写一个时刻，没有区分到达和发车，这里照原样显示。',
    missingArrivals: '资料里没有写到达时刻的站留空，不做推算。',
    boardOnly:
      '名古屋的资料是各站分方向的发车时刻。它没有说明各站的时刻是不是同一趟车，所以这里不提供到达时刻和乘车时间。',
    throughNote: '方向按这份资料里该车的最后一站显示。直通其他公司的车，实际终点可能更远。',
    day: {
      weekday: '平日',
      saturday: '周六',
      holiday: '周日、节假日',
      saturday_holiday: '周六、周日、节假日',
    },
    dayLabel: '{date} 按「{kind}」时刻运行',
    dayButtons: '换一种运行日',
    newYear: '年末年始安排已按运营方公告核对。',
    newYearUnverified: '这一天在年末年始期间，运营方的安排还没有核对，实际时刻可能不同。',
    excluded: '这一天是特别运行日，没有可核实的逐班资料。这不表示停运，请查看运营方公告。',
    expired: '{date} 已超出这份时刻表的有效期，不显示班次。',
    stale: '注意：这份时刻表是 {checked} 核对的，到所选日期已过 {days} 天，可能已经改点。',
    noService: '{date} 没有可用的时刻资料。这不表示停运，请查看运营方公告。',
    earlyHours: '凌晨的班次算在前一天，下面显示 {date} 运行日的末班时段。',
    heading: '发车时刻表',
    hour: '时',
    minutesColumn: '分',
    noMoreToday: '这个方向今天的末班车已经开出。',
    legend: '图例',
    sourceHeading: '资料出处与日期',
    checkedOn: '核对日期 {date}',
    validFrom: '{line}：{date} 起实行',
    validFromUnknown: '{line}：资料未写明从哪天起实行',
    license: '许可 {license}',
    version: '资料包版本 {version}',
    finderHeading: '福冈、名古屋的发车时刻表',
    finderLead: '这两座城市的车站还不在地图上，可以从这里直接查。',
    finderResults: '不在地图上、但有发车时刻表的车站',
    offMap: '这座车站还不在地图上，目前只有发车时刻表。',
  },
  ja: {
    operators: {
      toei: '都営交通',
      kobe: '神戸市営地下鉄',
      nagoya: '名古屋市営地下鉄',
      fukuoka: '福岡市地下鉄',
    },
    exact: '実際の時刻表',
    exactHint: '運営者が公表した時刻表の列車です。運転間隔からの概算ではありません。',
    lookupLead:
      '現在は{operator}の直通列車だけを調べます。乗換は含みません。ほかの会社は列車ごとの資料がないため、「経路と運賃」をご利用ください。',
    from: '出発駅',
    to: '到着駅',
    choose: '駅を選択',
    swap: '出発駅と到着駅を入れ替える',
    date: '日付',
    departAfter: 'この時刻以降に出発',
    loading: '時刻表をダウンロードしています…',
    unavailable:
      '{operator}の時刻表を読み込めませんでした。オフラインか、資料パックが置かれていない可能性があります。読み込めるまで列車は表示しません。ほかの機能はそのまま使えます。',
    retry: 'もう一度ダウンロード',
    officialPage: '運営者のページで確認',
    needStations: '出発駅と到着駅を選ぶと列車を表示します。',
    sameStation: '出発駅と到着駅が同じです。',
    noDirect: 'この2駅の間に直通列車はありません。乗換の検索にはまだ対応していません。',
    noneLeft: '{time} 以降の直通列車はありません。',
    nextTrain: '次の列車',
    lastTrain: '終電',
    firstTrain: '始発',
    following: 'その後の列車',
    allDay: 'この日の全 {n} 本',
    towards: '{station}方面',
    nextStop: '次は {station}',
    nextDay: '翌日',
    minutes: '{min} 分',
    departs: '発',
    arrives: '着',
    timeAtStation: '時刻',
    station: '駅',
    noTime: '資料に記載なし',
    singleTimes:
      '{operator}の資料は各駅に時刻が一つだけで、着と発の区別がありません。そのまま表示しています。',
    missingArrivals: '資料に到着時刻がない駅は空欄にしています。推定はしていません。',
    boardOnly:
      '名古屋の資料は駅・方面ごとの発車時刻です。各駅の時刻が同じ列車かどうかは示されていないため、到着時刻と所要時間は表示しません。',
    throughNote:
      '方面はこの資料での最後の停車駅です。他社線へ直通する列車は、さらに先まで運転する場合があります。',
    day: {
      weekday: '平日',
      saturday: '土曜',
      holiday: '日曜・祝日',
      saturday_holiday: '土曜・日曜・祝日',
    },
    dayLabel: '{date} は「{kind}」ダイヤ',
    dayButtons: '別の運転日を見る',
    newYear: '年末年始のダイヤは運営者の告知で確認済みです。',
    newYearUnverified:
      'この日は年末年始にあたり、運営者のダイヤをまだ確認していません。実際の時刻と異なる場合があります。',
    excluded:
      'この日は特別ダイヤのため、確認できる時刻の資料がありません。運休という意味ではありません。運営者の告知をご確認ください。',
    expired: '{date} はこの時刻表の有効期間を過ぎているため、列車を表示しません。',
    stale:
      'ご注意：この時刻表の確認日は {checked} で、選んだ日まで {days} 日たっています。ダイヤが改正されている可能性があります。',
    noService:
      '{date} に使える時刻の資料がありません。運休という意味ではありません。運営者の告知をご確認ください。',
    earlyHours: '深夜の列車は前日の運転日に含まれます。{date} の終電の時間帯を表示しています。',
    heading: '発車時刻表',
    hour: '時',
    minutesColumn: '分',
    noMoreToday: 'この方面の本日の終電は発車しました。',
    legend: '凡例',
    sourceHeading: '資料の出典と日付',
    checkedOn: '確認日 {date}',
    validFrom: '{line}：{date} 実施',
    validFromUnknown: '{line}：実施日の記載なし',
    license: 'ライセンス {license}',
    version: '資料パック {version}',
    finderHeading: '福岡・名古屋の発車時刻表',
    finderLead: '両市の駅はまだ地図にありません。ここから直接調べられます。',
    finderResults: '地図にはないが発車時刻表のある駅',
    offMap: 'この駅はまだ地図になく、発車時刻表だけを掲載しています。',
  },
  en: {
    operators: {
      toei: 'Toei Transportation',
      kobe: 'Kobe Municipal Subway',
      nagoya: 'Nagoya Municipal Subway',
      fukuoka: 'Fukuoka City Subway',
    },
    exact: 'Real train times',
    exactHint: 'Every train comes from the operator’s published timetable, not from an interval.',
    lookupLead:
      'For now this finds direct {operator} trains only, not journeys with a change. Other companies publish no train-by-train data here; use “Routes and fares” for them.',
    from: 'From station',
    to: 'To station',
    choose: 'Choose a station',
    swap: 'Swap the two stations',
    date: 'Date',
    departAfter: 'Leave after',
    loading: 'Downloading the timetable…',
    unavailable:
      'The {operator} timetable could not be read. You may be offline, or the data pack is not installed here. No trains are shown until it loads; everything else keeps working.',
    retry: 'Download again',
    officialPage: 'Check the operator’s page',
    needStations: 'Choose both stations to see the trains.',
    sameStation: 'Both stations are the same.',
    noDirect: 'No train runs between these stations without a change. Changes are not covered yet.',
    noneLeft: 'No direct train leaves after {time}.',
    nextTrain: 'Next train',
    lastTrain: 'Last train',
    firstTrain: 'First train',
    following: 'Trains after that',
    allDay: 'All {n} trains of the day',
    towards: 'Towards {station}',
    nextStop: 'next stop {station}',
    nextDay: 'next day',
    minutes: '{min} min',
    departs: 'Departs',
    arrives: 'Arrives',
    timeAtStation: 'Time',
    station: 'Station',
    noTime: 'not in the source',
    singleTimes:
      'The {operator} source gives one time per station and does not say whether it is the arrival or the departure. It is shown as published.',
    missingArrivals: 'Arrival times missing from the source are left blank, not estimated.',
    boardOnly:
      'The Nagoya source lists departures by station and direction. It does not say which times belong to the same train, so no arrival or travel time is given.',
    throughNote:
      'The direction is the last stop in this source. A train running through to another company may go further.',
    day: {
      weekday: 'weekday',
      saturday: 'Saturday',
      holiday: 'Sunday and holiday',
      saturday_holiday: 'weekend and holiday',
    },
    dayLabel: '{date}: {kind} timetable',
    dayButtons: 'See another kind of day',
    newYear: 'The New Year arrangement was checked against the operator’s notice.',
    newYearUnverified:
      'This day falls in the New Year period and the operator’s arrangement has not been checked. Actual times may differ.',
    excluded:
      'Special services run on this day and no train times could be verified. This does not mean that trains are suspended; see the operator’s notice.',
    expired: '{date} is past the end of this timetable, so no trains are shown.',
    stale:
      'Note: this timetable was checked on {checked}, {days} days before the chosen date. It may have been revised since.',
    noService:
      'There is no timetable data for {date}. This does not mean that trains are suspended; see the operator’s notice.',
    earlyHours:
      'Trains after midnight belong to the day before. These are the last trains of {date}.',
    heading: 'Departures',
    hour: 'Hour',
    minutesColumn: 'Minutes',
    noMoreToday: 'Today’s last train in this direction has left.',
    legend: 'Key',
    sourceHeading: 'Source and dates',
    checkedOn: 'Checked on {date}',
    validFrom: '{line}: in force from {date}',
    validFromUnknown: '{line}: the source gives no start date',
    license: 'Licence {license}',
    version: 'Data pack {version}',
    finderHeading: 'Departures in Fukuoka and Nagoya',
    finderLead: 'Stations in these cities are not on the map yet. Look them up here.',
    finderResults: 'Stations with departures that are not on the map',
    offMap: 'This station is not on the map yet. Only its departures are available.',
  },
};
