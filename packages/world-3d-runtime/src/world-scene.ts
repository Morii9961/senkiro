import { type CityPackConfig, createCityFrame } from '@senkiro/city-3d-core';
import {
  buildSmoothTrack,
  composeGroundSamplers,
  DEFAULT_CONSIST_LAYOUT,
  type GroundSampler,
  type SmoothTrack,
  TrainDoorDriver,
  WalkableSurfaceSampler,
} from '@senkiro/world-3d-motion';
import type {
  GpuResourceRegistry,
  PhysicalAtmosphereAndHdriRig,
  RealWorldPbrLibrary,
  VolumetricGiProbeVolume,
} from '@senkiro/world-3d-renderer';
import * as THREE from 'three';
import { Scenery } from './camera-director.ts';
import { CityLayer, type CityLayerOptions } from './city-layer.ts';
import { CorridorEnvelope, PLAIN_HALF_WIDTH_M } from './corridor-envelope.ts';
import { WorldRuntimeError } from './errors.ts';
import { FootprintLayer, placeRiddenSegments, type RiddenSegment } from './footprint-layer.ts';
import type { ModelSource } from './glb-kit.ts';
import { PLATFORM_HEIGHT_M, type PlatformRun, planPlatforms, planStops } from './platform-plan.ts';
import {
  type AlignmentService,
  alignmentControlPoints,
  type HubPlace,
  hubPlaces,
  type RailAlignment,
} from './rail-alignment.ts';
import { StationLayer, type StationLayerLike } from './station-layer.ts';
import type { StreamRings, TileDecoder } from './streaming-types.ts';
import { TrackLayer } from './track-layer.ts';
import type { DisplayStation } from './train-displays.ts';
import { TrainLayer } from './train-layer.ts';
import { evenDoorCentersM, TrainRun, trainLengthM } from './train-run.ts';
import { createUndergroundGi } from './underground-light.ts';
import { UndergroundSpace } from './underground-space.ts';
import { UndergroundStationLayer } from './underground-station-layer.ts';
import {
  createEmptyGi,
  createSwitchableGi,
  type SwitchableGi,
  type WorldLightingContext,
} from './world-lighting.ts';

export interface WorldSceneOptions {
  readonly config: CityPackConfig;
  readonly packUrl: string;
  readonly alignment: RailAlignment;
  readonly library: RealWorldPbrLibrary;
  readonly registry: GpuResourceRegistry;
  readonly models: ModelSource;
  readonly decoder: TileDecoder;
  readonly fetchFn: typeof fetch;
  readonly lighting: WorldLightingContext;
  readonly rings: StreamRings;
  readonly anisotropy: number;
  readonly sky?: PhysicalAtmosphereAndHdriRig;
  readonly decodeImage?: CityLayerOptions['decodeImage'];
  readonly onTile?: CityLayerOptions['onTile'];
}

/** Half width of the opening at one side of a track: up to the far edge of a platform, if any. */
export function corridorHalfWidth(
  runs: readonly PlatformRun[],
  trackId: string,
  side: 'left' | 'right',
  s: number,
): number {
  let width = PLAIN_HALF_WIDTH_M;
  for (const run of runs) {
    if (run.trackId === trackId && run.side === side && s >= run.fromM && s <= run.toM) {
      for (const bay of run.bays) {
        if (Math.abs(bay.chainageM - s) <= 8) {
          width = Math.max(width, bay.edgeM + bay.widthM + 0.4);
        }
      }
    }
  }
  return width;
}

/** One city, its railway and its train, without a renderer: everything that is in the world. */
export class WorldScene {
  readonly scene = new THREE.Scene();
  /** Stations of this line; the city pack also knows those of others beside them. */
  readonly hubs: readonly HubPlace[];
  readonly tracks: ReadonlyMap<string, SmoothTrack>;
  readonly runs: readonly PlatformRun[];
  readonly envelope: CorridorEnvelope;
  readonly service: AlignmentService;
  readonly displayStations: readonly DisplayStation[];
  /** Whether this corridor runs on elevated/surface tracks or inside underground stations/tunnels. */
  readonly underground: boolean;
  /** The track the train runs on. */
  readonly trainTrackId: string;
  readonly trainGi: SwitchableGi;
  readonly fixedGi: SwitchableGi;
  readonly footprints: FootprintLayer;
  /** What stands around the train, for views that look for room. */
  scenery = new Scenery({
    roofAt: (x, z) => this.city.roofs.roofAt(x, z),
    solidAt: (x, y, z) => this.city.roofs.solidAt(x, y, z),
    groundAt: (x, z) => this.city.ground.heightAt(x, z),
    platformAt: (x, z) => this.platforms.heightAt(x, z),
  });
  /** The tunnel's own space and light; both null where the line runs in the open. */
  space: UndergroundSpace | null = null;
  tunnelGi: VolumetricGiProbeVolume | null = null;
  city!: CityLayer;
  track!: TrackLayer;
  stations!: StationLayerLike;
  /** Null where the trains of this line are not modelled: then none is shown. */
  train: TrainLayer | null = null;
  run!: TrainRun;
  platforms: GroundSampler = { heightAt: () => null };
  /** Platforms and, where nothing runs below, the street. */
  ground: GroundSampler = { heightAt: () => null };
  readonly #o: WorldSceneOptions;
  readonly #emptyGi: ReturnType<typeof createEmptyGi>;
  #halls: readonly { readonly x: number; readonly y: number; readonly z: number }[] | null = null;
  #disposed = false;

  static async load(options: WorldSceneOptions): Promise<WorldScene> {
    const world = new WorldScene(options);
    try {
      await world.#load();
    } catch (error) {
      world.dispose();
      throw error;
    }
    return world;
  }

  private constructor(options: WorldSceneOptions) {
    this.#o = options;
    const { config, alignment, registry } = options;
    const first = alignment.tracks[0];
    if (!first) {
      throw new WorldRuntimeError('ALIGNMENT_INVALID', 'The rail alignment has no track.');
    }
    const origin = createCityFrame(config).originJprcs;
    this.scene.name = `senk-world-${config.cityId}`;
    const calls = new Set(alignment.tracks.flatMap((t) => t.stops.map((s) => s.anchorId)));
    this.hubs = hubPlaces(config).filter((h) => calls.has(h.hubId));
    this.underground = alignment.platformEnvironment === 'underground';
    this.tracks = new Map(
      alignment.tracks.map((t) => [t.trackId, buildSmoothTrack(alignmentControlPoints(t, origin))]),
    );
    this.runs = planPlatforms(alignment, this.tracks, origin);
    // Underground corridors stay beneath the surface city: never carve street terrain or cut buildings.
    this.envelope = new CorridorEnvelope(
      this.underground
        ? []
        : alignment.tracks.map((t) => ({
            track: this.tracks.get(t.trackId) as SmoothTrack,
            spans: this.runs
              .filter((r) => r.trackId === t.trackId)
              .map((r) => ({
                side: r.side,
                fromM: r.fromM,
                toM: r.toM,
                halfWidthM: Math.max(...r.bays.map((b) => b.edgeM + b.widthM)) + 0.4,
              })),
          })),
    );
    this.service = first.service;
    this.trainTrackId = first.trackId;
    this.displayStations = first.stops.map((s) => {
      const hub = this.hubs.find((h) => h.hubId === s.anchorId);
      return {
        anchorId: s.anchorId,
        ja: hub?.name.ja ?? s.anchorId,
        en: hub?.name.en ?? s.anchorId,
        code: s.stationCode,
      };
    });
    this.#emptyGi = createEmptyGi(config.epsgZone, registry);
    this.trainGi = createSwitchableGi(this.#emptyGi.uniforms);
    this.fixedGi = createSwitchableGi(this.#emptyGi.uniforms);
    this.footprints = new FootprintLayer(this.tracks, registry);
    this.scene.add(this.footprints.group);
  }

  async #load(): Promise<void> {
    const o = this.#o;
    const { alignment, registry, library, lighting, models } = o;
    const specs = alignment.tracks;
    const stationCodes = new Map<string, string>();
    for (const t of specs) {
      for (const s of t.stops) {
        if (s.stationCode) {
          stationCodes.set(s.anchorId, s.stationCode);
        }
      }
    }
    const stationOptions = {
      runs: this.runs,
      tracks: this.tracks,
      services: new Map(specs.map((t) => [t.trackId, t.service])),
      stationCodes,
      names: new Map(this.hubs.map((h) => [h.hubId, h.name])),
      order: this.displayStations.map((s) => s.anchorId),
      models,
      library,
      registry,
      lighting,
      gi: this.fixedGi,
      anisotropy: o.anisotropy,
      ...(alignment.stationSignage ? { stationSignage: alignment.stationSignage } : {}),
    };
    if (this.underground) {
      const stations = new UndergroundStationLayer({
        ...stationOptions,
        ...(alignment.undergroundStyle ? { style: alignment.undergroundStyle } : {}),
      });
      this.stations = stations;
      this.space = new UndergroundSpace(stations.plan);
      this.tunnelGi = createUndergroundGi(stations.plan, o.config.epsgZone, registry);
      this.scenery = new Scenery(this.space.scenery((x, z) => this.platforms.heightAt(x, z)));
    } else {
      this.stations = new StationLayer(stationOptions);
    }
    this.scene.add(this.stations.group);
    const { fleetPack, carCount } = this.service;
    const [city, train] = await Promise.all([
      CityLayer.open({
        config: o.config,
        packUrl: o.packUrl,
        decoder: o.decoder,
        fetchFn: o.fetchFn,
        library,
        registry,
        lighting,
        envelope: this.envelope,
        models,
        rings: o.rings,
        emptyGi: this.#emptyGi,
        anisotropy: o.anisotropy,
        ...(o.sky ? { sky: o.sky } : {}),
        ...(o.decodeImage ? { decodeImage: o.decodeImage } : {}),
        ...(o.onTile ? { onTile: o.onTile } : {}),
      }),
      fleetPack === null
        ? null
        : TrainLayer.load({
            carCount,
            headCarNumber: this.service.headCarNumber,
            models,
            registry,
            lighting,
            gi: this.trainGi,
            occluders: this.stations.occluders,
            ...(fleetPack ? { fleetPack } : {}),
          }),
      this.stations.load(),
    ]);
    this.city = city;
    this.scene.add(city.group);
    this.train = train;
    if (train) {
      this.scene.add(train.group);
    }
    this.track = new TrackLayer({
      tracks: specs.map((spec) => ({
        spec,
        track: this.tracks.get(spec.trackId) as SmoothTrack,
      })),
      library,
      registry,
      lighting,
      gi: this.fixedGi,
      envelope: this.envelope,
      underground: this.underground,
    });
    this.scene.add(this.track.group);
    const carPitchM = this.service.carLengthM ?? DEFAULT_CONSIST_LAYOUT.couplerPitchM;
    this.stations.addBoardingMarks({
      stops: new Map(
        specs.map((t) => [
          t.trackId,
          planStops(alignment, t.trackId, trainLengthM(t.service.carCount, carPitchM)),
        ]),
      ),
      // A car with three doors a side lists its last one twice, for the views from the doors.
      doorCentersM: train
        ? [...new Set(train.doorPaneCentersX)]
        : evenDoorCentersM(this.service.signage?.doorsPerSide ?? 4, carPitchM),
      carPitchM,
      anisotropy: o.anisotropy,
    });
    const main = specs[0] as (typeof specs)[number];
    this.run = new TrainRun({
      trackId: main.trackId,
      track: this.tracks.get(main.trackId) as SmoothTrack,
      stops: planStops(alignment, main.trackId, trainLengthM(carCount, carPitchM)),
      doors: train?.doors ?? new TrainDoorDriver({ cars: [] }),
      carCount,
      carPitchM,
      // Without a model: the usual proportion, so that short subway cars get their bogies too.
      bogieX: train?.bogieX ?? 0.345 * carPitchM,
    });
    this.platforms = new WalkableSurfaceSampler(this.stations.walkable);
    const street: GroundSampler = { heightAt: (x, z) => city.ground.heightAt(x, z) };
    this.ground = this.underground ? street : composeGroundSamplers(this.platforms, street);
  }

  setFootprints(segments: readonly RiddenSegment[]): void {
    this.footprints.set(placeRiddenSegments(this.#o.alignment, segments));
  }

  /** Reopens the hall over the tracks when more buildings have arrived. */
  updateHalls(): void {
    this.track.updateHalls(this.city.roofs, this.envelope, (trackId, side, s) =>
      corridorHalfWidth(this.runs, trackId, side, s),
    );
  }

  /** A place to stand on the platform of a station, beside the stairs but clear of them. */
  platformSpot(anchorId: string): { position: THREE.Vector3; yawRad: number } | null {
    const run =
      this.runs.find(
        (r) => r.anchorId === anchorId && r.trackId === this.#o.alignment.tracks[0]?.trackId,
      ) ?? this.runs.find((r) => r.anchorId === anchorId);
    const track = run && this.tracks.get(run.trackId);
    if (!run || !track) {
      return null;
    }
    const at =
      run.stairBay >= 3 ? run.stairBay - 2 : Math.min(run.bays.length - 1, run.stairBay + 2);
    const bay = run.bays[at];
    if (!bay) {
      return null;
    }
    const p = track.sample(bay.chainageM);
    const k = (run.side === 'left' ? 1 : -1) * (bay.edgeM + Math.min(2.4, bay.widthM / 2));
    const surface = this.stations.walkable.find((w) => w.id === `${run.platformId}:${at}`);
    return {
      position: new THREE.Vector3(p.x + p.lx * k, surface?.heightY ?? p.y, p.z + p.lz * k),
      yawRad: Math.atan2(-p.hx, -p.hz),
    };
  }

  /** Whether `eye` is on the platform of a station with a hall over it. */
  inStationHall(eye: THREE.Vector3): boolean {
    this.#halls ??= this.runs
      .filter((r) => this.#o.alignment.stationHalls?.includes(r.anchorId))
      .flatMap((r) => r.bays.map((b) => this.tracks.get(r.trackId)?.sample(b.chainageM)))
      .filter((p) => p !== undefined);
    return this.#halls.some(
      (p) => Math.hypot(p.x - eye.x, p.z - eye.z) < 14 && Math.abs(eye.y - p.y - 2) < 5,
    );
  }

  /**
   * The middle of a station's platform: X along the track of travel, Y up from the surface, Z to
   * its right. Null where the station has no platform. `alongM` moves the frame along the line, also
   * round its curves and out of the station.
   */
  platformFrame(anchorId: string, alongM = 0): THREE.Matrix4 | null {
    const run =
      this.runs.find((r) => r.anchorId === anchorId && r.trackId === this.trainTrackId) ??
      this.runs.find((r) => r.anchorId === anchorId);
    const track = run && this.tracks.get(run.trackId);
    const bay = run?.bays[run.bays.length >> 1];
    if (!run || !track || !bay) {
      return null;
    }
    const p = track.sample(Math.min(track.lengthM, Math.max(0, bay.chainageM + alongM)));
    const k = (run.side === 'left' ? 1 : -1) * (bay.edgeM + bay.widthM / 2);
    return new THREE.Matrix4()
      .makeBasis(
        new THREE.Vector3(p.hx, 0, p.hz),
        new THREE.Vector3(0, 1, 0),
        new THREE.Vector3(-p.lx, 0, -p.lz),
      )
      .setPosition(p.x + p.lx * k, p.y + PLATFORM_HEIGHT_M, p.z + p.lz * k);
  }

  dispose(): void {
    if (this.#disposed) {
      return;
    }
    this.#disposed = true;
    this.footprints.dispose();
    this.city?.dispose();
    this.stations?.dispose();
    this.track?.dispose();
    this.train?.dispose();
    this.tunnelGi?.dispose();
    this.#emptyGi.dispose();
    this.scene.clear();
  }
}
