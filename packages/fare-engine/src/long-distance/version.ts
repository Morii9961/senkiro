/**
 * Fare tables in force, by date of purchase. The revision of 2026-03-14 is the only version whose
 * tables were read, so an earlier purchase has no price here.
 */
export const JR_FARE_VERSION = {
  id: 'jr-2026-03-14',
  purchaseFrom: '2026-03-14',
  purchaseTo: null,
} as const;

/** A real `YYYY-MM-DD` date. */
export function isDate(value: string): boolean {
  const day = new Date(`${value}T00:00:00Z`);
  return (
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    Number.isFinite(day.valueOf()) &&
    day.toISOString().slice(0, 10) === value
  );
}
