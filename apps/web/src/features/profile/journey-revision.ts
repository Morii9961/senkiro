import { create } from 'zustand';

/** Counts the syncs that brought in rides or tickets, so open Journey pages read them again. */
export const useJourneyRevision = create<{ revision: number }>()(() => ({ revision: 0 }));

export function noteJourneyPulled(): void {
  useJourneyRevision.setState(({ revision }) => ({ revision: revision + 1 }));
}
