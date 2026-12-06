export interface WrappedTicketText {
  readonly lines: readonly string[];
  readonly fontSize: number;
  readonly lineHeight: number;
}

const FONT_SIZE_TIERS = [28, 24, 20, 17, 14.5] as const;

/** Approximate visual width in em-units for mixed CJK / Latin station strings. */
export function estimateTextUnits(text: string): number {
  let units = 0;
  for (const ch of text) {
    const code = ch.codePointAt(0) ?? 0;
    if (
      (code >= 0x3000 && code <= 0x9fff) ||
      (code >= 0xf900 && code <= 0xfaff) ||
      (code >= 0xff01 && code <= 0xff60)
    ) {
      units += 1.02;
    } else if (ch === ' ') {
      units += 0.34;
    } else if (ch === '-' || ch === '·' || ch === '・' || ch === '(' || ch === ')') {
      units += 0.42;
    } else if (ch >= 'A' && ch <= 'Z') {
      units += 0.66;
    } else {
      units += 0.56;
    }
  }
  return units;
}

function tokenizePreservingSeparators(text: string): string[] {
  const tokens: string[] = [];
  let current = '';
  for (const ch of text) {
    if (ch === ' ') {
      if (current.length > 0) {
        tokens.push(current);
        current = '';
      }
      continue;
    }
    if (ch === '-' || ch === '・' || ch === '·' || ch === '／' || ch === '/') {
      tokens.push(`${current}${ch}`);
      current = '';
      continue;
    }
    if (ch === '（' || ch === '(') {
      if (current.length > 0) {
        tokens.push(current);
      }
      current = ch;
      continue;
    }
    current += ch;
  }
  if (current.length > 0) {
    tokens.push(current);
  }
  return tokens;
}

const NO_LINE_START = /^[ーぁぃぅぇぉっゃゅょゎァィゥェォッャュョヮヶヵ・·、。）」』】]/;

function splitLongToken(token: string, maxUnits: number): string[] {
  const pieces: string[] = [];
  let current = '';
  for (const ch of token) {
    const next = current + ch;
    if (current.length > 0 && estimateTextUnits(next) > maxUnits) {
      pieces.push(current);
      current = ch;
    } else {
      current = next;
    }
  }
  if (current.length > 0) {
    pieces.push(current);
  }
  for (let i = 0; i < pieces.length - 1; i += 1) {
    const prev = pieces[i];
    const next = pieces[i + 1];
    if (prev === undefined || next === undefined) {
      continue;
    }
    let left = prev;
    let right = next;
    const isLast = i + 1 === pieces.length - 1;
    while (left.length > 2 && (NO_LINE_START.test(right) || (isLast && right.length === 1))) {
      const shifted = `${left.slice(-1)}${right}`;
      if (estimateTextUnits(shifted) > maxUnits) {
        break;
      }
      left = left.slice(0, -1);
      right = shifted;
    }
    pieces[i] = left;
    pieces[i + 1] = right;
  }
  return pieces;
}

function packLines(text: string, maxUnits: number): string[] {
  const trimmed = text.trim();
  if (trimmed.length === 0) {
    return ['—'];
  }
  if (estimateTextUnits(trimmed) <= maxUnits) {
    return [trimmed];
  }

  const tokens = tokenizePreservingSeparators(trimmed);
  const lines: string[] = [];
  let current = '';

  for (const token of tokens) {
    const joiner = current.length === 0 || /[-・·／/]$/.test(current) ? '' : ' ';
    const candidate = `${current}${joiner}${token}`;
    if (current.length > 0 && estimateTextUnits(candidate) <= maxUnits) {
      current = candidate;
      continue;
    }
    if (current.length > 0) {
      lines.push(current);
      current = '';
    }
    if (estimateTextUnits(token) <= maxUnits) {
      current = token;
    } else {
      const split = splitLongToken(token, maxUnits);
      for (let i = 0; i < split.length - 1; i += 1) {
        const segment = split[i];
        if (segment) {
          lines.push(segment);
        }
      }
      current = split.at(-1) ?? '';
    }
  }

  if (current.length > 0) {
    lines.push(current);
  }
  return lines;
}

/**
 * Deterministic multi-line text wrapper with dynamic font-size stepping.
 * Never truncates station names with an ellipsis (`…`).
 */
export function wrapTicketText(
  text: string,
  maxWidthPx: number,
  maxLines = 3,
  fontSizeTiers: readonly number[] = FONT_SIZE_TIERS,
): WrappedTicketText {
  for (const fontSize of fontSizeTiers) {
    const maxUnits = maxWidthPx / fontSize;
    const lines = packLines(text, maxUnits);
    if (lines.length <= maxLines) {
      return {
        lines,
        fontSize,
        lineHeight: Math.round(fontSize * 1.28),
      };
    }
  }

  const fallbackSize = 13.5;
  const maxUnits = maxWidthPx / fallbackSize;
  const lines = packLines(text, maxUnits);
  return {
    lines,
    fontSize: fallbackSize,
    lineHeight: Math.round(fallbackSize * 1.25),
  };
}
