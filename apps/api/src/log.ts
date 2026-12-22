import { sqlState } from './db/database.ts';

export type LogLevel = 'info' | 'warn' | 'error';
export type LogFields = Readonly<Record<string, string | number | null>>;
export type Log = (level: LogLevel, event: string, fields?: LogFields) => void;

/** One JSON object per line. Callers pass nothing that a person wrote or that grants access. */
export function createLog(write: (line: string) => void): Log {
  return (level, event, fields = {}) => {
    write(JSON.stringify({ time: new Date().toISOString(), level, event, ...fields }));
  };
}

/**
 * Describes an error without its message. Drivers and Drizzle quote the statement's
 * parameters there, which here are ride payloads, addresses and session tokens.
 */
export function describeError(error: unknown): LogFields {
  if (!(error instanceof Error)) {
    return { error: typeof error };
  }
  const frames = (error.stack ?? '').split('\n').filter((line) => /^\s+at /.test(line));
  return {
    error: error.name,
    sqlState: sqlState(error),
    stack: frames
      .slice(0, 8)
      .map((line) => line.trim())
      .join(' | '),
  };
}

/** For messages of libraries, which may quote an address or a token. */
export function redact(message: string): string {
  return message
    .replace(/[^\s"'<>:=]+@[^\s"'<>]+/g, '[email]')
    .replace(/[\w.~+/=-]{20,}/g, '[token]')
    .slice(0, 200);
}
