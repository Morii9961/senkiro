import type { DataNature, JourneyFailureCode, Locale } from '@senkiro/contracts';
import type { BuildRideLegFailureReason } from './manual-segment-builder.ts';

export interface JourneyStrings {
  readonly title: string;
  readonly addManualRide: string;
  readonly reviewDraftsTitle: string;
  readonly editRideTitle: string;
  readonly metrics: {
    readonly segmentCoverage: string;
    readonly knownKmCoverage: string;
    readonly visitedStations: string;
    readonly municipalities: string;
    readonly prefectures: string;
    readonly vehicleSeries: string;
    readonly complete: string;
    readonly incomplete: string;
    readonly noKnownKm: string;
    readonly unknownKmCount: string;
    readonly unknownKmDisclosure: string;
  };
  readonly timeline: {
    readonly heading: string;
    readonly keyboardHint: string;
    readonly emptyTitle: string;
    readonly emptyBody: string;
    readonly freeFare: string;
    readonly fareUnknown: string;
    readonly noVehicleConfirmed: string;
    readonly confirmedVehicle: string;
    readonly segmentsUnit: string;
    readonly kmUnit: string;
    readonly historicalUnmapped: string;
    readonly edit: string;
    readonly undo: string;
    readonly delete: string;
    readonly confirmDelete: string;
    readonly cancelDelete: string;
    readonly inspectVehicle: string;
    readonly focusOnMap: string;
  };
  readonly composer: {
    readonly lineLabel: string;
    readonly dateLabel: string;
    readonly directionLabel: string;
    readonly forward: string;
    readonly reverse: string;
    readonly segmentsLabel: string;
    readonly selectAll: string;
    readonly clearAll: string;
    readonly fareLabel: string;
    readonly farePlaceholder: string;
    readonly fareFreeHint: string;
    readonly vehicleLabel: string;
    readonly vehicleNone: string;
    readonly vehiclePreviewHint: string;
    readonly notesLabel: string;
    readonly previewSummary: string;
    readonly originToDest: string;
    readonly unknownEndpoint: string;
    readonly involvedLines: string;
    readonly nonContiguousWarning: string;
    readonly splitIntoLegs: string;
    readonly missingSegmentsTag: string;
    readonly backfillButton: string;
    readonly applyBackfill: string;
    readonly skipLeg: string;
    readonly includeLeg: string;
    readonly allSkippedWarning: string;
    readonly invalidDateError: string;
    readonly emptySegmentsError: string;
    readonly invalidFareError: string;
    readonly confirmSave: string;
    readonly saving: string;
    readonly saveEdits: string;
    readonly cancel: string;
    readonly selfReportedNotice: string;
    readonly reviewDraftsNotice: string;
    readonly preservingEvidenceNotice: string;
    readonly syntheticBlockedBadge: string;
    readonly syntheticDisclosure: string;
    readonly switchToManual: string;
    readonly legErrorSummary: string;
    readonly reasonLabels: Readonly<Record<BuildRideLegFailureReason, string>>;
    readonly dataNatureLabels: Readonly<Record<DataNature, string>>;
  };
  readonly failures: Readonly<Record<JourneyFailureCode, string>>;
}

export const JOURNEY_MESSAGES: Readonly<Record<Locale, JourneyStrings>> = {
  'zh-CN': {
    title: '个人乘车足迹与时间轴',
    addManualRide: '手动记录区段',
    reviewDraftsTitle: 'Route 方案逐腿审阅与补录',
    editRideTitle: '编辑已保存的乘车记录',
    metrics: {
      segmentCoverage: '区段完乘',
      knownKmCoverage: '已知营业里程',
      visitedStations: '实访车站',
      municipalities: '市区町村',
      prefectures: '都道府县',
      vehicleSeries: '已确认车型',
      complete: '已完乘',
      incomplete: '未完乘',
      noKnownKm: '无已知营业里程',
      unknownKmCount: '含 {count} 段未披露营业里程',
      unknownKmDisclosure: '未披露营业里程的区段不计入公里分母，但仍计入区段完乘率分母。',
    },
    timeline: {
      heading: '乘车时间轴',
      keyboardHint: '支持方向键 ↑/↓、Home/End 浏览并按 Enter 定位路线',
      emptyTitle: '暂无实乘记录',
      emptyBody: '从 Route 方案保存或点击「手动记录区段」，即可在本地记录你的真实乘车轨迹。',
      freeFare: '¥0（免费）',
      fareUnknown: '票价未知',
      noVehicleConfirmed: '未确认车型',
      confirmedVehicle: '实乘车型',
      segmentsUnit: '段',
      kmUnit: 'km',
      historicalUnmapped: '含当前目录未映射的历史区段（保留原始 ID）',
      edit: '编辑',
      undo: '撤销',
      delete: '删除',
      confirmDelete: '确认删除',
      cancelDelete: '取消',
      inspectVehicle: '查看图鉴',
      focusOnMap: '地图定位',
    },
    composer: {
      lineLabel: '选择线路',
      dateLabel: '乘车日期',
      directionLabel: '乘车方向',
      forward: '正向',
      reverse: '反向',
      segmentsLabel: '连续区段（点选形成连贯区间）',
      selectAll: '全选线路',
      clearAll: '清空',
      fareLabel: '实际付款（日元，留空=未知，0=免费）',
      farePlaceholder: '留空表示未知；0 表示免费',
      fareFreeHint: '当前输入 0 日元（记为免费）；留空则为 null。',
      vehicleLabel: '确认实乘车型（可选 · 仅保存时计入）',
      vehicleNone: '不确认 / 暂留空（null）',
      vehiclePreviewHint: '仅在此确认并保存后才会增加「已乘车型数」；浏览图鉴不会产生记录。',
      notesLabel: '乘车备注（可选）',
      previewSummary: '录入回显',
      originToDest: '起终站',
      unknownEndpoint: '待选择连续区段',
      involvedLines: '涉及线路',
      nonContiguousWarning:
        '所选区段分为 {chains} 段不连续区间，请分腿保存或调整选段使其首尾相连。',
      splitIntoLegs: '拆分为 {chains} 腿并逐腿提交',
      missingSegmentsTag: '缺少区段（missing-segments）',
      backfillButton: '手动补录区段',
      applyBackfill: '应用补录区段',
      skipLeg: '跳过本腿',
      includeLeg: '已选入',
      allSkippedWarning: '所有腿均已跳过或缺少区段，禁止空保存。',
      invalidDateError: '请输入有效的 YYYY-MM-DD 公历乘车日期。',
      emptySegmentsError: '请至少选择 1 个区段。',
      invalidFareError: '实际付款金额须为非负整数或留空。',
      confirmSave: '确认保存实乘',
      saving: '正在写入...',
      saveEdits: '保存修改',
      cancel: '取消',
      selfReportedNotice: '手动录入记录以「用户自述」为来源标记，不冒充运营商核验。',
      reviewDraftsNotice: '保留各候选腿原始来源与有效期（synthetic 方案禁止入个人实乘）。',
      preservingEvidenceNotice: '保留原记录来源、有效期、车次与拓扑方向，仅更新修改项。',
      syntheticBlockedBadge: '合成方案（禁止入个人实乘）',
      syntheticDisclosure:
        '来源为 synthetic（合成）的候选方案仅用于演示，不得确认为个人真实乘车记录。',
      switchToManual: '改用独立手动录入',
      legErrorSummary: '第 {index} 腿（{label}）无法构造：{reason}。已阻止整批保存。',
      reasonLabels: {
        'invalid-date': '乘车日期格式无效（需为 YYYY-MM-DD）',
        'empty-segments': '缺少有效区段',
        'unknown-segment': '包含当前目录中不存在的区段 ID',
        'duplicate-segment': '包含重复的区段 ID',
        'non-contiguous': '所选区段拓扑不连续',
        'endpoint-mismatch': '区段序列与指定上下车站不相符',
        'synthetic-draft': '合成方案（synthetic）不得计入个人实乘统计',
        'invalid-fare': '实付金额须为非负整数或留空',
      },
      dataNatureLabels: {
        official: '官方时刻',
        'licensed-third-party': '授权第三方',
        derived: '路网推导',
        'manual-verified': '人工核验',
        synthetic: '合成方案',
        unknown: '用户自述',
      },
    },
    failures: {
      INVALID_INPUT: '输入数据校验未通过，未写入任何记录。',
      NOT_FOUND: '目标乘车记录不存在或没有可撤销的历史。',
      CONFLICT: '确认键冲突（同键异内容），请刷新或取消后重试。',
      UNSUPPORTED_VERSION: '不支持的数据或目录版本。',
      INVALID_BACKUP: '备份数据格式无效。',
      REPLACE_CONFIRMATION_REQUIRED: '需要明确确认才可替换现有库。',
      STORAGE_FAILURE: '本地存储写入失败，已保留原状态（可点击确认安全重试）。',
    },
  },
  ja: {
    title: '乗車記録・タイムライン',
    addManualRide: '区間を手動記録',
    reviewDraftsTitle: 'Route 候補の確認と欠損区間の補完',
    editRideTitle: '保存済み乗車記録を編集',
    metrics: {
      segmentCoverage: '区間完乗率',
      knownKmCoverage: '既知営業キロ',
      visitedStations: '実訪問駅',
      municipalities: '市区町村',
      prefectures: '都道府県',
      vehicleSeries: '確認済み車種',
      complete: '完乗',
      incomplete: '未完乗',
      noKnownKm: '既知営業キロなし',
      unknownKmCount: '営業キロ未公表 {count} 区間を含む',
      unknownKmDisclosure:
        '未披露営業里程的区段不计入公里分母（営業キロ未公表の区間はキロ分母から除外されます）。',
    },
    timeline: {
      heading: '乗車タイムライン',
      keyboardHint: '矢印キー ↑/↓・Home/End で移動、Enter で地図にフォーカス',
      emptyTitle: '乗車記録はまだありません',
      emptyBody: 'Route 検索から記録するか「区間を手動記録」で乗車履歴を追加できます。',
      freeFare: '¥0（無料）',
      fareUnknown: '運賃不明',
      noVehicleConfirmed: '車種未確認',
      confirmedVehicle: '確認車種',
      segmentsUnit: '区間',
      kmUnit: 'km',
      historicalUnmapped: '現行カタログ未対応の歴史区間を含みます（元IDを保持）',
      edit: '編集',
      undo: '元に戻す',
      delete: '削除',
      confirmDelete: '削除を確定',
      cancelDelete: 'キャンセル',
      inspectVehicle: '車両図鑑',
      focusOnMap: '地図で確認',
    },
    composer: {
      lineLabel: '路線を選択',
      dateLabel: '乗車日',
      directionLabel: '乗車方向',
      forward: '順方向',
      reverse: '逆方向',
      segmentsLabel: '連続区間を選択',
      selectAll: '全区間',
      clearAll: 'クリア',
      fareLabel: '支払運賃（円・空欄=不明、0=無料）',
      farePlaceholder: '空欄で不明 / 0 で無料',
      fareFreeHint: '0円は無料として記録されます（空欄は null）。',
      vehicleLabel: '実乗車種を確認（任意・保存時のみ反映）',
      vehicleNone: '未指定（null）',
      vehiclePreviewHint: '図鑑の閲覧だけでは乗車数に計上されません。',
      notesLabel: 'メモ（任意）',
      previewSummary: '入力確認',
      originToDest: '発着駅',
      unknownEndpoint: '連続区間を選択してください',
      involvedLines: '対象路線',
      nonContiguousWarning:
        '選択区間が {chains} 箇所に分断されています。分割保存または連続選択してください。',
      splitIntoLegs: '{chains} 区間に分割して確認・保存',
      missingSegmentsTag: '区間情報なし（missing-segments）',
      backfillButton: '手動で区間補完',
      applyBackfill: '補完区間を適用',
      skipLeg: 'スキップ',
      includeLeg: '保存対象',
      allSkippedWarning: '有効な区間が選択されていません（空保存不可）。',
      invalidDateError: '有効な YYYY-MM-DD の日付を入力してください。',
      emptySegmentsError: '1つ以上の区間を選択してください。',
      invalidFareError: '運賃は 0 以上の数値または空欄にしてください。',
      confirmSave: '乗車記録を保存',
      saving: '保存中...',
      saveEdits: '変更を保存',
      cancel: 'キャンセル',
      selfReportedNotice:
        '手動記録は利用者自己申告として保存され、事業者公式確認とは区別されます。',
      reviewDraftsNotice: '各候補の元の出典・有効期間を保持します（synthetic は保存不可）。',
      preservingEvidenceNotice:
        '元の出典・有効期間・列車番号・進行方向を保持し、編集項目のみ更新します。',
      syntheticBlockedBadge: '合成データ（個人記録へ保存不可）',
      syntheticDisclosure:
        'provenance が synthetic の候補は参考用であり、個人の乗車記録として確定できません。',
      switchToManual: '独立した手動記録へ切替',
      legErrorSummary:
        '第 {index} 区間（{label}）を構築できません：{reason}。一括保存を中止しました。',
      reasonLabels: {
        'invalid-date': '有効な YYYY-MM-DD 日付を指定してください',
        'empty-segments': '有効な区間が選択されていません',
        'unknown-segment': '現在のカタログに存在しない区間 ID が含まれています',
        'duplicate-segment': '重複した区間 ID が含まれています',
        'non-contiguous': '選択区間の接続が連続していません',
        'endpoint-mismatch': '区間列と指定された乗降駅が一致しません',
        'synthetic-draft': 'synthetic データは個人統計に計上できません',
        'invalid-fare': '支払運賃は 0 以上の整数または空欄にしてください',
      },
      dataNatureLabels: {
        official: '公式データ',
        'licensed-third-party': '許諾済み第三者',
        derived: '経路推定',
        'manual-verified': '手動確認',
        synthetic: '合成候補',
        unknown: '自己申告',
      },
    },
    failures: {
      INVALID_INPUT: '入力が不正なため保存されませんでした。',
      NOT_FOUND: '対象の記録または取り消し履歴が見つかりません。',
      CONFLICT: '確認キーが競合しました。',
      UNSUPPORTED_VERSION: '未対応のバージョンです。',
      INVALID_BACKUP: 'バックアップ形式が不正です。',
      REPLACE_CONFIRMATION_REQUIRED: '置換の確認が必要です。',
      STORAGE_FAILURE: 'ローカル保存に失敗しました（元のデータは保持されています）。',
    },
  },
  en: {
    title: 'Journey Log & Timeline',
    addManualRide: 'Log segments manually',
    reviewDraftsTitle: 'Review route legs & backfill missing segments',
    editRideTitle: 'Edit saved ride',
    metrics: {
      segmentCoverage: 'Segment coverage',
      knownKmCoverage: 'Known operating km',
      visitedStations: 'Visited stations',
      municipalities: 'Municipalities',
      prefectures: 'Prefectures',
      vehicleSeries: 'Confirmed series',
      complete: 'Complete',
      incomplete: 'Incomplete',
      noKnownKm: 'No known operating km',
      unknownKmCount: '{count} undisclosed-km segments',
      unknownKmDisclosure:
        'Segments without disclosed operating km are excluded from the km denominator but kept in segment counts.',
    },
    timeline: {
      heading: 'Ride timeline',
      keyboardHint: 'Use ↑/↓, Home/End to navigate, Enter to focus on map',
      emptyTitle: 'No rides recorded yet',
      emptyBody:
        'Save a trip from Route or click "Log segments manually" to start your personal railway log.',
      freeFare: '¥0 (free)',
      fareUnknown: 'Fare unknown',
      noVehicleConfirmed: 'Series unconfirmed',
      confirmedVehicle: 'Confirmed series',
      segmentsUnit: 'seg',
      kmUnit: 'km',
      historicalUnmapped: 'Includes unmapped historical segments (original IDs retained)',
      edit: 'Edit',
      undo: 'Undo',
      delete: 'Delete',
      confirmDelete: 'Confirm delete',
      cancelDelete: 'Cancel',
      inspectVehicle: 'View series',
      focusOnMap: 'Show on map',
    },
    composer: {
      lineLabel: 'Select line',
      dateLabel: 'Travel date',
      directionLabel: 'Direction',
      forward: 'Forward',
      reverse: 'Reverse',
      segmentsLabel: 'Contiguous segments',
      selectAll: 'Select all',
      clearAll: 'Clear',
      fareLabel: 'Fare paid (JPY, blank = unknown, 0 = free)',
      farePlaceholder: 'Blank = unknown, 0 = free',
      fareFreeHint: '0 JPY records a free ride; blank records null.',
      vehicleLabel: 'Confirm vehicle series (optional, saved on confirm only)',
      vehicleNone: 'Leave unconfirmed (null)',
      vehiclePreviewHint: 'Browsing the 3D catalog never increments ridden vehicle counts.',
      notesLabel: 'Notes (optional)',
      previewSummary: 'Entry summary',
      originToDest: 'Origin → Destination',
      unknownEndpoint: 'Select contiguous segments',
      involvedLines: 'Lines involved',
      nonContiguousWarning:
        'Selected segments split into {chains} disconnected chains. Split into legs or adjust selection.',
      splitIntoLegs: 'Split into {chains} legs and save',
      missingSegmentsTag: 'Missing segments',
      backfillButton: 'Backfill manually',
      applyBackfill: 'Apply backfilled segment',
      skipLeg: 'Skip leg',
      includeLeg: 'Included',
      allSkippedWarning: 'Cannot save with zero valid legs.',
      invalidDateError: 'Enter a valid YYYY-MM-DD calendar date.',
      emptySegmentsError: 'Select at least 1 track segment.',
      invalidFareError: 'Fare must be a non-negative integer or blank.',
      confirmSave: 'Confirm & save ride',
      saving: 'Saving...',
      saveEdits: 'Save changes',
      cancel: 'Cancel',
      selfReportedNotice:
        'Manual entries carry self-reported provenance and never impersonate operator verification.',
      reviewDraftsNotice:
        'Preserves each leg provenance and validity (synthetic drafts are blocked).',
      preservingEvidenceNotice:
        'Preserves existing provenance, validity, train number and directions; updates edited fields only.',
      syntheticBlockedBadge: 'Synthetic plan (blocked)',
      syntheticDisclosure:
        'Plans with synthetic provenance are demonstration-only and cannot be confirmed as personal rides.',
      switchToManual: 'Switch to manual entry',
      legErrorSummary: 'Leg #{index} ({label}) failed: {reason}. Batch save was blocked.',
      reasonLabels: {
        'invalid-date': 'Enter a valid YYYY-MM-DD calendar date',
        'empty-segments': 'No valid segments provided',
        'unknown-segment': 'Contains segment ID(s) missing from catalog',
        'duplicate-segment': 'Contains duplicate segment ID(s)',
        'non-contiguous': 'Selected segments are not topologically contiguous',
        'endpoint-mismatch': 'Segment sequence does not match origin and destination stations',
        'synthetic-draft': 'Synthetic proposals cannot enter personal ride history',
        'invalid-fare': 'Fare must be a non-negative integer or blank',
      },
      dataNatureLabels: {
        official: 'Official',
        'licensed-third-party': 'Licensed 3rd-party',
        derived: 'Derived',
        'manual-verified': 'Manual-verified',
        synthetic: 'Synthetic',
        unknown: 'Self-reported',
      },
    },
    failures: {
      INVALID_INPUT: 'Invalid ride input; nothing was saved.',
      NOT_FOUND: 'Ride or undo history not found.',
      CONFLICT: 'Confirmation key conflict; retry with a fresh review.',
      UNSUPPORTED_VERSION: 'Unsupported catalog or backup version.',
      INVALID_BACKUP: 'Invalid backup payload.',
      REPLACE_CONFIRMATION_REQUIRED: 'Confirmation required before replacing local data.',
      STORAGE_FAILURE: 'Local storage failed; existing records preserved (safe to retry).',
    },
  },
};
