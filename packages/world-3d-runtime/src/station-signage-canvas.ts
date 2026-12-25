/**
 * City-agnostic 4-language LED backlit station nameplate (`駅名標`) and suspended exit / transfer
 * wayfinding board canvas renderer. All station-specific copy, codes and transfer badges come
 * strictly from `RailAlignment.stationSignage`.
 */
import * as THREE from 'three';
import { fitText, SIGN_FONT, whenSignFontReady } from './led-surface.ts';
import type { StationNeighborSignSpec, StationPlatformSignage } from './rail-alignment.ts';

const SIGN_SANS = `${SIGN_FONT}, "Noto Sans SC", "Noto Sans KR", "Malgun Gothic", sans-serif`;
const SIGN_INK = '#0b0d10';
const SIGN_INK_SUB = '#1a1e24';

export interface StationNameSignParams {
  readonly spec: StationPlatformSignage | null;
  readonly lineColorHex: string;
  readonly fallbackName: { readonly ja: string; readonly en: string };
  readonly fallbackCode: string | null;
  readonly fallbackPrev: { readonly ja: string; readonly en: string } | null;
  readonly fallbackNext: { readonly ja: string; readonly en: string } | null;
  /** Whether this track runs opposite to the alignment's forward station order. */
  readonly reverseDirection: boolean;
  /** Which side of this sign face the train advances toward. */
  readonly arrowDirection: 'left' | 'right';
  readonly anisotropy: number;
}

export function drawStationNameSign(params: StationNameSignParams): THREE.CanvasTexture {
  const W = 1536;
  const H = 420;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const c = canvas.getContext('2d') as CanvasRenderingContext2D;

  const { spec } = params;
  const lineColor = spec?.lineColorHex ?? params.lineColorHex;
  const darkBandColor = spec?.darkBandColorHex ?? '#1b4d3e';
  const prevNeighbor: StationNeighborSignSpec = spec
    ? params.reverseDirection
      ? spec.forwardNext
      : spec.forwardPrev
    : {
        ja: params.fallbackPrev?.ja ?? '',
        en: params.fallbackPrev?.en ?? '',
        code: '',
      };
  const nextNeighbor: StationNeighborSignSpec = spec
    ? params.reverseDirection
      ? spec.forwardPrev
      : spec.forwardNext
    : {
        ja: params.fallbackNext?.ja ?? '',
        en: params.fallbackNext?.en ?? '',
        code: '',
      };

  const leftNeighbor = params.arrowDirection === 'right' ? prevNeighbor : nextNeighbor;
  const rightNeighbor = params.arrowDirection === 'right' ? nextNeighbor : prevNeighbor;

  const paint = () => {
    c.fillStyle = SIGN_INK;
    c.fillRect(0, 0, W, H);
    c.fillStyle = '#f8f9f7';
    c.fillRect(10, 10, W - 20, H - 20);

    const codeLeft = 44;
    const codeW = 132;
    const lineCode = spec?.lineCode ?? (params.fallbackCode ? params.fallbackCode.slice(0, 2) : '');
    const stationNum =
      spec?.stationNumber ?? (params.fallbackCode ? params.fallbackCode.slice(2).trim() : '');
    if (spec?.threeLetterCode) {
      c.fillStyle = SIGN_INK;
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
      c.fillStyle = SIGN_INK;
      c.textAlign = 'center';
      c.textBaseline = 'alphabetic';
      c.font = `700 34px ${SIGN_SANS}`;
      c.fillText(lineCode, codeLeft + codeW / 2, boxTop + 47);
      c.font = `700 58px ${SIGN_SANS}`;
      c.fillText(stationNum, codeLeft + codeW / 2, boxTop + 101);
    }

    const badges = spec?.zoneBadges ?? [];
    if (badges.length > 0) {
      const badgeSize = 54;
      const badgeY = 34;
      const stride = 68;
      const startX = W - 44 - (badges.length - 1) * stride - badgeSize;
      badges.forEach((badge, idx) => {
        const bx = startX + idx * stride;
        if (badge.filled) {
          c.fillStyle = SIGN_INK;
          c.fillRect(bx, badgeY, badgeSize, badgeSize);
          c.fillStyle = '#ffffff';
        } else {
          c.fillStyle = '#ffffff';
          c.fillRect(bx, badgeY, badgeSize, badgeSize);
          c.strokeStyle = SIGN_INK;
          c.lineWidth = 4;
          c.strokeRect(bx + 2, badgeY + 2, badgeSize - 4, badgeSize - 4);
          c.fillStyle = SIGN_INK;
        }
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.font = `700 36px ${SIGN_SANS}`;
        c.fillText(badge.label, bx + badgeSize / 2, badgeY + badgeSize / 2 + 2);
      });
    }

    const centerX = W / 2;
    c.fillStyle = SIGN_INK;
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
      c.fillStyle = SIGN_INK_SUB;
      c.textAlign = 'left';
      c.font = `600 34px ${SIGN_SANS}`;
      fitText(c, spec.zhHans, multiX, 82, 220);
      c.font = `600 31px ${SIGN_SANS}`;
      fitText(c, spec.ko, multiX, 134, 220);
    }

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

    c.fillStyle = darkBandColor;
    c.fillRect(centerX - 184, bandY, 368, bandH);

    c.fillStyle = SIGN_INK;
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

    const botBaseline = 372;
    c.fillStyle = SIGN_INK;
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
      c.fillStyle = SIGN_INK;
      c.textAlign = 'center';
      c.textBaseline = 'alphabetic';
      c.font = `700 17px ${SIGN_SANS}`;
      c.fillText(prefix, x + w / 2, y + 23);
      c.font = `700 24px ${SIGN_SANS}`;
      c.fillText(num, x + w / 2, y + 46);
    };

    c.fillStyle = SIGN_INK_SUB;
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
  const glyphs = `${spec?.kanjiDisplay ?? params.fallbackName.ja}${spec?.hiragana ?? ''}${leftNeighbor.ja}${rightNeighbor.ja}${(spec?.zoneBadges ?? []).map((b) => b.label).join('')}`;
  whenSignFontReady(glyphs, () => {
    paint();
    texture.needsUpdate = true;
  });
  return texture;
}

function drawStairPictogram(c: CanvasRenderingContext2D, x: number, y: number, size: number): void {
  c.fillStyle = SIGN_INK;
  c.beginPath();
  c.roundRect(x, y, size, size, 10);
  c.fill();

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

function drawBoldDownArrow(c: CanvasRenderingContext2D, cx: number, topY: number, h: number): void {
  c.fillStyle = SIGN_INK;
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

export function drawExitTransferSign(
  spec: StationPlatformSignage,
  anisotropy: number,
): THREE.CanvasTexture {
  const W = 1536;
  const H = 420;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const c = canvas.getContext('2d') as CanvasRenderingContext2D;

  const paint = () => {
    c.fillStyle = SIGN_INK;
    c.fillRect(0, 0, W, H);

    const pad = 12;
    const splitX = 812;
    const innerH = H - pad * 2;

    c.fillStyle = '#ffd400';
    c.fillRect(pad, pad, splitX - pad - 6, innerH);

    drawBoldDownArrow(c, 74, 62, 138);
    drawStairPictogram(c, 34, 232, 82);

    c.fillStyle = SIGN_INK;
    c.textAlign = 'left';
    c.textBaseline = 'alphabetic';
    c.font = `700 32px ${SIGN_SANS}`;
    c.fillText('出口  Exit', 142, 66);
    c.fillRect(142, 80, splitX - 172, 4);

    let yCursor = 154;
    for (const exit of spec.exits) {
      c.fillStyle = SIGN_INK;
      c.font = `700 54px ${SIGN_SANS}`;
      fitText(c, exit.ja, 142, yCursor, splitX - 170);
      c.font = `600 28px ${SIGN_SANS}`;
      fitText(c, exit.en, 142, yCursor + 40, splitX - 170);
      yCursor += 126;
    }

    const rightX = splitX + 6;
    const rightW = W - rightX - pad;
    c.fillStyle = '#f7f8f5';
    c.fillRect(rightX, pad, rightW, innerH);

    c.fillStyle = SIGN_INK;
    c.fillRect(rightX, pad, rightW, 64);
    c.fillStyle = '#ffffff';
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.font = `700 32px ${SIGN_SANS}`;
    c.fillText('のりかえ   Transfer', rightX + 24, pad + 33);

    const badgeTop = pad + 82;
    const colW = (rightW - 44) / 2;
    const rowH = 98;
    spec.railTransfers.forEach((line, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const bx = rightX + 20 + col * colW;
      const by = badgeTop + row * rowH;

      const sq = 54;
      c.fillStyle = line.colorHex;
      c.beginPath();
      c.roundRect(bx, by, sq, sq, 7);
      c.fill();
      if (line.textHex !== '#ffffff') {
        c.strokeStyle = SIGN_INK;
        c.lineWidth = 2.5;
        c.stroke();
      }
      c.fillStyle = line.textHex === '#ffffff' ? '#ffffff' : SIGN_INK;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.font = `700 28px ${SIGN_SANS}`;
      c.fillText(line.code, bx + sq / 2, by + sq / 2 + 1);

      c.fillStyle = SIGN_INK;
      c.textAlign = 'left';
      c.textBaseline = 'alphabetic';
      c.font = `700 30px ${SIGN_SANS}`;
      fitText(c, line.ja, bx + sq + 12, by + 28, colW - sq - 20);
      c.fillStyle = SIGN_INK_SUB;
      c.font = `600 20px ${SIGN_SANS}`;
      fitText(c, line.en, bx + sq + 12, by + 54, colW - sq - 20);
    });

    const subH = 92;
    const subY = H - pad - subH;
    c.fillStyle = '#ffd400';
    c.fillRect(rightX, subY, rightW, subH);
    c.fillStyle = SIGN_INK;
    c.fillRect(rightX, subY, rightW, 3);
    c.textAlign = 'left';
    c.textBaseline = 'alphabetic';
    c.font = `700 28px ${SIGN_SANS}`;
    fitText(c, spec.otherTransfers.ja, rightX + 22, subY + 40, rightW - 44);
    c.font = `600 22px ${SIGN_SANS}`;
    fitText(c, spec.otherTransfers.en, rightX + 22, subY + 72, rightW - 44);
  };

  paint();
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.anisotropy = anisotropy;
  const glyphs = `出口のりかえ${spec.exits.map((e) => e.ja).join('')}${spec.railTransfers.map((t) => t.ja).join('')}${spec.otherTransfers.ja}`;
  whenSignFontReady(glyphs, () => {
    paint();
    texture.needsUpdate = true;
  });
  return texture;
}
