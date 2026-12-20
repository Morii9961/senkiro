import type { Locale } from '@senkiro/contracts';
import type { IdentificationFeatureKey } from '@senkiro/rolling-stock/catalog';

export interface VehiclesStrings {
  readonly heading: string;
  readonly previewNotice: string;
  readonly filterFeatured: string;
  readonly filterAll: string;
  readonly filterRiddenOnly: string;
  readonly riddenBadge: string;
  readonly notRiddenBadge: string;
  readonly confidenceVerified: string;
  readonly confidenceRepresentative: string;
  readonly confidenceUnknown: string;
  readonly modelVerifiedDim: string;
  readonly modelRepresentative: string;
  readonly seriesCodeLabel: string;
  readonly servicePeriodLabel: string;
  readonly formationLabel: string;
  readonly assignedLinesLabel: string;
  readonly dimensionsLabel: string;
  readonly archiveLabel: string;
  readonly sourcesLabel: string;
  readonly sourceOriginal: string;
  readonly sourceTerms: string;
  readonly sourceOfficialUse: string;
  readonly sourceProceduralUse: string;
  readonly confirmSectionTitle: string;
  readonly selectRideLabel: string;
  readonly selectRidePlaceholder: string;
  readonly eligibleRides: string;
  readonly uncertainRides: string;
  readonly confirmedRides: string;
  readonly noEligibleRides: string;
  readonly uncertainRideHint: string;
  readonly noRidesAvailable: string;
  readonly confirmRiddenBtn: string;
  readonly clearRiddenBtn: string;
  readonly alreadyAssignedHint: string;
  readonly backToList: string;
  readonly carsUnit: string;
  readonly prevSeries: string;
  readonly nextSeries: string;
  readonly modelFigureBadge: string;
  readonly modelFigureCaptionPrefix: string;
  readonly photoSectionTitle: string;
  readonly photoFigureBadge: string;
  readonly photoLoadFailed: string;
  readonly noPhotoNotice: string;
  readonly photoAuthorLabel: string;
  readonly photoAttributionLabel: string;
  readonly photoLicenseLabel: string;
  readonly photoVariantLabel: string;
  readonly photoDateLabel: string;
  readonly photoModificationLabel: string;
  readonly photoViewFilePage: string;
  readonly featureKeys: Readonly<Record<IdentificationFeatureKey, string>>;
  readonly contrast223225Title: string;
  readonly contrastFeatureLabel: string;
  readonly contrast223Label: string;
  readonly contrast225Label: string;
  readonly serviceFilterLabel: string;
  readonly serviceFilterLabelGeneral: string;
  readonly serviceFilterScopeHint: string;
  readonly serviceFilterScopeFallback: string;
  readonly serviceFilterAll: string;
  readonly searchLabel: string;
  readonly searchPlaceholder: string;
  readonly clearSearch: string;
  readonly serviceCandidatesTitle: string;
  readonly externalCandidatesLabel: string;
  readonly evidenceGapTitle: string;
  readonly manualSearchTitle: string;
  readonly manualSearchEmpty: string;
  readonly badgeServiceCandidate: string;
  readonly badgeManualOutside: string;
  readonly badgeManualInside: string;
  readonly badgeManualPlain: string;
}

export const VEHICLES_MESSAGES: Readonly<Record<Locale, VehiclesStrings>> = {
  'zh-CN': {
    heading: '列车与车辆 3D 图鉴',
    previewNotice: '浏览与预览 3D 车体不会产生乘车记录；仅在下方显式确认后才计入已乘车型。',
    filterFeatured: '主力六系',
    filterAll: '含归档全系列',
    filterRiddenOnly: '仅看已实乘',
    riddenBadge: '已实乘',
    notRiddenBadge: '未确认实乘',
    confidenceVerified: '官方事实已核实',
    confidenceRepresentative: '代表性参考数据',
    confidenceUnknown: '部分参数未知',
    modelVerifiedDim: '已核实尺寸 · 3D 示意模型',
    modelRepresentative: '代表性外观 3D 示意',
    seriesCodeLabel: '系列代码',
    servicePeriodLabel: '运营年代',
    formationLabel: '常见编组',
    assignedLinesLabel: '代表关联线路',
    dimensionsLabel: '主要尺寸（mm）',
    archiveLabel: 'Lab 归档去重来源',
    sourcesLabel: '官方事实来源与许可',
    sourceOriginal: '来源原文与署名',
    sourceTerms: '使用条款',
    sourceOfficialUse: '运营方公开规格，仅引用事实，未使用标志或官方图片。',
    sourceProceduralUse: 'AGPL-3.0-only（Lab A 构建器采用 MIT / CC BY 4.0 双重许可）',
    confirmSectionTitle: '确认实乘车型',
    selectRideLabel: '选择一条已保存的乘车记录',
    selectRidePlaceholder: '请选择乘车记录',
    eligibleRides: '线路匹配的候选',
    uncertainRides: '资料不足，需自行核实',
    confirmedRides: '已确认此车型',
    noEligibleRides: '没有可确认的记录。线路或日期不符、已有其他车型的记录不可选。',
    uncertainRideHint: '现有资料不足。请确认你记得实际乘坐的是此车型。',
    noRidesAvailable: '暂无可关联的乘车记录，请先在 Journey 记录乘车。',
    confirmRiddenBtn: '确认为本次实乘车型',
    clearRiddenBtn: '清除该次记录车型',
    alreadyAssignedHint: '所选乘车记录当前已绑定此车型。',
    backToList: '返回图鉴列表',
    carsUnit: '辆',
    prevSeries: '上一系',
    nextSeries: '下一系',
    modelFigureBadge: '3D 示意模型（非实拍）',
    modelFigureCaptionPrefix: '3D 模型范围：',
    photoSectionTitle: '已许可实拍照片',
    photoFigureBadge: '实拍照片（非 3D 模型）',
    photoLoadFailed: '实拍缩略图当前无法加载，可通过下方文件页链接查看原件。',
    noPhotoNotice: '该归档车系暂无已纳入许可的实拍照片，请参考下方官方车型资料链接。',
    photoAuthorLabel: '作者与平台',
    photoAttributionLabel: '署名原文',
    photoLicenseLabel: '许可与出处',
    photoVariantLabel: '匹配番台与涂装',
    photoDateLabel: '拍摄 / 上传日期',
    photoModificationLabel: '修改说明',
    photoViewFilePage: 'Commons 文件页',
    featureKeys: {
      nose: '车头与鼻型',
      cabWindows: '驾驶室前窗',
      lamps: '前灯位',
      bands: '涂装与色带',
      doorsWindows: '门数与侧窗',
      proportion: '车身比例',
    },
    contrast223225Title: '223 系 vs 225 系快速辨认要点',
    contrastFeatureLabel: '对比项',
    contrast223Label: 'JR 223 系',
    contrast225Label: 'JR 225 系',
    serviceFilterLabel: '按服务筛选（仅关西机场线）',
    serviceFilterLabelGeneral: '按服务筛选',
    serviceFilterScopeHint:
      '仅覆盖关西机场线相关服务候选，与已保存的乘车记录无关；其他线路可直接浏览或手动检索。',
    serviceFilterScopeFallback:
      '仅覆盖当前已收录的服务候选，与已保存的乘车记录无关；其他线路可直接浏览或手动检索。',
    serviceFilterAll: '全部图鉴（不限服务）',
    searchLabel: '手动检索车型',
    searchPlaceholder: '输入车系号或名称（如 281、N700S、ひのとり）',
    clearSearch: '清空检索',
    serviceCandidatesTitle: '服务候选车系',
    externalCandidatesLabel: '目录未收录的外部候选',
    evidenceGapTitle: '证据边界 / 缺失说明',
    manualSearchTitle: '手动检索结果（独立于服务候选）',
    manualSearchEmpty: '没有匹配该关键词的收录车系。',
    badgeServiceCandidate: '服务候选',
    badgeManualOutside: '手动检索 · 不在该服务候选内',
    badgeManualInside: '手动检索 · 亦属当前服务候选',
    badgeManualPlain: '手动检索',
  },
  ja: {
    heading: '車両 3D 図鑑',
    previewNotice:
      '3D モデルの閲覧だけでは乗車数は増えません。下の確定操作でのみ実乗車種に反映されます。',
    filterFeatured: '主要6系列',
    filterAll: 'アーカイブ含む全系列',
    filterRiddenOnly: '乗車済みのみ',
    riddenBadge: '乗車済み',
    notRiddenBadge: '未乗車',
    confidenceVerified: '公式諸元確認済',
    confidenceRepresentative: '代表参考データ',
    confidenceUnknown: '一部諸元不明',
    modelVerifiedDim: '諸元確認済・3D 示意モデル',
    modelRepresentative: '代表外観 3D 示意モデル',
    seriesCodeLabel: '系列コード',
    servicePeriodLabel: '運用期間',
    formationLabel: '代表編成',
    assignedLinesLabel: '代表運用路線',
    dimensionsLabel: '主要寸法（mm）',
    archiveLabel: 'Lab アーカイブ統合元',
    sourcesLabel: '公式出典・ライセンス',
    sourceOriginal: '出典の原文とクレジット',
    sourceTerms: '利用規約',
    sourceOfficialUse: '事業者の公開仕様。事実のみを参照し、ロゴや公式画像は使用していません。',
    sourceProceduralUse: 'AGPL-3.0-only（Lab A のビルダーは MIT / CC BY 4.0 のデュアルライセンス）',
    confirmSectionTitle: '実乗車種の確定',
    selectRideLabel: '紐づける乗車記録を選択',
    selectRidePlaceholder: '乗車記録を選択してください',
    eligibleRides: '路線が一致する候補',
    uncertainRides: '資料不足・要確認',
    confirmedRides: 'この系列を確定済み',
    noEligibleRides:
      '確定できる記録がありません。路線や日付が合わない記録と、別の系列が設定済みの記録は選べません。',
    uncertainRideHint:
      '資料だけでは判断できません。実際にこの系列に乗車したことを確認してください。',
    noRidesAvailable: '乗車記録がありません。先に Journey から乗車を保存してください。',
    confirmRiddenBtn: 'この系列を実乗車種として確定',
    clearRiddenBtn: '車種指定を解除',
    alreadyAssignedHint: '選択した乗車記録には既にこの系列が設定されています。',
    backToList: '図鑑一覧へ戻る',
    carsUnit: '両',
    prevSeries: '前の系列',
    nextSeries: '次の系列',
    modelFigureBadge: '3D 示意モデル（実写ではない）',
    modelFigureCaptionPrefix: '3D モデルの扱い：',
    photoSectionTitle: 'ライセンス確認済の実写写真',
    photoFigureBadge: '実写写真（3D モデルではない）',
    photoLoadFailed: '実写サムネイルを表示できません。下のファイルページをご確認ください。',
    noPhotoNotice:
      'このアーカイブ系列には許可確認済みの実写写真がありません。下の公式資料をご参照ください。',
    photoAuthorLabel: '作者・公開元',
    photoAttributionLabel: '帰属表記',
    photoLicenseLabel: 'ライセンス・出典',
    photoVariantLabel: '対象番台・塗装',
    photoDateLabel: '撮影 / 公開日',
    photoModificationLabel: '改変の有無',
    photoViewFilePage: 'Commons ファイルページ',
    featureKeys: {
      nose: '先頭形状',
      cabWindows: '運転台前面窓',
      lamps: '前照灯配置',
      bands: '塗装・帯',
      doorsWindows: '扉数・側窓',
      proportion: '車体比率',
    },
    contrast223225Title: '223系と225系の見分け方',
    contrastFeatureLabel: '比較項目',
    contrast223Label: 'JR 223系',
    contrast225Label: 'JR 225系',
    serviceFilterLabel: '種別で絞る（関西空港線のみ）',
    serviceFilterLabelGeneral: '種別で絞る',
    serviceFilterScopeHint:
      '現在は関西空港線関連の種別のみ対象で、保存済みの乗車記録とは無関係です。他路線は一覧または手動検索で確認できます。',
    serviceFilterScopeFallback:
      '現在は収録済みの種別のみ対象で、乗車記録とは無関係です。他路線は一覧または手動検索で確認できます。',
    serviceFilterAll: '全図鑑（種別指定なし）',
    searchLabel: '車種を手動検索',
    searchPlaceholder: '系列番号や名称を入力（例: 281, N700S, ひのとり）',
    clearSearch: '検索をクリア',
    serviceCandidatesTitle: '種別の運用候補',
    externalCandidatesLabel: 'カタログ未収録の外部候補',
    evidenceGapTitle: '一次資料・証拠の範囲',
    manualSearchTitle: '手動検索の結果（運用候補とは別枠）',
    manualSearchEmpty: '一致する車両系列が見つかりません。',
    badgeServiceCandidate: '種別候補',
    badgeManualOutside: '手動検索・当該種別の候補外',
    badgeManualInside: '手動検索・種別候補にも該当',
    badgeManualPlain: '手動検索',
  },
  en: {
    heading: '3D Rolling Stock Catalog',
    previewNotice:
      'Previewing 3D models never creates ride records; ridden counts change only when you confirm below.',
    filterFeatured: 'Featured 6',
    filterAll: 'All (with archived)',
    filterRiddenOnly: 'Ridden only',
    riddenBadge: 'Ridden',
    notRiddenBadge: 'Not ridden',
    confidenceVerified: 'Facts verified',
    confidenceRepresentative: 'Representative',
    confidenceUnknown: 'Unknown',
    modelVerifiedDim: 'Verified dimensions · schematic 3D',
    modelRepresentative: 'Representative 3D schematic',
    seriesCodeLabel: 'Series code',
    servicePeriodLabel: 'In service',
    formationLabel: 'Formations',
    assignedLinesLabel: 'Assigned lines',
    dimensionsLabel: 'Dimensions (mm)',
    archiveLabel: 'Lab archive deduplication',
    sourcesLabel: 'Official sources & license',
    sourceOriginal: 'Original source and attribution',
    sourceTerms: 'Terms of use',
    sourceOfficialUse:
      'Public operator specifications. Facts only. No logos or official images are used.',
    sourceProceduralUse: 'AGPL-3.0-only (Lab A builders dual-licensed MIT / CC BY 4.0)',
    confirmSectionTitle: 'Confirm ridden series',
    selectRideLabel: 'Select a saved ride',
    selectRidePlaceholder: 'Choose a ride',
    eligibleRides: 'Matching lines',
    uncertainRides: 'Insufficient evidence',
    confirmedRides: 'Confirmed for this series',
    noEligibleRides:
      'No eligible rides. Rides with incompatible lines or dates or a different confirmed series are unavailable.',
    uncertainRideHint:
      'Available records are inconclusive. Check that you actually rode this series before confirming.',
    noRidesAvailable: 'No saved rides yet. Log a ride in Journey first.',
    confirmRiddenBtn: 'Confirm as ridden series',
    clearRiddenBtn: 'Clear series from ride',
    alreadyAssignedHint: 'This ride already confirms the selected series.',
    backToList: 'Back to catalog',
    carsUnit: 'cars',
    prevSeries: 'Previous',
    nextSeries: 'Next',
    modelFigureBadge: '3D Schematic Model (not a photo)',
    modelFigureCaptionPrefix: 'Model scope: ',
    photoSectionTitle: 'Licensed Reference Photograph',
    photoFigureBadge: 'Real Photograph (not 3D model)',
    photoLoadFailed: 'Unable to load the scaled photo here. Open the Commons file page below.',
    noPhotoNotice:
      'No licensed photograph is linked for this archived series. Refer to the official sources below.',
    photoAuthorLabel: 'Author & platform',
    photoAttributionLabel: 'Attribution',
    photoLicenseLabel: 'Licence & source',
    photoVariantLabel: 'Matched sub-series & livery',
    photoDateLabel: 'Taken / uploaded',
    photoModificationLabel: 'Modifications',
    photoViewFilePage: 'Commons file page',
    featureKeys: {
      nose: 'Nose & front profile',
      cabWindows: 'Cab windscreen',
      lamps: 'Headlamps',
      bands: 'Livery & bands',
      doorsWindows: 'Doors & side windows',
      proportion: 'Proportions',
    },
    contrast223225Title: '223 vs 225 Quick Visual Contrast',
    contrastFeatureLabel: 'Cue',
    contrast223Label: 'JR 223',
    contrast225Label: 'JR 225',
    serviceFilterLabel: 'Filter by service (Kansai Airport only)',
    serviceFilterLabelGeneral: 'Filter by service',
    serviceFilterScopeHint:
      'Covers Kansai Airport line services only and is independent of saved rides. Browse the catalog or search manually for other lines.',
    serviceFilterScopeFallback:
      'Covers catalogued service rules only and is independent of saved rides. Browse the catalog or search manually for other lines.',
    serviceFilterAll: 'Full catalog (no service filter)',
    searchLabel: 'Manual series search',
    searchPlaceholder: 'Search series code or name (e.g. 281, N700S, Hinotori)',
    clearSearch: 'Clear search',
    serviceCandidatesTitle: 'Service Candidates',
    externalCandidatesLabel: 'External candidates not in catalog',
    evidenceGapTitle: 'Evidence gap',
    manualSearchTitle: 'Manual Search Results (separate from candidates)',
    manualSearchEmpty: 'No catalog series matches this query.',
    badgeServiceCandidate: 'Service candidate',
    badgeManualOutside: 'Manual search · outside service candidates',
    badgeManualInside: 'Manual search · also in candidates',
    badgeManualPlain: 'Manual search',
  },
};
