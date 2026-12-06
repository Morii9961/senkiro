import { create } from 'zustand';

/**
 * One-shot note left by the router when a Phase 3 fare link (`module=tickets`) is rewritten
 * to Route (P3.5-W2). Route then opens the ordinary-fare lookup with the link's exact
 * stations and date, as the old Tickets page did, until the passenger dismisses it or
 * leaves Route. Nothing here is persisted.
 */
export interface LegacyFareArrival {
  from: string | undefined;
  to: string | undefined;
  date: string | undefined;
}

interface LegacyArrivalState {
  fares: LegacyFareArrival | null;
  setFares: (fares: LegacyFareArrival | null) => void;
}

export const useLegacyArrival = create<LegacyArrivalState>()((set) => ({
  fares: null,
  setFares: (fares) => set({ fares }),
}));

function text(value: unknown): string | undefined {
  return typeof value === 'string' && value !== '' ? value : undefined;
}

/** Called for a raw search that is a legacy fare link (not the Museum). */
export function noteLegacyFareArrival(raw: Record<string, unknown>): void {
  if (raw.module === 'tickets' && raw.view !== 'museum') {
    useLegacyArrival
      .getState()
      .setFares({ from: text(raw.from), to: text(raw.to), date: text(raw.date) });
  }
}
