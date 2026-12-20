import type { JourneyAccess } from '@senkiro/contracts';
import {
  JourneyRepository,
  type JourneyRepositoryOptions,
  type LocalDbDriver,
} from '@senkiro/local-db';
import { createJourneyBackups } from './backups.ts';
import type { JourneyCatalog } from './catalog.ts';
import type { JourneyConnectionTicketAccess } from './connection-tickets.ts';
import { readSnapshot } from './read.ts';
import { journeyResult } from './result.ts';
import { createJourneyTickets } from './tickets.ts';
import { createJourneyWrites } from './writes.ts';

export type { JourneyCatalog, JourneySegmentMapping } from './catalog.ts';
export type {
  JourneyConnectionTicketAccess,
  SaveConnectionTicketInput,
} from './connection-tickets.ts';

export interface JourneyStoreOptions extends JourneyRepositoryOptions {
  catalogs?: readonly JourneyCatalog[];
}

export async function openJourneyStore(
  driver: LocalDbDriver,
  { catalogs = [], nodeId, now = Date.now }: JourneyStoreOptions,
): Promise<JourneyAccess & JourneyConnectionTicketAccess> {
  await JourneyRepository.open(driver, { nodeId, now });
  return {
    ...createJourneyWrites(driver, nodeId, now),
    ...createJourneyBackups(driver),
    ...createJourneyTickets(driver, catalogs, nodeId, now),
    readJourney(query) {
      return journeyResult(() =>
        driver.transaction((connection) => readSnapshot(connection, catalogs, query)),
      );
    },
  };
}
