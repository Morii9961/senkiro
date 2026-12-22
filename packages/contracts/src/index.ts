/**
 * `@senkiro/contracts` — authoritative implementation of
 * `docs/01-domain-contract-v1.0.md` (SENKIRO Domain Contract v1.3).
 *
 * Zero heavy runtime dependencies (only `zod`), no Node-only APIs: usable from the web app,
 * Web Workers, Node and Expo/Hermes alike.
 */

/** Version of `docs/01-domain-contract-v1.0.md` implemented by this package. */
export const DOMAIN_CONTRACT_VERSION = '1.3' as const;

export * from './app-search-params.ts';
export * from './base.ts';
export * from './errors.ts';
export * from './fare.ts';
export * from './guards.ts';
export * from './ids.ts';
export * from './journey.ts';
export * from './journey-access.ts';
export * from './locale.ts';
export * from './long-distance.ts';
export * from './municipality.ts';
export * from './pass.ts';
export * from './resource-pack.ts';
export * from './route.ts';
export * from './route-worker.ts';
export * from './scene3d.ts';
export * from './service.ts';
export * from './station.ts';
export * from './sync.ts';
export * from './track.ts';
