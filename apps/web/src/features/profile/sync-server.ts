/**
 * Origin of the sync server, or `null` when this build has none (`VITE_SENKIRO_API_URL` empty
 * or not a web address). Without one the app is local only: no sign-in form and no requests.
 */
export function syncServerOrigin(): string | null {
  const value: unknown = import.meta.env.VITE_SENKIRO_API_URL;
  if (typeof value !== 'string' || value.trim() === '') {
    return null;
  }
  try {
    const url = new URL(value.trim());
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.origin : null;
  } catch {
    return null;
  }
}
