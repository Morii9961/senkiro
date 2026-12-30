import { builtinCityPacks, createCityFrame, getBuiltinCityPack } from '@senkiro/city-3d-core';
import { type UndergroundModuleKey, undergroundPlatformKit } from '@senkiro/rail-3d-assets';
import { buildSmoothTrack, GeometryBuffers } from '@senkiro/world-3d-motion';
import {
  DualHeightLamplightMap,
  GpuResourceRegistry,
  isZeroGpuResourceCounts,
  PhysicalAtmosphereAndHdriRig,
} from '@senkiro/world-3d-renderer';
import * as THREE from 'three';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import {
  BOARD_LAYOUTS,
  buildBoardFields,
  buildGuideSignFields,
  buildNameSignFields,
  GUIDE_SIGN_LAYOUTS,
  NAME_SIGN_LAYOUTS,
  paintPanel,
} from '../src/boards/index.ts';
import type { ModelSource } from '../src/glb-kit.ts';
import { planPlatforms, planStops } from '../src/platform-plan.ts';
import {
  type AlignmentService,
  alignmentControlPoints,
  hubPlaces,
  parseRailAlignment,
  type StationPlatformSignage,
  synthesizeCorridorAlignment,
} from '../src/rail-alignment.ts';
import { MIRROR_CLASS, MIRROR_LAYER } from '../src/reflection-buffers.ts';
import { boardContent } from '../src/signage.ts';
import {
  insideUndergroundOpening,
  scaleSweptUvs,
  type UndergroundPsdBank,
  UndergroundStationLayer,
} from '../src/underground-station-layer.ts';
import {
  createEmptyGi,
  createSwitchableGi,
  TRAIN_LINE_POINTS,
  type WorldLightingContext,
} from '../src/world-lighting.ts';
import { GlbSkeletonSource, pbrLibrary, stubDocument } from './helpers.ts';

beforeAll(() => {
  vi.stubGlobal('document', stubDocument());
});
afterAll(() => {
  vi.unstubAllGlobals();
});

/**
 * Model source that returns contract-faithful underground kit skeletons (including `sweptNodes`,
 * `placedNodes`, `moving` door leaves, and `mat_ug_*` materials) and delegates `v2-shared/*`
 * to the real GLB skeleton source.
 */
class UndergroundKitSkeletonSource implements ModelSource {
  readonly loaded: string[] = [];
  readonly #shared = new GlbSkeletonSource();
  readonly #fileToKey = new Map<string, UndergroundModuleKey>(
    (Object.keys(undergroundPlatformKit.modules) as UndergroundModuleKey[]).map((k) => [
      undergroundPlatformKit.modules[k].file,
      k,
    ]),
  );

  async load(path: string): Promise<THREE.Object3D> {
    this.loaded.push(path);
    if (!path.startsWith('p4-station-kit/underground/')) {
      return this.#shared.load(path);
    }
    const file = path.split('/').at(-1) ?? '';
    const key = this.#fileToKey.get(file);
    if (!key) {
      throw new Error(`Unknown underground kit file ${path}`);
    }
    const mod = undergroundPlatformKit.modules[key];
    const root = new THREE.Group();
    root.name = `kit-${key}`;

    // Each GLB gets fresh material instances with duplicate `mat_ug_*` names so we can assert deduplication.
    const matNames = [
      'mat_ug_paving',
      'mat_ug_concrete',
      'mat_ug_accent',
      'mat_ug_lamp_line',
      'mat_ug_lamp_cove',
      'mat_ug_lamp_tunnel',
      'mat_ug_inox',
    ];
    const mats = matNames.map((name) => new THREE.MeshStandardMaterial({ name }));

    for (const nodeName of mod.sweptNodes) {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(12, 0.2, 2), mats[0]);
      mesh.name = nodeName;
      root.add(mesh);
    }
    for (let i = 0; i < mod.placedNodes.length; i += 1) {
      const nodeName = mod.placedNodes[i] as string;
      const moving = mod.moving.find((m) => m.node === nodeName);
      const mat = mats[i % mats.length] as THREE.MeshStandardMaterial;
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.2, 0.2), mat);
      mesh.name = nodeName;
      if (moving) {
        mesh.position.set(moving.at[0] ?? 0, moving.at[1] ?? 0, moving.at[2] ?? 0);
      }
      root.add(mesh);
    }
    for (const [sockName, sock] of Object.entries(mod.sockets)) {
      const empty = new THREE.Group();
      empty.name = sockName;
      empty.position.set(sock.at[0] ?? 0, sock.at[1] ?? 0, sock.at[2] ?? 0);
      root.add(empty);
    }
    return root;
  }

  dispose(): void {}
}

function makeSampleService(overrides: Partial<AlignmentService> = {}): AlignmentService {
  return {
    lineNameJa: 'テスト地下鉄線',
    lineNameEn: 'Test Metro Line',
    lineColorHex: '#e5171f',
    directionJa: '北行',
    directionEn: 'Northbound',
    carCount: 6,
    headCarNumber: 1,
    boardLayoutId: 'osaka-metro',
    nameSignLayoutId: 'osaka-metro',
    guideSignLayoutId: 'osaka-metro',
    trainType: { ja: '普通', en: 'Local' },
    trainTypeColorHex: '#35ff4e',
    boardingLamps: 'five',
    ...overrides,
  };
}

function makeSampleSignage(anchorId: string): StationPlatformSignage {
  return {
    threeLetterCode: null,
    lineCode: 'M',
    stationNumber: '15',
    lineColorHex: '#e5171f',
    darkBandColorHex: '#8f1016',
    kanjiDisplay: anchorId,
    hiragana: 'てすと',
    zhHans: '测试站',
    ko: '테스트',
    en: anchorId,
    zoneBadges: [],
    forwardPrev: { ja: '前駅', en: 'Prev', code: 'M14' },
    forwardNext: { ja: '次駅', en: 'Next', code: 'M16' },
    exits: [{ ja: '北改札・1番出口', en: 'North Gate · Exit 1' }],
    railTransfers: [
      { code: 'K', colorHex: '#007a4d', textHex: '#ffffff', ja: '乗換線', en: 'Transfer Line' },
    ],
    otherTransfers: { ja: '連絡線', en: 'Connecting Lines' },
    guideExits: [{ code: '1', ja: '北改札', en: 'North Gate' }],
    guideTransfers: [
      {
        code: 'K',
        colorHex: '#007a4d',
        textHex: '#ffffff',
        ja: '乗換線',
        en: 'Transfer Line',
        shape: 'circle',
      },
    ],
  };
}

describe('underground platform sweep & runtime assembler (M1)', () => {
  it('scales swept UVs as [acrossM, alongM] divided by textureRepeatM', () => {
    const buf = new GeometryBuffers();
    buf.positions.push(0, 0, 0, 1, 0, 0);
    buf.normals.push(0, 1, 0, 0, 1, 0);
    buf.uvs.push(2.4, 12.0, 4.8, 24.0);
    scaleSweptUvs(buf, 0, [2.4, 2.4]);
    expect(buf.uvs[0]).toBeCloseTo(1.0, 6);
    expect(buf.uvs[1]).toBeCloseTo(5.0, 6);
    expect(buf.uvs[2]).toBeCloseTo(2.0, 6);
    expect(buf.uvs[3]).toBeCloseTo(10.0, 6);
  });

  it('respects island-stair non-perforated floor and ceiling/footprint openings', () => {
    expect(undergroundPlatformKit.openings['island-stair'].floor).toBeNull();
    const ceiling = undergroundPlatformKit.openings['island-stair'].ceiling;
    const footprint = undergroundPlatformKit.openings['island-stair'].footprint;
    expect(insideUndergroundOpening(ceiling, 0, 0)).toBe(true);
    expect(insideUndergroundOpening(ceiling, -4.5, 0)).toBe(false);
    expect(insideUndergroundOpening(footprint, -4.5, 1.5)).toBe(true);
    expect(insideUndergroundOpening(footprint, -5.5, 0)).toBe(false);
  });

  it('sweeps continuous underground platforms, deduplicates mat_ug_* materials, hides sweptNodes, syncs half/full PSDs, and disposes cleanly to zero GPU leaks', async () => {
    for (const screenDoors of ['half', 'full'] as const) {
      const registry = new GpuResourceRegistry();
      const lib = await pbrLibrary();
      const rig = new PhysicalAtmosphereAndHdriRig({ library: lib, registry });
      const lamps = new DualHeightLamplightMap({ resolution: 64 }, registry);
      const cube = registry.trackTexture(new THREE.CubeTexture());
      const emptyGi = createEmptyGi(6674, registry);
      const gi = createSwitchableGi(emptyGi.uniforms);
      const lighting: WorldLightingContext = {
        lamplight: lamps.uniforms,
        aerial: rig.aerialUniforms,
        giTint: { value: new THREE.Color(1, 1, 1) },
        stationCube: { value: cube },
        stationWeight: { value: 0 },
        night: { value: 0 },
        stationCentre: { value: new THREE.Vector3() },
        trainLine: { value: Array.from({ length: TRAIN_LINE_POINTS }, () => new THREE.Vector3()) },
      };

      const config = getBuiltinCityPack('osaka-namba');
      const fwdService = makeSampleService({
        boardLayoutId: 'osaka-metro',
        nameSignLayoutId: 'osaka-metro',
        guideSignLayoutId: 'osaka-metro',
      });
      const revService = makeSampleService({
        directionJa: '南行',
        directionEn: 'Southbound',
        headCarNumber: 6,
      });
      const alignment = synthesizeCorridorAlignment(config, {
        platformEnvironment: 'underground',
        undergroundStyle: {
          platformKind: 'island',
          columnVariant: 'column-steel',
          screenDoors,
          tunnelKind: 'circle',
          accentColorHex: '#e95295',
        },
        groundElevationM: 2,
        railOffsetM: -14,
        forwardService: fwdService,
        reverseService: revService,
        stationSignage: Object.fromEntries(
          config.stationHeroAnchors.map((a) => [a.anchorId, makeSampleSignage(a.anchorId)]),
        ),
      });
      const origin = createCityFrame(config).originJprcs;
      const tracks = new Map(
        alignment.tracks.map((t) => [
          t.trackId,
          buildSmoothTrack(alignmentControlPoints(t, origin)),
        ]),
      );
      const runs = planPlatforms(alignment, tracks, origin);
      expect(runs.length).toBeGreaterThanOrEqual(2);

      const models = new UndergroundKitSkeletonSource();
      const layer = new UndergroundStationLayer({
        runs,
        tracks,
        services: new Map(alignment.tracks.map((t) => [t.trackId, t.service])),
        stationCodes: new Map(),
        names: new Map(hubPlaces(config).map((h) => [h.hubId, h.name])),
        order: alignment.tracks[0]?.stops.map((s) => s.anchorId) ?? [],
        models,
        library: lib,
        registry,
        lighting,
        gi,
        anisotropy: 4,
        ...(alignment.stationSignage ? { stationSignage: alignment.stationSignage } : {}),
        ...(alignment.undergroundStyle ? { style: alignment.undergroundStyle } : {}),
      });
      await layer.load();

      // Verify swept paving mesh has upward +Y normals and V3-W4 satinFloor SSR (no reflectCanopyTubes).
      const pavingMeshes: THREE.Mesh[] = [];
      layer.group.traverse((obj) => {
        if (obj instanceof THREE.Mesh && obj.name === 'senk-ug-sweep-mat_ug_paving') {
          pavingMeshes.push(obj);
        }
      });
      expect(pavingMeshes.length).toBe(runs.length);
      for (const m of pavingMeshes) {
        const normals = m.geometry.getAttribute('normal');
        expect(normals.getY(0)).toBeGreaterThan(0.95);
        const facade = m.geometry.getAttribute('aFacade');
        expect(facade).toBeDefined();
        expect(facade.getX(0)).toBe(MIRROR_CLASS.satinFloor);
        expect(m.layers.isEnabled(MIRROR_LAYER)).toBe(true);
        // Must NOT have elevated canopy-tube reflection attributes.
        expect(m.geometry.getAttribute('aPlatCoord')).toBeUndefined();
      }

      // Verify shared mat_ug_* deduplication and accent tint.
      expect(layer.sharedMaterialCount).toBeGreaterThan(0);
      expect(models.loaded.some((p) => p.includes(`jp-ug-psd-${screenDoors}.glb`))).toBe(true);

      // Add boarding marks & PSD banks, then animate PSDs via syncStationFacilities.
      layer.addBoardingMarks({
        stops: new Map(
          alignment.tracks.map((t) => [t.trackId, planStops(alignment, t.trackId, 120)]),
        ),
        doorCentersM: [-7.2, -2.4, 2.4, 7.2],
        anisotropy: 4,
      });
      expect(layer.psdBanks.length).toBeGreaterThan(0);
      const bank = layer.psdBanks[0] as UndergroundPsdBank;
      expect(bank.unitCount).toBeGreaterThan(0);

      // Update with dwelling train opening doors to 75%.
      layer.update(new THREE.Vector3(0, -12, 0), 0.1, 12.5, [
        {
          trackId: bank.trackId,
          anchorId: bank.anchorId,
          phase: 'dwelling',
          distanceM: 0,
          dwellRemainingS: 10,
          doorProgress: 0.75,
          doorClosing: false,
          trainId: 'train-1',
        },
      ]);
      expect(bank.state).toMatchObject({
        status: 'opening',
        progress: 0.75,
        installed: true,
        syncedTrainId: 'train-1',
      });

      // Update with closing doors back to 0%.
      layer.update(new THREE.Vector3(0, -12, 0), 0.1, 12.5, [
        {
          trackId: bank.trackId,
          anchorId: bank.anchorId,
          phase: 'idle',
          distanceM: 200,
          dwellRemainingS: null,
          doorProgress: 0,
          doorClosing: true,
          trainId: 'train-1',
        },
      ]);
      expect(bank.state).toMatchObject({ status: 'closed', progress: 0 });

      // Dispose everything and verify zero GPU leaks.
      layer.dispose();
      emptyGi.dispose();
      rig.dispose();
      lamps.dispose();
      registry.disposeAll();
      expect(isZeroGpuResourceCounts(registry.getCounts())).toBe(true);
    }
    // Builds two whole lines; on a busy machine that takes longer than the default five seconds.
  }, 60_000);
});

describe('multi-operator boards, name signs & guide signs wiring', () => {
  it('maps runtime service content cleanly across all 12 BOARD_LAYOUTS without forbidden ATOS phrases', () => {
    const service = makeSampleService();
    const content = boardContent(service, 'a1', '1', 14.25, 'dwelling');
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d') as CanvasRenderingContext2D;

    for (const [id, layout] of Object.entries(BOARD_LAYOUTS)) {
      const fields = buildBoardFields({
        layoutId: id,
        content,
        service,
        hour: 14.25,
        currentStation: { name: { ja: '中央', en: 'Central' }, code: 'M15' },
        previousStation: { name: { ja: '前駅', en: 'Prev' }, code: 'M14' },
      });
      const json = JSON.stringify(fields);
      expect(json).not.toContain('Now stopping');
      expect(json).not.toContain('停車致します');
      for (const panel of layout.panels) {
        expect(() =>
          paintPanel(ctx, panel, fields, { language: 'ja', phase: 'dwelling', elapsedS: 1 }),
        ).not.toThrow();
      }
    }
  });

  it('builds valid fields across all 17 NAME_SIGN_LAYOUTS and 16 GUIDE_SIGN_LAYOUTS', () => {
    const service = makeSampleService();
    const spec = makeSampleSignage('central');
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d') as CanvasRenderingContext2D;

    for (const [id, layout] of Object.entries(NAME_SIGN_LAYOUTS)) {
      const fields = buildNameSignFields({
        layoutId: id,
        spec,
        service,
        fallbackName: { ja: '中央', en: 'Central' },
        fallbackCode: 'M15',
        fallbackPrev: { ja: '前駅', en: 'Prev' },
        fallbackNext: { ja: '次駅', en: 'Next' },
        reverseDirection: false,
        arrowDirection: 'right',
      });
      expect(() =>
        paintPanel(ctx, layout.panel, fields, { language: 'ja', phase: 'idle', elapsedS: 0 }),
      ).not.toThrow();
    }

    for (const [id, layout] of Object.entries(GUIDE_SIGN_LAYOUTS)) {
      const fields = buildGuideSignFields({ layoutId: id, spec, service });
      expect(() =>
        paintPanel(ctx, layout.panel, fields, { language: 'ja', phase: 'idle', elapsedS: 0 }),
      ).not.toThrow();
    }
  });
});

describe('city-agnostic corridor synthesis across all built-in city packs', () => {
  it.each(builtinCityPacks().map((c) => [c.cityId, c] as const))(
    'synthesizes a valid RailAlignment and platform runs for %s',
    (_cityId, config) => {
      const alignment = synthesizeCorridorAlignment(config, {
        platformEnvironment: 'underground',
        groundElevationM: 10,
        railOffsetM: -14,
        forwardService: makeSampleService(),
        reverseService: makeSampleService({ headCarNumber: 6 }),
      });
      expect(() => parseRailAlignment(alignment, config)).not.toThrow();
      const origin = createCityFrame(config).originJprcs;
      const tracks = new Map(
        alignment.tracks.map((t) => [
          t.trackId,
          buildSmoothTrack(alignmentControlPoints(t, origin)),
        ]),
      );
      const runs = planPlatforms(alignment, tracks, origin);
      const sequence = config.railCorridors[0]?.anchorSequence ?? [];
      expect(runs.length).toBe(sequence.length);
      for (const [i, track] of alignment.tracks.entries()) {
        expect(track.stops.map((s) => s.anchorId)).toEqual(i ? [...sequence].reverse() : sequence);
        const marks = track.stops.map((s) => s.chainageM);
        expect(marks).toEqual([...new Set(marks)].sort((a, b) => a - b));
      }
    },
  );
});
