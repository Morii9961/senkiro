import type { Locale } from '@senkiro/contracts';
import type { FaceStyleMatchReason } from './ticket-museum-api.ts';

/** P3.5-W4-S6 · Copy for operator face styles (auto match, manual choice, evidence). */
export interface StyleMessages {
  readonly heading: string;
  readonly lead: string;
  readonly autoOption: string;
  readonly autoResult: (styleName: string) => string;
  readonly selectLabel: string;
  readonly reasons: Readonly<Record<FaceStyleMatchReason, string>>;
  readonly evidenceLabel: string;
  readonly colourNoEvidence: string;
  readonly originalNote: string;
  readonly sizeNote: (label: string) => string;
  readonly antiForgeryNote: string;
  readonly detailLabel: string;
  readonly detailLegacy: string;
  readonly previewOnlyNote: string;
  readonly savedStyle: string;
}

export const STYLE_MESSAGES: Readonly<Record<Locale, StyleMessages>> = {
  'zh-CN': {
    heading: '版式',
    lead: '按这次乘车经过的运营方自动匹配真实乘车券的版式，只规定纸色、地纹、字体和字段排列，票面内容仍只填已确认的事实。可以手动改选。',
    autoOption: '自动匹配',
    autoResult: (name) => `自动匹配：${name}`,
    selectLabel: '手动选择版式',
    reasons: {
      'single-operator': '单一运营方，用该公司版式',
      'jr-multi-company-first': '跨 JR 公司或含附加区段，按首个 JR 公司版式',
      'jr-private-connection': 'JR 与一家私铁连续乘车，用连络乘车券版式',
      'no-operator': '无法确认运营方，用通用原创版式',
      'no-reference-face': '这家运营方没有找到参考票面，用通用原创版式',
      'multi-private-no-reference': '多家私铁之间没有参考票面，用通用原创版式',
      'kind-operator-mismatch': '所选票种与运营方不一致，不作推断，用通用原创版式',
    },
    evidenceLabel: '参考票面',
    colourNoEvidence: '调研没有找到这家公司票面的纸色，这里用中性纸色，只取版式。',
    originalNote: '版式为 SENKIRO 原创，不模仿具体公司。',
    sizeNote: (label) => `尺寸按日本通用规格近似：${label}`,
    antiForgeryNote:
      '永久水印“SAMPLE · 記念用 · 乗車不可”，不画条码、QR 码、磁条，不用任何公司标志。',
    detailLabel: '版式',
    detailLegacy: '原版式（保存时未记录版式）',
    previewOnlyNote: '这里切换只用于预览和导出；已保存的纪念票保持原样。',
    savedStyle: '保存的版式',
  },
  ja: {
    heading: '様式',
    lead: '乗車区間の事業者から実際の乗車券の様式を自動で選びます。様式は紙色・地紋・書体・項目配置だけを決め、券面には確認済みの事実だけを載せます。手動でも選べます。',
    autoOption: '自動選択',
    autoResult: (name) => `自動選択：${name}`,
    selectLabel: '様式を手動で選ぶ',
    reasons: {
      'single-operator': '単一事業者のため、その会社の様式',
      'jr-multi-company-first': 'JR 複数社または他区間を含むため、最初の JR 会社の様式',
      'jr-private-connection': 'JR と私鉄 1 社の連続乗車のため、連絡乗車券様式',
      'no-operator': '事業者を確認できないため、共通オリジナル様式',
      'no-reference-face': '参考券面が見つからない事業者のため、共通オリジナル様式',
      'multi-private-no-reference': '私鉄複数社は参考券面がないため、共通オリジナル様式',
      'kind-operator-mismatch': '券種と事業者が一致しないため推定せず、共通オリジナル様式',
    },
    evidenceLabel: '参考券面',
    colourNoEvidence:
      'この会社の券面の色は調査で見つかっていないため、紙色は中性色で、様式のみ参考にしています。',
    originalNote: 'SENKIRO オリジナル様式で、特定の会社を模していません。',
    sizeNote: (label) => `寸法は日本の共通規格による近似：${label}`,
    antiForgeryNote:
      '「SAMPLE · 記念用 · 乗車不可」の常設透かし。バーコード・QR・磁気帯・社章は描きません。',
    detailLabel: '様式',
    detailLegacy: '元の様式（保存時に様式の記録なし）',
    previewOnlyNote: 'ここでの切替はプレビューと書き出し用です。保存済みの記念券は変わりません。',
    savedStyle: '保存された様式',
  },
  en: {
    heading: 'Face style',
    lead: 'The style is matched to the operators of this ride and modelled on their real tickets. It only sets paper colour, ground pattern, type and field order; the face still prints confirmed facts only. You can pick another style.',
    autoOption: 'Automatic',
    autoResult: (name) => `Automatic: ${name}`,
    selectLabel: 'Choose a style',
    reasons: {
      'single-operator': 'One operator: its own style',
      'jr-multi-company-first': 'Several JR companies or extra sections: first JR company',
      'jr-private-connection': 'JR plus one private railway: connection-ticket style',
      'no-operator': 'Operator unknown: generic original style',
      'no-reference-face': 'No reference face found for this operator: generic original style',
      'multi-private-no-reference':
        'Several private railways have no reference face: generic original style',
      'kind-operator-mismatch':
        'Ticket type does not match the operator, so nothing is guessed: generic style',
    },
    evidenceLabel: 'Reference faces',
    colourNoEvidence:
      'The research found no colour for this operator’s tickets, so the paper is a neutral choice and only the layout is modelled.',
    originalNote: 'SENKIRO’s own layout; it imitates no company.',
    sizeNote: (label) => `Size approximated from Japanese generic stock: ${label}`,
    antiForgeryNote:
      'Permanent “SAMPLE · 記念用 · 乗車不可” watermark; no barcode, QR code, magnetic stripe or company mark.',
    detailLabel: 'Face style',
    detailLegacy: 'Original look (saved without a style)',
    previewOnlyNote:
      'Switching here is for preview and export only; the saved keepsake stays as it is.',
    savedStyle: 'Saved style',
  },
};
