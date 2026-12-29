/**
 * Where resource packs are read from. The site ships its small city pack itself; the other packs
 * live outside the repository, on object storage or a CDN, and are mounted with
 * `VITE_SENKIRO_PACKS_BASE_URL` at build time. That host has the layout of `SENKIRO_PACKS_DIR`,
 *
 *   <base>/<cityId>/                              tiles of a city
 *   <base>/p4-station-kit/, <base>/p4-fleet/      models of stations and trains
 *   <base>/p4-fleet-lod/                          the same trains for farther away
 *
 * and has to allow cross-origin reads (CORS).
 */
function mounted(pageUrl: string, packsBaseUrl: string | undefined): URL | null {
  const external = packsBaseUrl?.trim();
  if (!external) {
    return null;
  }
  const base = new URL(external.endsWith('/') ? external : `${external}/`, pageUrl);
  if (base.protocol !== 'https:' && base.protocol !== 'http:') {
    throw new Error(`Packs can only be mounted over HTTP, got ${base.protocol}`);
  }
  return base;
}

export function cityPackUrl(
  cityId: string,
  siteRoot: string,
  pageUrl: string,
  packsBaseUrl?: string,
): string {
  const base = mounted(pageUrl, packsBaseUrl);
  return base === null
    ? new URL(`${siteRoot}/packs/${cityId}`, pageUrl).href
    : new URL(encodeURIComponent(cityId), base).href;
}

/** Directory of the `p4-*` model packs. */
export function packModelsUrl(siteRoot: string, pageUrl: string, packsBaseUrl?: string): string {
  return (mounted(pageUrl, packsBaseUrl) ?? new URL(`${siteRoot}/models`, pageUrl)).href;
}
