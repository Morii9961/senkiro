/**
 * A sync server in memory for interface tests: one log per account and a switchable session.
 * The real server is covered by the `@senkiro/sync-client` tests and the browser run.
 */
import type { SyncCursor, SyncOpLogEntry, SyncRejectionCode } from '@senkiro/contracts';
import {
  type AccountClient,
  AccountError,
  type AuthMethods,
  type SyncAccount,
  type SyncTransport,
  SyncTransportError,
} from '@senkiro/sync-client';

export function createFakeServer() {
  const logs = new Map<string, SyncOpLogEntry[]>();
  const server = {
    account: null as SyncAccount | null,
    failure: null as SyncTransportError | null,
    reject: null as SyncRejectionCode | null,
    methods: { signUp: true, emailAndPassword: true, passkey: false, oauth: [] } as AuthMethods,
    /** Every request that reached the server, by name. */
    requests: [] as string[],
    log: (accountId: string) => logs.get(accountId) ?? [],
  };
  const enter = (name: string) => {
    server.requests.push(name);
    if (server.failure !== null) {
      throw server.failure;
    }
  };
  const transport: SyncTransport = {
    async getAccount() {
      enter('account');
      return server.account;
    },
    async push(accountId, { ops }) {
      enter('push');
      const { reject } = server;
      if (reject === null) {
        const log = server.log(accountId);
        logs.set(accountId, [
          ...log,
          ...ops
            .filter(({ opId }) => !log.some((op) => op.opId === opId))
            .map((op) => ({ ...op, syncedAt: new Date().toISOString() })),
        ]);
      }
      return {
        serverTime: new Date().toISOString(),
        results: ops.map(({ opId }) =>
          reject === null
            ? { opId, status: 'accepted' as const }
            : { opId, status: 'rejected' as const, code: reject, message: 'refused' },
        ),
      };
    },
    async pull(accountId, { cursor }) {
      enter('pull');
      const log = server.log(accountId);
      const from = cursor === null ? 0 : Number(cursor.slice('at-'.length));
      return {
        ops: log.slice(from),
        nextCursor: log.length === 0 ? null : (`at-${log.length}` as SyncCursor),
        hasMore: false,
      };
    },
    async exportAccount(accountId) {
      enter('export');
      return {
        generatedAt: new Date().toISOString(),
        account: { accountId, email: null, createdAt: new Date().toISOString() },
        devices: [],
        backup: { format: 'json', text: '{}' },
      };
    },
    async deleteAccount(accountId) {
      enter('delete');
      const deletedOps = server.log(accountId).length;
      logs.delete(accountId);
      server.account = null;
      return { accountId, deletedAt: new Date().toISOString(), deletedOps };
    },
  };
  const accounts: AccountClient = {
    getAuthMethods: async () => server.methods,
    async signIn({ email, password }) {
      if (password === 'wrong') {
        throw new AccountError('invalid-credentials', 'no');
      }
      server.account = { accountId: `account-${email}`, email };
    },
    async signUp({ email }) {
      server.account = { accountId: `account-${email}`, email };
    },
    async signOut() {
      server.account = null;
    },
    startOAuth: async () => 'https://provider.example/continue',
  };
  return Object.assign(server, { transport, accounts });
}

export const offline = () => new SyncTransportError('offline', 'The server did not answer.');
