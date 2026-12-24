/**
 * 1:1 JR East station nameplates (`駅名標`, 4-language LED backlit) and GK-Graphics suspended
 * exit / transfer wayfinding boards, calibrated to `docs/3d-research/jp-station-signage-reference.md`.
 */
import * as THREE from 'three';
import { fitText, SIGN_FONT, whenSignFontReady } from './led-surface.ts';

export interface StationNeighborSpec {
  readonly ja: string;
  readonly en: string;
  readonly code: string;
}

export interface JrEastStationSignSpec {
  readonly anchorId: string;
  readonly threeLetterCode: string | null;
  readonly lineCode: string;
  readonly stationNumber: string;
  readonly kanjiDisplay: string;
  readonly hiragana: string;
  readonly zhHans: string;
  readonly ko: string;
  readonly en: string;
  readonly tokyoYamanoteZone: boolean;
  readonly tokyoWardZone: boolean;
  readonly innerPrev: StationNeighborSpec;
  readonly innerNext: StationNeighborSpec;
}

export interface TransferLineBadge {
  readonly code: string;
  readonly colorHex: string;
  readonly textHex: string;
  readonly ja: string;
  readonly en: string;
}

export interface JrEastExitTransferSpec {
  readonly anchorId: string;
  readonly exits: readonly { readonly ja: string; readonly en: string }[];
  readonly jrTransfers: readonly TransferLineBadge[];
  readonly otherTransfersJa: string;
  readonly otherTransfersEn: string;
}

export const JR_EAST_STATION_SIGN_SPECS: Readonly<Record<string, JrEastStationSignSpec>> =
  Object.freeze({
    shinjuku: {
      anchorId: 'shinjuku',
      threeLetterCode: 'SJK',
      lineCode: 'JY',
      stationNumber: '17',
      kanjiDisplay: '新　宿',
      hiragana: 'しんじゅく',
      zhHans: '新宿',
      ko: '신주쿠',
      en: 'Shinjuku',
      tokyoYamanoteZone: true,
      tokyoWardZone: true,
      innerPrev: { ja: '新大久保', en: 'Shin-Ōkubo', code: 'JY 16' },
      innerNext: { ja: '代々木', en: 'Yoyogi', code: 'JY 18' },
    },
    yoyogi: {
      anchorId: 'yoyogi',
      threeLetterCode: null,
      lineCode: 'JY',
      stationNumber: '18',
      kanjiDisplay: '代々木',
      hiragana: 'よよぎ',
      zhHans: '代代木',
      ko: '요요기',
      en: 'Yoyogi',
      tokyoYamanoteZone: true,
      tokyoWardZone: true,
      innerPrev: { ja: '新宿', en: 'Shinjuku', code: 'JY 17' },
      innerNext: { ja: '原宿', en: 'Harajuku', code: 'JY 19' },
    },
    harajuku: {
      anchorId: 'harajuku',
      threeLetterCode: null,
      lineCode: 'JY',
      stationNumber: '19',
      kanjiDisplay: '原　宿',
      hiragana: 'はらじゅく',
      zhHans: '原宿',
      ko: '하라주쿠',
      en: 'Harajuku',
      tokyoYamanoteZone: true,
      tokyoWardZone: true,
      innerPrev: { ja: '代々木', en: 'Yoyogi', code: 'JY 18' },
      innerNext: { ja: '渋谷', en: 'Shibuya', code: 'JY 20' },
    },
    shibuya: {
      anchorId: 'shibuya',
      threeLetterCode: 'SBY',
      lineCode: 'JY',
      stationNumber: '20',
      kanjiDisplay: '渋　谷',
      hiragana: 'しぶや',
      zhHans: '涩谷',
      ko: '시부야',
      en: 'Shibuya',
      tokyoYamanoteZone: true,
      tokyoWardZone: true,
      innerPrev: { ja: '原宿', en: 'Harajuku', code: 'JY 19' },
      innerNext: { ja: '恵比寿', en: 'Ebisu', code: 'JY 21' },
    },
  });

export const JR_EAST_EXIT_TRANSFER_SPECS: Readonly<Record<string, JrEastExitTransferSpec>> =
  Object.freeze({
    shinjuku: {
      anchorId: 'shinjuku',
      exits: [
        { ja: '南口・甲州街道改札', en: 'South Exit / Koshu-Kaido Gate' },
        { ja: '中央東口・東口・西口', en: 'Central East / East & West Exits' },
      ],
      jrTransfers: [
        {
          code: 'JC',
          colorHex: '#f15a22',
          textHex: '#ffffff',
          ja: '中央線（快速）',
          en: 'Chuo Line',
        },
        {
          code: 'JB',
          colorHex: '#ffd400',
          textHex: '#14171a',
          ja: '中央・総武線',
          en: 'Chuo-Sobu Line',
        },
        { code: 'JA', colorHex: '#00ac9a', textHex: '#ffffff', ja: '埼京線', en: 'Saikyo Line' },
        {
          code: 'JS',
          colorHex: '#e21f26',
          textHex: '#ffffff',
          ja: '湘南新宿ライン',
          en: 'Shonan-Shinjuku',
        },
      ],
      otherTransfersJa: '小田急線・京王線・丸ノ内線・都営線',
      otherTransfersEn: 'Odakyu · Keio · Marunouchi · Toei',
    },
    yoyogi: {
      anchorId: 'yoyogi',
      exits: [
        { ja: '北口・西口', en: 'North Exit / West Exit' },
        { ja: '東口', en: 'East Exit' },
      ],
      jrTransfers: [
        {
          code: 'JB',
          colorHex: '#ffd400',
          textHex: '#14171a',
          ja: '中央・総武線',
          en: 'Chuo-Sobu Line',
        },
      ],
      otherTransfersJa: '都営大江戸線',
      otherTransfersEn: 'Toei Oedo Line',
    },
    harajuku: {
      anchorId: 'harajuku',
      exits: [
        { ja: '表参道改札', en: 'Omotesando Gate' },
        { ja: '竹下口・西口', en: 'Takeshita / West Exit' },
      ],
      jrTransfers: [],
      otherTransfersJa: '東京メトロ千代田線・副都心線（明治神宮前）',
      otherTransfersEn: 'Tokyo Metro Chiyoda · Fukutoshin',
    },
    shibuya: {
      anchorId: 'shibuya',
      exits: [
        { ja: 'ハチ公改札・中央改札', en: 'Hachiko Gate / Central Gate' },
        { ja: '南改札', en: 'South Gate' },
      ],
      jrTransfers: [
        { code: 'JA', colorHex: '#00ac9a', textHex: '#ffffff', ja: '埼京線', en: 'Saikyo Line' },
        {
          code: 'JS',
          colorHex: '#e21f26',
          textHex: '#ffffff',
          ja: '湘南新宿ライン',
          en: 'Shonan-Shinjuku',
        },
      ],
      otherTransfersJa: '東急線・京王井の頭線・東京メトロ',
      otherTransfersEn: 'Tokyu · Keio Inokashira · Tokyo Metro',
    },
  });

const SIGN_SANS = `${SIGN_FONT}, "Noto Sans SC", "Noto Sans KR", "Malgun Gothic", sans-serif`;

export interface StationNameSignParams {
  readonly anchorId: string;
  readonly lineColorHex: string;
  readonly fallbackName: { readonly ja: string; readonly en: string };
  readonly fallbackCode: string | null;
  readonly fallbackPrev: { readonly ja: string; readonly en: string } | null;
  readonly fallbackNext: { readonly ja: string; readonly en: string } | null;
  /** Whether this track runs in reverse of inner order (e.g. `yamanote-outer`). */
  readonly reverseDirection: boolean;
  /** Which side of this sign face the train advances toward. */
  readonly arrowDirection: 'left' | 'right';
  readonly anisotropy: number;
}

/**
 * Draws a 1:1 JR East 4-language LED backlit `駅名標` onto a 1536×420 CanvasTexture.
 * - Charcoal outer rim, pure white backlit panel
 * - Top-left 3-letter hub code (`SJK`/`SBY`) + thick line-colored `[JY 17]` frame
 * - Centered kanji + hiragana + right-stacked Chinese & Korean
 * - Top-right `山` (black box) + `区` (outlined box)
 * - Full-width Yamanote green directional arrow band with dark green center & BLACK neighbor kanji
 * - Bottom white bar with English names and mini green-framed next-station code on the arrow side
 */
export function drawJrEastStationNameSign(params: StationNameSignParams): THREE.CanvasTexture {
  const W = 1536;
  const H = 420;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const c = canvas.getContext('2d') as CanvasRenderingContext2D;

  const spec = JR_EAST_STATION_SIGN_SPECS[params.anchorId];
  const lineColor = spec ? '#80c241' : params.lineColorHex;
  const darkBandColor = spec ? '#006d3c' : '#1b4d3e';
  const prevNeighbor: StationNeighborSpec = spec
    ? params.reverseDirection
      ? spec.innerNext
      : spec.innerPrev
    : {
        ja: params.fallbackPrev?.ja ?? '',
        en: params.fallbackPrev?.en ?? '',
        code: '',
      };
  const nextNeighbor: StationNeighborSpec = spec
    ? params.reverseDirection
      ? spec.innerPrev
      : spec.innerNext
    : {
        ja: params.fallbackNext?.ja ?? '',
        en: params.fallbackNext?.en ?? '',
        code: '',
      };

  const leftNeighbor = params.arrowDirection === 'right' ? prevNeighbor : nextNeighbor;
  const rightNeighbor = params.arrowDirection === 'right' ? nextNeighbor : prevNeighbor;

  const paint = () => {
    // Outer charcoal bezel & pure white LED backlit surface
    c.fillStyle = '#1e2226';
    c.fillRect(0, 0, W, H);
    c.fillStyle = '#f8f9f7';
    c.fillRect(10, 10, W - 20, H - 20);

    // Top-left station numbering block: 3-letter hub code + thick green [JY 17] box
    const codeLeft = 44;
    const codeW = 132;
    const lineCode = spec?.lineCode ?? (params.fallbackCode ? params.fallbackCode.slice(0, 2) : '');
    const stationNum =
      spec?.stationNumber ?? (params.fallbackCode ? params.fallbackCode.slice(2).trim() : '');
    if (spec?.threeLetterCode) {
      c.fillStyle = '#181b1e';
      c.beginPath();
      c.roundRect(codeLeft, 26, codeW, 48, 6);
      c.fill();
      c.fillStyle = '#ffffff';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.font = `700 34px ${SIGN_SANS}`;
      c.fillText(spec.threeLetterCode, codeLeft + codeW / 2, 51);
    }
    if (lineCode || stationNum) {
      const boxTop = spec?.threeLetterCode ? 82 : 48;
      const boxH = 122;
      c.fillStyle = lineColor;
      c.beginPath();
      c.roundRect(codeLeft, boxTop, codeW, boxH, 8);
      c.fill();
      c.fillStyle = '#ffffff';
      c.beginPath();
      c.roundRect(codeLeft + 13, boxTop + 13, codeW - 26, boxH - 26, 3);
      c.fill();
      c.fillStyle = '#14171a';
      c.textAlign = 'center';
      c.textBaseline = 'alphabetic';
      c.font = `700 34px ${SIGN_SANS}`;
      c.fillText(lineCode, codeLeft + codeW / 2, boxTop + 47);
      c.font = `700 58px ${SIGN_SANS}`;
      c.fillText(stationNum, codeLeft + codeW / 2, boxTop + 101);
    }

    // Top-right specific Tokyo Yamanote (`山`) & Ward (`区`) badges
    if (spec?.tokyoYamanoteZone || spec?.tokyoWardZone) {
      const badgeSize = 54;
      const badgeY = 34;
      if (spec.tokyoYamanoteZone) {
        const bx = W - 166;
        c.fillStyle = '#181b1e';
        c.fillRect(bx, badgeY, badgeSize, badgeSize);
        c.fillStyle = '#ffffff';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.font = `700 36px ${SIGN_SANS}`;
        c.fillText('山', bx + badgeSize / 2, badgeY + badgeSize / 2 + 2);
      }
      if (spec.tokyoWardZone) {
        const bx = W - 98;
        c.fillStyle = '#ffffff';
        c.fillRect(bx, badgeY, badgeSize, badgeSize);
        c.strokeStyle = '#181b1e';
        c.lineWidth = 4;
        c.strokeRect(bx + 2, badgeY + 2, badgeSize - 4, badgeSize - 4);
        c.fillStyle = '#181b1e';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.font = `700 36px ${SIGN_SANS}`;
        c.fillText('区', bx + badgeSize / 2, badgeY + badgeSize / 2 + 2);
      }
    }

    // Center main station name (Kanji + Hiragana) + right-stacked Simplified Chinese & Korean
    const centerX = W / 2;
    c.fillStyle = '#14171a';
    c.textAlign = 'center';
    c.textBaseline = 'alphabetic';
    c.font = `700 112px ${SIGN_SANS}`;
    const kanji = spec?.kanjiDisplay ?? params.fallbackName.ja;
    const kanjiW = fitText(c, kanji, centerX, 126, 620);

    if (spec?.hiragana) {
      c.font = `700 40px ${SIGN_SANS}`;
      fitText(c, spec.hiragana, centerX, 186, 520);
    }

    if (spec) {
      const multiX = Math.max(centerX + kanjiW / 2 + 38, 1020);
      c.fillStyle = '#25292e';
      c.textAlign = 'left';
      c.font = `600 34px ${SIGN_SANS}`;
      fitText(c, spec.zhHans, multiX, 82, 220);
      c.font = `600 31px ${SIGN_SANS}`;
      fitText(c, spec.ko, multiX, 134, 220);
    }

    // Full-width directional Yamanote green band with pointed arrow end & dark green central block
    const bandY = 222;
    const bandH = 88;
    const bandMidY = bandY + bandH / 2;
    const bandLeft = 24;
    const bandRight = W - 24;
    const tip = 64;

    c.fillStyle = lineColor;
    c.beginPath();
    if (params.arrowDirection === 'right') {
      c.moveTo(bandLeft, bandY);
      c.lineTo(bandRight - tip, bandY);
      c.lineTo(bandRight, bandMidY);
      c.lineTo(bandRight - tip, bandY + bandH);
      c.lineTo(bandLeft, bandY + bandH);
    } else {
      c.moveTo(bandLeft + tip, bandY);
      c.lineTo(bandRight, bandY);
      c.lineTo(bandRight, bandY + bandH);
      c.lineTo(bandLeft + tip, bandY + bandH);
      c.lineTo(bandLeft, bandMidY);
    }
    c.closePath();
    c.fill();

    // Central dark green block aligned beneath main station name
    c.fillStyle = darkBandColor;
    c.fillRect(centerX - 184, bandY, 368, bandH);

    // Neighbor station kanji IN PURE BLACK inside the green band (per JR East real-photo spec)
    c.fillStyle = '#14171a';
    c.textBaseline = 'middle';
    c.font = `700 44px ${SIGN_SANS}`;
    if (leftNeighbor.ja) {
      c.textAlign = 'left';
      fitText(
        c,
        leftNeighbor.ja,
        params.arrowDirection === 'left' ? bandLeft + tip + 20 : bandLeft + 26,
        bandMidY + 2,
        360,
      );
    }
    if (rightNeighbor.ja) {
      c.textAlign = 'right';
      fitText(
        c,
        rightNeighbor.ja,
        params.arrowDirection === 'right' ? bandRight - tip - 20 : bandRight - 26,
        bandMidY + 2,
        360,
      );
    }

    // Bottom white bar: centered English name + neighbor English + mini green code box on arrow side
    const botBaseline = 372;
    c.fillStyle = '#14171a';
    c.textAlign = 'center';
    c.textBaseline = 'alphabetic';
    c.font = `700 48px ${SIGN_SANS}`;
    fitText(c, spec?.en ?? params.fallbackName.en, centerX, botBaseline, 420);

    const drawMiniCode = (x: number, y: number, code: string) => {
      if (!code) {
        return;
      }
      const [prefix = '', num = ''] = code.split(' ');
      const w = 52;
      const h = 56;
      c.fillStyle = lineColor;
      c.beginPath();
      c.roundRect(x, y, w, h, 5);
      c.fill();
      c.fillStyle = '#ffffff';
      c.fillRect(x + 6, y + 6, w - 12, h - 12);
      c.fillStyle = '#14171a';
      c.textAlign = 'center';
      c.textBaseline = 'alphabetic';
      c.font = `700 17px ${SIGN_SANS}`;
      c.fillText(prefix, x + w / 2, y + 23);
      c.font = `700 24px ${SIGN_SANS}`;
      c.fillText(num, x + w / 2, y + 46);
    };

    c.fillStyle = '#1f2328';
    c.font = `600 32px ${SIGN_SANS}`;
    if (leftNeighbor.en) {
      if (params.arrowDirection === 'left' && leftNeighbor.code) {
        drawMiniCode(bandLeft + 10, 326, leftNeighbor.code);
        c.textAlign = 'left';
        fitText(c, leftNeighbor.en, bandLeft + 74, botBaseline - 2, 340);
      } else {
        c.textAlign = 'left';
        fitText(c, leftNeighbor.en, bandLeft + 26, botBaseline - 2, 360);
      }
    }
    if (rightNeighbor.en) {
      if (params.arrowDirection === 'right' && rightNeighbor.code) {
        drawMiniCode(bandRight - 62, 326, rightNeighbor.code);
        c.textAlign = 'right';
        fitText(c, rightNeighbor.en, bandRight - 74, botBaseline - 2, 340);
      } else {
        c.textAlign = 'right';
        fitText(c, rightNeighbor.en, bandRight - 26, botBaseline - 2, 360);
      }
    }
  };

  paint();
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.anisotropy = params.anisotropy;
  const glyphs = `${spec?.kanjiDisplay ?? params.fallbackName.ja}${spec?.hiragana ?? ''}${leftNeighbor.ja}${rightNeighbor.ja}山区`;
  whenSignFontReady(glyphs, () => {
    paint();
    texture.needsUpdate = true;
  });
  return texture;
}

/** Draws a crisp JR East GK-Graphics stair/exit pictogram inside a dark square. */
function drawStairPictogram(c: CanvasRenderingContext2D, x: number, y: number, size: number): void {
  c.fillStyle = '#14171a';
  c.beginPath();
  c.roundRect(x, y, size, size, 10);
  c.fill();

  // White stepped stair silhouette descending right-to-left
  c.fillStyle = '#ffd400';
  c.beginPath();
  c.moveTo(x + size * 0.16, y + size * 0.84);
  c.lineTo(x + size * 0.84, y + size * 0.84);
  c.lineTo(x + size * 0.84, y + size * 0.24);
  c.lineTo(x + size * 0.68, y + size * 0.24);
  c.lineTo(x + size * 0.68, y + size * 0.4);
  c.lineTo(x + size * 0.52, y + size * 0.4);
  c.lineTo(x + size * 0.52, y + size * 0.56);
  c.lineTo(x + size * 0.36, y + size * 0.56);
  c.lineTo(x + size * 0.36, y + size * 0.72);
  c.lineTo(x + size * 0.16, y + size * 0.72);
  c.closePath();
  c.fill();

  // Minimal descending figure head + torso
  c.beginPath();
  c.arc(x + size * 0.42, y + size * 0.24, size * 0.08, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = '#ffd400';
  c.lineWidth = size * 0.08;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(x + size * 0.42, y + size * 0.34);
  c.lineTo(x + size * 0.32, y + size * 0.54);
  c.stroke();
}

/** Draws a bold GK-Graphics directional arrow (downward at stair mouth). */
function drawBoldDownArrow(c: CanvasRenderingContext2D, cx: number, topY: number, h: number): void {
  c.fillStyle = '#14171a';
  const shaftW = h * 0.26;
  const headW = h * 0.68;
  const headH = h * 0.44;
  c.fillRect(cx - shaftW / 2, topY, shaftW, h - headH + 4);
  c.beginPath();
  c.moveTo(cx - headW / 2, topY + h - headH);
  c.lineTo(cx + headW / 2, topY + h - headH);
  c.lineTo(cx, topY + h);
  c.closePath();
  c.fill();
}

/**
 * Draws a 1:1 JR East GK-Graphics suspended Exit (bright yellow `#FFD400` + real exit names)
 * and Transfer (white panel + colored JR line badges `[JC][JB][JA][JS]` + private/metro strip)
 * composite wayfinding board onto a 1536×420 CanvasTexture.
 */
export function drawJrEastExitTransferSign(
  anchorId: string,
  anisotropy: number,
): THREE.CanvasTexture {
  const W = 1536;
  const H = 420;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const c = canvas.getContext('2d') as CanvasRenderingContext2D;

  const spec = JR_EAST_EXIT_TRANSFER_SPECS[anchorId] ?? JR_EAST_EXIT_TRANSFER_SPECS.shinjuku;

  const paint = () => {
    // Deep charcoal housing rim
    c.fillStyle = '#1e2226';
    c.fillRect(0, 0, W, H);

    const pad = 12;
    const splitX = 812;
    const innerH = H - pad * 2;

    // LEFT BLOCK: Bright JR East Exit Yellow (#FFD400) + pure black pictograms & concrete exit names
    c.fillStyle = '#ffd400';
    c.fillRect(pad, pad, splitX - pad - 6, innerH);

    drawBoldDownArrow(c, 74, 62, 138);
    drawStairPictogram(c, 34, 232, 82);

    c.fillStyle = '#14171a';
    c.textAlign = 'left';
    c.textBaseline = 'alphabetic';
    // Top black category tag: 出口 Exit
    c.font = `700 32px ${SIGN_SANS}`;
    c.fillText('出口  Exit', 142, 66);
    c.fillStyle = '#14171a';
    c.fillRect(142, 80, splitX - 172, 4);

    let yCursor = 154;
    for (const exit of spec.exits) {
      c.fillStyle = '#14171a';
      c.font = `700 54px ${SIGN_SANS}`;
      fitText(c, exit.ja, 142, yCursor, splitX - 170);
      c.font = `600 28px ${SIGN_SANS}`;
      fitText(c, exit.en, 142, yCursor + 40, splitX - 170);
      yCursor += 126;
    }

    // RIGHT BLOCK: White JR Transfer Panel + colored line squares + bottom private/metro bar
    const rightX = splitX + 6;
    const rightW = W - rightX - pad;
    c.fillStyle = '#f7f8f5';
    c.fillRect(rightX, pad, rightW, innerH);

    // Header strip inside transfer block
    c.fillStyle = '#1e2226';
    c.fillRect(rightX, pad, rightW, 64);
    c.fillStyle = '#ffffff';
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.font = `700 32px ${SIGN_SANS}`;
    c.fillText('のりかえ   Transfer', rightX + 24, pad + 33);

    // JR colored line badges in 2-column grid
    const badgeTop = pad + 82;
    const colW = (rightW - 44) / 2;
    const rowH = 98;
    spec.jrTransfers.forEach((line, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const bx = rightX + 20 + col * colW;
      const by = badgeTop + row * rowH;

      // Colored JR square badge
      const sq = 54;
      c.fillStyle = line.colorHex;
      c.beginPath();
      c.roundRect(bx, by, sq, sq, 7);
      c.fill();
      c.fillStyle = line.textHex;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.font = `700 28px ${SIGN_SANS}`;
      c.fillText(line.code, bx + sq / 2, by + sq / 2 + 1);

      // Line name JA + EN
      c.fillStyle = '#14171a';
      c.textAlign = 'left';
      c.textBaseline = 'alphabetic';
      c.font = `700 30px ${SIGN_SANS}`;
      fitText(c, line.ja, bx + sq + 12, by + 28, colW - sq - 20);
      c.fillStyle = '#3b4046';
      c.font = `600 20px ${SIGN_SANS}`;
      fitText(c, line.en, bx + sq + 12, by + 54, colW - sq - 20);
    });

    // Bottom private railways / metro transfer strip (classic JR yellow-tinted sub-band)
    const subH = 92;
    const subY = H - pad - subH;
    c.fillStyle = '#ffdf38';
    c.fillRect(rightX, subY, rightW, subH);
    c.fillStyle = '#14171a';
    c.fillRect(rightX, subY, rightW, 3);
    c.textAlign = 'left';
    c.textBaseline = 'alphabetic';
    c.font = `700 28px ${SIGN_SANS}`;
    fitText(c, spec.otherTransfersJa, rightX + 22, subY + 40, rightW - 44);
    c.font = `600 22px ${SIGN_SANS}`;
    fitText(c, spec.otherTransfersEn, rightX + 22, subY + 72, rightW - 44);
  };

  paint();
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.anisotropy = anisotropy;
  const glyphs = `出口のりかえ${spec.exits.map((e) => e.ja).join('')}${spec.jrTransfers.map((t) => t.ja).join('')}${spec.otherTransfersJa}`;
  whenSignFontReady(glyphs, () => {
    paint();
    texture.needsUpdate = true;
  });
  return texture;
}
