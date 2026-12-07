import type { JourneyAccess, JourneyBackupInfo } from '@senkiro/contracts';
import {
  createJourneyDb,
  exportJourneyJson,
  type JourneyBackup,
  type LocalDbDriver,
  parseJourneyJson,
  restoreJourneyJson,
  SCHEMA_VERSION,
} from '@senkiro/local-db';
import { decodeJourneyCsv, decodeJourneyCsvWithVersion, encodeJourneyCsv } from './csv.ts';
import { JourneyStoreError, journeyResult } from './result.ts';

type BackupAccess = Pick<JourneyAccess, 'exportBackup' | 'inspectBackup' | 'restoreBackup'>;

function readSqliteHeaderSchemaVersion(bytes: Uint8Array): 1 | 2 {
  if (bytes.byteLength < 64) {
    throw new JourneyStoreError('INVALID_BACKUP', 'Invalid SQLite file header.');
  }
  const version = new DataView(bytes.buffer, bytes.byteOffset + 60, 4).getUint32(0, false);
  if (version !== 1 && version !== SCHEMA_VERSION) {
    throw new JourneyStoreError(
      'UNSUPPORTED_VERSION',
      'Unsupported journey SQLite backup version.',
    );
  }
  return version;
}

export function createJourneyBackups(driver: LocalDbDriver): BackupAccess {
  return {
    exportBackup(format) {
      return journeyResult(async () => {
        if (format === 'sqlite') {
          return { format, bytes: await driver.exportSQLite() };
        }
        const json = await driver.transaction((connection) =>
          exportJourneyJson(createJourneyDb(connection)),
        );
        return {
          format,
          text: format === 'csv' ? encodeJourneyCsv(JSON.parse(json) as JourneyBackup) : json,
        };
      });
    },

    inspectBackup(backup) {
      return journeyResult(async (): Promise<JourneyBackupInfo> => {
        if (backup.format === 'sqlite') {
          if (!driver.inspectSQLite) {
            throw new JourneyStoreError(
              'STORAGE_FAILURE',
              'This SQLite driver cannot inspect binary backups.',
            );
          }
          await driver.inspectSQLite(backup.bytes);
          return {
            format: backup.format,
            schemaVersion: readSqliteHeaderSchemaVersion(backup.bytes),
          };
        }
        if (backup.format === 'json') {
          parseJourneyJson(backup.text);
          const parsed = JSON.parse(backup.text) as { schemaVersion?: unknown };
          return {
            format: backup.format,
            schemaVersion: parsed.schemaVersion === 1 ? 1 : SCHEMA_VERSION,
          };
        }
        const { sourceVersion } = decodeJourneyCsvWithVersion(backup.text);
        return { format: backup.format, schemaVersion: sourceVersion };
      });
    },

    restoreBackup({ backup, confirmReplace }) {
      return journeyResult(async (): Promise<JourneyBackupInfo> => {
        if (confirmReplace !== true) {
          throw new JourneyStoreError(
            'REPLACE_CONFIRMATION_REQUIRED',
            'Confirm replacement of the current journey database.',
          );
        }
        if (backup.format === 'sqlite') {
          await driver.importSQLite(backup.bytes);
        } else {
          const snapshot =
            backup.format === 'json'
              ? parseJourneyJson(backup.text)
              : decodeJourneyCsv(backup.text);
          await driver.transaction((connection) =>
            restoreJourneyJson(createJourneyDb(connection), snapshot),
          );
        }
        return { format: backup.format, schemaVersion: SCHEMA_VERSION };
      });
    },
  };
}
