export {
  exportJourneyJson,
  JOURNEY_BACKUP_COLUMNS,
  type JourneyBackup,
  parseJourneyJson,
  restoreJourneyJson,
  type StoredStationVisit,
} from './backup.ts';
export { JourneyBackupError } from './backup-error.ts';
export { createJourneyDb, type JourneyDb } from './db.ts';
export { initializeJourneySchema, JOURNEY_DDL, SCHEMA_VERSION } from './ddl.ts';
export type {
  ExpoSqliteDriverContract,
  LocalDbConnection,
  LocalDbDriver,
  LocalDbPersistenceMode,
  SQLiteValue,
  WebPersistenceFallbackReason,
  WebPersistenceMode,
} from './driver.ts';
export { appendSyncOperation, readHlc } from './hlc.ts';
export {
  type JourneyFootprint,
  JourneyRepository,
  type JourneyRepositoryOptions,
  type RecordRideInput,
  type StationMunicipality,
} from './repository.ts';
export {
  prepareRideFacts,
  readRideFacts,
  refreshMunicipalityVisits,
  writeRideFacts,
} from './ride-facts.ts';
export * from './schema.ts';
export {
  buildJourneyBackup,
  type EntityWinner,
  readStorableState,
  resolveStorableOps,
  type StorableRideFacts,
  type StorableState,
} from './sync-fold.ts';
export {
  completeLegacyTicketOps,
  findSyntheticRides,
  listUnsyncedOps,
  markOpsSynced,
  readSyncOps,
  rekeyConflictingOp,
  rekeySharedOps,
  repairFutureClock,
  SHARED_NODE_IDS,
  toSyncOp,
  type UnsyncedOp,
} from './sync-log.ts';
export {
  type MergeResult,
  mergePulledOps,
  reconcileLogWithTables,
  refreshSyncedMunicipalities,
  retryUnreadableOps,
} from './sync-merge.ts';
export {
  bindSyncAccount,
  clearSyncBinding,
  createInstallationId,
  ensureInstallationId,
  readSyncBinding,
  replaceInstallationId,
  requireInstallationId,
  resetSyncProgress,
  type SyncBinding,
  saveSyncCursor,
} from './sync-state.ts';
export {
  type ConnectionTicketCoverage,
  type ConnectionTicketLeg,
  readConnectionCoverages,
  validateConnectionCoverage,
} from './ticket-connection-coverage.ts';
export { ELIGIBLE_RIDE_SQL, validateTicket } from './validation.ts';
