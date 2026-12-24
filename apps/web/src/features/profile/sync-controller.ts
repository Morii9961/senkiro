/**
 * When to sync, and what to tell the user about it. `@senkiro/sync-client` does the work and
 * keeps every guarantee; this adds the triggers its README asks for (opening the app, a write,
 * `online`, `visibilitychange`), the wait after a failure, and one state for the interface.
 */
import type { LocalDbDriver } from '@senkiro/local-db';
import {
  type AccountClient,
  type Credentials,
  createSyncClient,
  type HeldOp,
  type SyncAccount,
  type SyncClient,
  type SyncFailureReason,
  type SyncOutcome,
  type SyncTransport,
} from '@senkiro/sync-client';
import { createStore, type StoreApi } from 'zustand/vanilla';

/** `manual` is the user's own request; the others happen in the background. */
export type SyncTrigger = 'open' | 'write' | 'online' | 'visible' | 'retry' | 'manual';

export type SyncResult =
  /** Nothing is known yet. */
  | { status: 'unknown' }
  | { status: 'signed-out' }
  | { status: 'synced'; at: number; held: readonly HeldOp[]; unreadable: number }
  /** Waits for the user: nothing was sent, and nothing will be without their consent. */
  | { status: 'account-changed'; accountId: string }
  | { status: 'failed'; reason: SyncFailureReason; retryAt: number | null }
  /** The database on this device could not be opened or written. */
  | { status: 'local-error' };

export interface SyncState {
  /** The signed-in account as last reported by the server. */
  account: SyncAccount | null;
  busy: boolean;
  result: SyncResult;
  /** The account the user declined to merge this device's history into. */
  declinedAccountId: string | null;
}

export interface SyncControllerOptions {
  transport: SyncTransport;
  accounts: AccountClient;
  openDb: () => Promise<LocalDbDriver>;
  releaseDb: () => void;
  /** Rides or tickets of other devices have arrived. */
  onPulled: () => void;
  now?: () => number;
}

const FIRST_RETRY_MS = 30_000;
const MAX_RETRY_MS = 15 * 60_000;
/** Trying again cannot help until the app, the server or the data has changed. */
const FINAL_REASONS: ReadonlySet<SyncFailureReason> = new Set([
  'protocol-mismatch',
  'invalid-request',
]);

export type SyncController = ReturnType<typeof createSyncController>;

export function createSyncController({
  transport,
  accounts,
  openDb,
  releaseDb,
  onPulled,
  now = Date.now,
}: SyncControllerOptions) {
  const store: StoreApi<SyncState> = createStore<SyncState>()(() => ({
    account: null,
    busy: false,
    result: { status: 'unknown' },
    declinedAccountId: null,
  }));
  const observed: SyncTransport = {
    ...transport,
    async getAccount() {
      const account = await transport.getAccount();
      store.setState({ account });
      return account;
    },
  };
  const clients = new WeakMap<LocalDbDriver, SyncClient>();
  let running = 0;
  let failures = 0;
  let retryTimer: ReturnType<typeof setTimeout> | undefined;
  let heldInMemory = false;

  /**
   * The database is only borrowed for the run: a tab that shows a map must not keep the
   * storage from another tab. A database in memory would be gone with the last user, and the
   * next run would be a new device for the server, so that one stays open.
   */
  async function withClient<T>(work: (client: SyncClient) => Promise<T>): Promise<T> {
    const driver = await openDb();
    try {
      let client = clients.get(driver);
      if (client === undefined) {
        client = createSyncClient({ driver, transport: observed, now });
        clients.set(driver, client);
      }
      return await work(client);
    } finally {
      if (driver.persistenceMode === 'memory-fallback' && !heldInMemory) {
        heldInMemory = true;
      } else {
        releaseDb();
      }
    }
  }

  function toResult(outcome: SyncOutcome): SyncResult {
    switch (outcome.status) {
      case 'signed-out':
        return { status: 'signed-out' };
      case 'account-changed':
        return { status: 'account-changed', accountId: outcome.accountId };
      case 'synced':
        return {
          status: 'synced',
          at: now(),
          // Synthetic self-check rows stay on the device by design; nothing is missing.
          held: outcome.held.filter(({ code }) => code !== 'SYNTHETIC_RECORD'),
          unreadable: outcome.unreadable.length,
        };
      case 'failed': {
        if (FINAL_REASONS.has(outcome.reason)) {
          return { status: 'failed', reason: outcome.reason, retryAt: null };
        }
        const backoff = Math.min(FIRST_RETRY_MS * 2 ** failures, MAX_RETRY_MS);
        failures += 1;
        const wait = Math.max(backoff, outcome.retryAfterMs ?? 0);
        return { status: 'failed', reason: outcome.reason, retryAt: now() + wait };
      }
    }
  }

  async function run(options: { switchAccount?: boolean } = {}): Promise<void> {
    clearTimeout(retryTimer);
    running += 1;
    store.setState({ busy: true });
    let result: SyncResult;
    try {
      const outcome = await withClient((client) => client.sync(options));
      result = toResult(outcome);
      if (outcome.status === 'synced') {
        failures = 0;
        if (outcome.pulled > 0) {
          onPulled();
        }
      }
    } catch {
      result = { status: 'local-error' };
    }
    running -= 1;
    store.setState({
      result,
      busy: running > 0,
      ...(result.status === 'signed-out' ? { account: null } : {}),
    });
    clearTimeout(retryTimer);
    if (result.status === 'failed' && result.retryAt !== null) {
      retryTimer = setTimeout(() => request('retry'), result.retryAt - now());
    }
  }

  function isDue(trigger: SyncTrigger): boolean {
    const { result } = store.getState();
    if (trigger === 'manual' || trigger === 'retry') {
      return true;
    }
    switch (result.status) {
      case 'signed-out':
        // A session can only have appeared through another tab or a provider's page.
        return trigger !== 'write';
      case 'account-changed':
        return false;
      case 'failed':
        return (
          (result.reason === 'offline' && (trigger === 'online' || trigger === 'visible')) ||
          (result.retryAt !== null && result.retryAt <= now())
        );
      default:
        return true;
    }
  }

  function request(trigger: SyncTrigger): Promise<void> {
    return isDue(trigger) ? run() : Promise.resolve();
  }

  /** After the session has changed, what was known about the previous one no longer holds. */
  async function changeSession(change: () => Promise<void>): Promise<void> {
    await change();
    failures = 0;
    store.setState({ declinedAccountId: null });
    await run();
  }

  return {
    store,
    request,
    /** Reject with `AccountError`; a sync follows a change of session. */
    signIn: (credentials: Credentials) => changeSession(() => accounts.signIn(credentials)),
    signUp: (credentials: Credentials) => changeSession(() => accounts.signUp(credentials)),
    signOut: () => changeSession(() => accounts.signOut()),
    signInWith: (signIn: () => Promise<void>) => changeSession(signIn),
    getAuthMethods: () => accounts.getAuthMethods(),
    startOAuth: (provider: string, returnTo: string) => accounts.startOAuth(provider, returnTo),
    /** The user agreed to upload this device's whole history to the signed-in account. */
    confirmAccountSwitch: () => run({ switchAccount: true }),
    /** The user declined. Sends nothing and changes nothing, here or on the server. */
    declineAccountSwitch() {
      const { result } = store.getState();
      if (result.status === 'account-changed') {
        store.setState({ declinedAccountId: result.accountId });
      }
    },
    reconsiderAccountSwitch: () => store.setState({ declinedAccountId: null }),
    exportAccount: () => withClient((client) => client.exportAccount()),
    /** Deletes the account on the server; the journey on this device stays. */
    async deleteAccount(accountId: string) {
      const outcome = await withClient((client) => client.deleteAccount(accountId));
      if (outcome.status !== 'failed') {
        clearTimeout(retryTimer);
        store.setState({ account: null, result: { status: 'signed-out' } });
      }
      return outcome;
    },
    listen(target: Window, page: Document): () => void {
      const online = () => void request('online');
      const visible = () => {
        if (page.visibilityState === 'visible') {
          void request('visible');
        }
      };
      target.addEventListener('online', online);
      page.addEventListener('visibilitychange', visible);
      return () => {
        clearTimeout(retryTimer);
        target.removeEventListener('online', online);
        page.removeEventListener('visibilitychange', visible);
      };
    },
  };
}
