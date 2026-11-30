/**
 * Published SENKIRO Atlas data (P1-W2): `@senkiro/data-kansai` behind the `atlasDataSource`
 * slot. Each region is its own lazy chunk (`atlas-kansai-*.js`, `atlas-kanto-*.js`): the
 * TrackGraphs never enter the shell entry (tests/e2e/bundle.spec.ts guards the budget) and
 * Kanto is only fetched when the user switches region. Tiles are served from
 * `/tiles/*.pmtiles` by the `senkiroTiles` Vite plugin (vite/senkiro-tiles.ts).
 */
import type { AppRegion } from '@senkiro/contracts';
import type { RegionalAtlasBundle, RegionalAtlasBundleProvider } from '../slots.tsx';

const LOADERS: Readonly<Record<AppRegion, () => Promise<RegionalAtlasBundle>>> = {
  kansai: () => import('./atlas-kansai.ts').then((m) => m.kansaiAtlasBundle),
  kanto: () => import('./atlas-kanto.ts').then((m) => m.kantoPreviewAtlasBundle),
};

export const publishedAtlasDataSource: RegionalAtlasBundleProvider = {
  regions: ['kansai', 'kanto'],
  load: (region) => LOADERS[region](),
};
