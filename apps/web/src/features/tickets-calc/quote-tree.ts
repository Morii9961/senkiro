/**
 * `FareQuote` → `FareExplanationNode[]`, so a single-journey quote renders in the same
 * collapsible tree as an itinerary fare. Honesty is structural: a non-`OK` quote has an
 * empty breakdown, and every node it produces carries `amountYen: null`.
 */
import type { FareExplanationNode, FareQuote, LocalizedNames } from '@senkiro/contracts';

function same(text: string): LocalizedNames {
  return { ja: text, ja_kana: null, en: text, zh: text };
}

export function quoteToTree(quote: FareQuote, rootLabel: LocalizedNames): FareExplanationNode[] {
  const ok = quote.status === 'OK';
  const items: FareExplanationNode[] = ok
    ? quote.breakdown.map((item, index) => ({
        id: `item-${index}`,
        label: same(item.label),
        amountYen: item.amountYen,
        status: 'OK',
        rule: null,
        children: [],
      }))
    : [];
  const steps: FareExplanationNode[] = quote.explanation.map((step, index) => ({
    id: `rule-${index}-${step.ruleId}`,
    label: same(`${step.reason}${step.details === undefined ? '' : ` · ${step.details}`}`),
    amountYen: null,
    status: ok ? 'OK' : quote.status,
    rule: {
      ruleId: step.ruleId,
      articleRef: step.articleRef,
      officialUrl: step.officialUrl,
      ruleVersion: quote.ruleVersionUsed,
      validFrom: null,
    },
    children: [],
  }));
  return [
    {
      id: 'quote',
      label: rootLabel,
      amountYen: ok ? quote.totalAmountYen : null,
      status: quote.status,
      rule: null,
      children: [...items, ...steps],
    },
  ];
}
