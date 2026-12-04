import type { CommemorativeTemplateId, Locale } from '@senkiro/contracts';

export interface TicketPalette {
  readonly ground: string;
  readonly groundAccent: string;
  readonly frame: string;
  readonly ink: string;
  readonly inkMuted: string;
  readonly accent: string;
  readonly stampInk: string;
  readonly watermarkGhost: string;
  readonly watermarkBandBg: string;
  readonly watermarkBandText: string;
  readonly ruleStroke: string;
}

export interface TicketTemplateSpec {
  readonly id: CommemorativeTemplateId;
  readonly width: number;
  readonly height: number;
  readonly exportScale: 2;
  readonly marginX: number;
  readonly headerY: number;
  readonly endpointBandY: number;
  readonly endpointColumnWidth: number;
  readonly arrowX: number;
  readonly metaBandY: number;
  readonly watermarkBandY: number;
  readonly watermarkBandHeight: number;
  readonly punchNotch: {
    readonly enabled: boolean;
    readonly centerY: number;
    readonly radius: number;
    readonly depth: number;
  };
  readonly palette: TicketPalette;
  readonly title: Readonly<Record<Locale, string>>;
  readonly subtitle: Readonly<Record<Locale, string>>;
  readonly classMark: Readonly<Record<Locale, string>>;
}

export const POSTER_SPEC = {
  width: 1080,
  height: 1380,
  exportScale: 2 as const,
  marginX: 56,
  watermarkBandHeight: 54,
} as const;

export const TICKET_TEMPLATE_SPECS: Readonly<Record<CommemorativeTemplateId, TicketTemplateSpec>> =
  {
    'jnr-seiji': {
      id: 'jnr-seiji',
      width: 860,
      height: 460,
      exportScale: 2,
      marginX: 46,
      headerY: 42,
      endpointBandY: 160,
      endpointColumnWidth: 326,
      arrowX: 430,
      metaBandY: 312,
      watermarkBandY: 406,
      watermarkBandHeight: 54,
      punchNotch: { enabled: false, centerY: 0, radius: 0, depth: 0 },
      palette: {
        ground: '#e2eee7',
        groundAccent: '#9ec2b2',
        frame: '#26534b',
        ink: '#132a25',
        inkMuted: '#3b5c55',
        accent: '#1f6458',
        stampInk: '#9c3a27',
        watermarkGhost: 'rgba(19, 42, 37, 0.085)',
        watermarkBandBg: '#162b26',
        watermarkBandText: '#f4f1ea',
        ruleStroke: 'rgba(38, 83, 75, 0.34)',
      },
      title: {
        'zh-CN': '青磁地纹纪念乘车券',
        ja: '青磁地紋 記念乗車券',
        en: 'Seiji Guilloché Keepsake Ticket',
      },
      subtitle: {
        'zh-CN': 'SENKIRO 纪念典藏 · 国铁/JR 风原创版式',
        ja: 'SENKIRO コレクション · 国鉄／JR 風オリジナル様式',
        en: 'SENKIRO ARCHIVE · ORIGINAL JNR-INSPIRED LAYOUT',
      },
      classMark: {
        'zh-CN': '纪念专券',
        ja: '記念券',
        en: 'KEEPSAKE',
      },
    },
    'showa-b-ticket': {
      id: 'showa-b-ticket',
      width: 860,
      height: 440,
      exportScale: 2,
      marginX: 48,
      headerY: 34,
      endpointBandY: 150,
      endpointColumnWidth: 310,
      arrowX: 414,
      metaBandY: 298,
      watermarkBandY: 386,
      watermarkBandHeight: 54,
      punchNotch: {
        enabled: true,
        centerY: 204,
        radius: 26,
        depth: 22,
      },
      palette: {
        ground: '#efe5d0',
        groundAccent: '#dfd0b0',
        frame: '#342c24',
        ink: '#201b16',
        inkMuted: '#584b3e',
        accent: '#8f3422',
        stampInk: '#9e3322',
        watermarkGhost: 'rgba(32, 27, 22, 0.085)',
        watermarkBandBg: '#231e19',
        watermarkBandText: '#fbfaf6',
        ruleStroke: 'rgba(52, 44, 36, 0.34)',
      },
      title: {
        'zh-CN': '昭和 B 型硬券（剪票钳口）',
        ja: '昭和 B 型硬券（入鋏痕）',
        en: 'Showa Type-B Card Ticket (Punched)',
      },
      subtitle: {
        'zh-CN': 'SENKIRO 硬券档案 · 带检票剪口原创版式',
        ja: 'SENKIRO 硬券アーカイブ · 入鋏切欠きオリジナル様式',
        en: 'SENKIRO HARD-STOCK ARCHIVE · PUNCH-NOTCH LAYOUT',
      },
      classMark: {
        'zh-CN': 'B型硬券',
        ja: 'B型硬券',
        en: 'TYPE-B',
      },
    },
    'kansai-maroon': {
      id: 'kansai-maroon',
      width: 860,
      height: 500,
      exportScale: 2,
      marginX: 52,
      headerY: 48,
      endpointBandY: 184,
      endpointColumnWidth: 322,
      arrowX: 430,
      metaBandY: 344,
      watermarkBandY: 446,
      watermarkBandHeight: 54,
      punchNotch: { enabled: false, centerY: 0, radius: 0, depth: 0 },
      palette: {
        ground: '#f7f1e5',
        groundAccent: '#5d1d2b',
        frame: '#b38c47',
        ink: '#241418',
        inkMuted: '#5f3b43',
        accent: '#6f2232',
        stampInk: '#6f2232',
        watermarkGhost: 'rgba(93, 29, 43, 0.08)',
        watermarkBandBg: '#41131d',
        watermarkBandText: '#faf5eb',
        ruleStroke: 'rgba(179, 140, 71, 0.45)',
      },
      title: {
        'zh-CN': '关西私铁栗色典藏卡',
        ja: '関西私鉄マルーン典蔵カード',
        en: 'Kansai Maroon Collector Card',
      },
      subtitle: {
        'zh-CN': 'SENKIRO 典藏系列 · 栗色漆釉与金箔线框',
        ja: 'SENKIRO 典蔵シリーズ · マルーン漆調と真鍮罫線',
        en: 'SENKIRO EDITION · MAROON LACQUER & BRASS FILIGREE',
      },
      classMark: {
        'zh-CN': '典藏版',
        ja: '特別記念',
        en: 'COLLECTOR',
      },
    },
  };
