import type { AppRegion, Locale, PassPeriod } from '@senkiro/contracts';
import { formatTemplate } from '@senkiro/ui-kit';
import type { PassSheet } from './pass-engine.ts';
import type { PassCopy } from './pass-messages.ts';
import { yen } from './pass-messages.ts';
import { familyCopy } from './pass-rule-copy.ts';

type Price = PassSheet['prices'][number];

export function contains({ from, to }: PassPeriod, date: string): boolean {
  return (from === null || from <= date) && (to === null || date <= to);
}

export function validityText({ validity }: Pick<PassSheet, 'validity'>, copy: PassCopy): string {
  switch (validity.kind) {
    case 'consecutive_days':
    case 'flexible_days':
      return formatTemplate(copy.product.days, { n: String(validity.days) });
    case 'consecutive_hours':
      return formatTemplate(copy.product.hours, { n: String(validity.hours) });
    default:
      return copy.product.durationUnknown;
  }
}

/** The duration, and the class where the pass is sold in two. */
export function variantText(pass: PassSheet, copy: PassCopy): string {
  const duration = validityText(pass, copy);
  return pass.familyId === 'japan-rail-pass'
    ? `${duration} · ${copy.product[pass.travelClass]}`
    : duration;
}

export function familyName(pass: PassSheet, lang: Locale): string {
  return familyCopy(pass.familyId, lang)?.name ?? pass.names[lang === 'zh-CN' ? 'zh' : lang] ?? '';
}

export function passName(pass: PassSheet, copy: PassCopy, lang: Locale): string {
  return `${familyName(pass, lang)} ${variantText(pass, copy)}`;
}

/** Today's adult price; a range when it depends on the channel or the day; `null` if unknown. */
export function adultPriceText(pass: PassSheet, today: string, copy: PassCopy): string | null {
  const amounts = pass.prices.flatMap(({ travellerCategory, period, amountYen }) =>
    travellerCategory === 'adult' && contains(period, today) && amountYen !== null
      ? [amountYen]
      : [],
  );
  if (amounts.length === 0) {
    return null;
  }
  const low = Math.min(...amounts);
  const high = Math.max(...amounts);
  return formatTemplate(copy.yen, { yen: low === high ? yen(low) : `${yen(low)}–${yen(high)}` });
}

export function priceConditions(price: Price, copy: PassCopy): string {
  const { product } = copy;
  return [
    product[price.travellerCategory],
    ...(price.channel === 'any' ? [] : [copy.channels[price.channel]]),
    ...(price.usageDayType === 'any'
      ? []
      : [price.usageDayType === 'weekday' ? product.weekday : product.holiday]),
  ].join(' · ');
}

export function periodText({ from, to }: PassPeriod, copy: PassCopy): string {
  const { product } = copy;
  if (from !== null && to !== null) {
    return `${from} – ${to}`;
  }
  return from !== null
    ? formatTemplate(product.from, { date: from })
    : to !== null
      ? formatTemplate(product.until, { date: to })
      : product.unbounded;
}

/** What is over is of no use to someone who plans a trip. */
export function notOver<T>(
  items: readonly T[],
  today: string,
  periodOf: (item: T) => PassPeriod,
): T[] {
  return items.filter((item) => {
    const { to } = periodOf(item);
    return to === null || today <= to;
  });
}

/** `null` while the sales period is not established. */
export function saleText(
  { salesPeriods }: PassSheet,
  today: string,
  copy: PassCopy,
): { onSale: boolean; text: string } | null {
  if (salesPeriods === null) {
    return null;
  }
  if (notOver(salesPeriods, today, (period) => period).length === 0) {
    return { onSale: false, text: copy.product.noLongerSold };
  }
  const onSale = salesPeriods.some((period) => contains(period, today));
  return { onSale, text: onSale ? copy.product.onSale : copy.product.notOnSale };
}

/** The region whose map shows the area of a pass; `null` when both do. */
export function homeRegion({ familyId }: Pick<PassSheet, 'familyId'>): AppRegion | null {
  switch (familyId) {
    case 'tokyo-subway-ticket':
      return 'kanto';
    case 'kansai-wide-area-pass':
    case 'sanyo-sanin-area-pass':
    case 'kansai-railway-pass-lite':
    case 'osaka-metro-enjoy-eco-card':
      return 'kansai';
    default:
      return null;
  }
}
