import type { Provenance, SourceRecord } from '@senkiro/contracts';
import { kansaiRouteSources } from '@senkiro/data-kansai/route';
import { japaneseHolidaySource } from '@senkiro/route-engine';

const registry = new Map(
  [...kansaiRouteSources, japaneseHolidaySource].map((source) => [source.id, source]),
);

export function resolveRouteSources(sourceIds: Provenance['sourceIds']): SourceRecord[] {
  return sourceIds.flatMap((id) => {
    const source = registry.get(id);
    return source === undefined ? [] : [source];
  });
}
