import * as THREE from 'three';

import {
  channelToFileSuffix,
  DEFAULT_V2_PBR_HDRI_MANIFEST,
  getV2PbrMaterialEntry,
  resolveV2MaterialRemoteFile,
  type V2MaterialChannel,
  type V2PbrHdriManifest,
  type V2PbrMaterialEntry,
  type V2PbrMaterialId,
  type V2TextureResolution,
} from './manifest-catalog.ts';
import {
  createV2ProceduralFallbackTextureSet,
  type JisTactilePattern,
  type ProceduralV2TextureSet,
} from './procedural-enhancements.ts';

/**
 * Three-tier degrading CC0 PBR material loader (`P3.5-3D-V2-W1-S2` M1):
 *   Tier 1: KTX2 (Basis ETC1S albedo / UASTC normal / ETC1S linear ARM) — preferred when available
 *   Tier 2: Compressed raster WebP / PNG / JPG (local bundle or opt-in remote Poly Haven fallback)
 *   Tier 3: Upgraded procedural micro-texture PBR (zero-failure offline / test fallback, with JIS
 *           yellow tactile paving & crushed railway ballast enhancements)
 *
 * Strictly enforces `THREE.SRGBColorSpace` for albedo maps and `THREE.NoColorSpace` for
 * normal / ARM (AO + Roughness + Metalness) data maps.
 */

export type PbrQualityTier = 'compat' | 'default' | 'high';

export type PbrResolvedTier = 'ktx2' | 'raster' | 'procedural';

export interface TextureLoaderAdapter {
  loadAsync(url: string): Promise<THREE.Texture>;
}

export interface PbrFallbackEvent {
  readonly materialId: V2PbrMaterialId;
  readonly channel: V2MaterialChannel;
  readonly attemptedTier: 'ktx2' | 'raster';
  readonly attemptedUrl: string;
  readonly fallbackToTier: PbrResolvedTier;
  readonly reason: string;
}

export interface V2PbrLoaderOptions {
  readonly manifest?: V2PbrHdriManifest;
  readonly qualityTier?: PbrQualityTier;
  readonly preferredResolution?: V2TextureResolution;
  readonly maxAnisotropy?: number;
  /** Local or CDN base URL hosting pre-compressed KTX2 textures (e.g. '/assets/pbr-v2/ktx2'). */
  readonly ktx2BaseUrl?: string | null;
  /** Local or CDN base URL hosting compressed WebP/PNG textures (e.g. '/assets/pbr-v2/webp'). */
  readonly rasterBaseUrl?: string | null;
  /** Local compressed raster extension. Default: 'webp'. */
  readonly rasterExtension?: 'webp' | 'png' | 'jpg';
  /** Allow falling back to Poly Haven remote JPG URLs in Tier 2. Default: false (offline-safe). */
  readonly allowRemotePolyHavenFallback?: boolean;
  readonly ktx2Loader?: TextureLoaderAdapter | null;
  readonly rasterLoader?: TextureLoaderAdapter | null;
  /**
   * When true, `anti_slip_concrete` uses the dedicated Japanese JIS T 9251 yellow tactile paving
   * procedural material directly instead of generic grey anti-slip concrete. Default: false.
   */
  readonly preferProceduralJisTactile?: boolean;
  readonly tactilePattern?: JisTactilePattern;
  readonly proceduralResolution?: number;
  readonly onFallback?: (event: PbrFallbackEvent) => void;
}

export interface LoadV2PbrMaterialOptions {
  readonly resolution?: V2TextureResolution;
  readonly tactilePattern?: JisTactilePattern;
  readonly preferProceduralJisTactile?: boolean;
  readonly repeatX?: number;
  readonly repeatY?: number;
  readonly uvScaleM?: readonly [number, number];
}

export interface LoadedV2PbrMaterial {
  readonly id: V2PbrMaterialId;
  readonly entry: V2PbrMaterialEntry;
  readonly resolution: V2TextureResolution;
  /** Overall lowest (most degraded) tier across albedo/normal/arm channels. */
  readonly resolvedTier: PbrResolvedTier;
  readonly channelTiers: Readonly<Record<V2MaterialChannel, PbrResolvedTier>>;
  readonly enhancementApplied: ProceduralV2TextureSet['enhancementApplied'];
  readonly material: THREE.MeshStandardMaterial;
  readonly textures: {
    readonly albedo: THREE.Texture;
    readonly normal: THREE.Texture;
    readonly arm: THREE.Texture;
  };
  readonly warnings: readonly string[];
  dispose(): void;
}

/**
 * Strictly enforces linear PBR color-space separation on a Three.js MeshStandardMaterial:
 * - Color maps (`map`, `emissiveMap`) => `THREE.SRGBColorSpace`
 * - Linear data maps (`normalMap`, `roughnessMap`, `metalnessMap`, `aoMap`, `bumpMap`, `displacementMap`) => `THREE.NoColorSpace`
 */
export function enforceV2PbrColorSpaces(
  material: THREE.MeshStandardMaterial,
  anisotropy = 4,
): void {
  const safeAniso = Math.max(1, Math.floor(anisotropy));

  const apply = (tex: THREE.Texture | null, colorSpace: THREE.ColorSpace) => {
    if (!tex) {
      return;
    }
    tex.colorSpace = colorSpace;
    tex.anisotropy = safeAniso;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
  };

  apply(material.map, THREE.SRGBColorSpace);
  apply(material.emissiveMap, THREE.SRGBColorSpace);
  apply(material.normalMap, THREE.NoColorSpace);
  apply(material.aoMap, THREE.NoColorSpace);
  apply(material.roughnessMap, THREE.NoColorSpace);
  apply(material.metalnessMap, THREE.NoColorSpace);
  apply(material.bumpMap, THREE.NoColorSpace);
  apply(material.displacementMap, THREE.NoColorSpace);
}

function normalizeBaseUrl(url: string | null | undefined): string | null {
  if (!url) {
    return null;
  }
  return url.replace(/\/+$/, '');
}

function tierRank(tier: PbrResolvedTier): number {
  switch (tier) {
    case 'ktx2':
      return 2;
    case 'raster':
      return 1;
    case 'procedural':
      return 0;
  }
}

function worstTier(a: PbrResolvedTier, b: PbrResolvedTier, c: PbrResolvedTier): PbrResolvedTier {
  const minRank = Math.min(tierRank(a), tierRank(b), tierRank(c));
  if (minRank === 2) {
    return 'ktx2';
  }
  if (minRank === 1) {
    return 'raster';
  }
  return 'procedural';
}

function errorMessage(err: unknown): string {
  if (err instanceof Error) {
    return err.message;
  }
  return String(err);
}

export function resolveRuntimeResolutionForTier(
  entry: V2PbrMaterialEntry,
  tier: PbrQualityTier,
  override?: V2TextureResolution,
): V2TextureResolution {
  if (override) {
    return override === '2k' && entry.recommendedRuntimeResolution === '1k' ? '1k' : override;
  }
  if (tier === 'compat') {
    return '1k';
  }
  return entry.recommendedRuntimeResolution;
}

export function proceduralResolutionForTier(tier: PbrQualityTier, override?: number): number {
  if (typeof override === 'number' && Number.isFinite(override)) {
    return Math.max(32, Math.min(512, Math.floor(override)));
  }
  switch (tier) {
    case 'compat':
      return 64;
    case 'default':
      return 128;
    case 'high':
      return 256;
  }
}

/**
 * Runtime CC0 PBR material loader with 3-tier degradation (`KTX2 -> WebP/PNG/JPG -> Procedural PBR`),
 * deduplicated caching, and deterministic disposal.
 */
export class V2PbrMaterialLoader {
  private readonly manifest: V2PbrHdriManifest;
  private qualityTier: PbrQualityTier;
  private readonly preferredResolution: V2TextureResolution | undefined;
  private readonly maxAnisotropy: number;
  private readonly ktx2BaseUrl: string | null;
  private readonly rasterBaseUrl: string | null;
  private readonly rasterExtension: 'webp' | 'png' | 'jpg';
  private readonly allowRemotePolyHavenFallback: boolean;
  private readonly ktx2Loader: TextureLoaderAdapter | null;
  private readonly rasterLoader: TextureLoaderAdapter | null;
  private readonly preferProceduralJisTactile: boolean;
  private readonly defaultTactilePattern: JisTactilePattern;
  private readonly proceduralResolutionOverride: number | undefined;
  private readonly onFallback: ((event: PbrFallbackEvent) => void) | undefined;

  private readonly cache = new Map<string, Promise<LoadedV2PbrMaterial>>();
  private readonly ownedItems = new Set<LoadedV2PbrMaterial>();

  constructor(options: V2PbrLoaderOptions = {}) {
    this.manifest = options.manifest ?? DEFAULT_V2_PBR_HDRI_MANIFEST;
    this.qualityTier = options.qualityTier ?? 'default';
    this.preferredResolution = options.preferredResolution;
    this.maxAnisotropy = Math.max(1, Math.min(16, Math.floor(options.maxAnisotropy ?? 8)));
    this.ktx2BaseUrl = normalizeBaseUrl(options.ktx2BaseUrl);
    this.rasterBaseUrl = normalizeBaseUrl(options.rasterBaseUrl);
    this.rasterExtension = options.rasterExtension ?? 'webp';
    this.allowRemotePolyHavenFallback = options.allowRemotePolyHavenFallback ?? false;
    this.ktx2Loader = options.ktx2Loader ?? null;
    this.rasterLoader = options.rasterLoader ?? null;
    this.preferProceduralJisTactile = options.preferProceduralJisTactile ?? false;
    this.defaultTactilePattern = options.tactilePattern ?? 'dots';
    this.proceduralResolutionOverride = options.proceduralResolution;
    this.onFallback = options.onFallback;
  }

  getManifest(): V2PbrHdriManifest {
    return this.manifest;
  }

  getQualityTier(): PbrQualityTier {
    return this.qualityTier;
  }

  setQualityTier(tier: PbrQualityTier): void {
    this.qualityTier = tier;
  }

  getCachedCount(): number {
    return this.ownedItems.size;
  }

  buildKtx2Url(
    id: V2PbrMaterialId,
    channel: V2MaterialChannel,
    resolution: V2TextureResolution,
  ): string | null {
    if (!this.ktx2BaseUrl) {
      return null;
    }
    const suffix = channelToFileSuffix(channel);
    return `${this.ktx2BaseUrl}/${id}/${id}_${suffix}_${resolution}.ktx2`;
  }

  buildRasterUrls(
    entry: V2PbrMaterialEntry,
    channel: V2MaterialChannel,
    resolution: V2TextureResolution,
  ): readonly string[] {
    const urls: string[] = [];
    const suffix = channelToFileSuffix(channel);
    if (this.rasterBaseUrl) {
      urls.push(
        `${this.rasterBaseUrl}/${entry.id}/${entry.id}_${suffix}_${resolution}.${this.rasterExtension}`,
      );
      if (this.rasterExtension !== 'png') {
        urls.push(`${this.rasterBaseUrl}/${entry.id}/${entry.id}_${suffix}_${resolution}.png`);
      }
    }
    if (this.allowRemotePolyHavenFallback) {
      const remote = resolveV2MaterialRemoteFile(entry, channel, resolution);
      if (remote) {
        urls.push(remote.url);
      }
    }
    return urls;
  }

  async loadMaterial(
    id: V2PbrMaterialId,
    options: LoadV2PbrMaterialOptions = {},
  ): Promise<LoadedV2PbrMaterial> {
    const entry = getV2PbrMaterialEntry(id, this.manifest);
    const resolution = resolveRuntimeResolutionForTier(
      entry,
      this.qualityTier,
      options.resolution ?? this.preferredResolution,
    );
    const tactilePattern = options.tactilePattern ?? this.defaultTactilePattern;
    const forceProceduralTactile =
      id === 'anti_slip_concrete' &&
      (options.preferProceduralJisTactile ?? this.preferProceduralJisTactile);

    const repeatX = options.uvScaleM
      ? options.uvScaleM[0] / entry.pbrDefaults.tileSizeM
      : (options.repeatX ?? 1);
    const repeatY = options.uvScaleM
      ? options.uvScaleM[1] / entry.pbrDefaults.tileSizeM
      : (options.repeatY ?? 1);

    const cacheKey = `${id}|${this.qualityTier}|${resolution}|${tactilePattern}|${forceProceduralTactile ? 'jis' : 'std'}|${repeatX.toFixed(3)}x${repeatY.toFixed(3)}`;
    const existing = this.cache.get(cacheKey);
    if (existing) {
      return existing;
    }

    const promise = this.buildMaterialInternal(
      entry,
      resolution,
      tactilePattern,
      forceProceduralTactile,
      repeatX,
      repeatY,
    ).then((loaded) => {
      this.ownedItems.add(loaded);
      return loaded;
    });

    this.cache.set(cacheKey, promise);
    try {
      return await promise;
    } catch (err) {
      this.cache.delete(cacheKey);
      throw err;
    }
  }

  async preloadAll(
    ids: readonly V2PbrMaterialId[] = this.manifest.materials.map((m) => m.id),
  ): Promise<ReadonlyMap<V2PbrMaterialId, LoadedV2PbrMaterial>> {
    const pairs = await Promise.all(
      ids.map(async (id) => [id, await this.loadMaterial(id)] as const),
    );
    return new Map(pairs);
  }

  disposeAll(): void {
    for (const item of this.ownedItems) {
      item.dispose();
    }
    this.ownedItems.clear();
    this.cache.clear();
  }

  private async buildMaterialInternal(
    entry: V2PbrMaterialEntry,
    resolution: V2TextureResolution,
    tactilePattern: JisTactilePattern,
    forceProceduralTactile: boolean,
    repeatX: number,
    repeatY: number,
  ): Promise<LoadedV2PbrMaterial> {
    const warnings: string[] = [];
    const anisotropy =
      this.qualityTier === 'compat'
        ? Math.min(4, this.maxAnisotropy)
        : Math.min(8, this.maxAnisotropy);

    let proceduralFallback: ProceduralV2TextureSet | null = null;
    const ensureProcedural = (): ProceduralV2TextureSet => {
      if (!proceduralFallback) {
        proceduralFallback = createV2ProceduralFallbackTextureSet(entry.id, {
          resolution: proceduralResolutionForTier(
            this.qualityTier,
            this.proceduralResolutionOverride,
          ),
          anisotropy,
          tactilePattern,
        });
      }
      return proceduralFallback;
    };

    const resolveChannel = async (
      channel: V2MaterialChannel,
    ): Promise<{ readonly texture: THREE.Texture; readonly tier: PbrResolvedTier }> => {
      if (forceProceduralTactile) {
        const proc = ensureProcedural();
        return {
          texture:
            channel === 'albedo'
              ? proc.albedoMap
              : channel === 'normal'
                ? proc.normalMap
                : proc.armMap,
          tier: 'procedural',
        };
      }

      // Tier 1: KTX2
      const ktx2Url = this.buildKtx2Url(entry.id, channel, resolution);
      if (ktx2Url && this.ktx2Loader) {
        try {
          const tex = await this.ktx2Loader.loadAsync(ktx2Url);
          return { texture: tex, tier: 'ktx2' };
        } catch (err) {
          const reason = errorMessage(err);
          warnings.push(`[${entry.id}:${channel}] KTX2 fallback (${ktx2Url}): ${reason}`);
          this.onFallback?.({
            materialId: entry.id,
            channel,
            attemptedTier: 'ktx2',
            attemptedUrl: ktx2Url,
            fallbackToTier: 'raster',
            reason,
          });
        }
      }

      // Tier 2: Compressed WebP / PNG / JPG
      const rasterUrls = this.buildRasterUrls(entry, channel, resolution);
      if (rasterUrls.length > 0 && this.rasterLoader) {
        for (const rasterUrl of rasterUrls) {
          try {
            const tex = await this.rasterLoader.loadAsync(rasterUrl);
            return { texture: tex, tier: 'raster' };
          } catch (err) {
            const reason = errorMessage(err);
            warnings.push(`[${entry.id}:${channel}] Raster fallback (${rasterUrl}): ${reason}`);
            this.onFallback?.({
              materialId: entry.id,
              channel,
              attemptedTier: 'raster',
              attemptedUrl: rasterUrl,
              fallbackToTier: 'procedural',
              reason,
            });
          }
        }
      }

      // Tier 3: Upgraded procedural micro-texture PBR
      const proc = ensureProcedural();
      return {
        texture:
          channel === 'albedo'
            ? proc.albedoMap
            : channel === 'normal'
              ? proc.normalMap
              : proc.armMap,
        tier: 'procedural',
      };
    };

    const [albedoRes, normalRes, armRes] = await Promise.all([
      resolveChannel('albedo'),
      resolveChannel('normal'),
      resolveChannel('arm'),
    ]);

    // Dispose any unused channels if procedural set was partially created
    if (proceduralFallback) {
      const proc = proceduralFallback as ProceduralV2TextureSet;
      if (albedoRes.tier !== 'procedural') {
        proc.albedoMap.dispose();
      }
      if (normalRes.tier !== 'procedural') {
        proc.normalMap.dispose();
      }
      if (armRes.tier !== 'procedural') {
        proc.armMap.dispose();
      }
    }

    const defaults = entry.pbrDefaults;
    const isJisProcedural = entry.id === 'anti_slip_concrete' && albedoRes.tier === 'procedural';

    const material = new THREE.MeshStandardMaterial({
      name: `mat_v2_${entry.id}`,
      // Procedural JIS tactile paving already bakes safety yellow into albedo; avoid double-tinting
      color: new THREE.Color(isJisProcedural ? 0xffffff : defaults.albedoTintHex),
      map: albedoRes.texture,
      normalMap: normalRes.texture,
      normalScale: new THREE.Vector2(defaults.normalScale, defaults.normalScale),
      // Packed ARM texture: Three.js reads R=aoMap, G=roughnessMap, B=metalnessMap
      aoMap: armRes.texture,
      aoMapIntensity: defaults.aoMapIntensity,
      roughnessMap: armRes.texture,
      roughness: defaults.roughness,
      metalnessMap: armRes.texture,
      metalness: defaults.metalness,
      envMapIntensity: defaults.envMapIntensity,
    });

    enforceV2PbrColorSpaces(material, anisotropy);

    for (const tex of [albedoRes.texture, normalRes.texture, armRes.texture]) {
      tex.repeat.set(repeatX, repeatY);
      tex.needsUpdate = true;
    }

    const channelTiers: Readonly<Record<V2MaterialChannel, PbrResolvedTier>> = {
      albedo: albedoRes.tier,
      normal: normalRes.tier,
      arm: armRes.tier,
    };

    const resolvedTier = worstTier(albedoRes.tier, normalRes.tier, armRes.tier);
    const enhancementApplied: ProceduralV2TextureSet['enhancementApplied'] =
      resolvedTier === 'procedural' && proceduralFallback
        ? (proceduralFallback as ProceduralV2TextureSet).enhancementApplied
        : 'none';

    let disposed = false;
    return {
      id: entry.id,
      entry,
      resolution,
      resolvedTier,
      channelTiers,
      enhancementApplied,
      material,
      textures: {
        albedo: albedoRes.texture,
        normal: normalRes.texture,
        arm: armRes.texture,
      },
      warnings,
      dispose() {
        if (disposed) {
          return;
        }
        disposed = true;
        albedoRes.texture.dispose();
        normalRes.texture.dispose();
        armRes.texture.dispose();
        material.dispose();
      },
    };
  }
}
