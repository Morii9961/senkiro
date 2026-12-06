import type { SkId } from '@senkiro/contracts';
import { create } from 'zustand';
import type { RouteDraftReview } from './JourneyWorkspace.tsx';

/**
 * Context a page hands to the ride composer when it opens Journey (P3.5-W2): an Atlas
 * station entry passes its station as the boarding station. It is one-shot: the composer
 * reads it when it mounts and the host clears it, so a later visit starts empty.
 */
export interface RideEntryPrefill {
  readonly originStationId: SkId<'station'>;
  readonly lineId?: SkId<'line'>;
}

interface WebJourneyState {
  routeDrafts: RouteDraftReview | null;
  setRouteDrafts: (routeDrafts: RouteDraftReview | null) => void;
  entryPrefill: RideEntryPrefill | null;
  setEntryPrefill: (entryPrefill: RideEntryPrefill | null) => void;
}

export const useWebJourneyState = create<WebJourneyState>()((set) => ({
  routeDrafts: null,
  setRouteDrafts: (routeDrafts) => set({ routeDrafts }),
  entryPrefill: null,
  setEntryPrefill: (entryPrefill) => set({ entryPrefill }),
}));
