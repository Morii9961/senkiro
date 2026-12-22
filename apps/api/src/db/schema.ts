import {
  bigint,
  boolean,
  index,
  integer,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
} from 'drizzle-orm/pg-core';

const instant = (name: string) => timestamp(name, { withTimezone: true });

// ---------------------------------------------------------------------------
// Better Auth 1.7. Property names are the field names the adapter looks up.
// ---------------------------------------------------------------------------

export const user = pgTable('auth_user', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  emailVerified: boolean('email_verified').notNull().default(false),
  image: text('image'),
  createdAt: instant('created_at').notNull().defaultNow(),
  updatedAt: instant('updated_at').notNull().defaultNow(),
});

const userId = () =>
  text('user_id')
    .notNull()
    .references(() => user.id, { onDelete: 'cascade' });

export const session = pgTable(
  'auth_session',
  {
    id: text('id').primaryKey(),
    expiresAt: instant('expires_at').notNull(),
    token: text('token').notNull().unique(),
    createdAt: instant('created_at').notNull().defaultNow(),
    updatedAt: instant('updated_at').notNull(),
    ipAddress: text('ip_address'),
    userAgent: text('user_agent'),
    userId: userId(),
  },
  (t) => [index('auth_session_user_id').on(t.userId)],
);

export const account = pgTable(
  'auth_account',
  {
    id: text('id').primaryKey(),
    accountId: text('account_id').notNull(),
    providerId: text('provider_id').notNull(),
    userId: userId(),
    accessToken: text('access_token'),
    refreshToken: text('refresh_token'),
    idToken: text('id_token'),
    accessTokenExpiresAt: instant('access_token_expires_at'),
    refreshTokenExpiresAt: instant('refresh_token_expires_at'),
    scope: text('scope'),
    password: text('password'),
    createdAt: instant('created_at').notNull().defaultNow(),
    updatedAt: instant('updated_at').notNull(),
  },
  (t) => [index('auth_account_user_id').on(t.userId)],
);

export const verification = pgTable(
  'auth_verification',
  {
    id: text('id').primaryKey(),
    identifier: text('identifier').notNull(),
    value: text('value').notNull(),
    expiresAt: instant('expires_at').notNull(),
    createdAt: instant('created_at').notNull().defaultNow(),
    updatedAt: instant('updated_at').notNull().defaultNow(),
  },
  (t) => [index('auth_verification_identifier').on(t.identifier)],
);

export const passkey = pgTable(
  'auth_passkey',
  {
    id: text('id').primaryKey(),
    name: text('name'),
    publicKey: text('public_key').notNull(),
    userId: userId(),
    credentialID: text('credential_id').notNull(),
    counter: integer('counter').notNull(),
    deviceType: text('device_type').notNull(),
    backedUp: boolean('backed_up').notNull(),
    transports: text('transports'),
    createdAt: instant('created_at'),
    aaguid: text('aaguid'),
  },
  (t) => [
    index('auth_passkey_user_id').on(t.userId),
    index('auth_passkey_credential_id').on(t.credentialID),
  ],
);

export const authSchema = { user, session, account, verification, passkey };

// ---------------------------------------------------------------------------
// Sync log
// ---------------------------------------------------------------------------

/** One row per account. Its row lock serializes every writer of that account's log. */
export const syncAccounts = pgTable('sync_accounts', {
  accountId: text('account_id')
    .primaryKey()
    .references(() => user.id, { onDelete: 'cascade' }),
  /** Part of every cursor. A new value invalidates them all, e.g. after restoring a backup. */
  logEpoch: text('log_epoch').notNull(),
  /** Sequence of the newest operation; the next one takes `lastSeq + 1` under the row lock. */
  lastSeq: bigint('last_seq', { mode: 'number' }).notNull().default(0),
});

const syncAccountId = () =>
  text('account_id')
    .notNull()
    .references(() => syncAccounts.accountId, { onDelete: 'cascade' });

/**
 * Append-only. Every field the client sent is `text`, so it comes back character for character:
 * `jsonb` would reorder payload keys and `timestamptz` would rewrite `createdAt`, and either
 * one turns a harmless retry into an `OP_ID_CONFLICT`.
 */
export const syncOps = pgTable(
  'sync_ops',
  {
    accountId: syncAccountId(),
    seq: bigint('seq', { mode: 'number' }).notNull(),
    opId: text('op_id').notNull(),
    hlc: text('hlc').notNull(),
    entityType: text('entity_type').$type<'ride' | 'ticket'>().notNull(),
    entityId: text('entity_id').notNull(),
    op: text('op').$type<'upsert' | 'delete'>().notNull(),
    payloadJson: text('payload_json'),
    createdAt: text('created_at').notNull(),
    syncedAt: instant('synced_at').notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.accountId, t.seq] }),
    // Scoped to the account: a global key would reveal and block another account's operations.
    unique('sync_ops_account_op').on(t.accountId, t.opId),
  ],
);

export const syncDevices = pgTable(
  'sync_devices',
  {
    accountId: syncAccountId(),
    deviceId: text('device_id').notNull(),
    firstSeenAt: instant('first_seen_at').notNull(),
    lastSeenAt: instant('last_seen_at').notNull(),
  },
  (t) => [primaryKey({ columns: [t.accountId, t.deviceId] })],
);
