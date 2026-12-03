import type { Database, Sqlite3Static } from '@sqlite.org/sqlite-wasm';
import { exportJourneyJson, parseJourneyJson } from './backup.ts';
import { JourneyBackupError } from './backup-error.ts';
import { createJourneyDb } from './db.ts';
import { JOURNEY_DDL, SCHEMA_VERSION } from './ddl.ts';
import type { LocalDbConnection, SQLiteTransport, SQLiteValue } from './driver.ts';

const schemaDefinitions = new Set<string>(
  JOURNEY_DDL.map((ddl) => ddl.replace(' IF NOT EXISTS', '')),
);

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
    const source = new sqlite.oo1.DB(':memory:');
    try {
      try {
        const heap = wasm.heap8u();
        heap.set(bytes, buffer);
        heap.fill(0, buffer + bytes.byteLength, buffer + bufferSize);
        const deserialize = capi.sqlite3_deserialize(
          source,
          'main',
          buffer,
          bytes.byteLength,
          bufferSize,
          capi.SQLITE_DESERIALIZE_READONLY,
        );
        if (deserialize !== capi.SQLITE_OK) {
          throw new Error(`SQLite could not read the backup (${deserialize}).`);
        }
        source.exec('PRAGMA trusted_schema = OFF');
        const version = source.selectValue('PRAGMA user_version');
        if (version !== SCHEMA_VERSION) {
          throw new JourneyBackupError(
            'UNSUPPORTED_VERSION',
            'Unsupported journey SQLite backup version.',
          );
        }
        const schema = source.selectValues(
          "SELECT sql FROM sqlite_schema WHERE name NOT GLOB 'sqlite_*'",
        );
        if (
          schema.length !== schemaDefinitions.size ||
          !schema.every((ddl) => typeof ddl === 'string' && schemaDefinitions.has(ddl))
        ) {
          throw new Error('The backup has an unsupported journey database schema.');
        }
        if (
          source.selectValue('PRAGMA integrity_check') !== 'ok' ||
          source.selectValue('PRAGMA foreign_key_check') !== undefined
        ) {
          throw new Error('The backup failed SQLite integrity validation.');
        }
        parseJourneyJson(
          await exportJourneyJson(createJourneyDb({ execute: createExecute(source) })),
        );
      } catch (error) {
        if (error instanceof JourneyBackupError) {
          throw error;
        }
        throw new JourneyBackupError(
          'INVALID_BACKUP',
          error instanceof Error ? error.message : 'Invalid SQLite backup.',
        );
      }
      use(source);
    } finally {
      source.close();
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
      return sqlite.capi.sqlite3_js_db_export(db);
    },
    inspectSQLite(bytes) {
      return withValidatedSQLite(sqlite, bytes, () => {});
    },
    importSQLite(bytes) {
      return withValidatedSQLite(sqlite, bytes, (source) => replaceSQLite(sqlite, db, source));
    },
    async close() {
      db.close();
    },
  };
}
