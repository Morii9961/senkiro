import { createAccountClient, createHttpTransport } from '@senkiro/sync-client';
import { acquireLocalDb, releaseLocalDb } from '../../slots/adapters/local-db-probe.tsx';
import { noteJourneyPulled } from './journey-revision.ts';
import { createSyncController, type SyncController } from './sync-controller.ts';
import { syncServerOrigin } from './sync-server.ts';

let controller: SyncController | null = null;

/** The one controller of this tab; `null` without a sync server. */
export function getSyncController(): SyncController | null {
  const baseUrl = syncServerOrigin();
  if (baseUrl === null) {
    return null;
  }
  if (controller === null) {
    controller = createSyncController({
      transport: createHttpTransport({ baseUrl }),
      accounts: createAccountClient({ baseUrl }),
      openDb: async () => (await acquireLocalDb()).driver,
      releaseDb: () => releaseLocalDb(),
      onPulled: noteJourneyPulled,
    });
    controller.listen(window, document);
  }
  return controller;
}
