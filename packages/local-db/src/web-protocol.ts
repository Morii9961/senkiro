import type { JourneyBackupError } from './backup-error.ts';
import type { SQLiteValue, WebPersistenceFallbackReason, WebPersistenceMode } from './driver.ts';

export interface WorkerOperations {
  open: { args: []; result: WebPersistenceMode };
  execute: { args: [sql: string, parameters: readonly SQLiteValue[]]; result: SQLiteValue[][] };
  exportSQLite: { args: []; result: Uint8Array };
  inspectSQLite: { args: [Uint8Array]; result: undefined };
  importSQLite: { args: [Uint8Array]; result: undefined };
  close: { args: []; result: undefined };
}

export type WorkerRequest = {
  [K in keyof WorkerOperations]: { id: number; operation: K; args: WorkerOperations[K]['args'] };
}[keyof WorkerOperations];

// Keep the open value as the legacy mode string. Only open replies attach the optional reason.
export interface WorkerSuccess<K extends keyof WorkerOperations = keyof WorkerOperations> {
  id: number;
  value: WorkerOperations[K]['result'];
  persistenceFallbackReason?: WebPersistenceFallbackReason;
}

export type WorkerResponse =
  | WorkerSuccess
  | {
      id: number;
      error: string;
      backupErrorCode?: JourneyBackupError['code'];
    };
