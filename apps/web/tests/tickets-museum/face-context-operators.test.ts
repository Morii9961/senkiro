import type { JourneyTicketCandidate, TrackGraph } from '@senkiro/contracts';
import { describe, expect, it } from 'vitest';
import { resolveJourneyFaceContext } from '../../src/features/journey/web-journey-session.ts';

/** Minimal graph: only the members resolveJourneyFaceContext reads. */
const graph = {
  operators: [
    { id: 'sk:operator:jp:hankyu', names: { ja: '阪急電鉄', en: 'Hankyu Railway' } },
    { id: 'sk:operator:jp:jr-west', names: { ja: 'JR西日本', en: 'JR West' } },
  ],
  lines: [{ id: 'sk:line:kansai:hankyu-kobe', operatorId: 'sk:operator:jp:hankyu' }],
  segments: [
    { id: 'sk:segment:kansai:h1', operatorId: 'sk:operator:jp:hankyu' },
    { id: 'sk:segment:kansai:h2', operatorId: 'sk:operator:jp:hankyu' },
    { id: 'sk:segment:kansai:j1', operatorId: 'sk:operator:jp:jr-west' },
  ],
} as unknown as TrackGraph;

function candidate(segmentIds: string[], lineId: string | null = null): JourneyTicketCandidate {
  return {
    ride: { segmentIds, lineId },
  } as unknown as JourneyTicketCandidate;
}

describe('P3.5-W4-S6 · host face context carries ride operators', () => {
  it('keeps the single-operator issuer and adds the merged operator list', () => {
    expect(
      resolveJourneyFaceContext(graph, candidate(['sk:segment:kansai:h1', 'sk:segment:kansai:h2'])),
    ).toEqual({
      issuerLabel: '阪急電鉄',
      issuerSourceRef: 'sk:operator:jp:hankyu',
      operators: [{ id: 'sk:operator:jp:hankyu', label: '阪急電鉄' }],
    });
  });

  it('returns operators in segment order for a mixed ride without inventing an issuer', () => {
    expect(
      resolveJourneyFaceContext(
        graph,
        candidate(['sk:segment:kansai:h1', 'sk:segment:kansai:h2', 'sk:segment:kansai:j1']),
      ),
    ).toEqual({
      operators: [
        { id: 'sk:operator:jp:hankyu', label: '阪急電鉄' },
        { id: 'sk:operator:jp:jr-west', label: 'JR西日本' },
      ],
    });
  });

  it('falls back to the line operator and returns null when nothing is known', () => {
    expect(resolveJourneyFaceContext(graph, candidate([], 'sk:line:kansai:hankyu-kobe'))).toEqual({
      issuerLabel: '阪急電鉄',
      issuerSourceRef: 'sk:operator:jp:hankyu',
      operators: [{ id: 'sk:operator:jp:hankyu', label: '阪急電鉄' }],
    });
    expect(resolveJourneyFaceContext(graph, candidate(['sk:segment:kansai:unknown']))).toBeNull();
    expect(resolveJourneyFaceContext(graph, candidate([]))).toBeNull();
  });
});
