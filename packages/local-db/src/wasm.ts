import { MUSEUM_FARE_PRODUCT_KINDS } from '@senkiro/contracts';
import type { Database, Sqlite3Static } from '@sqlite.org/sqlite-wasm';
import { exportJourneyJson, parseJourneyJson } from './backup.ts';
import { JourneyBackupError } from './backup-error.ts';
import { createJourneyDb } from './db.ts';
import {
  INSTALLATION_ID_KEY,
  JOURNEY_DDL,
  JOURNEY_DDL_V1,
  MIGRATE_V1_TO_V2_SQL,
  SCHEMA_VERSION,
  SYNC_STATE_DDL,
} from './ddl.ts';
import type { LocalDbConnection, SQLiteTransport, SQLiteValue } from './driver.ts';

function canonicalizeSql(ddl: string): string {
  return ddl
    .replace(/\s+/g, ' ')
    .replace(/\s*\(\s*/g, '(')
    .replace(/\s*\)\s*/g, ')')
    .replace(/\s*,\s*/g, ',')
    .trim();
}

const schemaDefinitionsV1 = new Set<string>(
  JOURNEY_DDL_V1.map((ddl) => canonicalizeSql(ddl.replace(' IF NOT EXISTS', ''))),
);
const schemaDefinitionsV2 = new Set<string>(
  JOURNEY_DDL.map((ddl) => canonicalizeSql(ddl.replace(' IF NOT EXISTS', ''))),
);

const syncStateDefinition = canonicalizeSql(SYNC_STATE_DDL.replace(' IF NOT EXISTS', ''));

async function withValidatedSQLite(
  sqlite: Sqlite3Static,
  bytes: Uint8Array,
  use: (source: Database) => void,
): Promise<void> {
  if (new TextDecoder().decode(bytes.subarray(0, 16)) !== 'SQLite format 3\0') {
    throw new JourneyBackupError('INVALID_BACKUP', 'Invalid SQLite file header.');
  }

  const { capi, wasm } = sqlite;
  // SQLite recommends padding the deserialization buffer for malformed files.
  const bufferSize = bytes.byteLength + 32;
  const buffer = capi.sqlite3_malloc(bufferSize);
  if (!buffer) {
    throw new Error('SQLite could not allocate the backup buffer.');
  }
  try {
    const rawSource = new sqlite.oo1.DB(':memory:');
    const staged = new sqlite.oo1.DB(':memory:');
    try {
      try {
        const heap = wasm.heap8u();
        heap.set(bytes, buffer);
        heap.fill(0, buffer + bytes.byteLength, buffer + bufferSize);
        const deserialize = capi.sqlite3_deserialize(
          rawSource,
          'main',
          buffer,
          bytes.byteLength,
          bufferSize,
          capi.SQLITE_DESERIALIZE_READONLY,
        );
        if (deserialize !== capi.SQLITE_OK) {
          throw new Error(`SQLite could not read the backup (${deserialize}).`);
        }
        rawSource.exec('PRAGMA trusted_schema = OFF');
        const version = rawSource.selectValue('PRAGMA user_version');
        if (version !== 1 && version !== SCHEMA_VERSION) {
          throw new JourneyBackupError(
            'UNSUPPORTED_VERSION',
            'Unsupported journey SQLite backup version.',
          );
        }
        const expectedSchema = version === 1 ? schemaDefinitionsV1 : schemaDefinitionsV2;
        const schema = rawSource
          .selectValues("SELECT sql FROM sqlite_schema WHERE name NOT GLOB 'sqlite_*'")
          // A raw copy of a database file still holds another installation's bookkeeping.
          .filter((ddl) => typeof ddl !== 'string' || canonicalizeSql(ddl) !== syncStateDefinition);
        if (
          schema.length !== expectedSchema.size ||
          !schema.every(
            (ddl) => typeof ddl === 'string' && expectedSchema.has(canonicalizeSql(ddl)),
          )
        ) {
          throw new Error('The backup has an unsupported journey database schema.');
        }
        if (version === SCHEMA_VERSION) {
          const invalidKinds = await createExecute(rawSource)(
            `SELECT id, fare_product_kind FROM commemorative_tickets WHERE fare_product_kind IS NOT NULL AND fare_product_kind NOT IN (${MUSEUM_FARE_PRODUCT_KINDS.map((kind) => `'${kind}'`).join(',')})`,
          );
          if (invalidKinds.length > 0) {
            const [ticketId, kind] = invalidKinds[0] ?? [];
            throw new JourneyBackupError(
              'INVALID_BACKUP',
              `Unknown fareProductKind ${JSON.stringify(kind)} for ticket ${String(ticketId)}.`,
            );
          }
        }
        if (
          rawSource.selectValue('PRAGMA integrity_check') !== 'ok' ||
          rawSource.selectValue('PRAGMA foreign_key_check') !== undefined
        ) {
          throw new Error('The backup failed SQLite integrity validation.');
        }

        staged.exec(
          'PRAGMA foreign_keys = ON; PRAGMA trusted_schema = OFF; PRAGMA temp_store = MEMORY',
        );
        replaceSQLite(sqlite, staged, rawSource);
        staged.exec('DROP TABLE IF EXISTS sync_state');

        if (version === 1) {
          staged.exec('BEGIN IMMEDIATE');
          try {
            for (const sql of MIGRATE_V1_TO_V2_SQL) {
              staged.exec(sql);
            }
            staged.exec(`PRAGMA user_version = ${SCHEMA_VERSION}`);
            staged.exec('COMMIT');
          } catch (migrationError) {
            try {
              staged.exec('ROLLBACK');
            } catch {
              // Ignore rollback failure on an in-memory staging database.
            }
            throw migrationError;
          }
        }

        const normalized = parseJourneyJson(
          await exportJourneyJson(createJourneyDb({ execute: createExecute(staged) })),
        );
        for (const ticket of normalized.tickets) {
          if (ticket.face === null) {
            const stmt = staged.prepare(
              'UPDATE commemorative_tickets SET face = NULL WHERE id = ? AND face IS NOT NULL',
            );
            try {
              stmt.bind([ticket.id]);
              stmt.step();
            } finally {
              stmt.finalize();
            }
          }
        }
        if (
          staged.selectValue('PRAGMA integrity_check') !== 'ok' ||
          staged.selectValue('PRAGMA foreign_key_check') !== undefined
        ) {
          throw new Error('The migrated backup failed SQLite integrity validation.');
        }
      } catch (error) {
        if (error instanceof JourneyBackupError) {
          throw error;
        }
        throw new JourneyBackupError(
          'INVALID_BACKUP',
          error instanceof Error ? error.message : 'Invalid SQLite backup.',
        );
      }
      use(staged);
    } finally {
      staged.close();
      rawSource.close();
    }
  } finally {
    capi.sqlite3_free(buffer);
  }
}

function replaceSQLite(sqlite: Sqlite3Static, destination: Database, source: Database): void {
  const { capi } = sqlite;
  // The backup API replaces pages inside SQLite's destination transaction, including on OPFS.
  const backup = capi.sqlite3_backup_init(destination, 'main', source, 'main');
  if (!backup) {
    throw new Error(`SQLite could not open the destination: ${capi.sqlite3_errmsg(destination)}`);
  }
  let result: number;
  let finish: number;
  try {
    result = capi.sqlite3_backup_step(backup, -1);
  } finally {
    finish = capi.sqlite3_backup_finish(backup);
  }
  if (result !== capi.SQLITE_DONE || finish !== capi.SQLITE_OK) {
    throw new Error(`SQLite could not restore the backup (${result}, ${finish}).`);
  }
}

function hasSyncState(db: Database): boolean {
  return db.selectValue("SELECT 1 FROM sqlite_schema WHERE name = 'sync_state'") !== undefined;
}

/** A backup file names neither this installation nor the account it syncs with. */
function exportWithoutSyncState(sqlite: Sqlite3Static, db: Database): Uint8Array {
  const { capi } = sqlite;
  if (!hasSyncState(db)) {
    return capi.sqlite3_js_db_export(db);
  }
  const copy = new sqlite.oo1.DB(':memory:');
  try {
    replaceSQLite(sqlite, copy, db);
    // VACUUM rebuilds the file, so the dropped rows are not left in its free pages.
    copy.exec('DROP TABLE sync_state; VACUUM');
    return capi.sqlite3_js_db_export(copy);
  } finally {
    copy.close();
  }
}

/** The replacement keeps the installation's identity; account and cursor start over. */
function carryInstallationId(from: Database, to: Database): void {
  const id = hasSyncState(from)
    ? from.selectValue('SELECT value FROM sync_state WHERE key = ?', [INSTALLATION_ID_KEY])
    : undefined;
  to.exec(SYNC_STATE_DDL);
  if (typeof id === 'string') {
    to.exec({
      sql: 'INSERT INTO sync_state (key, value) VALUES (?, ?)',
      bind: [INSTALLATION_ID_KEY, id],
    });
  }
}

function createExecute(db: Database): LocalDbConnection['execute'] {
  return async (sql, parameters = []) => {
    const statement = db.prepare(sql);
    try {
      if (parameters.length !== statement.parameterCount) {
        throw new Error('SQLite binding count does not match the statement.');
      }
      if (parameters.length > 0) {
        statement.bind(parameters);
      }
      const rows: SQLiteValue[][] = [];
      while (statement.step()) {
        // SQLite WASM returns BLOB columns as Uint8Array.
        rows.push(statement.get([]) as SQLiteValue[]);
      }
      return rows;
    } finally {
      statement.finalize();
    }
  };
}

export function createWasmTransport(
  sqlite: Sqlite3Static,
  db: Database,
): SQLiteTransport & Required<Pick<SQLiteTransport, 'inspectSQLite'>> {
  db.exec('PRAGMA foreign_keys = ON; PRAGMA trusted_schema = OFF; PRAGMA temp_store = MEMORY');
  return {
    execute: createExecute(db),
    async exportSQLite() {
      return exportWithoutSyncState(sqlite, db);
    },
    inspectSQLite(bytes) {
      return withValidatedSQLite(sqlite, bytes, () => {});
    },
    importSQLite(bytes) {
      return withValidatedSQLite(sqlite, bytes, (source) => {
        carryInstallationId(db, source);
        replaceSQLite(sqlite, db, source);
      });
    },
    async close() {
      db.close();
    },
  };
}
