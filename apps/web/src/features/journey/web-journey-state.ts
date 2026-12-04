import { create } from 'zustand';
import type { RouteDraftReview } from './JourneyWorkspace.tsx';

interface WebJourneyState {
  routeDrafts: RouteDraftReview | null;
  setRouteDrafts: (routeDrafts: RouteDraftReview | null) => void;
}

export const useWebJourneyState = create<WebJourneyState>()((set) => ({
  routeDrafts: null,
  setRouteDrafts: (routeDrafts) => set({ routeDrafts }),
}));
