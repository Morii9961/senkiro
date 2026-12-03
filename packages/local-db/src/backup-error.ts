export class JourneyBackupError extends Error {
  constructor(
    readonly code: 'INVALID_BACKUP' | 'UNSUPPORTED_VERSION',
    message: string,
  ) {
    super(message);
  }
}
