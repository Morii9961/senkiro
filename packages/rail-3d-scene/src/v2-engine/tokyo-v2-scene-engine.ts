/// <reference path="../postfx/n8ao.d.ts" />
import {
  AtosDisplayController,
  type AtosPlatformState,
  createDemoAtosPlatformState,
} from '@senkiro/rail-3d-assets/materials-v2';
import { TOKYO_CORRIDOR_FRAME } from '@senkiro/rail-3d-core';
import {
  type CleanedCorridor,
  createMultiTrainSchedule,
  createSimClock,
  createTokyoV2SandboxServices,
  formatSimTime,
  HERO_PLATFORMS,
  type MultiTrainSchedule,
  SHIBUYA_YAMANOTE_INNER_PLATFORM,
  SHINJUKU_TRACK_14_PLATFORM,
  type SimClock,
  type StationLiveBoardSnapshot,
  seekSimClock,
  setSimPaused,
  setSimRate,
  simTimeAt,
  TOKYO_HUB_FLY_TO_ANCHORS,
  TOKYO_HUB_IDS,
  type TokyoHubId,
} from '@senkiro/rail-3d-core/v2';
import * as THREE from 'three';

import {
  bindFreeCameraControls,
  createDioramaShots,
  type DioramaShot,
  type DioramaShotId,
  type FreeCameraBinding,
  FreeCameraRig,
} from '../camera/free-camera-rig.ts';
import {
  FootprintNightGlowLayer,
  type FootprintRideInput,
  type FootprintUpdateResult,
} from '../footprint/footprint-night-glow-layer.ts';
import {
  createUnsupportedCapabilities,
  detectWebGL2Capabilities,
  type WebGL2ContextProbe,
} from '../gpu/capabilities.ts';
import { attachContextLossHandlers, GpuResourceRegistry } from '../gpu/lifecycle.ts';
import { QUALITY_PROFILES } from '../lighting/presets-and-exposure.ts';
import { configureLinearWebGLRenderer } from '../lighting/sky-ibl-shadow.ts';
import { TokyoPlateauCityLayer } from '../plateau/tokyo-plateau-city-layer.ts';
import {
  PhysicalSkyAndHdriRig,
  type PhysicalSkyUpdateResult,
} from '../postfx/physical-sky-hdri-rig.ts';
import { type PostFxRendererLike, V2PostFxPipeline } from '../postfx/v2-postfx-pipeline.ts';
import { MultiTrainSceneDriver } from '../sim/multi-train-scene-driver.ts';
import { StationBoardBroadcaster } from '../sim/station-board-broadcaster.ts';
import { pickAndFollowTrain } from '../sim/train-picker.ts';
import { lonLatToGsiTileXY } from '../terrain/gsi-dem-codec.ts';
import { GsiTokyoTerrainLayer } from '../terrain/gsi-tokyo-terrain-layer.ts';
import type {
  GpuResourceCounts,
  QualityTier,
  SceneEngineEvent,
  SceneEngineEventListener,
  WebGL2Capabilities,
} from '../types.ts';
import {
  clampSolarMinutesJst,
  DEFAULT_V2_SOLAR_DATE_ISO,
  solarMinutesJstToIso,
  V2_PRESET_SOLAR_MINUTES_JST,
} from './solar-time.ts';
import type {
  HeroDioramaAssetState,
  HeroDioramaLoader,
  MountedHeroDiorama,
  MountedSharedFixtures,
  SharedFixtureProvider,
  TokyoV2DioramaId,
  TokyoV2NetworkStatus,
  TokyoV2SceneEngineController,
  TokyoV2SceneEngineOptions,
  TokyoV2SceneMode,
  TokyoV2SceneSnapshot,
} from './types.ts';

const ZENITH_URBAN_FILL_VEC = new THREE.Vector3(-0.42, 0.743, 0.521).normalize();

const TWILIGHT_SKY_VERTEX_SHADER = /* glsl */ `
varying vec3 vWorldDir;
void main() {
  vWorldDir = normalize(position);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const TWILIGHT_SKY_FRAGMENT_SHADER = /* glsl */ `
uniform vec3 uTopColor;
uniform vec3 uHorizonColor;
uniform vec3 uWestGlowColor;
uniform vec3 uSunDir;
uniform float uOpacity;
varying vec3 vWorldDir;

void main() {
  if (uOpacity <= 0.002) {
    discard;
  }
  vec3 dir = normalize(vWorldDir);
  float h = clamp(dir.y, 0.0, 1.0);
  vec3 col = mix(uHorizonColor, uTopColor, pow(h, 0.52));
  vec3 sunFlat = normalize(vec3(uSunDir.x, 0.08, uSunDir.z));
  float westAlign = pow(max(dot(normalize(vec3(dir.x, max(0.0, dir.y), dir.z)), sunFlat), 0.0), 4.0);
  float horizonBand = exp(-pow(h * 4.5, 2.0));
  col = mix(col, uWestGlowColor, westAlign * horizonBand * 0.58);
  gl_FragColor = vec4(col, uOpacity);
}
`;

const CORRIDOR_COLORS: Readonly<Record<string, number>> = Object.freeze({
  'sk:line:kanto:jr-east-yamanote': 0x9acd32,
  'sk:line:kanto:jr-east-chuo': 0xf15a22,
  'sk:line:kanto:jr-central-tokaido-shinkansen': 0x1f4ea3,
});

function hubLocalPosition(hub: TokyoHubId): {
  readonly x: number;
  readonly y: number;
  readonly z: number;
} {
  const anchor = TOKYO_HUB_FLY_TO_ANCHORS[hub];
  return {
    x: anchor.epsg6677.eastM - TOKYO_CORRIDOR_FRAME.origin.eastM,
    y: 0,
    z: TOKYO_CORRIDOR_FRAME.origin.northM - anchor.epsg6677.northM,
  };
}

/** Lift of the sandbox corridor guide ribbon above the DEM terrain surface (metres). */
export const CORRIDOR_GUIDE_LIFT_M = 0.9;
/** Lit footprint glow sits above the opaque guide ribbon so it is never depth-occluded. */
export const FOOTPRINT_GLOW_LIFT_M = 2.2;
/** Upper bound on the display-only corner rounding cut at each polyline vertex (metres). */
export const CORRIDOR_GUIDE_MAX_CORNER_CUT_M = 45;

/**
 * Display-only gentle corner rounding of a corridor polyline (quadratic Bézier per vertex, cut
 * capped at {@link CORRIDOR_GUIDE_MAX_CORNER_CUT_M} and a quarter of each adjacent segment). The
 * straight chords themselves — including the disclosed Yamanote straight-chord sections — stay
 * straight; only their kinks are softened, and the simulation polyline is untouched.
 */
export function smoothCorridorGuidePoints(
  points: readonly { readonly x: number; readonly y: number; readonly z: number }[],
  maxCutM = CORRIDOR_GUIDE_MAX_CORNER_CUT_M,
  subdivisions = 4,
): { x: number; y: number; z: number }[] {
  if (points.length < 3) {
    return points.map((p) => ({ x: p.x, y: p.y, z: p.z }));
  }
  const first = points[0];
  const last = points[points.length - 1];
  if (!first || !last) {
    return [];
  }
  const out: { x: number; y: number; z: number }[] = [{ x: first.x, y: first.y, z: first.z }];
  for (let i = 1; i < points.length - 1; i += 1) {
    const a = points[i - 1];
    const p = points[i];
    const b = points[i + 1];
    if (!a || !p || !b) {
      continue;
    }
    const inLen = Math.hypot(p.x - a.x, p.z - a.z);
    const outLen = Math.hypot(b.x - p.x, b.z - p.z);
    const cut = Math.min(maxCutM, inLen * 0.25, outLen * 0.25);
    if (cut < 0.5 || inLen < 1e-6 || outLen < 1e-6) {
      out.push({ x: p.x, y: p.y, z: p.z });
      continue;
    }
    const tIn = cut / inLen;
    const tOut = cut / outLen;
    const s0 = {
      x: p.x + (a.x - p.x) * tIn,
      y: p.y + (a.y - p.y) * tIn,
      z: p.z + (a.z - p.z) * tIn,
    };
    const s1 = {
      x: p.x + (b.x - p.x) * tOut,
      y: p.y + (b.y - p.y) * tOut,
      z: p.z + (b.z - p.z) * tOut,
    };
    for (let k = 0; k <= subdivisions; k += 1) {
      const t = k / subdivisions;
      const u = 1 - t;
      out.push({
        x: u * u * s0.x + 2 * u * t * p.x + t * t * s1.x,
        y: u * u * s0.y + 2 * u * t * p.y + t * t * s1.y,
        z: u * u * s0.z + 2 * u * t * p.z + t * t * s1.z,
      });
    }
  }
  out.push({ x: last.x, y: last.y, z: last.z });
  return out;
}

function buildCorridorTrackGuideMesh(
  corridor: CleanedCorridor,
  registry: GpuResourceRegistry,
): THREE.Mesh {
  const pts = smoothCorridorGuidePoints(corridor.points);
  // Wide enough to stay at least ~1 px at sandbox range instead of aliasing into dashes.
  const halfWidth = corridor.lineId.includes('shinkansen') ? 5.5 : 4.5;
  const vertexCount = pts.length * 2;
  const positions = new Float32Array(vertexCount * 3);
  const indices: number[] = [];

  for (let i = 0; i < pts.length; i += 1) {
    const curr = pts[i];
    const prev = pts[Math.max(0, i - 1)];
    const next = pts[Math.min(pts.length - 1, i + 1)];
    if (!curr || !prev || !next) {
      continue;
    }
    const dx = next.x - prev.x;
    const dz = next.z - prev.z;
    const len = Math.hypot(dx, dz) || 1;
    const nx = -dz / len;
    const nz = dx / len;
    // Lifted clear of the DEM surface: at sandbox range a 0.22 m lift is inside depth-buffer error
    // and the unlit guide z-fought the terrain into a flickering dashed line (W3-S3 Shot 10).
    const y = curr.y + CORRIDOR_GUIDE_LIFT_M;

    const leftIdx = i * 2;
    const rightIdx = leftIdx + 1;
    positions[leftIdx * 3] = curr.x - nx * halfWidth;
    positions[leftIdx * 3 + 1] = y;
    positions[leftIdx * 3 + 2] = curr.z - nz * halfWidth;

    positions[rightIdx * 3] = curr.x + nx * halfWidth;
    positions[rightIdx * 3 + 1] = y;
    positions[rightIdx * 3 + 2] = curr.z + nz * halfWidth;

    if (i > 0) {
      const a = (i - 1) * 2;
      indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }

  const geometry = registry.trackGeometry(new THREE.BufferGeometry());
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();

  const colorHex = CORRIDOR_COLORS[corridor.lineId] ?? 0x7b8591;
  const material = registry.trackMaterial(
    new THREE.MeshStandardMaterial({
      name: `v2_corridor_guide_${corridor.corridorId}`,
      color: colorHex,
      roughness: 0.72,
      metalness: 0.15,
      side: THREE.DoubleSide,
    }),
  );

  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = `v2_corridor_ribbon:${corridor.corridorId}`;
  mesh.receiveShadow = true;
  mesh.renderOrder = 1;
  return mesh;
}

function buildHubMarkerGroup(registry: GpuResourceRegistry): THREE.Group {
  const group = new THREE.Group();
  group.name = 'v2_tokyo_hub_beacons';

  const baseGeo = registry.trackGeometry(new THREE.CylinderGeometry(8, 12, 1.8, 6));
  const pinGeo = registry.trackGeometry(new THREE.BoxGeometry(2.4, 24, 2.4));
  const baseMat = registry.trackMaterial(
    new THREE.MeshStandardMaterial({
      name: 'v2_hub_plinth_mat',
      color: 0x2a313b,
      roughness: 0.65,
      metalness: 0.25,
    }),
  );
  const pinMat = registry.trackMaterial(
    new THREE.MeshStandardMaterial({
      name: 'v2_hub_beacon_mat',
      color: 0xb23a26,
      emissive: new THREE.Color(0x5a1d12),
      emissiveIntensity: 0.55,
      roughness: 0.45,
      metalness: 0.2,
    }),
  );

  for (const hubId of TOKYO_HUB_IDS) {
    const pos = hubLocalPosition(hubId);
    const hubGroup = new THREE.Group();
    hubGroup.name = `v2_hub_marker:${hubId}`;
    hubGroup.position.set(pos.x, pos.y, pos.z);

    const plinth = new THREE.Mesh(baseGeo, baseMat);
    plinth.position.y = 0.9;
    hubGroup.add(plinth);

    const beacon = new THREE.Mesh(pinGeo, pinMat);
    beacon.position.y = 13.8;
    hubGroup.add(beacon);

    group.add(hubGroup);
  }
  return group;
}

/** Map a sandbox `StationLiveBoardSnapshot` onto the W1-S2 ATOS LED controller state. */
export function boardSnapshotToAtosState(snapshot: StationLiveBoardSnapshot): AtosPlatformState {
  const trainPhase: AtosPlatformState['trainPhase'] =
    snapshot.boardPhase === 'stopped'
      ? 'dwelling'
      : snapshot.boardPhase === 'departing'
        ? 'departed'
        : snapshot.boardPhase === 'approaching'
          ? 'approaching'
          : 'idle';

  const departures: AtosPlatformState['departures'] = [snapshot.next, snapshot.following]
    .filter((entry): entry is NonNullable<typeof entry> => entry !== null)
    .map((entry) => {
      const etaClockS = snapshot.simTimeS + entry.etaS;
      const depHhMm = formatSimTime(etaClockS).slice(0, 5);
      const isOuter = snapshot.serviceId.includes('outer');
      return {
        serviceJa: '各駅停車',
        serviceEn: 'Local',
        departureTimeText: depHhMm,
        destinationJa: isOuter ? '池袋・上野方面' : '渋谷・品川方面',
        destinationEn: isOuter ? 'For Ikebukuro / Ueno' : 'For Shibuya / Shinagawa',
        carsTextJa: `${entry.carCount}両`,
        carsTextEn: `${entry.carCount} cars`,
        serviceColorHex: '#80C241',
      };
    });

  return createDemoAtosPlatformState({
    mode: 'demo_schedule',
    stationCode: snapshot.stationId.includes('shibuya') ? 'JY20' : 'JY17',
    trackNumber: snapshot.trackNumber ? Number.parseInt(snapshot.trackNumber, 10) || 14 : 14,
    lineNameJa: snapshot.labelJa,
    lineNameEn: snapshot.serviceId.includes('outer')
      ? 'Yamanote Line (Outer)'
      : 'Yamanote Line (Inner)',
    trainPhase,
    approachDistanceM: snapshot.next ? snapshot.next.distanceM : null,
    departures: departures.length > 0 ? departures : createDemoAtosPlatformState().departures,
  });
}

function defaultHeroLabel(
  dioramaId: TokyoV2DioramaId,
  state: HeroDioramaAssetState,
  mountedLabel?: string | null,
): string {
  if (state === 'mounted' && mountedLabel) {
    return mountedLabel;
  }
  const hubJa = dioramaId === 'shinjuku' ? '新宿' : '渋谷';
  if (state === 'loading') {
    return `${hubJa} · PLATEAU 2025 底座（精模加载中）`;
  }
  if (state === 'degraded') {
    return `${hubJa} · PLATEAU 2025 实景底座（精模加载降级）`;
  }
  return `${hubJa} · PLATEAU 2025 实景底座 + 既有机位（精模待 Wave 2 接入）`;
}

function sumCounts(...items: readonly GpuResourceCounts[]): GpuResourceCounts {
  let geometries = 0;
  let materials = 0;
  let textures = 0;
  let renderTargets = 0;
  let timerQueries = 0;
  let domListeners = 0;
  let inFlightJobs = 0;
  for (const c of items) {
    geometries += c.geometries;
    materials += c.materials;
    textures += c.textures;
    renderTargets += c.renderTargets;
    timerQueries += c.timerQueries;
    domListeners += c.domListeners;
    inFlightJobs += c.inFlightJobs;
  }
  return {
    geometries,
    materials,
    textures,
    renderTargets,
    timerQueries,
    domListeners,
    inFlightJobs,
  };
}

/**
 * SENKIRO 3D v2 Master Tokyo Scene Assembly Engine (`P3.5-3D-V2-W3-S1`).
 *
 * Composes Wave 1 subsystems (`TokyoPlateauCityLayer`, `GsiTokyoTerrainLayer`, `V2PostFxPipeline`,
 * `PhysicalSkyAndHdriRig`, `AtosDisplayController`, `FreeCameraRig`, `MultiTrainSceneDriver`,
 * `StationBoardBroadcaster`, `FootprintNightGlowLayer`) into a single deterministic dual-mode
 * (`sandbox` <-> `diorama`) engine with pluggable Wave 2 hero/fixture slots and zero-leak disposal.
 */
export function createTokyoV2SceneEngine(
  options: TokyoV2SceneEngineOptions,
): TokyoV2SceneEngineController {
  const registry = new GpuResourceRegistry();
  const scene = new THREE.Scene();
  scene.name = 'senkiro_tokyo_v2_master_scene';

  const corridorsList: CleanedCorridor[] = [
    options.corridors.yamanote,
    options.corridors.chuoRapid,
    ...(options.corridors.shinkansenVista ? [options.corridors.shinkansenVista] : []),
  ];
  const schedule: MultiTrainSchedule =
    options.schedule ?? createMultiTrainSchedule(createTokyoV2SandboxServices(options.corridors));
  const platforms = options.platforms ?? HERO_PLATFORMS;

  let width = Math.max(1, Math.floor(options.width ?? 1280));
  let height = Math.max(1, Math.floor(options.height ?? 720));
  let dpr = Math.max(1, Math.min(2, options.dpr ?? 1));
  let qualityTier: QualityTier = options.initialQualityTier ?? 'default';
  let mode: TokyoV2SceneMode = options.initialMode ?? 'sandbox';
  let activeDiorama: TokyoV2DioramaId = options.initialDiorama ?? 'shinjuku';
  let activeHub: TokyoHubId | null = options.initialHub ?? 'shinjuku';
  const solarDateIso = options.solarDateIso ?? DEFAULT_V2_SOLAR_DATE_ISO;
  let solarMinutesJst =
    options.initialSolarMinutesJst !== undefined
      ? clampSolarMinutesJst(options.initialSolarMinutesJst)
      : V2_PRESET_SOLAR_MINUTES_JST[options.initialLightingPreset ?? 'noon'];
  const headless = options.headless ?? false;
  const enableLiveNetworkStreaming = options.enableLiveNetworkStreaming ?? !headless;

  let mounted = false;
  let disposed = false;
  let degradedNoWebGL2 = false;
  let contextLost = false;
  let networkStatus: TokyoV2NetworkStatus = enableLiveNetworkStreaming
    ? 'online'
    : 'offline_fixture';

  let capabilities: WebGL2Capabilities = createUnsupportedCapabilities();
  let renderer: THREE.WebGLRenderer | null = null;
  let postFx: V2PostFxPipeline | null = null;
  let cameraBinding: FreeCameraBinding | null = null;
  let detachContextLoss: (() => void) | null = null;

  const listeners = new Set<SceneEngineEventListener>();
  const emit = (event: SceneEngineEvent): void => {
    for (const listener of listeners) {
      listener(event);
    }
  };

  // --- Camera ---
  const camera = new THREE.PerspectiveCamera(50, width / height, 1, 80_000);
  camera.name = 'senkiro_v2_main_camera';

  // --- S1: PLATEAU 2025 7-ward City + GSI 5m/10m DEM Terrain ---
  const terrainLayer = new GsiTokyoTerrainLayer({
    registry,
    qualityTier,
    initialLightingPreset: options.initialLightingPreset ?? 'noon',
    ...options.terrainOptions,
  });
  scene.add(terrainLayer.root);

  const plateauLayer = new TokyoPlateauCityLayer({
    registry,
    qualityTier,
    initialLightingPreset: options.initialLightingPreset ?? 'noon',
    lazyInitializeRenderers: !enableLiveNetworkStreaming,
    ...options.plateauOptions,
  });
  plateauLayer.setViewMode(mode === 'sandbox' ? 'sandbox' : 'diorama');
  terrainLayer.root.visible = mode !== 'sandbox';
  // Keep hero cutouts OFF until a real Wave 2 hero diorama mesh actually mounts.
  plateauLayer.enableHeroCutout('shinjuku', false);
  plateauLayer.enableHeroCutout('shibuya', false);
  scene.add(plateauLayer.root);

  // --- Schematic ground reference plane + cleaned corridors + 8-hub beacons ---
  const schematicBaseGroup = new THREE.Group();
  schematicBaseGroup.name = 'v2_tokyo_schematic_base';

  const groundGeo = registry.trackGeometry(new THREE.PlaneGeometry(42_000, 42_000, 1, 1));
  groundGeo.rotateX(-Math.PI / 2);
  const groundMat = registry.trackMaterial(
    new THREE.MeshStandardMaterial({
      name: 'v2_tokyo_ground_plane',
      color: 0x3b4048,
      roughness: 0.94,
      metalness: 0.02,
      // Pushed back in depth so the guide ribbons and lit footprint glow never z-fight the base
      // at sandbox range (W3-S3 Shot 10 dashed flicker); their own relative order stays geometric.
      polygonOffset: true,
      polygonOffsetFactor: 4,
      polygonOffsetUnits: 12,
    }),
  );
  const groundMesh = new THREE.Mesh(groundGeo, groundMat);
  groundMesh.position.y = -0.35;
  groundMesh.receiveShadow = true;
  groundMesh.name = 'v2_tokyo_ground_mesh';
  schematicBaseGroup.add(groundMesh);

  // Sandbox LOD1 city keeps an 18 m clearance around every corridor centreline so station
  // complexes over the tracks never bury the rail ribbons and the running fleet.
  plateauLayer.setSandboxRailCorridors(corridorsList.map((corridor) => corridor.points));
  for (const corridor of corridorsList) {
    schematicBaseGroup.add(buildCorridorTrackGuideMesh(corridor, registry));
  }
  schematicBaseGroup.add(buildHubMarkerGroup(registry));
  scene.add(schematicBaseGroup);

  // --- S2: Physical Atmospheric Sky + HDRI PMREM + Directional/Hemisphere Lights + Fog ---
  const skyRig = new PhysicalSkyAndHdriRig(scene, registry, {
    qualityTier,
    ...options.skyOptions,
  });

  // Smooth cobalt blue-hour & midnight sky dome (THREE.Sky turns black once sun dips below horizon).
  // Radius 4500 m sits strictly inside diorama_free camera.far (6000 m) while staying beyond all hero meshes.
  const twilightSkyGeo = registry.trackGeometry(new THREE.SphereGeometry(4_500, 24, 16));
  const twilightSkyMat = registry.trackMaterial(
    new THREE.ShaderMaterial({
      name: 'mat_v2_twilight_sky_dome',
      vertexShader: TWILIGHT_SKY_VERTEX_SHADER,
      fragmentShader: TWILIGHT_SKY_FRAGMENT_SHADER,
      side: THREE.BackSide,
      transparent: true,
      depthTest: true,
      depthWrite: false,
      fog: false,
      uniforms: {
        uTopColor: { value: new THREE.Color(0x0b1e4a) },
        uHorizonColor: { value: new THREE.Color(0x4b587a) },
        uWestGlowColor: { value: new THREE.Color(0xa8624a) },
        uSunDir: { value: new THREE.Vector3(-1, 0, 0) },
        uOpacity: { value: 0 },
      },
    }),
  );
  const twilightSkyMesh = new THREE.Mesh(twilightSkyGeo, twilightSkyMat);
  twilightSkyMesh.name = 'senkiro_v2_twilight_sky_dome';
  twilightSkyMesh.frustumCulled = false;
  twilightSkyMesh.renderOrder = -115;
  scene.add(twilightSkyMesh);

  const sunLight = new THREE.DirectionalLight(0xfff6ea, 2.8);
  sunLight.name = 'senkiro_v2_sun_light';
  sunLight.castShadow = QUALITY_PROFILES[qualityTier].shadowEnabled;
  sunLight.shadow.mapSize.set(
    QUALITY_PROFILES[qualityTier].shadowMapSize,
    QUALITY_PROFILES[qualityTier].shadowMapSize,
  );
  sunLight.shadow.camera.near = 10;
  sunLight.shadow.camera.far = 2500;
  sunLight.shadow.camera.left = -450;
  sunLight.shadow.camera.right = 450;
  sunLight.shadow.camera.top = 450;
  sunLight.shadow.camera.bottom = -450;
  sunLight.shadow.bias = -0.0004;
  sunLight.shadow.normalBias = 0.04;
  scene.add(sunLight);
  scene.add(sunLight.target);

  const hemiLight = new THREE.HemisphereLight(0x8fc0f5, 0x5a5650, 0.68);
  hemiLight.name = 'senkiro_v2_hemi_light';
  scene.add(hemiLight);

  const fog = new THREE.FogExp2(0xcddceb, 0.00014);
  scene.fog = fog;

  // --- S2 x S3 Bridge: Shinjuku Track 14 ATOS LED board driven by StationBoardBroadcaster ---
  const atosController = new AtosDisplayController({
    specId: '24dot-fullcolor',
    initialState: createDemoAtosPlatformState(),
  });
  registry.trackTexture(atosController.texture);
  registry.trackMaterial(atosController.material);
  const atosGeo = registry.trackGeometry(new THREE.PlaneGeometry(3.2, 0.56));
  const atosMesh = new THREE.Mesh(atosGeo, atosController.material);
  atosMesh.name = 'v2_shinjuku_track14_atos_board';
  const shinjukuPos = hubLocalPosition('shinjuku');
  atosMesh.position.set(shinjukuPos.x + 1.5, 4.6, shinjukuPos.z - 12);
  scene.add(atosMesh);

  // --- S3: FreeCameraRig (with real GSI DEM anti-penetration) ---
  const shinjukuShots = createDioramaShots(hubLocalPosition('shinjuku'), 175, 1.6);
  const shibuyaShots = createDioramaShots(hubLocalPosition('shibuya'), 162, 1.6);
  const dioramaShotsById: Record<TokyoV2DioramaId, Record<DioramaShotId, DioramaShot>> = {
    shinjuku: shinjukuShots,
    shibuya: shibuyaShots,
  };

  const initialHubPos = hubLocalPosition(activeHub ?? 'shinjuku');
  const cameraRig = new FreeCameraRig({
    mode: mode === 'diorama' ? 'diorama_free' : 'sandbox_orbit',
    reducedMotion: options.reducedMotion ?? false,
    frame: TOKYO_CORRIDOR_FRAME,
    sampleGroundElevationTpM: (eastM, northM) => {
      const sampled = terrainLayer.sampleTerrainElevationTpM(eastM, northM);
      return sampled === null ? Number.NaN : sampled;
    },
    aspect: width / height,
    initialTarget: initialHubPos,
    initialDistanceM: mode === 'diorama' ? 180 : 1950,
    initialAzimuthDeg: -28,
    initialTiltDeg: mode === 'diorama' ? 28 : 38,
    dioramaShots: dioramaShotsById[activeDiorama],
  });
  cameraRig.applyTo(camera);

  // --- S3: MultiTrainSceneDriver + StationBoardBroadcaster + FootprintNightGlowLayer ---
  const trainDriver = new MultiTrainSceneDriver(
    schedule,
    options.trainSeriesTemplates ? { seriesTemplates: options.trainSeriesTemplates } : {},
  );
  scene.add(trainDriver.root);
  const sampleGroundElevationTpM = (eastM: number, northM: number): number | null =>
    terrainLayer.sampleTerrainElevationTpM(eastM, northM);

  const broadcaster = new StationBoardBroadcaster(schedule, platforms);
  const footprintLayer = new FootprintNightGlowLayer(corridorsList, {
    liftM: FOOTPRINT_GLOW_LIFT_M,
  });
  let footprintEnabled = options.initialFootprintEnabled ?? true;
  footprintLayer.root.visible = footprintEnabled;
  if (options.initialFootprintRides && options.initialFootprintRides.length > 0) {
    footprintLayer.setRides(options.initialFootprintRides);
  }
  scene.add(footprintLayer.root);

  // --- Wave 2 Pluggable Slots ---
  let heroDioramaLoader: HeroDioramaLoader | null = options.heroDioramaLoader ?? null;
  let sharedFixtureProvider: SharedFixtureProvider | null = options.sharedFixtureProvider ?? null;
  let mountedHeroDiorama: MountedHeroDiorama | null = null;
  let mountedSharedFixtures: MountedSharedFixtures | null = null;
  let heroAssetState: HeroDioramaAssetState = 'plateau_base_only';
  let heroAbortController: AbortController | null = null;
  let activePlatformId = SHINJUKU_TRACK_14_PLATFORM.platformId;

  const unsubscribeBroadcaster = broadcaster.subscribe('*', (snapshot) => {
    if (snapshot.platformId === SHINJUKU_TRACK_14_PLATFORM.platformId) {
      atosController.setState(boardSnapshotToAtosState(snapshot));
    }
    mountedSharedFixtures?.updateBoard?.(snapshot);
    mountedHeroDiorama?.updateBoard?.(snapshot);
  });

  // --- Simulation clock ---
  const initialWallMs = options.initialWallTimeMs ?? 0;
  let simClock: SimClock = createSimClock({
    wallMs: initialWallMs,
    simS: options.initialSimTimeS ?? solarMinutesJst * 60,
    rate: options.initialSimRate ?? 1,
    paused: options.initialSimPaused ?? false,
  });
  let lastWallMs = initialWallMs;
  let lastTrainCount = 0;

  // --- Lighting synchronization across S1 + S2 + S3 ---
  let lastSkyResult: PhysicalSkyUpdateResult = skyRig.update({
    timestampIso: solarMinutesJstToIso(solarMinutesJst, solarDateIso),
    dtSec: 0,
    steadyState: true,
  });

  const applySolarStateToSubsystems = (dtSec: number, steadyState: boolean): void => {
    const iso = solarMinutesJstToIso(solarMinutesJst, solarDateIso);
    lastSkyResult = skyRig.update({ timestampIso: iso, dtSec, steadyState });
    const { solar, lighting, exposure } = lastSkyResult;

    const focus = cameraRig.snapshot().target;
    const sunDir = new THREE.Vector3(
      solar.sunDirection.x,
      solar.sunDirection.y,
      solar.sunDirection.z,
    ).normalize();
    const lightDir = lighting.directSunShadowActive ? sunDir : ZENITH_URBAN_FILL_VEC;
    const dist = 650;
    sunLight.target.position.set(focus.x, focus.y, focus.z);
    sunLight.position.set(
      focus.x + lightDir.x * dist,
      focus.y + lightDir.y * dist,
      focus.z + lightDir.z * dist,
    );
    const shadowHalfExtent = mode === 'diorama' ? 240 : 450;
    if (sunLight.shadow.camera.right !== shadowHalfExtent) {
      sunLight.shadow.camera.left = -shadowHalfExtent;
      sunLight.shadow.camera.right = shadowHalfExtent;
      sunLight.shadow.camera.top = shadowHalfExtent;
      sunLight.shadow.camera.bottom = -shadowHalfExtent;
      sunLight.shadow.camera.updateProjectionMatrix();
    }
    sunLight.color.setHex(lighting.sunLightColorHex);
    sunLight.intensity = lighting.sunLightIntensity;
    sunLight.castShadow =
      QUALITY_PROFILES[qualityTier].shadowEnabled && lighting.directSunShadowActive;

    const twilightFactor = THREE.MathUtils.clamp((2 - solar.altitudeDeg) / 7, 0, 1);
    const dioramaTwilightDamp = mode === 'diorama' ? 1 - twilightFactor * 0.68 : 1;
    hemiLight.color.setHex(lighting.hemiSkyColorHex);
    hemiLight.groundColor.setHex(lighting.hemiGroundColorHex);
    hemiLight.intensity = lighting.hemiIntensity * dioramaTwilightDamp;
    if (mode === 'diorama' && twilightFactor > 0) {
      scene.environmentIntensity = lighting.environmentIntensity * (1 - twilightFactor * 0.44);
    }

    // Fade in twilight/blue-hour/night gradient dome as Preetham Sky drops below horizon.
    const skyOpacity = THREE.MathUtils.clamp((3 - solar.altitudeDeg) / 6, 0, 1);
    const twUniforms = twilightSkyMat.uniforms;
    (twUniforms.uTopColor as THREE.IUniform<THREE.Color>).value.setHex(lighting.skyTopColorHex);
    (twUniforms.uHorizonColor as THREE.IUniform<THREE.Color>).value.setHex(
      lighting.skyHorizonColorHex,
    );
    (twUniforms.uWestGlowColor as THREE.IUniform<THREE.Color>).value.setHex(
      lighting.skyWestGlowColorHex,
    );
    (twUniforms.uSunDir as THREE.IUniform<THREE.Vector3>).value.copy(sunDir);
    (twUniforms.uOpacity as THREE.IUniform<number>).value = skyOpacity;
    twilightSkyMesh.visible = skyOpacity > 0.002;
    skyRig.sky.visible = skyOpacity < 0.995;
    skyRig.root.scale.setScalar(mode === 'diorama' ? 0.45 : 1.0);
    skyRig.root.position.copy(camera.position);
    twilightSkyMesh.position.copy(camera.position);

    fog.color.setHex(lighting.fogColorHex);
    fog.density = mode === 'sandbox' ? lighting.fogDensity * 0.45 : lighting.fogDensity * 0.85;

    if (renderer) {
      renderer.toneMappingExposure = exposure.currentExposure;
    }

    plateauLayer.updateLighting(solar, { lookbookOverride: lighting, qualityTier });
    terrainLayer.updateLighting(solar, { lookbookOverride: lighting, qualityTier });
    postFx?.syncLighting(lighting, solar.altitudeDeg);
    footprintLayer.setFromSolar(solar);
    mountedSharedFixtures?.updateSolarAltitude?.(solar.altitudeDeg);
    mountedSharedFixtures?.updateSolarMinutesJst?.(solarMinutesJst);
    mountedHeroDiorama?.updateSolarAltitude?.(solar.altitudeDeg);
    mountedHeroDiorama?.updateSolarMinutesJst?.(solarMinutesJst);

    // Subtle ground tint shift with daylight vs night
    const isNight = solar.altitudeDeg < -4;
    groundMat.color.setHex(isNight ? 0x161a22 : solar.altitudeDeg < 8 ? 0x2c2e36 : 0x454a52);
  };

  applySolarStateToSubsystems(0, true);
  // Seed initial train poses & board snapshots immediately at construction
  const initialSimS = simTimeAt(simClock, initialWallMs);
  lastTrainCount = trainDriver.update(initialSimS).length;
  broadcaster.tick(initialSimS);

  const disposeMountedHero = (): void => {
    if (heroAbortController) {
      heroAbortController.abort();
      heroAbortController = null;
    }
    if (mountedHeroDiorama) {
      mountedHeroDiorama.root.removeFromParent();
      mountedHeroDiorama.dispose();
      mountedHeroDiorama = null;
      mountedSharedFixtures?.setHeroDioramaActive?.(null);
    }
    plateauLayer.enableHeroCutout('shinjuku', false);
    plateauLayer.enableHeroCutout('shibuya', false);
  };

  const syncHeroDioramaForCurrentMode = (): void => {
    if (disposed) {
      return;
    }
    // P3.5-3D-V2-W4 P0-2: the high-altitude sandbox streams all 7 wards at mid LOD; the diorama
    // keeps street-level refinement around the active hero box.
    plateauLayer.setViewMode(mode === 'sandbox' ? 'sandbox' : 'diorama');
    // The sandbox is a schematic y = 0 base (corridor polylines carry no TP elevation); an isolated
    // TP 28–43 m GSI DEM tile there is an opaque slab over the rails, so only dioramas show terrain.
    terrainLayer.root.visible = mode !== 'sandbox';
    if (mode !== 'diorama') {
      disposeMountedHero();
      heroAssetState = 'plateau_base_only';
      return;
    }
    if (mountedHeroDiorama && mountedHeroDiorama.dioramaId === activeDiorama) {
      plateauLayer.enableHeroCutout(activeDiorama, true);
      heroAssetState = 'mounted';
      return;
    }
    disposeMountedHero();
    if (!heroDioramaLoader?.supports(activeDiorama)) {
      heroAssetState = 'plateau_base_only';
      return;
    }

    const abortController = new AbortController();
    heroAbortController = abortController;
    heroAssetState = 'loading';
    const targetDiorama = activeDiorama;
    const jobId = `hero-diorama:${targetDiorama}:${Date.now()}`;
    const releaseJob = registry.trackInFlightJob(jobId, () => abortController.abort());

    void heroDioramaLoader
      .load({
        dioramaId: targetDiorama,
        qualityTier,
        registry,
        signal: abortController.signal,
        sampleGroundElevationTpM,
      })
      .then((loaded) => {
        releaseJob();
        if (
          disposed ||
          abortController.signal.aborted ||
          mode !== 'diorama' ||
          activeDiorama !== targetDiorama
        ) {
          loaded?.dispose();
          return;
        }
        if (!loaded) {
          heroAssetState = 'degraded';
          emit({
            type: 'asset_load_degraded',
            assetId: `hero-diorama:${targetDiorama}`,
            reason: 'Hero diorama loader returned null; staying on PLATEAU base.',
            fallbackApplied: 'plateau_2025_base',
          });
          return;
        }
        mountedHeroDiorama = loaded;
        scene.add(loaded.root);
        plateauLayer.enableHeroCutout(targetDiorama, true);
        if (loaded.shots) {
          cameraRig.setDioramaShots(loaded.shots);
          cameraRig.setDioramaShot(cameraRig.snapshot().shot ?? 'aerial');
        }
        if (loaded.boardPlatformId) {
          activePlatformId = loaded.boardPlatformId;
        }
        for (const platformId of broadcaster.platformIds) {
          const board = broadcaster.latest(platformId);
          if (board) {
            loaded.updateBoard?.(board);
          }
        }
        loaded.updateSolarAltitude?.(lastSkyResult.solar.altitudeDeg);
        loaded.updateSolarMinutesJst?.(solarMinutesJst);
        mountedSharedFixtures?.setHeroDioramaActive?.(targetDiorama);
        heroAssetState = 'mounted';
      })
      .catch((error: unknown) => {
        releaseJob();
        if (disposed || abortController.signal.aborted) {
          return;
        }
        heroAssetState = 'degraded';
        emit({
          type: 'asset_load_degraded',
          assetId: `hero-diorama:${targetDiorama}`,
          reason: error instanceof Error ? error.message : String(error),
          fallbackApplied: 'plateau_2025_base',
        });
      });
  };

  const remountSharedFixtures = (): void => {
    if (mountedSharedFixtures) {
      mountedSharedFixtures.root.removeFromParent();
      mountedSharedFixtures.dispose();
      mountedSharedFixtures = null;
    }
    if (disposed || !sharedFixtureProvider) {
      return;
    }
    try {
      mountedSharedFixtures = sharedFixtureProvider.mount({
        scene,
        registry,
        qualityTier,
        schedule,
        platforms,
        sampleGroundElevationTpM,
      });
      if (mountedSharedFixtures.root.parent !== scene) {
        scene.add(mountedSharedFixtures.root);
      }
      for (const platformId of broadcaster.platformIds) {
        const board = broadcaster.latest(platformId);
        if (board) {
          mountedSharedFixtures.updateBoard?.(board);
        }
      }
      mountedSharedFixtures.updateSolarAltitude?.(lastSkyResult.solar.altitudeDeg);
      mountedSharedFixtures.updateSolarMinutesJst?.(solarMinutesJst);
      if (mountedHeroDiorama) {
        mountedSharedFixtures.setHeroDioramaActive?.(mountedHeroDiorama.dioramaId);
      }
    } catch (error) {
      emit({
        type: 'asset_load_degraded',
        assetId: `shared-fixtures:${sharedFixtureProvider.id}`,
        reason: error instanceof Error ? error.message : String(error),
        fallbackApplied: 'builtin_schematic_fixtures',
      });
    }
  };

  remountSharedFixtures();
  if (mode === 'diorama') {
    syncHeroDioramaForCurrentMode();
  }

  let terrainPreloadStarted = false;
  const preloadInitialTerrainTileAsync = (): void => {
    if (!enableLiveNetworkStreaming || terrainPreloadStarted || disposed) {
      return;
    }
    terrainPreloadStarted = true;
    const anchor = TOKYO_HUB_FLY_TO_ANCHORS.shinjuku;
    const coord = lonLatToGsiTileXY({ lon: anchor.lon, lat: anchor.lat }, 15);
    const jobId = `gsi-dem-preload:${coord.z}/${coord.x}/${coord.y}`;
    let cancelled = false;
    const releaseJob = registry.trackInFlightJob(jobId, () => {
      cancelled = true;
    });
    void terrainLayer
      .loadTile(coord)
      .then(() => {
        releaseJob();
        if (!cancelled && !disposed) {
          cameraRig.update(0);
          cameraRig.applyTo(camera);
        }
      })
      .catch(() => {
        releaseJob();
        if (!cancelled && !disposed) {
          networkStatus = 'degraded_offline';
        }
      });
  };

  const collectLiveBoards = (): Readonly<Record<string, StationLiveBoardSnapshot>> => {
    const out: Record<string, StationLiveBoardSnapshot> = {};
    for (const id of broadcaster.platformIds) {
      const snap = broadcaster.latest(id);
      if (snap) {
        out[id] = snap;
      }
    }
    return out;
  };

  const getState = (): TokyoV2SceneSnapshot => {
    const camSnap = cameraRig.snapshot();
    const followingTrain = camSnap.followingId
      ? trainDriver.getTrainAnchor(camSnap.followingId)
      : null;
    const liveBoards = collectLiveBoards();
    const activePlatformBoard =
      liveBoards[activePlatformId] ?? liveBoards[SHINJUKU_TRACK_14_PLATFORM.platformId] ?? null;

    return {
      mounted,
      disposed,
      degradedNoWebGL2,
      contextLost,
      mode,
      activeDiorama,
      heroAssetState,
      heroAssetLabel: defaultHeroLabel(activeDiorama, heroAssetState, mountedHeroDiorama?.label),
      sharedFixturesCount: mountedSharedFixtures?.fixtureCount ?? 0,
      trainFleetAppearance: trainDriver.getFleetAppearance(),
      activeHub,
      solarMinutesJst,
      solarJstIso: lastSkyResult.solar.jstIso,
      solarAltitudeDeg: lastSkyResult.solar.altitudeDeg,
      lightingPresetHint: lastSkyResult.lighting.presetHint,
      qualityTier,
      simTimeS: simTimeAt(simClock, lastWallMs),
      simRate: simClock.rate,
      simPaused: simClock.paused,
      camera: camSnap,
      followingTrain,
      trainCount: lastTrainCount,
      liveBoards,
      activePlatformBoard,
      footprintEnabled,
      footprintLitCount: footprintLayer.litSegmentIds.length,
      footprintNightGlowGain: footprintLayer.nightGlowGain,
      networkStatus,
      plateauStats: plateauLayer.getStats(),
      terrainStats: terrainLayer.getStats(),
      postFx: postFx ? postFx.getDiagnostics() : null,
      exposure: lastSkyResult.exposure.currentExposure,
      resourceCounts: sumCounts(
        registry.getCounts(),
        trainDriver.getGpuCounts(),
        footprintLayer.getGpuCounts(),
      ),
      capabilities,
    };
  };

  const buildPostFx = (targetRenderer: PostFxRendererLike): void => {
    if (postFx) {
      postFx.dispose();
      postFx = null;
    }
    try {
      postFx = new V2PostFxPipeline(targetRenderer, scene, camera, registry, {
        qualityTier,
        capabilities,
        width,
        height,
        initialSolarAltitudeDeg: lastSkyResult.solar.altitudeDeg,
        ...options.postFxOptions,
      });
      postFx.syncLighting(lastSkyResult.lighting, lastSkyResult.solar.altitudeDeg);
    } catch {
      postFx = null;
    }
  };

  const controller: TokyoV2SceneEngineController = {
    mount(canvasArg) {
      if (disposed) {
        throw new Error('Cannot mount a disposed TokyoV2SceneEngine');
      }
      if (mounted) {
        return capabilities;
      }

      const canvas = canvasArg ?? options.canvas ?? null;

      if (headless) {
        if (options.glContextProbe === null) {
          capabilities = createUnsupportedCapabilities();
          degradedNoWebGL2 = true;
          emit({
            type: 'webgl2_unavailable',
            reason: 'WebGL2 unavailable (glContextProbe = null).',
          });
          return capabilities;
        }
        capabilities = options.glContextProbe
          ? detectWebGL2Capabilities(options.glContextProbe)
          : {
              webgl2Supported: true,
              maxAnisotropy: 8,
              bptcSupported: false,
              rgtcSupported: false,
              etc2Supported: false,
              astcSupported: false,
              timerQuerySupported: false,
              floatRenderTargetSupported: true,
              textureFallbackMode: 'fallback_rgba8_512',
              maxFallbackTextureSize: 512,
              renderer: 'headless-mock',
              vendor: 'senkiro-test',
            };
        mounted = true;
        if (options.postFxOptions?.composerFactory) {
          const mockRenderer: PostFxRendererLike = {
            render: () => {},
            toneMapping: THREE.AgXToneMapping,
            toneMappingExposure: lastSkyResult.exposure.currentExposure,
            outputColorSpace: THREE.SRGBColorSpace,
          };
          buildPostFx(mockRenderer);
        }
        if (canvas) {
          cameraBinding = bindFreeCameraControls(cameraRig, canvas, {
            registry,
            onPick: (ndcX, ndcY) => {
              controller.pickTrainAtNdc(ndcX, ndcY);
            },
          });
        }
        return capabilities;
      }

      const gl =
        options.glContextProbe !== undefined
          ? options.glContextProbe
          : (canvas?.getContext('webgl2', {
              antialias: false,
              alpha: false,
              depth: true,
              stencil: false,
              powerPreference: 'high-performance',
            }) ?? null);

      capabilities = detectWebGL2Capabilities(gl as WebGL2ContextProbe | null);
      if (!capabilities.webgl2Supported || !canvas) {
        degradedNoWebGL2 = true;
        emit({
          type: 'webgl2_unavailable',
          reason: !canvas
            ? 'Missing canvas element for Tokyo V2 3D engine.'
            : 'WebGL2RenderingContext is unavailable in this browser.',
        });
        return capabilities;
      }

      renderer = new THREE.WebGLRenderer({
        canvas,
        context: gl as WebGL2RenderingContext,
        antialias: false,
        powerPreference: 'high-performance',
      });
      renderer.setPixelRatio(Math.min(dpr, QUALITY_PROFILES[qualityTier].maxDpr));
      renderer.setSize(width, height, false);
      configureLinearWebGLRenderer(renderer, lastSkyResult.exposure.currentExposure);

      detachContextLoss = attachContextLossHandlers(canvas, registry, {
        onEmit: emit,
        onSuspend: () => {
          contextLost = true;
        },
        onRestore: () => {
          contextLost = false;
        },
      });

      cameraBinding = bindFreeCameraControls(cameraRig, canvas, {
        registry,
        onPick: (ndcX, ndcY) => {
          controller.pickTrainAtNdc(ndcX, ndcY);
        },
      });

      buildPostFx(renderer as unknown as PostFxRendererLike);
      mounted = true;
      preloadInitialTerrainTileAsync();
      return capabilities;
    },

    dispose() {
      if (disposed) {
        return;
      }
      disposed = true;
      mounted = false;

      unsubscribeBroadcaster();
      disposeMountedHero();

      if (mountedSharedFixtures) {
        mountedSharedFixtures.root.removeFromParent();
        mountedSharedFixtures.dispose();
        mountedSharedFixtures = null;
      }

      if (cameraBinding) {
        cameraBinding.dispose();
        cameraBinding = null;
      }
      if (detachContextLoss) {
        detachContextLoss();
        detachContextLoss = null;
      }
      if (postFx) {
        postFx.dispose();
        postFx = null;
      }

      // Explicitly untrack and dispose ATOS display material + texture via lifecycle helpers
      atosMesh.removeFromParent();
      registry.untrackAndDisposeGeometry(atosGeo);
      registry.untrackAndDisposeMaterial(atosController.material);
      registry.untrackAndDisposeTexture(atosController.texture);
      atosController.dispose();

      twilightSkyMesh.removeFromParent();
      registry.untrackAndDisposeGeometry(twilightSkyGeo);
      registry.untrackAndDisposeMaterial(twilightSkyMat);

      skyRig.dispose();
      plateauLayer.dispose();
      terrainLayer.dispose();
      trainDriver.dispose();
      footprintLayer.dispose();
      broadcaster.dispose();

      if (renderer) {
        renderer.dispose();
        renderer = null;
      }

      scene.fog = null;
      scene.environment = null;
      scene.clear();
      registry.disposeAll();
      listeners.clear();
    },

    step(wallTimeMs) {
      if (disposed) {
        return getState();
      }
      const safeWallMs = Number.isFinite(wallTimeMs)
        ? Math.max(lastWallMs, wallTimeMs)
        : lastWallMs;
      const dtSec = Math.min(0.25, Math.max(0, (safeWallMs - lastWallMs) / 1000));
      lastWallMs = safeWallMs;

      const simS = simTimeAt(simClock, safeWallMs);
      lastTrainCount = trainDriver.update(simS).length;
      broadcaster.tick(simS);
      atosController.update(dtSec);
      mountedSharedFixtures?.update?.(dtSec);
      mountedHeroDiorama?.update?.(dtSec);

      cameraRig.update(dtSec);
      cameraRig.applyTo(camera);

      const camPos = camera.position;
      skyRig.root.position.copy(camPos);
      twilightSkyMesh.position.copy(camPos);
      // P3.5-3D-V2-W4 P0-2: no per-frame floating-origin rebase here. The camera, corridors, fleet
      // and hero dioramas all stay in un-rebased corridor-local metres, so rebasing only the
      // PLATEAU/terrain groups (camera > 8 km from Shinjuku, e.g. Shinagawa/Ueno flights) shifted
      // the whole 7-ward city away from the rails. The 7-ward extent (< 16 km) is well within
      // float32 precision at this frame origin.

      if (dtSec > 0) {
        applySolarStateToSubsystems(dtSec, false);
      }

      if (enableLiveNetworkStreaming && mounted && !contextLost) {
        try {
          plateauLayer.update(camera, { width, height });
          if (plateauLayer.corsFetchAdapter.getStats().failedRequests > 0) {
            networkStatus = 'degraded_offline';
          }
        } catch {
          networkStatus = 'degraded_offline';
        }
      }

      if (mounted && !contextLost) {
        if (postFx) {
          postFx.render(dtSec);
        } else if (renderer) {
          renderer.outputColorSpace = THREE.SRGBColorSpace;
          renderer.toneMapping = THREE.AgXToneMapping;
          renderer.render(scene, camera);
        }
      }

      return getState();
    },

    setMode(nextMode, opts) {
      if (disposed) {
        return;
      }
      mode = nextMode;
      if (nextMode === 'diorama') {
        if (opts?.dioramaId) {
          activeDiorama = opts.dioramaId;
        }
        activeHub = activeDiorama;
        activePlatformId =
          activeDiorama === 'shibuya'
            ? SHIBUYA_YAMANOTE_INNER_PLATFORM.platformId
            : SHINJUKU_TRACK_14_PLATFORM.platformId;
        cameraRig.setMode('diorama_free');
        cameraRig.setDioramaShots(dioramaShotsById[activeDiorama]);
        cameraRig.setDioramaShot(opts?.shot ?? 'aerial');
        syncHeroDioramaForCurrentMode();
      } else {
        cameraRig.setMode('sandbox_orbit');
        syncHeroDioramaForCurrentMode();
        if (opts?.hub) {
          activeHub = opts.hub;
          cameraRig.flyToHub(opts.hub);
        }
      }
      applySolarStateToSubsystems(0, true);
    },

    setDiorama(dioramaId, shot) {
      if (disposed) {
        return;
      }
      activeDiorama = dioramaId;
      controller.setMode('diorama', { dioramaId, ...(shot ? { shot } : {}) });
    },

    setDioramaShot(shot) {
      if (disposed) {
        return;
      }
      if (mode !== 'diorama') {
        controller.setMode('diorama', { dioramaId: activeDiorama, shot });
        return;
      }
      cameraRig.setDioramaShot(shot);
    },

    flyToHub(hub, opts) {
      if (disposed) {
        return;
      }
      if (mode !== 'sandbox') {
        mode = 'sandbox';
        syncHeroDioramaForCurrentMode();
      }
      activeHub = hub;
      if (hub === 'shibuya') {
        activePlatformId = SHIBUYA_YAMANOTE_INNER_PLATFORM.platformId;
      } else if (hub === 'shinjuku') {
        activePlatformId = SHINJUKU_TRACK_14_PLATFORM.platformId;
      }
      cameraRig.flyToHub(hub, opts);
      applySolarStateToSubsystems(0, true);
    },

    pickTrainAtNdc(ndcX, ndcY) {
      if (disposed) {
        return null;
      }
      const trainId = pickAndFollowTrain(cameraRig, trainDriver, camera, ndcX, ndcY);
      if (!trainId) {
        return null;
      }
      activeHub = null;
      return trainDriver.getTrainAnchor(trainId);
    },

    followTrainById(trainId) {
      if (disposed) {
        return false;
      }
      const followed = cameraRig.followTrain(trainId, () => trainDriver.getTrainAnchor(trainId));
      if (followed) {
        activeHub = null;
      }
      return followed;
    },

    releaseTrainFollow() {
      if (disposed) {
        return;
      }
      cameraRig.releaseFollow();
    },

    setSolarMinutesJst(minutes) {
      if (disposed) {
        return;
      }
      solarMinutesJst = clampSolarMinutesJst(minutes);
      applySolarStateToSubsystems(0, true);
    },

    setLightingPreset(preset) {
      if (disposed) {
        return;
      }
      solarMinutesJst = V2_PRESET_SOLAR_MINUTES_JST[preset];
      applySolarStateToSubsystems(0, true);
    },

    setQualityTier(tier) {
      if (disposed || tier === qualityTier) {
        return;
      }
      qualityTier = tier;
      const profile = QUALITY_PROFILES[tier];
      plateauLayer.setQualityTier(tier);
      skyRig.setQualityTier(tier);
      postFx?.setQualityTier(tier);
      sunLight.castShadow = profile.shadowEnabled && lastSkyResult.lighting.directSunShadowActive;
      sunLight.shadow.mapSize.set(profile.shadowMapSize, profile.shadowMapSize);
      if (renderer) {
        renderer.setPixelRatio(Math.min(dpr, profile.maxDpr));
      }
      applySolarStateToSubsystems(0, true);
    },

    setSimPaused(wallTimeMs, paused) {
      if (disposed) {
        return;
      }
      const t = Math.max(lastWallMs, wallTimeMs);
      lastWallMs = t;
      simClock = setSimPaused(simClock, t, paused);
    },

    setSimRate(wallTimeMs, rate) {
      if (disposed) {
        return;
      }
      const t = Math.max(lastWallMs, wallTimeMs);
      lastWallMs = t;
      simClock = setSimRate(simClock, t, rate);
    },

    seekSimTime(wallTimeMs, simS) {
      if (disposed) {
        return;
      }
      const t = Math.max(lastWallMs, wallTimeMs);
      lastWallMs = t;
      simClock = seekSimClock(simClock, t, simS);
      lastTrainCount = trainDriver.update(simS).length;
      broadcaster.tick(simS);
    },

    setFootprintRides(rides: readonly FootprintRideInput[]): FootprintUpdateResult {
      if (disposed) {
        return { added: [], removed: [], updated: [], unmapped: [] };
      }
      return footprintLayer.setRides(rides);
    },

    setFootprintEnabled(enabled) {
      if (disposed) {
        return;
      }
      footprintEnabled = enabled;
      footprintLayer.root.visible = enabled;
    },

    setReducedMotion(reduced) {
      if (disposed) {
        return;
      }
      cameraRig.setReducedMotion(reduced);
    },

    setViewport(nextWidth, nextHeight, nextDpr) {
      if (disposed) {
        return;
      }
      width = Math.max(1, Math.floor(nextWidth));
      height = Math.max(1, Math.floor(nextHeight));
      if (nextDpr !== undefined && Number.isFinite(nextDpr)) {
        dpr = Math.max(1, Math.min(2, nextDpr));
      }
      cameraRig.aspect = width / height;
      cameraRig.applyTo(camera);
      if (renderer) {
        renderer.setPixelRatio(Math.min(dpr, QUALITY_PROFILES[qualityTier].maxDpr));
        renderer.setSize(width, height, false);
      }
      postFx?.setSize(width, height);
    },

    setHeroDioramaLoader(loader) {
      if (disposed) {
        return;
      }
      heroDioramaLoader = loader;
      syncHeroDioramaForCurrentMode();
    },

    setSharedFixtureProvider(provider) {
      if (disposed) {
        return;
      }
      sharedFixtureProvider = provider;
      remountSharedFixtures();
    },

    setTrainSeriesGlbTemplate(series, template) {
      // A disposed driver still takes ownership and releases the late template's resources.
      return trainDriver.setSeriesGlbTemplate(series, template);
    },

    resetCamera() {
      if (disposed) {
        return;
      }
      cameraRig.reset();
    },

    getState,

    onEvent(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },

    getCameraRig: () => cameraRig,
    getPlateauLayer: () => plateauLayer,
    getTerrainLayer: () => terrainLayer,
    getFootprintLayer: () => footprintLayer,
    getBroadcaster: () => broadcaster,
    getCorridors: () => corridorsList,
    getScene: () => scene,
  };

  return controller;
}
