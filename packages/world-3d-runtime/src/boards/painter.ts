import { SIGN_FONT } from '../led-surface.ts';
import type { SignText } from '../rail-alignment.ts';
import { dotCells, dotGlyph } from './dot-glyphs.ts';
import {
  type SignBackground,
  type SignColour,
  type SignItem,
  type SignLanguage,
  type SignPanel,
  type SignTemplate,
  type SignWhen,
  UNKNOWN,
} from './layout.ts';

/** What a layout can put on a sign: named texts and colours, and the trains in order. */
export type SignFields = object & { readonly rows?: readonly object[] };

export interface SignState {
  readonly language: SignLanguage;
  readonly phase: string;
  readonly elapsedS: number;
}

/** Draws a text, squeezed only when it is wider than the room it has, and gives its width. */
function drawText(
  c: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth = Number.POSITIVE_INFINITY,
): number {
  const width = c.measureText(text).width;
  if (width > maxWidth) {
    c.fillText(text, x, y, maxWidth);
    return maxWidth;
  }
  c.fillText(text, x, y);
  return width;
}

/** Sets a text diode by diode, one cell per character. */
function drawDots(
  c: CanvasRenderingContext2D,
  text: string,
  box: {
    x: number;
    y: number;
    w: number;
    h: number;
    align: 'left' | 'center' | 'right';
    halfW?: number | undefined;
  },
  weight: number,
): void {
  const cells = dotCells(text, box.h, box.w, box.halfW);
  const last = cells.at(-1);
  const free = box.w - (last ? last.x + last.w : 0);
  const left =
    box.x + Math.floor(box.align === 'left' ? 0 : box.align === 'right' ? free : free / 2);
  for (const { character, x, w } of cells) {
    if (character.trim()) {
      for (const at of dotGlyph(character, w, box.h, weight).lit) {
        c.fillRect(left + x + (at % w), box.y + Math.floor(at / w), 1, 1);
      }
    }
  }
}

const PLACEHOLDER = /\{([\w.]+)\}/g;

/**
 * `row.name` looks at the train of the current row, anything else at the sign as a whole;
 * `name.ja` and `name.en` hold on to one language.
 */
function lookUp(fields: SignFields, name: string, row: number): SignText | string {
  const path = name.split('.');
  let value: unknown = fields;
  if (path[0] === 'row') {
    path.shift();
    value = fields.rows?.[row];
  }
  for (const key of path) {
    value = (value as Record<string, unknown> | null | undefined)?.[key];
  }
  return typeof value === 'string' || (typeof value === 'object' && value !== null)
    ? (value as SignText | string)
    : UNKNOWN;
}

const inLanguage = (value: SignText | string, language: SignLanguage): string =>
  typeof value === 'string' ? value : value[language];

const isKnown = (fields: SignFields, name: string, row: number): boolean => {
  const text = inLanguage(lookUp(fields, name, row), 'ja');
  return text !== '' && text !== UNKNOWN;
};

/** A text with an unknown part is a dash as a whole: half a statement would be a false one. */
export function signText(
  template: SignTemplate,
  fields: SignFields,
  language: SignLanguage,
  row = 0,
): string {
  let unknown = false;
  const text = inLanguage(template, language).replace(PLACEHOLDER, (_, name: string) => {
    const value = inLanguage(lookUp(fields, name, row), language);
    unknown ||= value === UNKNOWN;
    return value;
  });
  return unknown ? UNKNOWN : text;
}

const turnOf = (turn: NonNullable<SignWhen['turn']>, elapsedS: number): number =>
  Math.floor(elapsedS / turn.everyS) % turn.of;

function shown(
  when: SignWhen | undefined,
  fields: SignFields,
  state: SignState,
  row: number,
): boolean {
  return (
    !when ||
    ((!when.phase || when.phase.includes(state.phase)) &&
      !when.notPhase?.includes(state.phase) &&
      (!when.language || when.language === state.language) &&
      (!when.turn || when.turn.is.includes(turnOf(when.turn, state.elapsedS))) &&
      (when.known ?? []).every((name) => isKnown(fields, name, row)) &&
      (when.unknown ?? []).every((name) => !isKnown(fields, name, row)) &&
      (!when.equals || lookUp(fields, when.equals[0], row) === when.equals[1]) &&
      (!when.notEquals || lookUp(fields, when.notEquals[0], row) !== when.notEquals[1]))
  );
}

export interface PanelTurn {
  readonly turn: NonNullable<SignWhen['turn']>;
  /** Phases in which this turn timer affects the panel; `null` means every phase. */
  readonly phases: readonly string[] | null;
}

/** What a panel's picture depends on, found once from its layout. */
export interface PanelInputs {
  /** `[field, row]` pairs. */
  readonly fields: readonly (readonly [string, number])[];
  readonly turns: readonly PanelTurn[];
  readonly language: boolean;
  readonly phase: boolean;
  /** Every fixed character, to ask the web font for. */
  readonly literals: string;
}

export function panelInputs(panel: SignPanel): PanelInputs {
  const fields = new Map<string, readonly [string, number]>();
  const turns = new Map<string, PanelTurn>();
  let language = false;
  let phase = false;
  let literals = '';
  const field = (name: string, row: number) => fields.set(`${name}#${row}`, [name, row]);
  const text = (template: SignTemplate, row: number) => {
    language ||= typeof template !== 'string';
    for (const t of typeof template === 'string' ? [template] : [template.ja, template.en]) {
      literals += t.replace(PLACEHOLDER, '');
      for (const [, name] of t.matchAll(PLACEHOLDER)) {
        field(name as string, row);
        // Any field may have a text for each language.
        language = true;
      }
    }
  };
  const colour = (c: SignColour | undefined, row: number) => {
    if (c?.startsWith('$')) {
      field(c.slice(1), row);
    }
  };
  const visit = (items: readonly SignItem[], row: number): void => {
    for (const item of items) {
      const { when } = item;
      phase ||= Boolean(when?.phase ?? when?.notPhase);
      language ||= Boolean(when?.language);
      if (when?.turn) {
        const key = JSON.stringify(when.turn);
        const existing = turns.get(key);
        if (!existing) {
          turns.set(key, { turn: when.turn, phases: when.phase ? [...when.phase] : null });
        } else if (existing.phases !== null) {
          turns.set(key, {
            turn: when.turn,
            phases: when.phase ? [...new Set([...existing.phases, ...when.phase])] : null,
          });
        }
      }
      const at = item.kind === 'row' ? item.row : row;
      for (const name of [
        ...(when?.known ?? []),
        ...(when?.unknown ?? []),
        ...(when?.equals ? [when.equals[0]] : []),
        ...(when?.notEquals ? [when.notEquals[0]] : []),
      ]) {
        field(name, at);
      }
      if (item.kind === 'row') {
        visit(item.items, item.row);
        continue;
      }
      if (item.kind === 'hands') {
        field(item.time, row);
        colour(item.stroke, row);
        continue;
      }
      colour(item.fill, row);
      if ('text' in item) {
        text(item.text, row);
        if (item.kind === 'text' && item.trail) {
          visit(item.trail, row);
        }
      } else {
        colour(item.stroke, row);
      }
    }
  };
  visit(panel.items, 0);
  const { background } = panel;
  for (const c of typeof background === 'string'
    ? [background]
    : background.gradient.map(([, stop]) => stop)) {
    colour(c, 0);
  }
  return {
    fields: [...fields.values()],
    turns: [...turns.values()],
    language,
    phase,
    literals: [...new Set(literals)].join(''),
  };
}

/** The part of the key that only new content can change. */
export const contentKey = (inputs: PanelInputs, fields: SignFields): string =>
  inputs.fields
    .map(([name, row]) => {
      const value = lookUp(fields, name, row);
      return typeof value === 'string' ? value : `${value.ja}/${value.en}`;
    })
    .join('|');

/** The part of the key that changes with the clock and the train. */
export const stateKey = (inputs: PanelInputs, state: SignState): string =>
  `${inputs.language ? state.language : ''}|${inputs.phase ? state.phase : ''}|${inputs.turns
    .map(({ turn, phases }) =>
      phases && !phases.includes(state.phase) ? '-' : turnOf(turn, state.elapsedS),
    )
    .join()}`;

function fillBackground(
  c: CanvasRenderingContext2D,
  [w, h]: readonly [number, number],
  background: SignBackground,
  colour: (name: SignColour) => string,
): void {
  if (typeof background === 'string') {
    c.fillStyle = colour(background);
  } else {
    const gradient = c.createLinearGradient(0, 0, 0, h);
    for (const [at, stop] of background.gradient) {
      gradient.addColorStop(at, colour(stop));
    }
    c.fillStyle = gradient;
  }
  c.fillRect(0, 0, w, h);
}

/** Draws a panel as its layout describes it. Nothing here knows any operator. */
export function paintPanel(
  c: CanvasRenderingContext2D,
  panel: SignPanel,
  fields: SignFields,
  state: SignState,
): void {
  const family = panel.font ?? SIGN_FONT;
  const paint = (items: readonly SignItem[], row: number, dy: number): void => {
    const colour = (name: SignColour): string =>
      name.startsWith('$') ? inLanguage(lookUp(fields, name.slice(1), row), 'ja') : name;
    const say = (template: SignTemplate) => signText(template, fields, state.language, row);
    const strokeAndFill = (item: {
      readonly fill?: SignColour;
      readonly stroke?: SignColour;
      readonly lineWidth?: number;
      readonly lineCap?: 'butt' | 'round' | 'square';
    }) => {
      if (item.fill) {
        c.fillStyle = colour(item.fill);
        c.fill();
      }
      if (item.stroke) {
        c.strokeStyle = colour(item.stroke);
        c.lineWidth = item.lineWidth ?? 1;
        if (item.lineCap) {
          c.lineCap = item.lineCap;
        }
        c.stroke();
      }
    };
    for (const item of items) {
      if (!shown(item.when, fields, state, item.kind === 'row' ? item.row : row)) {
        continue;
      }
      switch (item.kind) {
        case 'row':
          paint(item.items, item.row, dy + item.y);
          break;
        case 'rect':
          if (item.fill && !item.stroke && !item.radius) {
            c.fillStyle = colour(item.fill);
            c.fillRect(item.x, dy + item.y, item.w, item.h);
          } else {
            c.beginPath();
            c.roundRect(item.x, dy + item.y, item.w, item.h, item.radius ?? 0);
            strokeAndFill(item);
          }
          break;
        case 'ellipse':
          c.beginPath();
          c.ellipse(item.x, dy + item.y, item.rx, item.ry, 0, 0, Math.PI * 2);
          strokeAndFill(item);
          break;
        case 'polygon':
          c.beginPath();
          for (const [i, [x, y]] of item.points.entries()) {
            c[i === 0 ? 'moveTo' : 'lineTo'](x, dy + y);
          }
          if (!item.open) {
            c.closePath();
          }
          strokeAndFill(item);
          break;
        case 'hands': {
          const time = /^(\d+):(\d+)$/.exec(inLanguage(lookUp(fields, item.time, row), 'ja'));
          if (time) {
            const turns = Number(time[1]) / 12 + Number(time[2]) / 720;
            for (const [part, [length, width]] of [
              [turns, item.hour],
              [turns * 12, item.minute],
            ] as const) {
              const angle = part * Math.PI * 2;
              c.beginPath();
              // A clock's hands reach a little beyond their axle.
              const reach = (r: number) =>
                [item.x + Math.sin(angle) * r, dy + item.y - Math.cos(angle) * r] as const;
              c.moveTo(...reach(-length * 0.18));
              c.lineTo(...reach(length));
              strokeAndFill({ stroke: item.stroke, lineWidth: width });
            }
          }
          break;
        }
        case 'text': {
          const text = say(item.text);
          const align = item.align ?? 'left';
          const tracking = item.tracking ?? (item.gaps?.[[...text].length] ?? 0) * item.size;
          c.fillStyle = colour(item.fill ?? '#ffffff');
          c.textAlign = align;
          c.textBaseline = item.baseline ?? 'alphabetic';
          c.font = `${item.weight ?? 500} ${item.size}px ${family}`;
          if (tracking) {
            c.letterSpacing = `${tracking}px`;
          }
          // The space behind the last character does not count.
          const shift = align === 'center' ? tracking / 2 : align === 'right' ? tracking : 0;
          const width = drawText(c, text, item.x + shift, dy + item.y, item.w) - tracking;
          if (tracking) {
            c.letterSpacing = '0px';
          }
          if (item.trail) {
            c.save();
            const base =
              item.x +
              (align === 'left' ? width : align === 'center' ? width / 2 : 0) +
              (item.trailGap ?? 0);
            const tx = item.trailMinX !== undefined ? Math.max(base, item.trailMinX) : base;
            c.translate(tx, dy + item.y);
            paint(item.trail, row, 0);
            c.restore();
          }
          break;
        }
        case 'box': {
          const said = say(item.text);
          const lines = (item.capitals ? said.toUpperCase() : said).split('\n');
          const size = item.h / lines.length;
          const align = item.align ?? 'left';
          const x = item.x + (align === 'left' ? 0 : align === 'center' ? item.w / 2 : item.w);
          c.fillStyle = colour(item.fill ?? '#ffffff');
          c.textAlign = align;
          c.textBaseline = 'middle';
          c.font = `${item.weight ?? 500} ${size}px ${family}`;
          for (const [i, line] of lines.entries()) {
            const text = item.spread && line.length === 2 ? `${line[0]}\u3000${line[1]}` : line;
            const y = dy + item.y + size * i;
            if (panel.kind === 'led') {
              drawDots(c, text, { ...item, y, h: size, align }, item.weight ?? 500);
            } else {
              drawText(c, text, x, y + size / 2, item.w);
            }
          }
          break;
        }
      }
    }
  };
  fillBackground(c, panel.px, panel.background, (name) =>
    name.startsWith('$') ? inLanguage(lookUp(fields, name.slice(1), 0), 'ja') : name,
  );
  paint(panel.items, 0, 0);
}
