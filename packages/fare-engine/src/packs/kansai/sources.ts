import {
  type FareExplanationStep,
  type FareRule,
  makeLocalizedNames,
  type SourceRecord,
} from '@senkiro/contracts';

const retrievedAt = '2026-11-30';

export function officialSource(
  slug: string,
  publisher: string,
  title: string,
  url: string,
  sourceDate: string | null = null,
): SourceRecord {
  return {
    id: `sk:source:jp:${slug}`,
    title,
    publisher,
    url,
    retrievedAt,
    sourceDate,
    license: 'Official publication. Factual rates and rule references only.',
    licenseUrl: null,
    commercialUse: 'unknown',
    redistribution: 'no',
    shareAlike: false,
    attributionText: `${publisher} ${title}`,
    notes: 'Manually verified against the operator publication.',
  };
}

export function fareRule(
  ruleId: string,
  operatorScope: string,
  category: FareRule['category'],
  source: SourceRecord,
  articleRef: string,
  summary: string,
  validFrom: string,
  validTo: string | null = null,
): FareRule {
  if (source.url === null) {
    throw new Error(`Missing official URL for ${ruleId}.`);
  }
  return {
    id: `sk:rule:kansai:${ruleId}`,
    names: makeLocalizedNames({ ja: articleRef }),
    externalIds: {},
    ruleId,
    operatorScope,
    category,
    provenance: {
      sourceIds: [source.id],
      dataNature: 'manual-verified',
      lastVerifiedAt: source.retrievedAt,
    },
    officialUrl: source.url,
    articleRef,
    summary,
    validFrom,
    validTo,
    preconditions: [],
    exceptions: [],
  };
}

export function explain(
  rule: FareRule,
  status: FareExplanationStep['status'] = 'APPLIED',
  reason = rule.summary,
): FareExplanationStep {
  const { ruleId, articleRef, officialUrl } = rule;
  return { ruleId, articleRef, officialUrl, applied: status === 'APPLIED', status, reason };
}
