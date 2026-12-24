/**
 * Global URL deep-link contract (contract §6), shared by the web app (TanStack Router) and
 * the Expo `"use dom"` mobile shell.
 *
 * Parsing is field-by-field forgiving: one bad or hostile parameter falls back to its safe
 * default (or is dropped) without resetting the rest of the link, and the parser never throws.
 */
import { z } from 'zod';
import { isSkId, type SkId } from './ids.ts';
import { LOCALES, type Locale } from './locale.ts';
import { isItineraryId, ROUTE_SORT_STRATEGIES, type RouteSortStrategy } from './route.ts';
import { type RailSceneCamera, railSceneCameraSchema } from './scene3d.ts';
import { isServiceTime } from './service.ts';

export const APP_REGIONS = ['kansai', 'kanto'] as const;
export const APP_MODULES = ['atlas', 'route', 'tickets', 'journey', 'profile'] as const;
export const APP_THEMES = ['light', 'dark'] as const;
export const APP_HUBS = [
  'umeda',
  'kyoto',
  'shinjuku',
  'yokohama',
  'nagoya',
  'sapporo',
  'namba',
  'sannomiya',
  'tokyo',
  'hakata',
  'shinagawa',
  'ikebukuro',
  'shibuya',
] as const;

export type AppRegion = (typeof APP_REGIONS)[number];
export type AppModule = (typeof APP_MODULES)[number];
export type AppTheme = (typeof APP_THEMES)[number];
export type AppHub = (typeof APP_HUBS)[number];

/**
 * Region each 3D hub belongs to; a hub that contradicts an explicit region is dropped.
 * `null` = the city has no atlas region: the hub opens over whichever region is shown.
 */
export const HUB_REGION: Readonly<Record<AppHub, AppRegion | null>> = {
  umeda: 'kansai',
  kyoto: 'kansai',
  shinjuku: 'kanto',
  yokohama: 'kanto',
  nagoya: null,
  sapporo: null,
  namba: 'kansai',
  sannomiya: 'kansai',
  tokyo: 'kanto',
  hakata: null,
  shinagawa: 'kanto',
  ikebukuro: 'kanto',
  shibuya: 'kanto',
};

/** Whether a hub may be open while the atlas shows `region`. */
export function hubFitsRegion(hub: AppHub, region: AppRegion): boolean {
  const own = HUB_REGION[hub];
  return own === null || own === region;
}

export interface AppSearchParams {
  region: AppRegion;
  module: AppModule;
  station?: SkId<'station'>;
  complex?: SkId<'complex'>;
  line?: SkId<'line'>;
  hub?: AppHub;
  /** Hub level ID or label. */
  level?: string;
  /** Selected in-station place/link ID. */
  selection?: string;
  /** Route origin. Existing free-text links are still accepted. */
  from?: string;
  /** Route destination. Existing free-text links are still accepted. */
  to?: string;
  stepFree?: boolean;
  date?: string;
  time?: string;
  timeMode?: 'depart' | 'arrive' | 'any';
  sort?: RouteSortStrategy;
  ticket?: 'ic' | 'paper';
  plan?: string;
  hubFrom?: SkId<'place'>;
  hubTo?: SkId<'place'>;
  corridor?: string;
  sceneVersion?: string;
  camera?: RailSceneCamera;
  trackNumber?: '13' | '14';
  lang: Locale;
  theme: AppTheme;
}

export type AppSearchParamDefaults = Pick<AppSearchParams, 'region' | 'module' | 'lang' | 'theme'>;

export const DEFAULT_APP_SEARCH_PARAMS: Readonly<AppSearchParamDefaults> = {
  region: 'kansai',
  module: 'atlas',
  lang: 'zh-CN',
  theme: 'dark',
};

/** Upper bound for free-text params, so a crafted URL cannot push huge strings into state. */
export const MAX_SEARCH_PARAM_LENGTH = 256;

const freeText = z.string().trim().min(1).max(MAX_SEARCH_PARAM_LENGTH);

function skIdParam<T extends 'station' | 'complex' | 'line' | 'place'>(entity: T) {
  return z.custom<SkId<T>>((value) => isSkId(value, entity), {
    message: `expected a v1.0 SkId<'${entity}'>`,
  });
}

const sceneKey = z
  .string()
  .max(80)
  .regex(/^[a-z0-9][a-z0-9._-]*$/);

const booleanParam = z
  .union([z.boolean(), z.enum(['true', 'false', '1', '0'])])
  .transform((value) => value === true || value === 'true' || value === '1');

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Build the schema with custom defaults (e.g. `theme` from the system colour scheme).
 * The output type is exactly {@link AppSearchParams}; unknown keys are stripped.
 */
export function createAppSearchParamsSchema(defaults: Partial<AppSearchParamDefaults> = {}) {
  const fallback: AppSearchParamDefaults = { ...DEFAULT_APP_SEARCH_PARAMS, ...defaults };
  const fields = z.object({
    region: z.enum(APP_REGIONS).optional().catch(undefined),
    module: z.enum(APP_MODULES).catch(fallback.module),
    station: skIdParam('station').optional().catch(undefined),
    complex: skIdParam('complex').optional().catch(undefined),
    line: skIdParam('line').optional().catch(undefined),
    hub: z.enum(APP_HUBS).optional().catch(undefined),
    level: freeText.optional().catch(undefined),
    selection: freeText.optional().catch(undefined),
    from: freeText.optional().catch(undefined),
    to: freeText.optional().catch(undefined),
    stepFree: booleanParam.optional().catch(undefined),
    date: z.iso.date().optional().catch(undefined),
    time: z.string().length(5).refine(isServiceTime).optional().catch(undefined),
    timeMode: z.enum(['depart', 'arrive', 'any']).optional().catch(undefined),
    sort: z.enum(ROUTE_SORT_STRATEGIES).optional().catch(undefined),
    ticket: z.enum(['ic', 'paper']).optional().catch(undefined),
    plan: z.string().refine(isItineraryId).optional().catch(undefined),
    hubFrom: skIdParam('place').optional().catch(undefined),
    hubTo: skIdParam('place').optional().catch(undefined),
    corridor: sceneKey.optional().catch(undefined),
    sceneVersion: sceneKey.optional().catch(undefined),
    camera: railSceneCameraSchema.optional().catch(undefined),
    trackNumber: z.enum(['13', '14']).optional().catch(undefined),
    lang: z.enum(LOCALES).catch(fallback.lang),
    theme: z.enum(APP_THEMES).catch(fallback.theme),
  });

  return z
    .preprocess((input) => (isRecord(input) ? input : {}), fields)
    .transform((raw): AppSearchParams => {
      // A hub alone implies its region; a hub contradicting an explicit region is dropped.
      const implied = raw.hub === undefined ? null : HUB_REGION[raw.hub];
      const region = raw.region ?? implied ?? fallback.region;
      const out: AppSearchParams = {
        region,
        module: raw.module,
        lang: raw.lang,
        theme: raw.theme,
      };
      if (raw.station !== undefined) {
        out.station = raw.station;
      }
      if (raw.complex !== undefined) {
        out.complex = raw.complex;
      }
      if (raw.line !== undefined) {
        out.line = raw.line;
      }
      if (raw.hub !== undefined && hubFitsRegion(raw.hub, region)) {
        out.hub = raw.hub;
      }
      if (raw.level !== undefined) {
        out.level = raw.level;
      }
      if (raw.selection !== undefined) {
        out.selection = raw.selection;
      }
      if (raw.from !== undefined) {
        out.from = raw.from;
      }
      if (raw.to !== undefined) {
        out.to = raw.to;
      }
      if (raw.stepFree !== undefined) {
        out.stepFree = raw.stepFree;
      }
      if (raw.date !== undefined) {
        out.date = raw.date;
      }
      if (raw.time !== undefined) {
        out.time = raw.time;
      }
      if (raw.timeMode !== undefined) {
        out.timeMode = raw.timeMode;
      }
      if (raw.sort !== undefined) {
        out.sort = raw.sort;
      }
      if (raw.ticket !== undefined) {
        out.ticket = raw.ticket;
      }
      if (raw.plan !== undefined) {
        out.plan = raw.plan;
      }
      if (raw.hubFrom !== undefined) {
        out.hubFrom = raw.hubFrom;
      }
      if (raw.hubTo !== undefined) {
        out.hubTo = raw.hubTo;
      }
      if (region === 'kanto' && raw.module === 'atlas' && raw.corridor !== undefined) {
        out.corridor = raw.corridor;
        if (raw.sceneVersion !== undefined) {
          out.sceneVersion = raw.sceneVersion;
        }
        if (raw.camera !== undefined) {
          out.camera = raw.camera;
        }
      }
      if (
        region === 'kanto' &&
        raw.module === 'atlas' &&
        raw.hub === 'shinjuku' &&
        raw.trackNumber !== undefined
      ) {
        out.trackNumber = raw.trackNumber;
      }
      return out;
    });
}

/** Default schema, suitable for TanStack Router `validateSearch` (Standard Schema). */
export const appSearchParamsSchema = createAppSearchParamsSchema();

/** Safe parser: never throws; any invalid field falls back to its default or is dropped. */
export function parseAppSearchParams(
  input: unknown,
  defaults: Partial<AppSearchParamDefaults> = {},
): AppSearchParams {
  const schema =
    Object.keys(defaults).length === 0
      ? appSearchParamsSchema
      : createAppSearchParamsSchema(defaults);
  const result = schema.safeParse(input);
  if (result.success) {
    return result.data;
  }
  return { ...DEFAULT_APP_SEARCH_PARAMS, ...defaults };
}

/**
 * Serialise to flat string params for links. Values equal to the defaults are omitted to
 * keep URLs short; `parseAppSearchParams(serializeAppSearchParams(p))` round-trips.
 */
export function serializeAppSearchParams(
  params: AppSearchParams,
  defaults: Partial<AppSearchParamDefaults> = {},
): Record<string, string> {
  const fallback: AppSearchParamDefaults = { ...DEFAULT_APP_SEARCH_PARAMS, ...defaults };
  const out: Record<string, string> = {};
  if (params.region !== fallback.region || params.hub !== undefined) {
    out.region = params.region;
  }
  if (params.module !== fallback.module) {
    out.module = params.module;
  }
  const optionalKeys = [
    'station',
    'complex',
    'line',
    'hub',
    'level',
    'selection',
    'from',
    'to',
    'date',
    'time',
    'timeMode',
    'sort',
    'ticket',
    'plan',
    'hubFrom',
    'hubTo',
    'corridor',
    'sceneVersion',
    'camera',
    'trackNumber',
  ] as const;
  for (const key of optionalKeys) {
    const value = params[key];
    if (value !== undefined) {
      out[key] = value;
    }
  }
  if (params.stepFree !== undefined) {
    out.stepFree = params.stepFree ? 'true' : 'false';
  }
  if (params.lang !== fallback.lang) {
    out.lang = params.lang;
  }
  if (params.theme !== fallback.theme) {
    out.theme = params.theme;
  }
  return out;
}
