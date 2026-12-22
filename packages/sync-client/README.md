# @senkiro/sync-client

Syncs the local journey database with an account on [`apps/api`](../../apps/api/README.md). The
database stays the source of truth for the app: everything works signed out and offline, and a
sync only exchanges operations. Runs in browsers, Node and Expo; no React, no DOM.

## Wiring

```ts
import { openJourneyStore } from '@senkiro/journey-store';
import { ensureInstallationId } from '@senkiro/local-db';
import { createAccountClient, createHttpTransport, createSyncClient } from '@senkiro/sync-client';

// Once per open database, before the store. Two installations with the same node ID mint equal
// names for different operations.
const nodeId = await ensureInstallationId(driver);
const store = await openJourneyStore(driver, { nodeId, catalogs });

const http = { baseUrl: 'https://api.example.org' };
const accounts = createAccountClient(http);
const sync = createSyncClient({ driver, transport: createHttpTransport(http) });
```

Pass the driver the store uses. The client runs its own transactions on it, never holds one
while it waits for the network, and needs no lock of its own.

| To | Call |
| --- | --- |
| know who is signed in | `transport.getAccount()` → `{ accountId, email }` or `null` |
| offer the right sign-in methods | `accounts.getAuthMethods()` |
| sign up, in, out | `accounts.signUp`, `signIn`, `signOut`; failures are `AccountError` with a `reason` |
| sign in with a provider | `location.assign(await accounts.startOAuth('github', returnUrl))` |
| add or use a passkey | `passkeyClient()` of `@better-auth/passkey/client` in a `createAuthClient` with the same `baseURL` |
| sync | `sync.sync()` |
| export everything the server holds | `sync.exportAccount()`; `data.backup` is a normal JSON backup |
| delete the account | `sync.deleteAccount(accountId)`, after the user confirmed it |

Call `sync()` when the app opens, after a write, and on `online` and `visibilitychange`. Calls
during a run share one further run, so there is nothing to debounce. After `failed`, wait at
least `retryAfterMs` or back off.

## Outcomes

`sync()` rejects only when the local database fails. Whatever happens, no data is lost: an
interrupted sync goes on where it stopped, and a repeated request changes nothing.

| `status` | Meaning | What the app does |
| --- | --- | --- |
| `synced` | done | read the journey again if `pulled > 0`; look at `held` and `unreadable` |
| `signed-out` | no session, or it expired | offer to sign in; local use goes on |
| `account-changed` | this history belongs to another account | **ask**, then `sync({ switchAccount: true })` |
| `failed` | see `reason`; e.g. `offline` | try later |

- **`account-changed`:** nothing has been sent. Going on uploads the whole local history,
  including what came from the first account, to the one that is signed in now, and there is no
  way to take it apart again. Say so in the question. A separate browser profile keeps two
  accounts apart.
- **`held`:** operations that stay on the device, each with a `code`. `SYNTHETIC_RECORD` is by
  design and needs no message. The others mean that a record is missing on other devices.
- **`unreadable`:** operations of a newer app version. They are kept and shown after an update.
- `deleteAccount` leaves the local journey untouched and unlinks it, as if it had never been
  synced. Other devices of the account end up `signed-out`, with their data in place.

The first sync and a restored backup do more than exchange operations: operations written under
the shared node ID `web_journey` get this installation's, operations from a clock that ran ahead
move to the present, and rows without any history get an operation. Each step is one transaction.
An `opId` from before a sync can therefore be outdated after it; do not hold on to one.

The installation ID changes if another device turns out to use the same one, as copied browser
profiles do. The store keeps the old ID until it is opened again; that is safe.

## What decides a conflict

The later operation on a ride or ticket replaces the earlier one as a whole, deletions included
(`resolveSyncOps` of the contract). Every operation stays in the log and in backups, overwritten
ones included.
