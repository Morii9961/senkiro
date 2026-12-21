/**
 * Continuous, creaseless railway corridor geometry for any smoothed alignment (any city, any line):
 * 1,067 mm I-section rails, instanced concrete sleepers and fastenings, a ballast bed with sloped
 * 3D sides, optional box-girder viaduct spans with parapets and piers, and a simple-catenary
 * overhead line (5.18 m contact wire, parabolic messenger, droppers, portal masts).
 *
 * Draw calls stay flat: each layer is one merged mesh or one `InstancedMesh` regardless of length.
 * Geometry is built relative to the corridor origin (group position) for Float32 precision.
 *
 * Materials are never invented here: the caller supplies one per slot (the renderer binds the real
 * PBR sets, e.g. `gravel_ballast`); a missing slot is an explicit error.
 */

import {
  BoxGeometry,
  CylinderGeometry,
  Group,
  InstancedMesh,
  type Material,
  Matrix4,
  Mesh,
  Quaternion,
  Vector3,
} from 'three';
import type { GroundSampler } from '../camera/ground.ts';
import {
  createTrackSample,
  type SmoothTrack,
  type TrackSample,
} from '../track-dynamics/smooth-track.ts';
import {
  type BallastSection,
  ballastProfile,
  boxGirderProfile,
  NARROW_GAUGE_M,
  parapetProfile,
  RAIL_HEAD_WIDTH_M,
  RAIL_HEIGHT_M,
  railCentreOffsetM,
  railProfile,
  type ViaductSection,
} from './profiles.ts';
import { appendTube, GeometryBuffers, sweepProfile, sweepStations } from './sweep.ts';

export type TrackMaterialSlot =
  | 'rail_steel'
  | 'sleeper_concrete'
  | 'fastener_steel'
  | 'ballast'
  | 'viaduct_concrete'
  | 'catenary_wire'
  | 'catenary_steel';

export const TRACK_MATERIAL_SLOTS: readonly TrackMaterialSlot[] = [
  'rail_steel',
  'sleeper_concrete',
  'fastener_steel',
  'ballast',
  'viaduct_concrete',
  'catenary_wire',
  'catenary_steel',
];

/** Suggested `@senkiro/world-3d-assets` PBR slots; binding the textures is the renderer's job. */
export const TRACK_MATERIAL_ASSET_HINTS: Readonly<Partial<Record<TrackMaterialSlot, string>>> = {
  ballast: 'gravel_ballast',
  viaduct_concrete: 'wall_concrete',
  catenary_steel: 'metal_plate_brushed',
};

export type TrackCorridorErrorCode = 'MISSING_MATERIAL' | 'MISSING_GROUND' | 'BAD_RANGE';

export class TrackCorridorBuildError extends Error {
  override readonly name = 'TrackCorridorBuildError';
  constructor(
    readonly code: TrackCorridorErrorCode,
    message: string,
  ) {
    super(`${code}: ${message}`);
  }
}

/** A sourced structure span (e.g. OSM `bridge=viaduct`, PLATEAU bridge); no source, no viaduct. */
export interface TrackStructureSpan {
  readonly kind: 'viaduct';
  readonly fromM: number;
  readonly toM: number;
  readonly sourceId: string;
}

export interface SleeperOptions {
  readonly spacingM: number;
  /** Across the track. */
  readonly lengthM: number;
  /** Along the track. */
  readonly widthM: number;
  readonly heightM: number;
  /** Rail pad between rail foot and sleeper top. */
  readonly padM: number;
}

export interface CatenaryOptions {
  /** Contact wire height above rail top. */
  readonly contactHeightM: number;
  /** Messenger above contact wire at the supports. */
  readonly systemHeightM: number;
  /** Shortest dropper at mid-span of a full-length span. */
  readonly minDropperM: number;
  readonly maxSpanM: number;
  readonly minSpanM: number;
  /** Zig-zag of the contact wire at alternate supports. */
  readonly staggerM: number;
  /** Largest allowed mid-ordinate of a straight span chord on curves (sets curve spans). */
  readonly curveAllowanceM: number;
  readonly poleOffsetM: number;
  readonly poleHeightM: number;
  readonly beamHeightM: number;
  readonly dropperSpacingM: number;
  readonly contactRadiusM: number;
  readonly messengerRadiusM: number;
}

export const DEFAULT_SLEEPERS: SleeperOptions = {
  spacingM: 0.625,
  lengthM: 2.0,
  widthM: 0.24,
  heightM: 0.17,
  padM: 0.01,
};

export const DEFAULT_CATENARY: CatenaryOptions = {
  contactHeightM: 5.18,
  systemHeightM: 0.96,
  minDropperM: 0.3,
  maxSpanM: 50,
  minSpanM: 20,
  staggerM: 0.2,
  curveAllowanceM: 0.25,
  poleOffsetM: 3.2,
  poleHeightM: 7.6,
  beamHeightM: 7.25,
  dropperSpacingM: 5,
  contactRadiusM: 0.0062,
  messengerRadiusM: 0.0055,
};

export interface TrackCorridorOptions {
  readonly materials: Readonly<Partial<Record<TrackMaterialSlot, Material>>>;
  readonly fromM?: number;
  readonly toM?: number;
  readonly gaugeM?: number;
  readonly sleepers?: Partial<SleeperOptions>;
  readonly ballast?: Partial<BallastSection>;
  readonly structures?: readonly TrackStructureSpan[];
  readonly viaduct?: Partial<ViaductSection>;
  readonly pierSpacingM?: number;
  /** Ground for viaduct piers; required when viaduct spans are present and piers are enabled. */
  readonly ground?: GroundSampler | null;
  readonly piers?: boolean;
  /** `false` disables the overhead line. */
  readonly catenary?: false | Partial<CatenaryOptions>;
  /** Installed cant from sourced data only; level track when omitted. */
  readonly cantRadAt?: (chainageM: number) => number;
}

export interface CatenaryMast {
  readonly chainageM: number;
  /** Contact-wire support point (scene, absolute). */
  readonly contactSupport: Vector3;
  readonly messengerSupport: Vector3;
  readonly staggerM: number;
}

export interface TrackCorridorStats {
  readonly drawCalls: number;
  readonly triangles: number;
  readonly instances: number;
  readonly sleeperCount: number;
  readonly mastCount: number;
}

export interface TrackCorridor {
  readonly group: Group;
  readonly origin: Vector3;
  readonly fromM: number;
  readonly toM: number;
  readonly rails: Mesh;
  readonly ballast: Mesh;
  readonly sleepers: InstancedMesh;
  readonly fasteners: InstancedMesh;
  readonly viaduct: { girder: Mesh; parapets: Mesh; piers: InstancedMesh | null } | null;
  readonly catenary: {
    wires: Mesh;
    droppers: InstancedMesh;
    poles: InstancedMesh;
    beams: InstancedMesh;
    masts: readonly CatenaryMast[];
  } | null;
  readonly stats: TrackCorridorStats;
  readonly railCentreOffsetM: number;
  dispose(): void;
}

export const DEFAULT_BALLAST: BallastSection = {
  topV: -0.2,
  shoulderHalfWidthM: 1.55,
  bottomV: -0.583,
  slope: 1.8,
};

export const DEFAULT_VIADUCT: ViaductSection = {
  deckTopV: -0.6,
  deckHalfWidthM: 2.8,
  girderDepthM: 2.0,
  bottomHalfWidthM: 1.6,
  parapetHeightM: 1.5,
  parapetThicknessM: 0.25,
};

function requireMaterial(
  materials: TrackCorridorOptions['materials'],
  slot: TrackMaterialSlot,
): Material {
  const m = materials[slot];
  if (!m) {
    throw new TrackCorridorBuildError(
      'MISSING_MATERIAL',
      `No material bound to slot "${slot}"${
        TRACK_MATERIAL_ASSET_HINTS[slot]
          ? ` (expected PBR set ${TRACK_MATERIAL_ASSET_HINTS[slot]})`
          : ''
      }; the corridor does not substitute placeholder materials.`,
    );
  }
  return m;
}

/** Instance basis on the track at `s`: X along the 3D tangent, Y up, Z right, optional cant. */
function trackFrame(
  sample: TrackSample,
  cant: number,
  origin: Vector3,
  out: Matrix4,
  offsetU: number,
  offsetV: number,
): Matrix4 {
  const t = new Vector3(sample.tx, sample.ty, sample.tz);
  const right = new Vector3(-sample.hz, 0, sample.hx);
  const c = Math.cos(cant);
  const s = Math.sin(cant);
  const rightC = new Vector3(right.x * c, s, right.z * c);
  const up = new Vector3().crossVectors(rightC, t).normalize();
  const r = new Vector3().crossVectors(t, up).normalize();
  out.makeBasis(t, up, r);
  out.setPosition(
    sample.x - origin.x + r.x * offsetU + up.x * offsetV,
    sample.y - origin.y + r.y * offsetU + up.y * offsetV,
    sample.z - origin.z + r.z * offsetU + up.z * offsetV,
  );
  return out;
}

function trianglesOf(mesh: Mesh): number {
  const g = mesh.geometry;
  const per = g.index ? g.index.count / 3 : g.getAttribute('position').count / 3;
  return mesh instanceof InstancedMesh ? per * mesh.count : per;
}

export function buildTrackCorridor(
  track: SmoothTrack,
  options: TrackCorridorOptions,
): TrackCorridor {
  const fromM = options.fromM ?? 0;
  const toM = options.toM ?? track.lengthM;
  if (!(Number.isFinite(fromM) && Number.isFinite(toM) && toM - fromM >= 2)) {
    throw new TrackCorridorBuildError(
      'BAD_RANGE',
      `Corridor range [${fromM}, ${toM}] is too short.`,
    );
  }
  if (!track.closed && (fromM < 0 || toM > track.lengthM + 1e-9)) {
    throw new TrackCorridorBuildError('BAD_RANGE', 'Corridor range exceeds the open track.');
  }
  const mats = options.materials;
  const railMat = requireMaterial(mats, 'rail_steel');
  const sleeperMat = requireMaterial(mats, 'sleeper_concrete');
  const fastenerMat = requireMaterial(mats, 'fastener_steel');
  const ballastMat = requireMaterial(mats, 'ballast');
  const spans = (options.structures ?? [])
    .map((sp) => ({ ...sp, fromM: Math.max(sp.fromM, fromM), toM: Math.min(sp.toM, toM) }))
    .filter((sp) => sp.toM - sp.fromM >= 2);
  for (const sp of options.structures ?? []) {
    if (sp.sourceId.trim().length === 0) {
      throw new TrackCorridorBuildError('BAD_RANGE', 'Structure spans must cite a source id.');
    }
  }
  const viaductMat = spans.length > 0 ? requireMaterial(mats, 'viaduct_concrete') : null;
  const catOpts =
    options.catenary === false ? null : { ...DEFAULT_CATENARY, ...(options.catenary ?? {}) };
  const wireMat = catOpts ? requireMaterial(mats, 'catenary_wire') : null;
  const steelMat = catOpts ? requireMaterial(mats, 'catenary_steel') : null;
  const piersOn = options.piers ?? true;
  if (spans.length > 0 && piersOn && !options.ground) {
    throw new TrackCorridorBuildError(
      'MISSING_GROUND',
      'Viaduct piers need a ground sampler (terrain.bin); pass `ground` or set `piers: false`.',
    );
  }

  const sample = createTrackSample();
  track.sample(fromM, sample);
  const origin = new Vector3(Math.round(sample.x), Math.round(sample.y), Math.round(sample.z));
  const cantAt = options.cantRadAt ?? null;
  const stations = sweepStations(track, fromM, toM, origin, cantAt);
  const gauge = options.gaugeM ?? NARROW_GAUGE_M;
  const railOffset = railCentreOffsetM(gauge, RAIL_HEAD_WIDTH_M);
  const group = new Group();
  group.name = 'track-corridor';
  group.position.copy(origin);

  // Rails.
  const railBuf = new GeometryBuffers();
  const rail = railProfile();
  sweepProfile(stations, rail, true, railBuf, railOffset);
  sweepProfile(stations, rail, true, railBuf, -railOffset);
  const rails = new Mesh(railBuf.toGeometry(), railMat);
  rails.name = 'track-rails';
  rails.castShadow = true;
  rails.receiveShadow = true;

  // Ballast bed.
  const ballastSection = { ...DEFAULT_BALLAST, ...(options.ballast ?? {}) };
  const ballastBuf = new GeometryBuffers();
  sweepProfile(stations, ballastProfile(ballastSection), false, ballastBuf);
  const ballast = new Mesh(ballastBuf.toGeometry(), ballastMat);
  ballast.name = 'track-ballast';
  ballast.receiveShadow = true;

  // Sleepers and fastenings.
  const sl = { ...DEFAULT_SLEEPERS, ...(options.sleepers ?? {}) };
  const sleeperTopV = -RAIL_HEIGHT_M - sl.padM;
  const sleeperCount = Math.max(0, Math.floor((toM - fromM) / sl.spacingM));
  const sleepers = new InstancedMesh(
    new BoxGeometry(sl.widthM, sl.heightM, sl.lengthM),
    sleeperMat,
    sleeperCount,
  );
  sleepers.name = 'track-sleepers';
  sleepers.receiveShadow = true;
  const fasteners = new InstancedMesh(
    new BoxGeometry(0.07, 0.04, 0.05),
    fastenerMat,
    sleeperCount * 4,
  );
  fasteners.name = 'track-fasteners';
  const m = new Matrix4();
  for (let k = 0; k < sleeperCount; k += 1) {
    const s = fromM + (k + 0.5) * sl.spacingM;
    track.sample(s, sample);
    const cant = cantAt ? cantAt(s) : 0;
    sleepers.setMatrixAt(k, trackFrame(sample, cant, origin, m, 0, sleeperTopV - sl.heightM / 2));
    let f = 0;
    for (const side of [-1, 1]) {
      for (const inset of [-0.085, 0.085]) {
        fasteners.setMatrixAt(
          k * 4 + f,
          trackFrame(sample, cant, origin, m, side * railOffset + inset, -RAIL_HEIGHT_M + 0.012),
        );
        f += 1;
      }
    }
  }
  sleepers.instanceMatrix.needsUpdate = true;
  fasteners.instanceMatrix.needsUpdate = true;
  sleepers.computeBoundingSphere();
  fasteners.computeBoundingSphere();
  group.add(ballast, sleepers, fasteners, rails);

  // Viaduct spans.
  let viaduct: TrackCorridor['viaduct'] = null;
  if (spans.length > 0 && viaductMat) {
    const vs = { ...DEFAULT_VIADUCT, ...(options.viaduct ?? {}) };
    const girderBuf = new GeometryBuffers();
    const parapetBuf = new GeometryBuffers();
    const pierFrames: Matrix4[] = [];
    const pierSpacing = options.pierSpacingM ?? 24;
    for (const sp of spans) {
      const st = sweepStations(track, sp.fromM, sp.toM, origin, cantAt);
      sweepProfile(st, boxGirderProfile(vs), true, girderBuf);
      sweepProfile(st, parapetProfile(vs, 1), true, parapetBuf);
      sweepProfile(st, parapetProfile(vs, -1), true, parapetBuf);
      if (piersOn && options.ground) {
        for (let s = sp.fromM + pierSpacing / 2; s < sp.toM; s += pierSpacing) {
          track.sample(s, sample);
          const groundY = options.ground.heightAt(sample.x, sample.z);
          if (groundY === null) {
            throw new TrackCorridorBuildError(
              'MISSING_GROUND',
              `No ground height under the viaduct pier at chainage ${s.toFixed(1)} m.`,
            );
          }
          const bottomY = sample.y + vs.deckTopV - vs.girderDepthM;
          const height = bottomY - groundY;
          if (height < 0.5) {
            continue;
          }
          const yaw = Math.atan2(-sample.hz, sample.hx);
          pierFrames.push(
            new Matrix4().compose(
              new Vector3(
                sample.x - origin.x,
                (bottomY + groundY) / 2 - origin.y,
                sample.z - origin.z,
              ),
              new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), yaw),
              new Vector3(1, height, 1),
            ),
          );
        }
      }
    }
    const girder = new Mesh(girderBuf.toGeometry(), viaductMat);
    girder.name = 'viaduct-girder';
    girder.castShadow = true;
    girder.receiveShadow = true;
    const parapets = new Mesh(parapetBuf.toGeometry(), viaductMat);
    parapets.name = 'viaduct-parapets';
    parapets.castShadow = true;
    parapets.receiveShadow = true;
    let piers: InstancedMesh | null = null;
    if (pierFrames.length > 0) {
      piers = new InstancedMesh(new BoxGeometry(1.6, 1, 2.4), viaductMat, pierFrames.length);
      piers.name = 'viaduct-piers';
      piers.castShadow = true;
      for (let i = 0; i < pierFrames.length; i += 1) {
        piers.setMatrixAt(i, pierFrames[i] as Matrix4);
      }
      piers.instanceMatrix.needsUpdate = true;
      piers.computeBoundingSphere();
      group.add(piers);
    }
    group.add(girder, parapets);
    viaduct = { girder, parapets, piers };
  }

  // Overhead line.
  let catenary: TrackCorridor['catenary'] = null;
  if (catOpts && wireMat && steelMat) {
    catenary = buildCatenary(track, fromM, toM, origin, spans, catOpts, wireMat, steelMat, group);
  }

  const meshes: Mesh[] = [];
  group.traverse((o) => {
    if (o instanceof Mesh) {
      meshes.push(o);
    }
  });
  const stats: TrackCorridorStats = {
    drawCalls: meshes.length,
    triangles: meshes.reduce((sum, mesh) => sum + trianglesOf(mesh), 0),
    instances: meshes.reduce(
      (sum, mesh) => sum + (mesh instanceof InstancedMesh ? mesh.count : 0),
      0,
    ),
    sleeperCount,
    mastCount: catenary?.masts.length ?? 0,
  };
  return {
    group,
    origin,
    fromM,
    toM,
    rails,
    ballast,
    sleepers,
    fasteners,
    viaduct,
    catenary,
    stats,
    railCentreOffsetM: railOffset,
    dispose() {
      for (const mesh of meshes) {
        mesh.geometry.dispose();
        if (mesh instanceof InstancedMesh) {
          mesh.dispose();
        }
      }
    },
  };
}

/** Span length allowed at `s`: straight chords may stray at most `curveAllowanceM` from the track. */
function spanAt(track: SmoothTrack, s: number, toM: number, o: CatenaryOptions): number {
  let maxK = 0;
  const sample = createTrackSample();
  for (let d = 0; d <= o.maxSpanM; d += track.spacingM) {
    track.sample(Math.min(s + d, toM), sample);
    maxK = Math.max(maxK, Math.abs(sample.curvature));
  }
  const byCurve = maxK > 0 ? Math.sqrt((8 * o.curveAllowanceM) / maxK) : o.maxSpanM;
  return Math.min(o.maxSpanM, Math.max(o.minSpanM, byCurve));
}

function buildCatenary(
  track: SmoothTrack,
  fromM: number,
  toM: number,
  origin: Vector3,
  spans: readonly TrackStructureSpan[],
  o: CatenaryOptions,
  wireMat: Material,
  steelMat: Material,
  group: Group,
): NonNullable<TrackCorridor['catenary']> {
  const chainages: number[] = [fromM];
  while ((chainages[chainages.length - 1] as number) < toM - 1e-6) {
    const s = chainages[chainages.length - 1] as number;
    const next = s + spanAt(track, s, toM, o);
    // Avoid a stub span at the end: stretch the last regular span instead.
    chainages.push(next > toM - o.minSpanM * 0.5 ? toM : next);
  }
  const sample = createTrackSample();
  const masts: CatenaryMast[] = [];
  const poleFrames: Matrix4[] = [];
  const beamFrames: Matrix4[] = [];
  const up = new Vector3(0, 1, 0);
  for (let i = 0; i < chainages.length; i += 1) {
    const s = chainages[i] as number;
    track.sample(s, sample);
    const right = new Vector3(-sample.hz, 0, sample.hx);
    const base = new Vector3(sample.x, sample.y, sample.z);
    const stagger = (i % 2 === 0 ? 1 : -1) * o.staggerM;
    const contact = base
      .clone()
      .addScaledVector(right, stagger)
      .addScaledVector(up, o.contactHeightM);
    const messenger = contact.clone().addScaledVector(up, o.systemHeightM);
    masts.push({
      chainageM: s,
      contactSupport: contact,
      messengerSupport: messenger,
      staggerM: stagger,
    });
    const onViaduct = spans.some((sp) => s >= sp.fromM && s <= sp.toM);
    const baseV = onViaduct ? DEFAULT_VIADUCT.deckTopV : DEFAULT_BALLAST.bottomV;
    const poleLen = o.poleHeightM - baseV;
    const yaw = Math.atan2(-sample.hz, sample.hx);
    const q = new Quaternion().setFromAxisAngle(up, yaw);
    for (const side of [-1, 1]) {
      const p = base.clone().addScaledVector(right, side * o.poleOffsetM);
      p.y += baseV + poleLen / 2;
      poleFrames.push(new Matrix4().compose(p.sub(origin), q, new Vector3(1, poleLen, 1)));
    }
    const beamCentre = base.clone();
    beamCentre.y += o.beamHeightM;
    beamFrames.push(
      new Matrix4().compose(beamCentre.sub(origin), q, new Vector3(1, 1, 2 * o.poleOffsetM + 0.3)),
    );
  }

  const wireBuf = new GeometryBuffers();
  const contactLine = masts.map((mt) => mt.contactSupport.clone().sub(origin));
  appendTube(contactLine, o.contactRadiusM, 6, wireBuf);
  const messengerLine: Vector3[] = [];
  const dropperFrames: Matrix4[] = [];
  const identity = new Quaternion();
  for (let i = 0; i + 1 < masts.length; i += 1) {
    const a = masts[i] as CatenaryMast;
    const b = masts[i + 1] as CatenaryMast;
    const spanLen = a.contactSupport.distanceTo(b.contactSupport);
    const sag = (o.systemHeightM - o.minDropperM) * Math.min(1, (spanLen / o.maxSpanM) ** 2);
    const steps = Math.max(2, Math.ceil(spanLen / 2.5));
    for (let k = i === 0 ? 0 : 1; k <= steps; k += 1) {
      const t = k / steps;
      const p = new Vector3().lerpVectors(a.messengerSupport, b.messengerSupport, t);
      p.y -= 4 * sag * t * (1 - t);
      messengerLine.push(p.sub(origin));
    }
    const drops = Math.floor(spanLen / o.dropperSpacingM);
    for (let k = 1; k < drops; k += 1) {
      const t = (k * o.dropperSpacingM) / spanLen;
      const bottom = new Vector3().lerpVectors(a.contactSupport, b.contactSupport, t);
      const top = new Vector3().lerpVectors(a.messengerSupport, b.messengerSupport, t);
      top.y -= 4 * sag * t * (1 - t);
      const len = top.y - bottom.y;
      if (len <= 0.05) {
        continue;
      }
      const mid = bottom.clone().add(top).multiplyScalar(0.5).sub(origin);
      dropperFrames.push(new Matrix4().compose(mid, identity, new Vector3(1, len, 1)));
    }
  }
  appendTube(messengerLine, o.messengerRadiusM, 6, wireBuf);
  const wires = new Mesh(wireBuf.toGeometry(), wireMat);
  wires.name = 'catenary-wires';
  const instanced = (name: string, geometry: BoxGeometry | CylinderGeometry, frames: Matrix4[]) => {
    const mesh = new InstancedMesh(geometry, steelMat, frames.length);
    mesh.name = name;
    mesh.castShadow = true;
    for (let i = 0; i < frames.length; i += 1) {
      mesh.setMatrixAt(i, frames[i] as Matrix4);
    }
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
    return mesh;
  };
  const droppers = instanced(
    'catenary-droppers',
    new CylinderGeometry(0.004, 0.004, 1, 4),
    dropperFrames,
  );
  const poles = instanced('catenary-poles', new BoxGeometry(0.3, 1, 0.3), poleFrames);
  const beams = instanced('catenary-beams', new BoxGeometry(0.25, 0.4, 1), beamFrames);
  group.add(wires, droppers, poles, beams);
  return { wires, droppers, poles, beams, masts };
}
