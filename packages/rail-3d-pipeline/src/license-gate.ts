import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { type LicensePermission, safeParseSkId } from '@senkiro/contracts';

export type VerificationStatus = 'verified' | 'partial' | 'unverified';

export interface SpatialSourceMeta {
  readonly rightsHolder: string;
  readonly licenseVersion: string;
  readonly takedownPath: string;
  readonly hashStrategy: string;
  readonly expectedHash: string | null;
  readonly verificationStatus: VerificationStatus;
  readonly verificationDate?: string;
  readonly catalogDatasetId?: string;
  readonly datasetYear?: number | null;
  readonly registrationYear?: number | null;
  readonly specVersion?: string;
  readonly catalogFormatVersion?: string | null;
  readonly tilesetFormatVersion?: string | null;
  readonly featureType?: string;
  readonly lod?: string;
  readonly hasTexture?: boolean;
  readonly crsDeclared?: string;
  readonly processingNotes?: string;
  readonly [key: string]: unknown;
}

export interface SpatialSourceEntry {
  readonly id: string;
  readonly title: string;
  readonly publisher: string;
  readonly url: string | null;
  readonly retrievedAt: string;
  readonly sourceDate: string | null;
  readonly license: string;
  readonly licenseUrl: string | null;
  readonly commercialUse: LicensePermission;
  readonly redistribution: LicensePermission;
  readonly shareAlike: boolean | 'unknown';
  readonly attributionText: string;
  readonly notes: string;
  readonly meta: SpatialSourceMeta;
}

export interface ForbiddenSourceEntry {
  readonly id: string;
  readonly project: string;
  readonly pinnedCommit: string;
  readonly evidenceUrl: string;
  readonly retrievedAt: string;
  readonly reason: string;
  readonly policy: string;
}

export interface CorridorBboxWgs84 {
  readonly west: number;
  readonly south: number;
  readonly east: number;
  readonly north: number;
}

export interface CorridorDefinition {
  readonly id: string;
  readonly bufferMeters: number;
  readonly bboxWgs84: CorridorBboxWgs84;
  readonly wardsInCorridor: readonly string[];
  readonly wardsOutside900mBuffer: readonly string[];
}

export interface CatalogSnapshot {
  readonly apiUrl: string;
  readonly retrievedAt: string;
  readonly sha256: string;
  readonly totalDatasets: number;
  readonly plateauSpec: string;
  readonly notes?: string;
}

export interface SpatialSourcesRegistry {
  readonly schemaVersion: string;
  readonly workOrder: string;
  readonly generatedAt: string;
  readonly corridor: CorridorDefinition;
  readonly catalogSnapshot: CatalogSnapshot;
  readonly sources: readonly SpatialSourceEntry[];
  readonly forbiddenSources: readonly ForbiddenSourceEntry[];
}

export type LicenseGateErrorCode =
  | 'INVALID_REGISTRY'
  | 'UNKNOWN_SOURCE'
  | 'MISSING_REQUIRED_FIELD'
  | 'UNVERIFIED_SOURCE'
  | 'FORBIDDEN_LICENSE_TERMS'
  | 'HASH_MISSING'
  | 'HASH_MISMATCH'
  | 'FORBIDDEN_SOURCE'
  | 'ODBL_CONTAMINATION';

export class LicenseGateError extends Error {
  readonly code: LicenseGateErrorCode;
  readonly sourceId: string | null;
  readonly details: readonly string[];

  constructor(
    code: LicenseGateErrorCode,
    message: string,
    sourceId: string | null = null,
    details: readonly string[] = [],
  ) {
    super(`[LicenseGate:${code}] ${message}`);
    this.name = 'LicenseGateError';
    this.code = code;
    this.sourceId = sourceId;
    this.details = details;
  }
}

export interface CompileSourceInput {
  readonly sourceId: string;
  readonly inputPath?: string;
  readonly inputUrl?: string;
  /** Observed SHA-256 (or MD5 if matching registry expectedHash) of the fetched/local input. */
  readonly observedHash?: string;
}

export type OutputIsolationMode = 'main-package' | 'odbl-isolated';

export interface LicenseGateOptions {
  /**
   * Output isolation target:
   * - `'main-package'` (default): strictly blocks any ODbL ShareAlike source.
   * - `'odbl-isolated'`: permits ODbL source ONLY when `outputFilename` contains `.odbl.`.
   */
  readonly outputTarget?: OutputIsolationMode;
  readonly outputFilename?: string;
  /**
   * When `true` (default), every input must carry a verified hash (either `observedHash` or a
   * non-null `meta.expectedHash` or repo-owned `git-blob-sha`). Any mismatch with `expectedHash`
   * always aborts regardless of this flag.
   */
  readonly requireHash?: boolean;
  /**
   * When `false` (default), sources marked `verificationStatus: 'partial'` are rejected for
   * primary compilation; `'unverified'` is unconditionally rejected.
   */
  readonly allowPartialVerification?: boolean;
}

export interface VerifiedSourceRecord {
  readonly sourceId: string;
  readonly publisher: string;
  readonly rightsHolder: string;
  readonly license: string;
  readonly licenseVersion: string;
  readonly retrievedAt: string;
  readonly attributionText: string;
  readonly takedownPath: string;
  readonly hashStrategy: string;
  readonly verifiedHash: string;
  readonly isOdbl: boolean;
}

export interface LicenseGateReport {
  readonly passed: true;
  readonly outputTarget: OutputIsolationMode;
  readonly registrySha256: string;
  readonly catalogSnapshotSha256: string;
  readonly verifiedSources: readonly VerifiedSourceRecord[];
  readonly attributions: readonly string[];
}

const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const HEX_HASH_PATTERN = /^[a-f0-9]{32,128}$/i;

/** Hardcoded quarantine fingerprints aligned with `spatial-license-registry.md` §3. */
const FORBIDDEN_PATTERNS: readonly { readonly code: string; readonly pattern: RegExp }[] = [
  { code: 'sk:forbidden:prefix', pattern: /^sk:forbidden:/i },
  { code: 'sk:forbidden:ext-a-project-media', pattern: /tokyo-subway-simulator/i },
  { code: 'sk:forbidden:ext-b-compiled-tky1', pattern: /jeantimex[\\/]tokyo|\btky1\b|\.tky1\b/i },
  { code: 'sk:forbidden:ext-c-unlisted-station-branding', pattern: /norio[\\/]tokyo-platform/i },
  {
    code: 'sk:forbidden:ext-e-unlicensed-repo-xbot-fgb',
    pattern: /three-plateau-tps|xbot\.glb|\.fgb$/i,
  },
];

const ODBL_URL_OR_PATH_PATTERN = /(geofabrik|\.osm\.pbf|\.odbl\.)/i;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

export function isOdblSource(
  source: Pick<SpatialSourceEntry, 'shareAlike' | 'license' | 'meta'>,
): boolean {
  const combinedLicense = `${source.license} ${source.meta.licenseVersion}`;
  return source.shareAlike === true && /\bodbl\b/i.test(combinedLicense);
}

/**
 * Validates the structure of `docs/3d-research/spatial-sources.json` and returns a typed registry.
 */
export function validateSpatialSourcesRegistry(raw: unknown): SpatialSourcesRegistry {
  if (!isRecord(raw)) {
    throw new LicenseGateError('INVALID_REGISTRY', 'Registry JSON root must be an object.');
  }
  if (!isNonEmptyString(raw.schemaVersion)) {
    throw new LicenseGateError('INVALID_REGISTRY', 'Registry missing non-empty "schemaVersion".');
  }
  const catalogSnapshot = raw.catalogSnapshot;
  if (!isRecord(catalogSnapshot) || !isNonEmptyString(catalogSnapshot.sha256)) {
    throw new LicenseGateError(
      'INVALID_REGISTRY',
      'Registry missing "catalogSnapshot.sha256" integrity digest.',
    );
  }
  if (!Array.isArray(raw.sources) || !Array.isArray(raw.forbiddenSources)) {
    throw new LicenseGateError(
      'INVALID_REGISTRY',
      'Registry must include "sources" and "forbiddenSources" arrays.',
    );
  }
  return raw as unknown as SpatialSourcesRegistry;
}

export async function loadSpatialSourcesRegistry(
  filePath: string,
): Promise<{ readonly registry: SpatialSourcesRegistry; readonly registrySha256: string }> {
  const bytes = await readFile(filePath);
  const registrySha256 = createHash('sha256').update(bytes).digest('hex');
  let parsed: unknown;
  try {
    parsed = JSON.parse(bytes.toString('utf8'));
  } catch (error) {
    throw new LicenseGateError(
      'INVALID_REGISTRY',
      `Failed to parse spatial sources registry JSON at "${filePath}": ${
        error instanceof Error ? error.message : String(error)
      }`,
    );
  }
  return {
    registry: validateSpatialSourcesRegistry(parsed),
    registrySha256,
  };
}

function computeRegistrySha256(registry: SpatialSourcesRegistry): string {
  return createHash('sha256').update(JSON.stringify(registry)).digest('hex');
}

function checkForbiddenInput(
  input: CompileSourceInput,
  forbiddenSources: readonly ForbiddenSourceEntry[],
): void {
  const forbiddenById = new Map<string, ForbiddenSourceEntry>();
  for (const item of forbiddenSources) {
    forbiddenById.set(item.id, item);
  }

  const direct = forbiddenById.get(input.sourceId);
  if (direct !== undefined) {
    throw new LicenseGateError(
      'FORBIDDEN_SOURCE',
      `Input "${input.sourceId}" is explicitly quarantined (${direct.policy}): ${direct.reason}`,
      input.sourceId,
      [direct.evidenceUrl],
    );
  }

  const probeStrings = [input.sourceId, input.inputPath ?? '', input.inputUrl ?? ''];
  for (const probe of probeStrings) {
    if (probe.length === 0) {
      continue;
    }
    for (const rule of FORBIDDEN_PATTERNS) {
      if (rule.pattern.test(probe)) {
        throw new LicenseGateError(
          'FORBIDDEN_SOURCE',
          `Input matches quarantined pattern "${rule.code}" on "${probe}".`,
          input.sourceId,
          [probe],
        );
      }
    }
    for (const entry of forbiddenSources) {
      if (
        (entry.evidenceUrl.length > 0 && probe.includes(entry.evidenceUrl)) ||
        (entry.pinnedCommit.length >= 8 && probe.includes(entry.pinnedCommit))
      ) {
        throw new LicenseGateError(
          'FORBIDDEN_SOURCE',
          `Input matches quarantined reference "${entry.id}" (${entry.project}).`,
          input.sourceId,
          [probe],
        );
      }
    }
  }
}

function validateSourceEntryFields(
  source: SpatialSourceEntry,
  allowPartialVerification: boolean,
): void {
  const missing: string[] = [];

  const parsedId = safeParseSkId(source.id, 'source');
  if (!parsedId.ok) {
    missing.push(`id (${parsedId.error})`);
  }
  if (!isNonEmptyString(source.publisher)) {
    missing.push('publisher');
  }
  const isRepoOwnedSelfAsset =
    source.id.startsWith('sk:source:senkiro:') && source.meta?.hashStrategy === 'git-blob-sha';
  if (!isRepoOwnedSelfAsset && !isNonEmptyString(source.url)) {
    missing.push('url');
  }
  if (!isNonEmptyString(source.retrievedAt) || !ISO_DATE_PATTERN.test(source.retrievedAt)) {
    missing.push('retrievedAt (ISO YYYY-MM-DD)');
  }
  if (!isNonEmptyString(source.license)) {
    missing.push('license');
  }
  if (!isNonEmptyString(source.attributionText)) {
    missing.push('attributionText');
  }
  if (typeof source.shareAlike !== 'boolean') {
    missing.push('shareAlike (must be boolean, not "unknown")');
  }

  const meta = source.meta;
  if (!isRecord(meta)) {
    missing.push('meta');
  } else {
    if (!isNonEmptyString(meta.rightsHolder)) {
      missing.push('meta.rightsHolder');
    }
    if (!isNonEmptyString(meta.licenseVersion)) {
      missing.push('meta.licenseVersion');
    }
    if (!isNonEmptyString(meta.takedownPath)) {
      missing.push('meta.takedownPath');
    }
    if (!isNonEmptyString(meta.hashStrategy)) {
      missing.push('meta.hashStrategy');
    }
  }

  if (missing.length > 0) {
    throw new LicenseGateError(
      'MISSING_REQUIRED_FIELD',
      `Source "${source.id}" is missing required authorization metadata: ${missing.join(', ')}.`,
      source.id,
      missing,
    );
  }

  if (source.meta.verificationStatus === 'unverified' || !source.meta.verificationStatus) {
    throw new LicenseGateError(
      'UNVERIFIED_SOURCE',
      `Source "${source.id}" has verificationStatus="${String(source.meta.verificationStatus)}"; unverified sources are blocked.`,
      source.id,
    );
  }
  if (source.meta.verificationStatus === 'partial' && !allowPartialVerification) {
    throw new LicenseGateError(
      'UNVERIFIED_SOURCE',
      `Source "${source.id}" is only partially verified; pass allowPartialVerification=true only for explicitly permitted auxiliary metadata.`,
      source.id,
    );
  }

  if (source.commercialUse !== 'yes' && source.commercialUse !== 'conditional') {
    throw new LicenseGateError(
      'FORBIDDEN_LICENSE_TERMS',
      `Source "${source.id}" has commercialUse="${source.commercialUse}"; cannot compile into SENKIRO.`,
      source.id,
    );
  }
  if (source.redistribution !== 'yes' && source.redistribution !== 'conditional') {
    throw new LicenseGateError(
      'FORBIDDEN_LICENSE_TERMS',
      `Source "${source.id}" has redistribution="${source.redistribution}"; cannot compile into SENKIRO.`,
      source.id,
    );
  }
}

/**
 * Enforces the hard authorization & ODbL isolation gate before any offline compilation step runs.
 * Throws {@link LicenseGateError} immediately on any violation (fail-closed).
 */
export function enforceLicenseGate(
  registry: SpatialSourcesRegistry,
  inputs: readonly CompileSourceInput[],
  options: LicenseGateOptions = {},
  registrySha256Override?: string,
): LicenseGateReport {
  const validatedRegistry = validateSpatialSourcesRegistry(registry);
  const outputTarget: OutputIsolationMode = options.outputTarget ?? 'main-package';
  const requireHash = options.requireHash ?? true;
  const allowPartialVerification = options.allowPartialVerification ?? false;

  if (inputs.length === 0) {
    throw new LicenseGateError(
      'UNKNOWN_SOURCE',
      'At least one registered source input is required to pass the authorization gate.',
    );
  }

  const sourceMap = new Map<string, SpatialSourceEntry>();
  for (const entry of validatedRegistry.sources) {
    sourceMap.set(entry.id, entry);
  }

  const verifiedSources: VerifiedSourceRecord[] = [];
  const attributionSet = new Set<string>();

  for (const input of inputs) {
    // 1. Quarantine / forbidden source check (runs even before registry lookup).
    checkForbiddenInput(input, validatedRegistry.forbiddenSources);

    // 2. Check for ODbL path/URL smuggling even if sourceId claims to be non-ODbL.
    if (outputTarget === 'main-package') {
      const pathProbe = `${input.inputPath ?? ''} ${input.inputUrl ?? ''}`;
      if (ODBL_URL_OR_PATH_PATTERN.test(pathProbe)) {
        throw new LicenseGateError(
          'ODBL_CONTAMINATION',
          `Input path/URL for "${input.sourceId}" references an ODbL/OSM artifact ("${pathProbe.trim()}") which is forbidden in "${outputTarget}".`,
          input.sourceId,
          [pathProbe.trim()],
        );
      }
    }

    // 3. Registry membership check.
    const source = sourceMap.get(input.sourceId);
    if (source === undefined) {
      throw new LicenseGateError(
        'UNKNOWN_SOURCE',
        `Source "${input.sourceId}" is not registered in spatial-sources.json.`,
        input.sourceId,
      );
    }

    // 4. Mandatory provenance, license, rightsHolder, verificationStatus checks.
    validateSourceEntryFields(source, allowPartialVerification);

    // 5. ODbL isolation gate.
    const odbl = isOdblSource(source);
    if (odbl) {
      if (outputTarget !== 'odbl-isolated') {
        throw new LicenseGateError(
          'ODBL_CONTAMINATION',
          `Source "${source.id}" is licensed under ODbL 1.0 (ShareAlike) and is strictly forbidden in "${outputTarget}". Route to an isolated *.odbl.* output container instead.`,
          source.id,
        );
      }
      if (!options.outputFilename || !/\.odbl\./i.test(options.outputFilename)) {
        throw new LicenseGateError(
          'ODBL_CONTAMINATION',
          `ODbL source "${source.id}" in "odbl-isolated" mode requires an outputFilename containing ".odbl." (got "${options.outputFilename ?? ''}").`,
          source.id,
        );
      }
    }

    // 6. Hash integrity gate.
    const expectedHash = source.meta.expectedHash;
    const observedHash = input.observedHash?.trim();

    if (observedHash !== undefined && observedHash.length > 0) {
      if (!HEX_HASH_PATTERN.test(observedHash)) {
        throw new LicenseGateError(
          'HASH_MISMATCH',
          `Observed hash "${observedHash}" for "${source.id}" is not a valid hex digest.`,
          source.id,
        );
      }
      if (
        expectedHash !== null &&
        expectedHash.trim().length > 0 &&
        observedHash.toLowerCase() !== expectedHash.trim().toLowerCase()
      ) {
        throw new LicenseGateError(
          'HASH_MISMATCH',
          `Hash mismatch for "${source.id}": expected ${expectedHash}, observed ${observedHash}.`,
          source.id,
          [`expected:${expectedHash}`, `observed:${observedHash}`],
        );
      }
    }

    const effectiveHash =
      observedHash && observedHash.length > 0
        ? observedHash.toLowerCase()
        : expectedHash && expectedHash.trim().length > 0
          ? expectedHash.trim().toLowerCase()
          : source.meta.hashStrategy === 'git-blob-sha'
            ? 'git-blob-sha'
            : null;

    if (requireHash && effectiveHash === null) {
      throw new LicenseGateError(
        'HASH_MISSING',
        `Source "${source.id}" (hashStrategy="${source.meta.hashStrategy}") has no expectedHash and no observedHash was provided; refusing unhashed input.`,
        source.id,
      );
    }

    attributionSet.add(source.attributionText);
    verifiedSources.push({
      sourceId: source.id,
      publisher: source.publisher,
      rightsHolder: source.meta.rightsHolder,
      license: source.license,
      licenseVersion: source.meta.licenseVersion,
      retrievedAt: source.retrievedAt,
      attributionText: source.attributionText,
      takedownPath: source.meta.takedownPath,
      hashStrategy: source.meta.hashStrategy,
      verifiedHash: effectiveHash ?? 'unhashed-opt-out',
      isOdbl: odbl,
    });
  }

  return {
    passed: true,
    outputTarget,
    registrySha256: registrySha256Override ?? computeRegistrySha256(validatedRegistry),
    catalogSnapshotSha256: validatedRegistry.catalogSnapshot.sha256,
    verifiedSources,
    attributions: [...attributionSet],
  };
}
