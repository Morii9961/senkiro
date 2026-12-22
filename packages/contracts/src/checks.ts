/** Small predicates shared by the contract guards. Internal: not exported from `index.ts`. */
import type { ZodError } from 'zod';
import type { FareExplanationStep } from './fare.ts';

export function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function isBlank(value: unknown): boolean {
  return typeof value !== 'string' || value.trim().length === 0;
}

export function isYenAmount(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}

/** Orders strings by Unicode code point, as PostgreSQL `COLLATE "C"` does on UTF-8 text. */
export function compareCodePoints(a: string, b: string): number {
  const left = [...a];
  const right = [...b];
  for (const [index, char] of left.entries()) {
    const other = right[index];
    if (other === undefined) {
      return 1;
    }
    if (char !== other) {
      return (char.codePointAt(0) ?? 0) < (other.codePointAt(0) ?? 0) ? -1 : 1;
    }
  }
  return left.length < right.length ? -1 : 0;
}

/** A real `YYYY-MM-DD` calendar date (`2026-02-30` is not one). */
export function isCalendarDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const day = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(day.valueOf()) && day.toISOString().slice(0, 10) === value;
}

const INSTANT =
  /^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.(\d+))?)?(?:Z|([+-])(\d{2}):(\d{2}))$/;

/**
 * Epoch milliseconds of an ISO 8601 date-time with an explicit offset, `null` when malformed.
 * `Date.parse` accepts engine-specific notations and rolls `2026-02-30` over to March, so the
 * fields are read one by one. Digits beyond milliseconds are dropped.
 */
export function instantToEpochMs(value: string): number | null {
  const match = INSTANT.exec(value);
  if (match === null || !isCalendarDate(match[1])) {
    return null;
  }
  const field = (group: number) => Number(match[group] ?? 0);
  if (field(2) > 23 || field(3) > 59 || field(4) > 59 || field(7) > 23 || field(8) > 59) {
    return null;
  }
  const time = ((field(2) * 60 + field(3)) * 60 + field(4)) * 1000;
  const milliseconds = Number((match[5] ?? '').slice(0, 3).padEnd(3, '0'));
  const offset = (field(7) * 60 + field(8)) * 60_000 * (match[6] === '-' ? -1 : 1);
  return Date.parse(`${match[1]}T00:00:00.000Z`) + time + milliseconds - offset;
}

export function isInstant(value: unknown): value is string {
  return typeof value === 'string' && instantToEpochMs(value) !== null;
}

/** Flattens a zod error into the `issues` list of a `ContractViolationError`. */
export function zodIssues(error: ZodError): string[] {
  return error.issues.map(({ path, message }) =>
    path.length === 0 ? message : `${path.map(String).join('.')}: ${message}`,
  );
}

export function isWebUrl(value: unknown): value is string {
  return typeof value === 'string' && /^https?:\/\/[^\s/]+/.test(value);
}

/** Problems that keep an explanation from being traceable to a published rule. */
export function citationIssues(steps: readonly FareExplanationStep[], label: string): string[] {
  if (steps.length === 0) {
    return [`${label} must cite at least one rule`];
  }
  return steps.flatMap(({ ruleId, articleRef, officialUrl, reason }, index) =>
    isBlank(ruleId) || isBlank(articleRef) || isBlank(reason) || !isWebUrl(officialUrl)
      ? [`${label}.explanation[${index}] needs ruleId, articleRef, officialUrl and reason`]
      : [],
  );
}
