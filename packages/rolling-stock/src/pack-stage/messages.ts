import type { Locale } from '@senkiro/contracts';
import type { ExteriorAngle } from './types.ts';

export interface PackStageMessages {
  readonly angles: Readonly<Record<ExteriorAngle, string>>;
  readonly angleGroup: string;
  readonly spotGroup: string;
  readonly moveGroup: string;
  readonly forward: string;
  readonly back: string;
  readonly zoomIn: string;
  readonly zoomOut: string;
  readonly reset: string;
  readonly downloading: string;
  readonly preparing: string;
  readonly originalFailed: string;
  readonly loadOriginal: (size: string) => string;
  readonly exteriorPicture: (title: string) => string;
  readonly saloonPicture: (title: string) => string;
  readonly cabPicture: (title: string) => string;
}

export const PACK_STAGE_MESSAGES: Readonly<Record<Locale, PackStageMessages>> = {
  'zh-CN': {
    angles: { quarter: '斜前', side: '正侧', rear: '斜后', roof: '车顶', bogie: '转向架' },
    angleGroup: '外观角度',
    spotGroup: '站立位置',
    moveGroup: '移动与缩放',
    forward: '前进',
    back: '后退',
    zoomIn: '放大',
    zoomOut: '缩小',
    reset: '复位',
    downloading: '正在下载车模原件',
    preparing: '正在准备画面',
    originalFailed: '原件没有载入，现在显示的是简化版车模。',
    loadOriginal: (size) => `载入原件（${size}）`,
    exteriorPicture: (title) => `${title} 外观。拖动或按方向键转动，按加减号缩放，按 0 复位。`,
    saloonPicture: (title) =>
      `${title} 客室。拖动或按左右键转头，按上下键前后走动，按加减号缩放，按 0 复位。`,
    cabPicture: (title) => `${title} 驾驶室。拖动或按方向键转头，按加减号缩放，按 0 复位。`,
  },
  ja: {
    angles: { quarter: '前面', side: '側面', rear: '後位', roof: '屋根', bogie: '台車' },
    angleGroup: '外観の角度',
    spotGroup: '立ち位置',
    moveGroup: '移動と拡大',
    forward: '進む',
    back: '戻る',
    zoomIn: '拡大',
    zoomOut: '縮小',
    reset: '元の位置',
    downloading: '車両モデルをダウンロード中',
    preparing: '表示を準備中',
    originalFailed: '元データを読み込めなかったため、簡略版のモデルを表示しています。',
    loadOriginal: (size) => `元データを読み込む（${size}）`,
    exteriorPicture: (title) =>
      `${title} の外観。ドラッグまたは矢印キーで回転、プラスとマイナスで拡大縮小、0 で元の位置。`,
    saloonPicture: (title) =>
      `${title} の客室。ドラッグまたは左右キーで見回し、上下キーで前後に移動、プラスとマイナスで拡大縮小、0 で元の位置。`,
    cabPicture: (title) =>
      `${title} の運転台。ドラッグまたは矢印キーで見回し、プラスとマイナスで拡大縮小、0 で元の位置。`,
  },
  en: {
    angles: {
      quarter: 'Front',
      side: 'Side',
      rear: 'Rear',
      roof: 'Roof',
      bogie: 'Bogie',
    },
    angleGroup: 'Exterior angle',
    spotGroup: 'Standing place',
    moveGroup: 'Move and zoom',
    forward: 'Forward',
    back: 'Back',
    zoomIn: 'Zoom in',
    zoomOut: 'Zoom out',
    reset: 'Reset',
    downloading: 'Downloading the full model',
    preparing: 'Preparing the picture',
    originalFailed: 'The full model did not load; this is the simplified one.',
    loadOriginal: (size) => `Load the full model (${size})`,
    exteriorPicture: (title) =>
      `${title}, exterior. Drag or use the arrow keys to turn, plus and minus to zoom, 0 to reset.`,
    saloonPicture: (title) =>
      `${title}, saloon. Drag or use left and right to look around, up and down to walk, plus and minus to zoom, 0 to reset.`,
    cabPicture: (title) =>
      `${title}, cab. Drag or use the arrow keys to look around, plus and minus to zoom, 0 to reset.`,
  },
};

/** Megabytes the way a download page counts them. */
export function formatMegabytes(bytes: number): string {
  return (bytes / 1_000_000).toFixed(1);
}
