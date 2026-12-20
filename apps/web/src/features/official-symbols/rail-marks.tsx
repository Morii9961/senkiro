/**
 * Line symbols and station-number badges for Route, Journey and the vehicle catalogue
 * (P3.5-W5-S1). Every place that shows a line asks the Atlas source table for its symbol
 * (official file, then a Commons redrawing, then the SENKIRO strip), so a line looks the
 * same everywhere. A station gets a badge only for a verified number: no badge, never "?".
 */
import { type Locale, type RailLine, resolveLocalizedName } from '@senkiro/contracts';
import { formatTemplate, LineSymbol, StationNumberBadge } from '@senkiro/ui-kit';
import { stationCodeForLine, stationLineCodes } from '../atlas/atlas-facts.ts';
import { ATLAS_EXTRA_MESSAGES } from '../atlas/atlas-messages.ts';
import {
  type CommonsSymbolSource,
  lineSymbolFor,
  symbolAttributions,
} from '../atlas/official-symbols.ts';
import { OFFICIAL_SYMBOL_MESSAGES } from './official-symbols-messages.ts';

export type SymbolLine = Pick<RailLine, 'id' | 'names' | 'color' | 'stationCodePrefix'>;

export interface RailLineSymbolProps {
  line: SymbolLine;
  lang: Locale;
  size?: 'sm' | 'md';
  className?: string | undefined;
}

/** A line's symbol, looked up by line ID in the source table. */
export function RailLineSymbol({ line, lang, size = 'sm', className }: RailLineSymbolProps) {
  return (
    <LineSymbol
      lineName={resolveLocalizedName(line.names, lang).text}
      color={line.color ?? ''}
      prefix={line.stationCodePrefix}
      symbol={lineSymbolFor(line.id)}
      lang={lang}
      size={size}
      className={className}
      lineId={line.id}
    />
  );
}

/** Digits after the line prefix (`HK-86` → `86`, `JR-A47` → `47`); `null` if it does not fit. */
export function stationCodeNumber(code: string | null, prefix: string | null): string | null {
  if (code === null || prefix === null) {
    return null;
  }
  const normalized = code.startsWith(prefix)
    ? code
    : code.startsWith(`JR-${prefix}`)
      ? code.slice(3)
      : null;
  if (normalized === null) {
    return null;
  }
  return normalized.slice(prefix.length).replace(/^[\s-]+/, '') || null;
}

export interface StationNumber {
  code: string;
  line: SymbolLine | undefined;
}

export interface NumberedStation {
  id: string;
  stationCode: string | null;
}

/**
 * Verified station numbers to badge.
 *
 * - With `onLines` (a ride or a leg): only the number on those lines — the per-line code on
 *   record, else the station's own code when it carries that line's prefix. A station whose
 *   number cannot be tied to the line gets nothing.
 * - Without: as in the Atlas entry — every per-line code on record, else the station's own
 *   code matched to the line whose prefix it carries.
 */
export function stationNumbersFor(
  station: NumberedStation,
  lines: readonly SymbolLine[],
  onLines?: readonly string[],
): StationNumber[] {
  const out: StationNumber[] = [];
  const push = (code: string, line: SymbolLine | undefined) => {
    if (!out.some((entry) => entry.code === code)) {
      out.push({ code, line });
    }
  };
  if (onLines !== undefined) {
    for (const lineId of onLines) {
      const line = lines.find((item) => item.id === lineId);
      const perLine = stationCodeForLine(station.id, lineId);
      if (perLine !== null) {
        push(perLine, line);
      } else if (
        line !== undefined &&
        station.stationCode !== null &&
        stationCodeNumber(station.stationCode, line.stationCodePrefix) !== null
      ) {
        push(station.stationCode, line);
      }
    }
    return out;
  }
  const perLine = stationLineCodes(station.id);
  if (perLine.length > 0) {
    for (const entry of perLine) {
      push(
        entry.code,
        lines.find((line) => line.id === entry.lineId),
      );
    }
    return out;
  }
  if (station.stationCode !== null) {
    const code = station.stationCode;
    push(
      code,
      lines.find((line) => stationCodeNumber(code, line.stationCodePrefix) !== null) ??
        (lines.length === 1 ? lines[0] : undefined),
    );
  }
  return out;
}

export interface StationNumberMarksProps {
  numbers: readonly StationNumber[];
  lang: Locale;
  className?: string | undefined;
}

/** Badges for a station's verified numbers; renders nothing when there are none. */
export function StationNumberMarks({ numbers, lang, className }: StationNumberMarksProps) {
  if (numbers.length === 0) {
    return null;
  }
  const label = OFFICIAL_SYMBOL_MESSAGES[lang].stationNumber;
  return (
    <span
      className={className}
      data-station-numbers={numbers.map((entry) => entry.code).join(' / ')}
    >
      {numbers.map(({ code, line }) => (
        <StationNumberBadge
          key={code}
          code={code}
          number={line === undefined ? null : stationCodeNumber(code, line.stationCodePrefix)}
          color={line?.color ?? ''}
          symbol={line === undefined ? null : lineSymbolFor(line.id)}
          label={`${label} ${code}`}
        />
      ))}
    </span>
  );
}

export interface SymbolCreditGroup {
  /** Credit line, worded as in the Atlas entry footer. */
  text: string;
  /** The Commons files it covers, each linked to its file page. */
  files: { source: CommonsSymbolSource; title: string }[];
}

/** Commons file title from its page URL (`…/wiki/File:Seibu_Shinjuku.svg` → `Seibu Shinjuku.svg`). */
export function commonsFileTitle(page: string): string {
  const raw = page.slice(page.indexOf('File:') + 'File:'.length);
  try {
    return decodeURIComponent(raw).replace(/_/g, ' ');
  } catch {
    return raw;
  }
}

/**
 * Credits for the CC BY / CC BY-SA symbol files (the data behind the entry footer and the map
 * attribution), one line per distinct credit with every file it covers.
 */
export function symbolCreditGroups(lang: Locale): SymbolCreditGroup[] {
  const template = ATLAS_EXTRA_MESSAGES[lang].facts.symbolCredit;
  const groups: SymbolCreditGroup[] = [];
  for (const source of symbolAttributions()) {
    const text = formatTemplate(template, { author: source.author, license: source.license });
    const file = { source, title: commonsFileTitle(source.commonsPage) };
    const group = groups.find((item) => item.text === text);
    if (group === undefined) {
      groups.push({ text, files: [file] });
    } else {
      group.files.push(file);
    }
  }
  return groups;
}
