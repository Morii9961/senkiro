/**
 * P4-S12-B · Security-free grounds drawn for SENKIRO. They only suggest the family of a
 * ticket by colour and density; enlarged, the lettering reads SENKIRO. No latent image or
 * company ground pattern is copied.
 */

/** Single-stroke letters on a 4 × 6 grid. */
const LETTERS: Readonly<Record<string, string>> = {
  S: 'M4 0H0V3H4V6H0',
  E: 'M4 0H0V6H4M0 3H3',
  N: 'M0 6V0L4 6V0',
  K: 'M0 0V6M4 0L0 3L4 6',
  I: 'M2 0V6',
  R: 'M0 6V0H4V3H0M2 3L4 6',
  O: 'M0 0H4V6H0Z',
};

function word(text: string, x: number, y: number, scale: number, gap: number): string {
  return [...text]
    .map(
      (letter, i) =>
        `<path transform="translate(${(x + i * (4 * scale + gap)).toFixed(2)} ${y}) scale(${scale})" d="${LETTERS[letter] ?? ''}"/>`,
    )
    .join('');
}

/** A hexagonal plate lettered SEN / KIRO, 36 dots wide, with its origin at the centre. */
function plate(cx: number, cy: number): string {
  return `<g transform="translate(${cx} ${cy})"><path d="M-17 0L-9 -16H9L17 0L9 16H-9Z"/><path d="M-14.6 0L-7.7 -13.7H7.7L14.6 0L7.7 13.7H-7.7Z"/><path d="M-20.5 -4L-11 -20H11L20.5 -4M-20.5 4L-11 20H11L20.5 4"/>${word('SEN', -6.9, -9, 1, 0.9)}${word('KIRO', -8.7, 1.6, 0.95, 0.75)}</g>`;
}

/** Sleepers between two plates. */
function sleepers(cx: number, cy: number): string {
  return `<path d="M${cx - 8} ${cy - 9}V${cy + 9}M${cx - 4} ${cy - 11}V${cy + 11}M${cx} ${cy - 11}V${cy + 11}M${cx + 4} ${cy - 11}V${cy + 11}M${cx + 8} ${cy - 9}V${cy + 9}"/>`;
}

function rails(cx: number, cy: number): string {
  return `<path d="M${cx - 10} ${cy - 3}H${cx + 10}M${cx - 12} ${cy}H${cx + 12}M${cx - 10} ${cy + 3}H${cx + 10}"/>`;
}

export function marsGround(id: string, light: string, dark: string): string {
  const w = 54;
  const h = 92;
  const art = [
    plate(27, 23),
    plate(0, 69),
    plate(54, 69),
    sleepers(0, 23),
    sleepers(54, 23),
    sleepers(27, 69),
    rails(27, 46),
    rails(0, 46),
    rails(54, 46),
    rails(0, 0),
    rails(54, 0),
    rails(27, 0),
    rails(0, 92),
    rails(54, 92),
    rails(27, 92),
  ].join('');
  return `<pattern id="${id}" width="${w}" height="${h}" patternUnits="userSpaceOnUse"><g fill="none" stroke-linejoin="round"><g stroke="${dark}" stroke-width="1.5" transform="translate(0.7 0.8)">${art}</g><g stroke="${light}" stroke-width="1.15">${art}</g></g></pattern>`;
}

/**
 * The large grey JR of the 85 mm stock, asked for by Morii on 2026-12-28. Our own strokes,
 * with place, size and depth measured on two real tickets; not taken from a logo file.
 */
export function jrLetters(): string {
  const letters =
    '<path d="M9.5 35V50Q9.5 68.5 28 68.5H48Q66.5 68.5 66.5 50V9.5H121Q136 9.5 136 25.5Q136 41.5 121 41.5H97" stroke-width="19"/>';
  const leg = '<path d="M83 32H108L146 77H121Z" fill="#46534f" stroke="none"/>';
  const at = [
    [-22, 51],
    [336, 51],
    [159, 167],
    [501, 167],
  ];
  return `<g fill="none" stroke="#46534f" opacity="0.17" data-stock="JR">${at.map(([x, y]) => `<g transform="translate(${x} ${y})">${letters}${leg}</g>`).join('')}</g>`;
}

/** Close waves with SENKIRO between them; half a wave further on in every second row. */
export function waveGround(id: string, line: string, tint: string): string {
  const wave = (y: number, turn: 1 | -1) =>
    `M-12 ${y}Q-6 ${y + 7 * turn} 0 ${y}${[12, 24, 36, 48, 60].map((x) => `T${x} ${y}`).join('')}`;
  const row = (top: number, turn: 1 | -1, shift: number) =>
    `<path d="${wave(top + 1.5, turn)}" stroke="${tint}" stroke-width="2.6"/><path d="${wave(top, turn)}${wave(top + 1.7, turn)}${wave(top + 3.4, turn)}" stroke="${line}" stroke-width="0.6"/><g stroke="${line}" stroke-width="0.6">${word('SENKIRO', shift, top + 7.6, 0.72, 1.35)}${word('SENKIRO', shift - 48, top + 7.6, 0.72, 1.35)}<circle cx="${shift + 37}" cy="${top + 9.8}" r="2.1"/><circle cx="${shift + 43}" cy="${top + 9.8}" r="1"/><circle cx="${shift - 11}" cy="${top + 9.8}" r="2.1"/><circle cx="${shift - 5}" cy="${top + 9.8}" r="1"/></g>`;
  return `<pattern id="${id}" width="48" height="30" patternUnits="userSpaceOnUse"><g fill="none">${row(2, 1, 2)}${row(17, -1, 26)}</g></pattern>`;
}

/** SENKIRO set upright in staggered columns, two inks, on almost white stock. */
export function columnGround(id: string, first: string, second: string): string {
  const column = (x: number, y: number, ink: string) =>
    `<g transform="translate(${x} ${y}) rotate(90)" stroke="${ink}" stroke-width="0.9">${word('SENKIRO', 0, 0, 1.15, 1.6)}</g>`;
  return `<pattern id="${id}" width="72" height="92" patternUnits="userSpaceOnUse"><g fill="none">${column(12, 2, first)}${column(36, 34, second)}${column(60, 18, first)}${column(36, -58, second)}<path d="M8 62v18M56 80v10M56 0v8M32 14v10" stroke="${second}" stroke-width="0.7"/></g></pattern>`;
}

/** Small rings and SENKIRO, scattered closely, for the yellow tickets of vending machines. */
export function grainGround(id: string, line: string, tint: string): string {
  const rings = [
    [5, 5, 3.4],
    [17, 11, 2.6],
    [29, 4, 3],
    [41, 10, 3.4],
    [11, 29, 3],
    [23, 34, 2.4],
    [35, 28, 3.4],
    [46, 33, 2.4],
  ]
    .map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}"/><circle cx="${x}" cy="${y}" r="1"/>`)
    .join('');
  return `<pattern id="${id}" width="50" height="38" patternUnits="userSpaceOnUse"><g fill="none"><g stroke="${tint}" stroke-width="2" transform="translate(6 7)">${rings}</g><g stroke="${line}" stroke-width="0.7">${rings}${word('SENKIRO', 1, 17, 0.8, 1.4)}${word('SENKIRO', -24, 20, 0.8, 1.4)}${word('SENKIRO', 26, 20, 0.8, 1.4)}</g></g></pattern>`;
}
