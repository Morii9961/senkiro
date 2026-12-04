import type {
  ConfirmJourneyRidesInput,
  JourneyAccess,
  JourneyBackupPayload,
  JourneyPosterInput,
  JourneyQuery,
  SkId,
} from '@senkiro/contracts';

export async function nodeConsumer(
  store: JourneyAccess,
  confirmation: ConfirmJourneyRidesInput,
  backup: JourneyBackupPayload,
) {
  const saved = await store.confirmRides(confirmation);
  if (!saved.ok) {
    return saved;
  }
  const inspected = await store.inspectBackup(backup);
  return { receipt: saved.value, inspected };
}

export async function webConsumer(
  access: Pick<JourneyAccess, 'readJourney' | 'readTicketCandidate' | 'listTickets'>,
  query: JourneyQuery,
  rideId: SkId<'ride'>,
): Promise<JourneyPosterInput | null> {
  const snapshot = await access.readJourney(query);
  const candidate = await access.readTicketCandidate(rideId);
  const tickets = await access.listTickets();
  if (!snapshot.ok || !candidate.ok || !candidate.value || !tickets.ok) {
    return null;
  }
  const id = candidate.value.ride.id;
  if (!snapshot.value.timeline.some(({ ride }) => ride.id === id)) {
    return null;
  }
  const ticket = tickets.value.find((item) => item.rideId === id);
  return ticket ? { ticket: { ...ticket, rideId: id }, snapshot: snapshot.value } : null;
}
