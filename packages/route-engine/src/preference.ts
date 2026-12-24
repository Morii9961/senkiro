import type { RouteItinerary, RouteTransferLeg } from '@senkiro/contracts';
import type { NeedsExtraTicket } from './search.ts';

/** What a traveller cares about beyond the sort strategies of the route contract. */
export type RoutePreference =
  /** Heavy luggage: few transfers, then few of them with steps. */
  | { kind: 'luggage' }
  /** A pass in the pocket: few rides that cost extra. */
  | { kind: 'pass'; needsExtraTicket: NeedsExtraTicket };

/** Walking times are missing here because the route contract publishes none. */
export interface LuggageEffort {
  transfers: number;
  /** Transfers that are known to have steps on the way. */
  withSteps: number;
  /** Transfers where nobody checked for lifts. */
  stepsUnknown: number;
  /** Known level changes; transfers without data are counted in `levelsUnknown`. */
  levelChanges: number;
  levelsUnknown: number;
}

export function luggageEffort({ legs }: Pick<RouteItinerary, 'legs'>): LuggageEffort {
  const transfers = legs.filter((leg): leg is RouteTransferLeg => leg.kind === 'transfer');
  const count = (matches: (leg: RouteTransferLeg) => boolean) => transfers.filter(matches).length;
  return {
    transfers: transfers.length,
    withSteps: count(({ stepFree }) => stepFree === false),
    stepsUnknown: count(({ stepFree }) => stepFree === null),
    levelChanges: transfers.reduce((sum, { levelChanges }) => sum + (levelChanges ?? 0), 0),
    levelsUnknown: count(({ levelChanges }) => levelChanges === null),
  };
}

/** Rides with at least one section that the pass does not pay for in full. */
function ridesWithExtra({ legs }: RouteItinerary, needsExtraTicket: NeedsExtraTicket): number {
  return legs.filter(
    (leg) =>
      leg.kind === 'ride' &&
      (leg.segmentIds.length === 0 ||
        leg.segmentIds.some((id) => needsExtraTicket(leg.serviceCategory, id))),
  ).length;
}

/** Negative when `a` suits the preference better; 0 leaves the order to time and fare. */
export function compareByPreference(
  preference: RoutePreference,
  a: RouteItinerary,
  b: RouteItinerary,
): number {
  if (preference.kind === 'pass') {
    return (
      ridesWithExtra(a, preference.needsExtraTicket) -
      ridesWithExtra(b, preference.needsExtraTicket)
    );
  }
  const left = luggageEffort(a);
  const right = luggageEffort(b);
  // An unchecked transfer ranks behind a checked one without steps, ahead of one with steps.
  return (
    left.transfers - right.transfers ||
    left.withSteps - right.withSteps ||
    left.stepsUnknown - right.stepsUnknown ||
    left.levelsUnknown - right.levelsUnknown ||
    left.levelChanges - right.levelChanges
  );
}
