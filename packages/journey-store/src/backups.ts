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
import { decodeJourneyCsv, encodeJourneyCsv } from './csv.ts';
import { JourneyStoreError, journeyResult } from './result.ts';

type BackupAccess = Pick<JourneyAccess, 'exportBackup' | 'inspectBackup' | 'restoreBackup'>;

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
        } else if (backup.format === 'json') {
          parseJourneyJson(backup.text);
        } else {
          decodeJourneyCsv(backup.text);
        }
        return { format: backup.format, schemaVersion: SCHEMA_VERSION };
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
