/**
 * Place catalogue for the Route planner and the fare calculator: stations and station
 * complexes from the Atlas index (same trilingual search, same anti-merge rule) plus the
 * shopping areas (D2-05) published by the route service.
 */
import {
  type AppRegion,
  type Locale,
  parseRoutePlaceRef,
  type RouteArea,
  type RoutePlaceRef,
} from '@senkiro/contracts';
import { useEffect, useSyncExternalStore } from 'react';
import { type RouteService, useShellSlots } from '../../slots/slots.tsx';
import {
  type AtlasIndex,
  complexOperators,
  nameOf,
  normalizeSearchText,
  searchAtlas,
} from '../atlas/atlas-index.ts';
import { useAtlasBundle } from '../atlas/use-atlas-bundle.ts';

export type RoutePlaceKind = RoutePlaceRef['kind'];

export interface RoutePlaceOption {
  id: string;
  kind: RoutePlaceKind;
  title: string;
  /** Short secondary line (operator, membership, member count). */
  meta: string;
  /** Operator brand colour for the stripe, when one operator applies. */
  color: string | null;
}

// ── Area catalogue (per service + region) ────────────────────────────────────────────

const areaCache = new WeakMap<RouteService, Map<AppRegion, readonly RouteArea[] | 'loading'>>();
const listeners = new Set<() => void>();
const EMPTY: readonly RouteArea[] = [];

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function readAreas(service: RouteService | undefined, region: AppRegion) {
  if (service === undefined || !service.regions.includes(region)) {
    return EMPTY;
  }
  const cached = areaCache.get(service)?.get(region);
  return cached === undefined || cached === 'loading' ? EMPTY : cached;
}

function loadAreas(service: RouteService, region: AppRegion): void {
  let regions = areaCache.get(service);
  if (regions === undefined) {
    regions = new Map();
    areaCache.set(service, regions);
  }
  if (regions.has(region)) {
    return;
  }
  const store = regions;
  store.set(region, 'loading');
  service.loadAreas(region).then(
    (areas) => {
      store.set(region, areas);
      for (const listener of listeners) {
        listener();
      }
    },
    () => {
      // Leave the catalogue empty; the next mount retries.
      store.delete(region);
    },
  );
}

export function useRouteAreas(region: AppRegion): readonly RouteArea[] {
  const { routeService } = useShellSlots();
  const areas = useSyncExternalStore(
    subscribe,
    () => readAreas(routeService, region),
    () => readAreas(routeService, region),
  );
  useEffect(() => {
    if (routeService?.regions.includes(region) === true) {
      loadAreas(routeService, region);
    }
  }, [routeService, region]);
  return areas;
}

export interface RoutePlaces {
  index: AtlasIndex | null;
  areas: readonly RouteArea[];
  /** `true` while the station list is still loading. */
  loading: boolean;
}

export function useRoutePlaces(region: AppRegion): RoutePlaces {
  const bundle = useAtlasBundle(region);
  const areas = useRouteAreas(region);
  return {
    index: bundle.status === 'ready' ? bundle.index : null,
    areas,
    loading: bundle.status === 'loading',
  };
}

// ── Describe and search ──────────────────────────────────────────────────────────────

export interface PlaceCopy {
  areaMembers: string;
  complexMembers: string;
}

function fill(template: string, n: number): string {
  return template.replace('{n}', String(n));
}

export function describePlace(
  places: Pick<RoutePlaces, 'index' | 'areas'>,
  id: string,
  lang: Locale,
  copy: PlaceCopy,
): RoutePlaceOption | null {
  const ref = parseRoutePlaceRef(id);
  if (ref === null) {
    return null;
  }
  const { index, areas } = places;
  if (ref.kind === 'area') {
    const area = areas.find((item) => item.id === ref.areaId);
    return area === undefined
      ? null
      : {
          id,
          kind: 'area',
          title: nameOf(area.names, lang) ?? id,
          meta: fill(copy.areaMembers, area.members.length),
          color: null,
        };
  }
  if (index === null) {
    return null;
  }
  if (ref.kind === 'complex') {
    const complex = index.complexes.get(ref.complexId);
    if (complex === undefined) {
      return null;
    }
    const operators = complexOperators(index, complex)
      .map((operator) => nameOf(operator.names, lang) ?? operator.id)
      .join(' / ');
    return {
      id,
      kind: 'complex',
      title: nameOf(complex.names, lang) ?? id,
      meta: [fill(copy.complexMembers, complex.stationIds.length), operators]
        .filter(Boolean)
        .join(' · '),
      color: null,
    };
  }
  const station = index.stations.get(ref.stationId);
  if (station === undefined) {
    return null;
  }
  const operator = index.operators.get(station.operatorId);
  return {
    id,
    kind: 'station',
    title: nameOf(station.names, lang) ?? id,
    meta: [
      operator === undefined ? station.operatorId : (nameOf(operator.names, lang) ?? operator.id),
      station.stationCode,
    ]
      .filter(Boolean)
      .join(' · '),
    color: operator?.brandColor ?? null,
  };
}

/** Station display name for legs and warnings; falls back to the raw ID, never a guess. */
export function stationName(index: AtlasIndex | null, id: string, lang: Locale): string {
  const station = index?.stations.get(id);
  return (station === undefined ? null : nameOf(station.names, lang)) ?? id;
}

export interface SearchPlacesOptions {
  kinds?: readonly RoutePlaceKind[];
  limit?: number;
}

/** Areas first, then complexes, then individual stations (Atlas ranking within each). */
export function searchRoutePlaces(
  places: Pick<RoutePlaces, 'index' | 'areas'>,
  rawQuery: string,
  lang: Locale,
  copy: PlaceCopy,
  options: SearchPlacesOptions = {},
): RoutePlaceOption[] {
  const query = normalizeSearchText(rawQuery);
  if (query === '') {
    return [];
  }
  const kinds = options.kinds ?? ['area', 'complex', 'station'];
  const limit = options.limit ?? 10;
  const ids: string[] = [];
  if (kinds.includes('area')) {
    const ranked: { id: string; rank: number }[] = [];
    for (const area of places.areas) {
      const keys = [area.names.ja, area.names.ja_kana, area.names.en, area.names.zh]
        .filter((value): value is string => typeof value === 'string' && value !== '')
        .map(normalizeSearchText);
      const rank = keys.some((key) => key === query)
        ? 0
        : keys.some((key) => key.startsWith(query))
          ? 1
          : keys.some((key) => key.includes(query))
            ? 2
            : null;
      if (rank !== null) {
        ranked.push({ id: area.id, rank });
      }
    }
    ids.push(...ranked.sort((a, b) => a.rank - b.rank).map((item) => item.id));
  }
  if (places.index !== null) {
    const results = searchAtlas(places.index, rawQuery, { limit });
    if (kinds.includes('complex')) {
      ids.push(...results.complexes.map((result) => result.id));
    }
    if (kinds.includes('station')) {
      ids.push(...results.stations.map((result) => result.id));
    }
  }
  return ids
    .map((id) => describePlace(places, id, lang, copy))
    .filter((option): option is RoutePlaceOption => option !== null)
    .slice(0, limit);
}

/**
 * Short label for a URL `from` / `to` value in the command dock: the place name when it
 * resolves, the raw text for a Phase 1 free-text link, and `undefined` while unknown.
 */
export function usePlaceLabel(
  region: AppRegion,
  value: string | undefined,
  lang: Locale,
): string | undefined {
  const places = useRoutePlaces(region);
  if (value === undefined) {
    return undefined;
  }
  if (parseRoutePlaceRef(value) === null) {
    return value;
  }
  return describePlace(places, value, lang, { areaMembers: '', complexMembers: '' })?.title;
}
