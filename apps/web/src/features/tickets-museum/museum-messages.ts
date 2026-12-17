import type { CommemorativeTemplateId, Locale } from '@senkiro/contracts';

export const CONNECTION_MESSAGES = {
  'zh-CN': {
    chooseMode: '同一张票覆盖多段',
    single: '返回单段收藏',
    pick: '添加一段乘车',
    add: '添加',
    remove: '移除',
    up: '上移',
    down: '下移',
    confirm: '确认所选乘车段使用同一张普通乘车券',
    requirements: '按实际乘车顺序选择。现支持同日、仅在一家 JR 与一家私铁之间换乘一次的连续乘车。',
    unavailable: '无法为所选乘车段匹配连络券。请核对所选乘车段的日期、顺序、换乘和运营方。',
    changed: '乘车记录已变化，请重新核对并确认。',
    savedCoverage: '收藏时确认的乘车范围',
    preview: '自动匹配连络券',
  },
  ja: {
    chooseMode: '1枚で複数区間をカバー',
    single: '1区間の収集に戻る',
    pick: '乗車区間を追加',
    add: '追加',
    remove: '削除',
    up: '上へ',
    down: '下へ',
    confirm: 'この全区間を1枚の普通乗車券で利用した',
    requirements:
      '実際の乗車順に選択してください。同じ日にJR 1社と私鉄1社の間で1回だけ乗り換えた連続区間に対応します。',
    unavailable:
      '連絡乗車券の様式を選べません。選択した区間の日付、順序、乗換駅、運行会社を確認してください。',
    changed: '乗車記録が変更されました。区間を確認し直してください。',
    savedCoverage: '収集時に確認した区間',
    preview: '連絡乗車券の様式を自動選択',
  },
  en: {
    chooseMode: 'One ticket for multiple rides',
    single: 'Back to single-ride collection',
    pick: 'Add a ride',
    add: 'Add',
    remove: 'Remove',
    up: 'Move up',
    down: 'Move down',
    confirm: 'Confirm one ordinary fare ticket covered these rides',
    requirements:
      'Select rides in travel order. The rides must be continuous, on the same day, with one change between one JR operator and one private railway.',
    unavailable:
      'A connection-ticket style could not be matched. Check the dates, order, transfers, and operators.',
    changed: 'The ride records changed. Review and confirm the coverage again.',
    savedCoverage: 'Ride coverage confirmed at collection',
    preview: 'Connection-ticket style matched',
  },
} as const;

export interface MuseumMessages {
  readonly moduleTitle: string;
  readonly moduleSubtitle: string;
  readonly honestyBanner: string;
  readonly navAlbum: string;
  readonly navCollect: string;
  readonly loading: string;
  readonly loadError: string;
  readonly retry: string;
  readonly emptyTitle: string;
  readonly emptyBody: string;
  readonly emptyCta: string;
  readonly countSummary: (total: number, detached: number) => string;
  readonly templateLabel: string;
  readonly templateNames: Readonly<Record<CommemorativeTemplateId, string>>;
  readonly templateDescriptions: Readonly<Record<CommemorativeTemplateId, string>>;
  readonly badgeDetached: string;
  readonly badgeLinked: string;
  readonly detachedNote: string;
  readonly openDetail: string;
  readonly backToAlbum: string;
  readonly detailHeading: string;
  readonly previewTemplateSwitch: string;
  readonly exportPng: string;
  readonly exportSvg: string;
  readonly exporting: string;
  readonly exportedStatus: (kind: string, dims: string) => string;
  readonly exportError: string;
  readonly openPoster: string;
  readonly posterUnavailableDetached: string;
  readonly posterUnavailableMissingRide: string;
  readonly posterHeading: string;
  readonly posterLead: string;
  readonly posterExportPng: string;
  readonly posterExportSvg: string;
  readonly backToDetail: string;
  readonly collectHeading: string;
  readonly collectSelectRide: string;
  readonly collectNoRides: string;
  readonly collectSeatLabel: string;
  readonly collectSeatPlaceholder: string;
  readonly collectRuleApplied: (rule: string) => string;
  readonly collectRuleStationFallback: string;
  readonly collectSave: string;
  readonly collectSaving: string;
  readonly collectCancel: string;
  readonly collectSaveError: string;
  readonly fieldOrigin: string;
  readonly fieldDestination: string;
  readonly fieldDate: string;
  readonly fieldSeat: string;
  readonly fieldSeatEmpty: string;
  readonly fieldWatermark: string;
  readonly fieldBarcode: string;
  readonly fieldBarcodeDisabled: string;
}

export const MUSEUM_MESSAGES: Readonly<Record<Locale, MuseumMessages>> = {
  'zh-CN': {
    moduleTitle: '纪念票收藏册',
    moduleSubtitle: '仿照各公司真实乘车券版式的非有效纪念车票与本地高清旅程海报',
    honestyBanner:
      '纪念车票永久绘制「SAMPLE · 記念用 · 乗車不可」，仅作个人纪念与足迹收藏，不包含任何条码或可乘车凭证。',
    navAlbum: '收藏册',
    navCollect: '新建收藏票',
    loading: '正在读取本地乘车记录与纪念票收藏…',
    loadError: '无法读取纪念票或行程快照：',
    retry: '重新读取',
    emptyTitle: '尚无已收藏的纪念车票',
    emptyBody:
      '从合格实乘记录中挑选一段旅程，选择青磁纹、昭和 B 型硬券或关西栗色典藏卡，保存并导出为本地高清图像。',
    emptyCta: '挑选实乘记录制作第一张纪念票',
    countSummary: (total, detached) =>
      detached > 0
        ? `共收藏 ${total} 张纪念票（其中 ${detached} 张已脱离原乘车记录，保留独立票面快照）`
        : `共收藏 ${total} 张纪念票`,
    templateLabel: '票面模板',
    templateNames: {
      'jnr-seiji': '国铁/JR 风青磁纹',
      'showa-b-ticket': '昭和 B 型硬券（剪票钳口）',
      'kansai-maroon': '关西私铁栗色典藏卡',
    },
    templateDescriptions: {
      'jnr-seiji': '青磁地纹双线框与几何折线防伪底纹，突出长站名与都区市内规则显示。',
      'showa-b-ticket': '和纸厚卡材质与右侧检票剪口轮廓，搭配独立印章区避免遮挡文字。',
      'kansai-maroon': '深栗色漆框配仿金箔双边线，适合典藏跨社旅程与高清海报展示。',
    },
    badgeDetached: '脱离快照',
    badgeLinked: '已关联行程',
    detachedNote:
      '此纪念票对应的原乘车记录已不存在或被删除，但票面快照仍完整保留，可继续预览与导出。由于缺乏有效行程点亮快照，无法生成旅程海报。',
    openDetail: '查看详情与导出',
    backToAlbum: '返回收藏册',
    detailHeading: '纪念票详情与本地导出',
    previewTemplateSwitch: '切换版式预览',
    exportPng: '下载高清 PNG（2x）',
    exportSvg: '下载矢量 SVG',
    exporting: '正在本地生成图像…',
    exportedStatus: (kind, dims) => `已本地导出 ${kind}（${dims}）`,
    exportError: '本地导出失败：',
    openPoster: '生成一键高清旅程海报',
    posterUnavailableDetached: '已脱离原乘车记录的票面快照无法关联实时行程点亮数据。',
    posterUnavailableMissingRide: '该乘车记录不在当前筛选条件下的合格快照中。',
    posterHeading: '高清旅程纪念海报',
    posterLead:
      '以下海报在本地基于同一合格实乘快照与点亮区段生成，包含真实已知营业里程与未披露区间声明。',
    posterExportPng: '下载高清海报 PNG（2x）',
    posterExportSvg: '下载海报 SVG',
    backToDetail: '返回车票详情',
    collectHeading: '从合格实乘记录制作纪念票',
    collectSelectRide: '选择合格实乘记录',
    collectNoRides: '当前没有可用于制作纪念票的合格实乘记录。',
    collectSeatLabel: '席别 / 纪念备注（可选，留空即未指定）',
    collectSeatPlaceholder: '例如：指定席 / 自由席（可留空）',
    collectRuleApplied: (rule) => `已适用已核实规则：${rule}（原上下车站证据保持不变）`,
    collectRuleStationFallback:
      '缺少中心站营业公里（>200 km）或区外折返核验证据，票面诚实显示实站名。',
    collectSave: '保存至收藏册',
    collectSaving: '正在保存…',
    collectCancel: '取消',
    collectSaveError: '保存失败：',
    fieldOrigin: '票面起点',
    fieldDestination: '票面终点',
    fieldDate: '乘车日期',
    fieldSeat: '席别 / 备注',
    fieldSeatEmpty: '未指定（null）',
    fieldWatermark: '永久水印',
    fieldBarcode: '机读条码',
    fieldBarcodeDisabled: '永久禁用（allowsBarcode: false）',
  },
  ja: {
    moduleTitle: '記念きっぷ収蔵帳',
    moduleSubtitle: '各社の実際の乗車券様式にならった無効な記念きっぷとローカル高精細ポスター',
    honestyBanner:
      '記念きっぷには常に「SAMPLE · 記念用 · 乗車不可」を描画します。乗車券としては使えず、バーコード等は一切含みません。',
    navAlbum: '収蔵帳',
    navCollect: '新しく収蔵する',
    loading: 'ローカルの乗車記録と記念きっぷを読み込み中…',
    loadError: '記念きっぷまたは旅程スナップショットを読み込めませんでした：',
    retry: '再試行',
    emptyTitle: '収蔵された記念きっぷはまだありません',
    emptyBody:
      '適格な実乗記録から1件を選び、青磁地紋・昭和B型硬券・関西マルーン典蔵カードのいずれかで保存・書き出しできます。',
    emptyCta: '実乗記録から最初の1枚を作成する',
    countSummary: (total, detached) =>
      detached > 0
        ? `収蔵 ${total} 枚（うち ${detached} 枚は元記録から独立したスナップショット）`
        : `収蔵 ${total} 枚`,
    templateLabel: 'きっぷ様式',
    templateNames: {
      'jnr-seiji': '国鉄／JR風 青磁地紋',
      'showa-b-ticket': '昭和 B 型硬券（入鋏痕）',
      'kansai-maroon': '関西私鉄マルーン典蔵カード',
    },
    templateDescriptions: {
      'jnr-seiji': '青磁色の幾何地紋と二重枠。長大駅名や都区市内ルールを明瞭に組版。',
      'showa-b-ticket': '厚紙風の地色と右縁の入鋏切り欠き。文字と重ならない独立印章配置。',
      'kansai-maroon': '深栗色の漆調枠と真鍮罫線による典蔵カード様式。',
    },
    badgeDetached: '独立スナップショット',
    badgeLinked: '実乗記録と連携',
    detachedNote:
      '元の乗車記録は削除または対象外となりましたが、券面スナップショットは保持されています。プレビュー・書き出しは可能ですが、旅程ポスターは生成できません。',
    openDetail: '詳細と書き出し',
    backToAlbum: '収蔵帳に戻る',
    detailHeading: '記念きっぷ詳細とローカル書き出し',
    previewTemplateSwitch: '様式のプレビュー切替',
    exportPng: '高精細 PNG を保存（2x）',
    exportSvg: 'ベクター SVG を保存',
    exporting: 'ローカル画像を生成中…',
    exportedStatus: (kind, dims) => `${kind} をローカル保存しました（${dims}）`,
    exportError: '書き出しに失敗しました：',
    openPoster: 'ワンクリック高精細ポスターを開く',
    posterUnavailableDetached:
      '元記録と切り離された券面スナップショットではポスターを生成できません。',
    posterUnavailableMissingRide:
      '現在の条件のスナップショット内に対象の実乗記録が見つかりません。',
    posterHeading: '高精細・旅の記録ポスター',
    posterLead: '同一の適格スナップショットと点灯区間データのみから端末内で生成されます。',
    posterExportPng: '高精細ポスター PNG（2x）を保存',
    posterExportSvg: 'ポスター SVG を保存',
    backToDetail: 'きっぷ詳細に戻る',
    collectHeading: '実乗記録から記念きっぷを作成',
    collectSelectRide: '適格な実乗記録を選択',
    collectNoRides: '記念きっぷを作成できる適格な実乗記録がありません。',
    collectSeatLabel: '座席・メモ（任意・空欄可）',
    collectSeatPlaceholder: '例：指定席 / 自由席（空欄可）',
    collectRuleApplied: (rule) => `確認済み規則を適用：${rule}（実乗駅IDは保持）`,
    collectRuleStationFallback:
      '中心駅からの営業キロ（200km超）および発着経路の確認証拠がないため、実駅名を表示します。',
    collectSave: '収蔵帳に保存',
    collectSaving: '保存中…',
    collectCancel: 'キャンセル',
    collectSaveError: '保存に失敗しました：',
    fieldOrigin: '券面発駅',
    fieldDestination: '券面着駅',
    fieldDate: '乗車日',
    fieldSeat: '座席・種別',
    fieldSeatEmpty: '指定なし（null）',
    fieldWatermark: '固定透かし',
    fieldBarcode: '機械読取コード',
    fieldBarcodeDisabled: '恒久無効（allowsBarcode: false）',
  },
  en: {
    moduleTitle: 'Keepsake Album',
    moduleSubtitle:
      'Non-valid keepsake tickets modelled on real operator faces & local HD journey posters',
    honestyBanner:
      'Every keepsake permanently draws "SAMPLE · 記念用 · 乗車不可" into its artwork and disables all barcodes, QR, Aztec, Code128, and PDF417.',
    navAlbum: 'Album',
    navCollect: 'Collect Ticket',
    loading: 'Loading local ride records and saved keepsake tickets…',
    loadError: 'Failed to load tickets or journey snapshot: ',
    retry: 'Retry',
    emptyTitle: 'No keepsake tickets saved yet',
    emptyBody:
      'Select an eligible logged ride, choose Seiji Guilloché, Showa Type-B Card, or Kansai Maroon, then save and export locally.',
    emptyCta: 'Create first keepsake from a ride',
    countSummary: (total, detached) =>
      detached > 0
        ? `${total} saved keepsake(s) (${detached} detached snapshot preserved independently)`
        : `${total} saved keepsake(s)`,
    templateLabel: 'Ticket edition',
    templateNames: {
      'jnr-seiji': 'JNR-Inspired Seiji Guilloché',
      'showa-b-ticket': 'Showa Type-B Card (Punch Notch)',
      'kansai-maroon': 'Kansai Maroon Collector Card',
    },
    templateDescriptions: {
      'jnr-seiji':
        'Celadon guilloché lattice with crisp double rules and multi-line station layout.',
      'showa-b-ticket':
        'Warm card stock with an authentic inward right-edge conductor punch notch.',
      'kansai-maroon':
        'Deep Kansai lacquer border with brass filigree rules and ivory certificate face.',
    },
    badgeDetached: 'Detached snapshot',
    badgeLinked: 'Ride linked',
    detachedNote:
      'The original ride record was removed, yet this ticket snapshot remains preserved for viewing and export. Journey posters require a live linked ride.',
    openDetail: 'Open & Export',
    backToAlbum: 'Back to Album',
    detailHeading: 'Ticket Detail & Local Export',
    previewTemplateSwitch: 'Preview edition switch',
    exportPng: 'Download HD PNG (2x)',
    exportSvg: 'Download SVG',
    exporting: 'Generating local export…',
    exportedStatus: (kind, dims) => `Exported ${kind} locally (${dims})`,
    exportError: 'Export failed: ',
    openPoster: 'Open HD Journey Poster',
    posterUnavailableDetached: 'Detached snapshots have no linked ride for journey illumination.',
    posterUnavailableMissingRide: 'Linked ride is outside the current eligible snapshot filter.',
    posterHeading: 'HD Journey Keepsake Poster',
    posterLead:
      'Rendered locally from your eligible journey snapshot, segment illumination, and honest km coverage.',
    posterExportPng: 'Download HD Poster PNG (2x)',
    posterExportSvg: 'Download Poster SVG',
    backToDetail: 'Back to Ticket',
    collectHeading: 'Collect Keepsake from Eligible Ride',
    collectSelectRide: 'Choose an eligible ride',
    collectNoRides: 'No eligible rides are available in the current journey snapshot.',
    collectSeatLabel: 'Seat / class note (optional, blank stays null)',
    collectSeatPlaceholder: 'e.g. Reserved / Non-reserved (leave blank)',
    collectRuleApplied: (rule) => `Verified rule applied: ${rule} (ride station IDs unchanged)`,
    collectRuleStationFallback:
      'No verified central-station operating km (>200 km) and routing proviso evidence attached; displaying exact station names.',
    collectSave: 'Save to Album',
    collectSaving: 'Saving…',
    collectCancel: 'Cancel',
    collectSaveError: 'Failed to save ticket: ',
    fieldOrigin: 'Ticket origin',
    fieldDestination: 'Ticket destination',
    fieldDate: 'Travel date',
    fieldSeat: 'Class / note',
    fieldSeatEmpty: 'Unspecified (null)',
    fieldWatermark: 'Permanent watermark',
    fieldBarcode: 'Machine-readable codes',
    fieldBarcodeDisabled: 'Permanently disabled (allowsBarcode: false)',
  },
};
