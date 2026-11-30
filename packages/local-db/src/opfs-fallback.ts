import type { WebPersistenceFallbackReason } from './driver.ts';

export function classifyOpfsFallback(error: unknown): WebPersistenceFallbackReason {
  const name = error instanceof Error ? error.name : '';
  const message = error instanceof Error ? error.message : typeof error === 'string' ? error : '';
  if (
    name === 'NotSupportedError' ||
    /missing required OPFS APIs|OPFS API is too old|(?:OPFS|(?:createSyncAccessHandle|storage\.getDirectory)) (?:is )?(?:not supported|not available|unavailable|not a function|missing|undefined)/i.test(
      message,
    )
  ) {
    return 'unsupported';
  }
  if (
    /NoModificationAllowedError/i.test(`${name} ${message}`) ||
    /(?:SAH[ -]?pool|AccessHandle|access handle|state file).*(?:locked|lock conflict|busy|in use|already (?:open|held|active)|another (?:tab|context|instance))/i.test(
      message,
    ) ||
    (/AccessHandle/i.test(message) && /InvalidStateError|invalid state/i.test(`${name} ${message}`))
  ) {
    return 'pool-busy';
  }
  return 'unknown';
}
