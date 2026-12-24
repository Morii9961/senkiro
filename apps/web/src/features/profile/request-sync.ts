import type { SyncTrigger } from './sync-controller.ts';
import { syncServerOrigin } from './sync-server.ts';

/** Asks for a sync in the background. Loads nothing and does nothing without a sync server. */
export function requestSync(trigger: SyncTrigger): void {
  if (syncServerOrigin() === null) {
    return;
  }
  void import('./sync-runtime.ts').then(
    ({ getSyncController }) => getSyncController()?.request(trigger),
    () => undefined,
  );
}
