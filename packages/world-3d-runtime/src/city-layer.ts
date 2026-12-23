import { type CityPackConfig, createCityFrame } from '@senkiro/city-3d-core';
import { createTerrainGroundSampler, type GroundSampler } from '@senkiro/world-3d-motion';
import {
  buildBuildingMetadataTexture,
  type CityBuildingMaterialHandle,
  createCityBuildingMaterial,
  createGroundSurfaceMaterials,
  type DualLayerLampSource,
  type GpuResourceRegistry,
  type GroundSurfaceMaterialSet,
  type PhysicalAtmosphereAndHdriRig,
  type RealWorldPbrLibrary,
  VolumetricGiProbeVolume,
} from '@senkiro/world-3d-renderer';
import * as THREE from 'three';
import { type ClearedBuildings, clearCorridor } from './building-clearance.ts';
import { applyCorridorOpening, type CorridorEnvelope } from './corridor-envelope.ts';
import { WorldRuntimeError } from './errors.ts';
import { type ModelSource, mergeByMaterial, trackParts } from './glb-kit.ts';
import { RoofHeightField, rasteriseRoofs } from './height-field.ts';
import { HorizonSkirt } from './horizon-skirt.ts';
import { applyGroundDetail, BALLAST_TINT, layerMaterial, scaleGroundSets } from './pbr-layers.ts';
import { ProximityInstances } from './proximity-instances.ts';
import { MIRROR_CLASS, MIRROR_LAYER, matchBuildingInReflections } from './reflection-buffers.ts';
import {
  CityTileStreamManager,
  type DrapedPayload,
  type StreamRings,
  type TileDecoder,
  type TilePart,
  type TilePayload,
  type TileReadyEvent,
} from './streaming-types.ts';
import { applyStreetGlow, applyStreetGlowOnWalls } from './street-glow.ts';
import { buildStreetKit, treeCrownGeometry, treeTrunkGeometry } from './street-kit.ts';
import {
  applyWorldLighting,
  createSwitchableGi,
  type SwitchableGi,
  type WorldLightingContext,
} from './world-lighting.ts';

const TILE_M = 256;
/** `STREET_INSTANCE_KIND` values of the tile format. */
const KIND_LIGHT = 1;
const KIND_TREE = 2;
const LAMP_RADIUS_M = 19;
/** Aerial photos are exposed for viewing; as a surface colour they are about twice too bright. */
const ORTHO_ALBEDO = 0.42;
/** Rail top to the underside of the ballast shoulder. */
const BED_DEPTH_M = 0.95;

export interface CityLayerOptions {
  readonly config: CityPackConfig;
  readonly packUrl: string;
  readonly decoder: TileDecoder;
  readonly fetchFn: typeof fetch;
  readonly library: RealWorldPbrLibrary;
  readonly registry: GpuResourceRegistry;
  readonly lighting: WorldLightingContext;
  readonly envelope: CorridorEnvelope;
  readonly models: ModelSource;
  readonly rings: StreamRings;
  /** Zero-intensity probe volume for surfaces whose tile has none yet. */
  readonly emptyGi: VolumetricGiProbeVolume;
  readonly anisotropy: number;
  /** The sky of the scene, for what the window panes mirror. */
  readonly sky?: PhysicalAtmosphereAndHdriRig;
  /** Turns an ortho JPEG into an image; absent in tests, where roofs keep their PBR colour. */
  readonly decodeImage?: (jpeg: Uint8Array) => Promise<ImageBitmap>;
  readonly onTile?: (event: {
    readonly key: string;
    readonly ok: boolean;
    readonly message?: string;
  }) => void;
}

interface ResidentTile {
  readonly key: string;
  readonly group: THREE.Group;
  readonly minX: number;
  readonly minZ: number;
  readonly southZ: number;
  readonly owned: THREE.Object3D[];
  readonly litMaterials: THREE.Material[];
  readonly geometries: THREE.BufferGeometry[];
  readonly textures: THREE.Texture[];
  building: CityBuildingMaterialHandle | null;
  buildings: number;
  /** Where the tile has a building over the tracks; `null` when no track is near. */
  opensAt: ClearedBuildings['opensAt'] | null;
  terrain: TilePayload['terrain'] | null;
  terrainMaterial: THREE.MeshStandardMaterial | null;
  ortho: THREE.Texture | null;
  gi: VolumetricGiProbeVolume | null;
  /** What the tile's materials read; empty until the probe volume arrives. */
  readonly giUniforms: SwitchableGi;
  hasMesh: boolean;
  lamps: DualLayerLampSource[];
}

const toMatrix = (x: number, y: number, z: number, yaw: number, scale: number): THREE.Matrix4 =>
  new THREE.Matrix4()
    .makeRotationY(yaw)
    .scale(new THREE.Vector3(scale, scale, scale))
    .setPosition(x, y, z);

/**
 * The room shader lights windows by sun altitude alone and ends with three in four lit. Holding the
 * altitude it sees keeps a plausible share: about half in the evening, few in the small hours. Lamps
 * go on indoors well before the sun is down, so a low sun counts as several degrees lower.
 */
export function windowAltitudeDeg(sunAltitudeDeg: number, hour: number): number {
  const late = hour < 5 ? 1 : Math.min(1, Math.max(0, (hour - 20.5) / 3.5));
  const t = Math.min(1, Math.max(0, (10 - sunAltitudeDeg) / 4.5));
  const lead = 7.6 * t * t * (3 - 2 * t);
  return Math.max(sunAltitudeDeg - lead, -3.4 + 3.6 * late);
}

/** Streams the city pack and turns tile payloads into lit meshes. Knows nothing about any city. */
export class CityLayer {
  readonly group = new THREE.Group();
  readonly roofs = new RoofHeightField();
  readonly manager: CityTileStreamManager;
  readonly #o: CityLayerOptions;
  readonly #origin: { readonly easting: number; readonly northing: number };
  readonly #tiles = new Map<string, ResidentTile>();
  readonly #groundSet: GroundSurfaceMaterialSet;
  readonly #curb: THREE.MeshStandardMaterial;
  readonly #skirt: HorizonSkirt;
  #windowGain = 1;
  readonly #fields: Record<string, ProximityInstances> = {};
  readonly #variantNames: Readonly<Record<number, string>>;
  readonly #ownGeometries: THREE.BufferGeometry[] = [];
  #ground: GroundSampler = { heightAt: () => null };
  #sunAltitudeDeg = 45;
  #lampRevision = 0;
  #disposed = false;

  static async open(options: CityLayerOptions): Promise<CityLayer> {
    let layer: CityLayer | null = null;
    const manager = await CityTileStreamManager.open(
      options.packUrl,
      options.decoder,
      (url, init) => options.fetchFn(url, init),
      {
        rings: options.rings,
        maxConcurrentLoads: 6,
        onTileReady: (event) => layer?.accept(event),
        onTileReleased: (key, parts) => layer?.release(key, parts),
        onError: (error) =>
          options.onTile?.({ key: error.tileKey ?? '', ok: false, message: error.message }),
      },
    );
    if (manager.manifest.cityId !== options.config.cityId) {
      manager.dispose();
      throw new WorldRuntimeError(
        'PACK_MISMATCH',
        `Pack ${manager.manifest.cityId} does not belong to ${options.config.cityId}.`,
      );
    }
    layer = new CityLayer(options, manager);
    await layer.#loadStreetModels();
    return layer;
  }

  private constructor(options: CityLayerOptions, manager: CityTileStreamManager) {
    this.#o = options;
    this.manager = manager;
    this.group.name = 'senk-city';
    this.#origin = createCityFrame(options.config).originJprcs;
    scaleGroundSets(options.library, options.anisotropy);
    this.#groundSet = createGroundSurfaceMaterials(options.library, options.registry);
    this.#curb = layerMaterial(options.library, 'wall_concrete', options.registry);
    const variants = manager.manifest.conventions.furnitureVariants as Record<string, number>;
    this.#variantNames = Object.fromEntries(
      Object.entries(variants).map(([name, id]) => [id, name]),
    );
    this.#skirt = new HorizonSkirt(
      manager.manifest.tiles.map((t) => ({
        minX: t.tx * TILE_M - this.#origin.easting,
        minZ: -(t.ty * TILE_M - this.#origin.northing) - TILE_M,
        sizeM: TILE_M,
        groundM: t.heightRangeM[0],
      })),
      options.registry,
      options.lighting,
    );
    this.group.add(this.#skirt.group);
    this.roofs.openBelow = (x, z) => {
      const hit = options.envelope.at(x, z);
      return hit && hit.distanceM < 0 ? hit.railY + 6.6 : null;
    };
    this.roofs.overTrack = (x, z) => {
      for (const t of this.#tiles.values()) {
        if (t.opensAt?.(x, z, 1)) {
          return true;
        }
      }
      return false;
    };
  }

  async #loadStreetModels(): Promise<void> {
    const { registry, models, lighting } = this.#o;
    const lit = (material: THREE.Material) => {
      applyWorldLighting(material, lighting, null);
      return material;
    };
    const field = (name: string, parts: ConstructorParameters<typeof ProximityInstances>[1]) => {
      const f = new ProximityInstances(`senk-street-${name}`, parts, registry, 10);
      this.#fields[name] = f;
      this.group.add(f.group);
    };
    const [mast, luminaire, vending, bins] = await Promise.all(
      ['street-mast', 'luminaire', 'vending-machine', 'trash-bins'].map((n) =>
        models.load(`v2-shared/${n}.glb`),
      ),
    );
    if (!mast || !luminaire || !vending || !bins || this.#disposed) {
      return;
    }
    const socket = mast.getObjectByName('lamp_socket');
    if (!socket) {
      throw new WorldRuntimeError('GLB_CONTRACT', 'street-mast.glb has no node lamp_socket.');
    }
    socket.add(luminaire);
    const fromGlb = (root: THREE.Object3D, near: number) => {
      const parts = mergeByMaterial(root);
      trackParts(parts, registry);
      return parts.map((p) => {
        if (p.materialName === 'luminaire_emitter') {
          this.#lampHeads.push(p.material as THREE.MeshStandardMaterial);
        }
        return { geometry: p.geometry, material: lit(p.material), maxDistanceM: near };
      });
    };
    field('streetlight', fromGlb(mast, 700));
    field('vending_machine', fromGlb(vending, 220));
    field('waste_basket', fromGlb(bins, 160));
    for (const [name, parts] of Object.entries(buildStreetKit(registry))) {
      field(
        name,
        parts.map((p) => ({
          geometry: p.geometry,
          material: lit(p.material),
          maxDistanceM: 260,
          castShadow: true,
        })),
      );
    }
    const leaf = registry.trackMaterial(
      new THREE.MeshStandardMaterial({
        name: 'senk-leaf',
        vertexColors: true,
        roughness: 0.72,
        side: THREE.DoubleSide,
      }),
    );
    const bark = registry.trackMaterial(
      new THREE.MeshStandardMaterial({ name: 'senk-bark', color: 0x4a3c30, roughness: 0.92 }),
    );
    lit(leaf);
    lit(bark);
    const near = registry.trackGeometry(treeCrownGeometry(2600, 0.3));
    const far = registry.trackGeometry(treeCrownGeometry(420, 0.72));
    const trunk = registry.trackGeometry(treeTrunkGeometry());
    this.#ownGeometries.push(near, far, trunk);
    field('tree', [
      { geometry: near, material: leaf, maxDistanceM: 130, castShadow: true },
      { geometry: far, material: leaf, minDistanceM: 130, maxDistanceM: 2600 },
      { geometry: trunk, material: bark, maxDistanceM: 500, castShadow: true },
    ]);
  }

  readonly #lampHeads: THREE.MeshStandardMaterial[] = [];

  /** Tile-local axes are (east, north, up); this maps them to the scene without touching vertices. */
  #newTile(key: string, tx: number, ty: number): ResidentTile {
    const x = tx * TILE_M - this.#origin.easting;
    const south = -(ty * TILE_M - this.#origin.northing);
    const group = new THREE.Group();
    group.name = `senk-tile-${key}`;
    group.rotation.x = -Math.PI / 2;
    group.position.set(x, 0, south);
    group.updateMatrixWorld(true);
    this.group.add(group);
    const tile: ResidentTile = {
      key,
      group,
      minX: x,
      minZ: south - TILE_M,
      southZ: south,
      owned: [],
      litMaterials: [],
      geometries: [],
      textures: [],
      building: null,
      buildings: 0,
      opensAt: null,
      terrain: null,
      terrainMaterial: null,
      ortho: null,
      gi: null,
      giUniforms: createSwitchableGi(this.#o.emptyGi.uniforms),
      hasMesh: false,
      lamps: [],
    };
    this.#tiles.set(key, tile);
    return tile;
  }

  accept(event: TileReadyEvent): void {
    if (this.#disposed) {
      return;
    }
    const { payload } = event;
    const tile = this.#tiles.get(event.key) ?? this.#newTile(event.key, payload.tx, payload.ty);
    if (payload.gi && !tile.gi) {
      tile.gi = new VolumetricGiProbeVolume(
        {
          ...payload.gi,
          epsg: this.#o.config.epsgZone,
          tile: { tx: payload.tx, ty: payload.ty },
          packScope: false,
          meta: { cityId: this.#o.config.cityId, attributionIds: [] },
        },
        { packOriginJprcs: this.#origin, registry: this.#o.registry },
      );
      tile.giUniforms.use(tile.gi.uniforms);
    }
    // The manager may drop and refetch single parts; what is already drawn stays as it is.
    if (payload.terrain && !tile.terrain) {
      this.#addTerrain(tile, payload.terrain);
    }
    if (payload.mesh && !tile.hasMesh) {
      tile.hasMesh = true;
      this.#addMesh(tile, payload.mesh);
    }
    if (payload.ortho) {
      void this.#addOrtho(tile, payload.ortho.jpeg);
    }
    this.#o.onTile?.({ key: event.key, ok: true });
  }

  #lit<T extends THREE.Material>(tile: ResidentTile, material: T, skyMirror = false): T {
    applyWorldLighting(material, this.#o.lighting, tile.giUniforms.uniforms, { skyMirror });
    tile.litMaterials.push(this.#o.registry.trackMaterial(material));
    return material;
  }

  #mesh(
    tile: ResidentTile,
    geometry: THREE.BufferGeometry,
    material: THREE.Material,
    castShadow: boolean,
  ): THREE.Mesh {
    this.#o.registry.trackGeometry(geometry);
    tile.geometries.push(geometry);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    tile.group.add(mesh);
    tile.owned.push(mesh);
    return mesh;
  }

  /**
   * The survey grid is 5 m wide and may pass through a track bed; this lowers what lies in the
   * corridor under the ballast and slopes it back up beside it.
   */
  #cutToRail(tile: ResidentTile, positions: Float32Array): Float32Array {
    const out = Float32Array.from(positions);
    for (let i = 0; i < out.length; i += 3) {
      const hit = this.#o.envelope.at(
        tile.minX + (out[i] as number),
        tile.southZ - (out[i + 1] as number),
      );
      if (hit) {
        const top = hit.railY - BED_DEPTH_M + Math.max(0, hit.distanceM - 3.6) * 0.7;
        out[i + 2] = Math.min(out[i + 2] as number, top);
      }
    }
    return out;
  }

  #addTerrain(tile: ResidentTile, terrain: NonNullable<TilePayload['terrain']>): void {
    tile.terrain = terrain;
    const g = new THREE.BufferGeometry();
    g.setAttribute(
      'position',
      new THREE.BufferAttribute(this.#cutToRail(tile, terrain.positions), 3),
    );
    const uv = new Float32Array((terrain.positions.length / 3) * 2);
    for (let i = 0; i < uv.length / 2; i += 1) {
      uv[i * 2] = terrain.positions[i * 3] as number;
      // Ortho rows run north to south and the image is uploaded unflipped.
      uv[i * 2 + 1] = TILE_M - (terrain.positions[i * 3 + 1] as number);
    }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setIndex(new THREE.BufferAttribute(terrain.indices, 1));
    g.computeVertexNormals();
    const grit = this.#o.library.groundSets.gravel_ballast;
    const bare = new THREE.MeshStandardMaterial({
      name: 'senk-terrain',
      color: 0x6f6d68,
      normalMap: grit.normalMap,
      roughness: 0.96,
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 2,
    });
    applyGroundDetail(bare, grit.diffuseMap, grit.physicalSizeM[0]);
    const material = this.#lit(tile, bare);
    tile.terrainMaterial = material;
    if (tile.ortho) {
      material.map = tile.ortho;
      material.color.setScalar(ORTHO_ALBEDO);
    }
    this.#mesh(tile, g, material, false);
    this.#rebuildGround();
  }

  #rebuildGround(): void {
    const grids = [...this.#tiles.values()].flatMap((t) =>
      t.terrain
        ? [
            {
              ...t.terrain,
              epsg: this.#o.config.epsgZone,
              tile: { tx: 0, ty: 0 },
              packScope: false,
              meta: { cityId: this.#o.config.cityId, attributionIds: [] },
            },
          ]
        : [],
    );
    this.#ground = createTerrainGroundSampler(grids, this.#origin);
  }

  get ground(): GroundSampler {
    return this.#ground;
  }

  async #addOrtho(tile: ResidentTile, jpeg: Uint8Array): Promise<void> {
    if (!this.#o.decodeImage) {
      return;
    }
    const bitmap = await this.#o.decodeImage(jpeg);
    if (this.#disposed || this.#tiles.get(tile.key) !== tile || tile.ortho) {
      bitmap.close();
      return;
    }
    const texture = new THREE.Texture(bitmap);
    texture.flipY = false;
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = this.#o.anisotropy;
    texture.generateMipmaps = true;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.needsUpdate = true;
    // Terrain UVs are metres, like every other ground surface.
    texture.repeat.setScalar(1 / TILE_M);
    texture.onUpdate = () => bitmap.close();
    this.#o.registry.trackTexture(texture);
    tile.textures.push(texture);
    tile.ortho = texture;
    if (tile.terrainMaterial) {
      tile.terrainMaterial.map = texture;
      tile.terrainMaterial.color.setScalar(ORTHO_ALBEDO);
      tile.terrainMaterial.needsUpdate = true;
    }
    tile.building?.setRoofOrthoAtlas(texture, [tile.minX, tile.minZ, TILE_M, TILE_M]);
  }

  #drape(
    tile: ResidentTile,
    surface: DrapedPayload | null,
    material: THREE.MeshStandardMaterial,
    order: number,
    skyMirror = false,
  ): THREE.Mesh | null {
    if (!surface || surface.indices.length === 0) {
      return null;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute(
      'position',
      new THREE.BufferAttribute(this.#cutToRail(tile, surface.positions), 3),
    );
    g.setAttribute('uv', new THREE.BufferAttribute(surface.uvs, 2));
    g.setIndex(new THREE.BufferAttribute(surface.indices, 1));
    g.computeVertexNormals();
    // Drape offsets are centimetres: the rasteriser needs help to keep the order at a distance.
    material.polygonOffset = true;
    material.polygonOffsetFactor = -order;
    material.polygonOffsetUnits = -order * 4;
    const mesh = this.#mesh(tile, g, this.#lit(tile, material, skyMirror), false);
    mesh.renderOrder = order;
    return mesh;
  }

  #addMesh(tile: ResidentTile, mesh: NonNullable<TilePayload['mesh']>): void {
    const { registry, library, envelope } = this.#o;
    const ground = this.#groundSet.materials;
    const beds = ground.gravel_ballast.clone();
    beds.color.setRGB(...BALLAST_TINT);
    this.#drape(tile, mesh.railBeds, beds, 1);
    const water = this.#drape(
      tile,
      mesh.water,
      new THREE.MeshStandardMaterial({
        name: 'senk-water',
        color: 0x14241f,
        roughness: 0.07,
        metalness: 0,
      }),
      2,
      true,
    );
    if (water) {
      const count = water.geometry.getAttribute('position').count;
      water.geometry.setAttribute(
        'aFacade',
        new THREE.BufferAttribute(new Float32Array(count).fill(MIRROR_CLASS.water), 1),
      );
      water.layers.enable(MIRROR_LAYER);
    }
    const { night } = this.#o.lighting;
    const road = ground.asphalt_worn.clone();
    applyStreetGlow(road, night);
    this.#drape(tile, mesh.roads, road, 3);
    const paint = ground.asphalt_worn.clone();
    paint.name = 'senk-road-paint';
    paint.map = null;
    paint.color.setRGB(0.62, 0.62, 0.6);
    applyStreetGlow(paint, night);
    this.#drape(tile, mesh.crosswalks, paint, 4);
    const pavers = ground.pavers_tactile.clone();
    pavers.color.setRGB(0.5, 0.6, 0.7);
    applyStreetGlow(pavers, night);
    this.#drape(tile, mesh.sidewalks, pavers, 5);
    this.#drape(tile, mesh.curbs, this.#curb.clone(), 6);

    if (mesh.buildings) {
      const b = mesh.buildings;
      // Whole buildings only: one that stands in the way goes, its records and vertices stay.
      const cleared = envelope.near(tile.minX, tile.minZ, TILE_M)
        ? clearCorridor(b, tile.minX, tile.southZ, envelope)
        : null;
      tile.opensAt = cleared?.fates.includes('over_track') ? cleared.opensAt : null;
      const indices = cleared?.indices ?? b.indices;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(b.positions, 3));
      g.setAttribute('normal', new THREE.BufferAttribute(b.normals, 3, true));
      g.setAttribute('uv', new THREE.BufferAttribute(b.uvs, 2));
      g.setAttribute('aFacade', new THREE.Float32BufferAttribute(Float32Array.from(b.aFacade), 1));
      g.setAttribute('aBldg', new THREE.Float32BufferAttribute(Float32Array.from(b.aBldg), 1));
      g.setIndex(new THREE.BufferAttribute(indices, 1));
      const metadata = buildBuildingMetadataTexture(b.records, registry);
      tile.textures.push(metadata);
      const handle = createCityBuildingMaterial({
        library,
        metadataTexture: metadata,
        roofOrthoAtlas: tile.ortho,
        roofOrthoBoundsM: tile.ortho ? [tile.minX, tile.minZ, TILE_M, TILE_M] : null,
        initialSunAltitudeDeg: this.#sunAltitudeDeg,
        registry,
      });
      handle.setInteriorEmissiveGain(this.#windowGain);
      if (this.#o.sky) {
        handle.bindSky(this.#o.sky.skyGradient, this.#o.sky.skyUniforms.uSunDirection);
      }
      const roofs = rasteriseRoofs(b.positions, indices, tile.minX, tile.southZ, TILE_M);
      this.roofs.set(tile.key, roofs);
      const mask = envelope.tileMask(
        roofs.minX,
        roofs.minZ,
        roofs.sizeM,
        roofs.resolution,
        cleared?.opensAt,
      );
      if (mask) {
        tile.textures.push(registry.trackTexture(mask));
        applyCorridorOpening(handle.material, mask, roofs.minX, roofs.minZ, roofs.sizeM);
      }
      applyStreetGlowOnWalls(handle.material, night);
      this.#lit(tile, handle.material);
      tile.building = handle;
      tile.buildings = b.records.length;
      const buildings = this.#mesh(tile, g, handle.material, true);
      buildings.layers.enable(MIRROR_LAYER);
      matchBuildingInReflections(
        buildings,
        mask ? { mask, minX: roofs.minX, minZ: roofs.minZ, sizeM: roofs.sizeM } : null,
      );
    }
    if (mesh.instances) {
      this.#addInstances(tile, mesh.instances);
    }
  }

  #addInstances(
    tile: ResidentTile,
    data: NonNullable<NonNullable<TilePayload['mesh']>['instances']>,
  ): void {
    const byField = new Map<string, THREE.Matrix4[]>();
    for (let i = 0; i < data.kind.length; i += 1) {
      const x = tile.minX + (data.positions[i * 3] as number);
      const z = tile.southZ - (data.positions[i * 3 + 1] as number);
      const y = data.positions[i * 3 + 2] as number;
      const yaw = data.yawRad[i] as number;
      if (this.#o.envelope.contains(x, z, -1)) {
        continue;
      }
      const kind = data.kind[i];
      const name =
        kind === KIND_LIGHT
          ? 'streetlight'
          : kind === KIND_TREE
            ? 'tree'
            : this.#fieldFor(this.#variantNames[data.variant[i] as number]);
      if (!name || !this.#fields[name]) {
        continue;
      }
      // Pack yaw turns from grid east; the GLB models face +Z, which is grid south at yaw 0.
      const m = toMatrix(x, y, z, yaw + Math.PI / 2, data.scale[i] as number);
      const list = byField.get(name);
      if (list) {
        list.push(m);
      } else {
        byField.set(name, [m]);
      }
      if (kind === KIND_LIGHT) {
        const reach = 1.75;
        tile.lamps.push({
          positionScene: [x + Math.cos(yaw) * reach, y + 0.1, z - Math.sin(yaw) * reach],
          radiusM: LAMP_RADIUS_M,
          colorLinear: [1, 0.78, 0.52],
          intensity: 0.95,
          layer: 'ground',
        });
      }
    }
    for (const [name, matrices] of byField) {
      this.#fields[name]?.set(tile.key, matrices);
    }
    this.#lampRevision += 1;
  }

  #fieldFor(variant: string | undefined): string | null {
    switch (variant) {
      case undefined:
      case 'telephone':
      case 'fire_hydrant':
      case 'notice_board':
      case 'advertising_sign':
        return null;
      case 'road_sign':
        return 'pole';
      default:
        return variant;
    }
  }

  release(key: string, parts: readonly TilePart[]): void {
    const tile = this.#tiles.get(key);
    if (!tile) {
      return;
    }
    // Parts share one group and one probe volume; anything less than the whole tile is kept until
    // the tile itself goes, which costs memory but never leaves a hole.
    if (this.manager.residentParts(key).length > 0 && !parts.includes('terrain')) {
      return;
    }
    this.#dropTile(tile);
    this.#rebuildGround();
  }

  #dropTile(tile: ResidentTile): void {
    const { registry } = this.#o;
    this.#tiles.delete(tile.key);
    tile.group.removeFromParent();
    tile.building?.dispose();
    for (const m of tile.litMaterials) {
      registry.untrackAndDisposeMaterial(m);
    }
    for (const g of tile.geometries) {
      registry.untrackAndDisposeGeometry(g);
    }
    for (const t of tile.textures) {
      registry.untrackAndDisposeTexture(t);
    }
    tile.gi?.dispose();
    this.roofs.delete(tile.key);
    for (const f of Object.values(this.#fields)) {
      f.delete(tile.key);
    }
    this.#lampRevision += 1;
  }

  /** Changes whenever the lamp list does, so the light map is refilled only when needed. */
  get lampRevision(): number {
    return this.#lampRevision;
  }

  *lamps(): IterableIterator<DualLayerLampSource> {
    for (const t of this.#tiles.values()) {
      yield* t.lamps;
    }
  }

  giAt(x: number, z: number): VolumetricGiProbeVolume | null {
    for (const t of this.#tiles.values()) {
      if (x >= t.minX && x < t.minX + TILE_M && z >= t.minZ && z < t.southZ) {
        return t.gi;
      }
    }
    return null;
  }

  setSky(sunAltitudeDeg: number, hour: number): void {
    const windows = windowAltitudeDeg(sunAltitudeDeg, hour);
    this.#sunAltitudeDeg = windows;
    // Rooms lit at dusk still have daylight outside to stand up to.
    this.#windowGain = 1 + 1.6 * Math.max(0, 1 - Math.abs(sunAltitudeDeg - 4) / 7);
    for (const t of this.#tiles.values()) {
      t.building?.setSunAltitudeDeg(windows);
      t.building?.setInteriorEmissiveGain(this.#windowGain);
    }
    const lit = sunAltitudeDeg < 2;
    for (const m of this.#lampHeads) {
      m.emissive.setRGB(1, 0.8, 0.56);
      m.emissiveIntensity = lit ? 7 : 0;
    }
  }

  update(eye: THREE.Vector3): void {
    this.manager.update({
      eye: [this.#origin.easting + eye.x, this.#origin.northing - eye.z, eye.y],
    });
    for (const f of Object.values(this.#fields)) {
      f.update(eye);
    }
  }

  stats(): { tilesResident: number; tilesTotal: number; buildings: number; giVolumes: number } {
    let buildings = 0;
    let giVolumes = 0;
    for (const t of this.#tiles.values()) {
      buildings += t.buildings;
      giVolumes += t.gi ? 1 : 0;
    }
    return {
      tilesResident: this.#tiles.size,
      tilesTotal: this.manager.manifest.tiles.length,
      buildings,
      giVolumes,
    };
  }

  dispose(): void {
    if (this.#disposed) {
      return;
    }
    this.#disposed = true;
    this.manager.dispose();
    for (const t of [...this.#tiles.values()]) {
      this.#dropTile(t);
    }
    for (const f of Object.values(this.#fields)) {
      f.dispose();
    }
    this.#groundSet.dispose();
    this.#skirt.dispose();
    this.group.removeFromParent();
  }
}
