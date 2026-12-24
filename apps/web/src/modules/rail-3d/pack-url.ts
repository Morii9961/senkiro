/**
 * Where the tiles of a city pack are read from. The site ships its small pack itself; larger ones
 * live outside the repository, on object storage or a CDN, and are mounted with
 * `VITE_SENKIRO_PACK_BASE_URL` at build time. That host has to allow cross-origin reads (CORS).
 */
export function cityPackUrl(
  cityId: string,
  siteRoot: string,
  pageUrl: string,
  packBaseUrl?: string,
): string {
  const external = packBaseUrl?.trim();
  if (!external) {
    return new URL(`${siteRoot}/packs/${cityId}`, pageUrl).href;
  }
  const base = new URL(external.endsWith('/') ? external : `${external}/`, pageUrl);
  if (base.protocol !== 'https:' && base.protocol !== 'http:') {
    throw new Error(`A city pack can only be mounted over HTTP, got ${base.protocol}`);
  }
  return new URL(encodeURIComponent(cityId), base).href;
}
