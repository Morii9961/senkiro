import type { LocalMetricPosition, PhysicalTrack } from '@senkiro/contracts';
import {
  compilePhysicalTrack,
  compileShinjukuCorridor,
  TOKYO_CORRIDOR_FRAME,
  type TrackVertex,
} from '@senkiro/rail-3d-core';

/** Minimum north staging buffer from Shin-Okubo CP-02 to fit a full 11-car 220 m E235 consist. */
export const MIN_NORTH_STAGING_BUFFER_M = 220;
export const DEFAULT_NORTH_STAGING_BUFFER_M = 240;

export interface CorridorTrackWithBufferOptions {
  /**
   * Required track length north of Shin-Okubo CP-02 in meters (must be >= 220 m).
   * Defaults to 240 m (220 m E235-000 11-car consist + 20 m staging margin).
   */
  readonly northBufferFromCp02M?: number;
  /** Number of intermediate vertices inserted along the north staging extension (default 2). */
  readonly extensionSteps?: number;
}

export interface CompiledCorridorWithBuffer {
  readonly track: PhysicalTrack;
  readonly warnings: readonly 'ARC_OPERATING_KM_DIVERGENCE'[];
  /** Exact arc length `s` of Shin-Okubo CP-02 along the buffered track (guaranteed >= 220 m). */
  readonly cp02ArcSM: number;
  /** Exact arc length `s` of Shinjuku CP-09 along the buffered track. */
  readonly cp09ArcSM: number;
  /** Total north staging buffer provided north of CP-02 (guaranteed >= 220 m). */
  readonly northBufferFromCp02M: number;
  /** Additional extension length added north of CP-01. */
  readonly northExtensionBeyondCp01M: number;
  /** Local metric position of the northernmost staging boundary. */
  readonly northLimitLocal: LocalMetricPosition;
}

/**
 * Compiles the Shin-Okubo -> Shinjuku Yamanote inner-loop track via `@senkiro/rail-3d-core`,
 * prepending a smooth tangent-aligned north staging buffer ahead of CP-01 so that at least
 * `220 m` (default `240 m`) of track exists north of Shin-Okubo CP-02 for full 11-car E235
 * consist staging (per W1-S1 handoff & W1-S2 M2/M3 release note).
 */
export function compileCorridorTrackWithNorthBuffer(
  w0CorridorEvidence: unknown,
  options: CorridorTrackWithBufferOptions = {},
): CompiledCorridorWithBuffer {
  const requestedBufferM = options.northBufferFromCp02M ?? DEFAULT_NORTH_STAGING_BUFFER_M;
  if (!Number.isFinite(requestedBufferM) || requestedBufferM < MIN_NORTH_STAGING_BUFFER_M) {
    throw new RangeError(
      `northBufferFromCp02M must be >= ${MIN_NORTH_STAGING_BUFFER_M} m to stage a 220 m E235 consist (got ${requestedBufferM}).`,
    );
  }
  const extensionSteps = Math.max(1, Math.floor(options.extensionSteps ?? 2));

  // Compile canonical W0-S2 track via @senkiro/rail-3d-core first to validate W0 evidence strictly.
  const baseCompiled = compileShinjukuCorridor(w0CorridorEvidence);
  const basePoints = baseCompiled.track.points;
  const cp01 = basePoints[0];
  const cp02 = basePoints[1];
  if (cp01 === undefined || cp02 === undefined) {
    throw new Error('Compiled corridor track missing CP-01 or CP-02.');
  }

  const existingCp01ToCp02M = cp02.arcSM - cp01.arcSM;
  const extraNorthM = Math.max(0, requestedBufferM - existingCp01ToCp02M);

  // Unit tangent pointing NORTH from CP-02 through CP-01 (reverse of southbound travel)
  const dx = cp01.position.x - cp02.position.x;
  const dz = cp01.position.z - cp02.position.z;
  const horizLen = Math.hypot(dx, dz);
  if (horizLen < 1e-6) {
    throw new Error('Degenerate CP-01 / CP-02 horizontal separation.');
  }
  const ux = dx / horizLen;
  const uz = dz / horizLen;

  const cp01Elev =
    cp01.elevation.kind === 'surveyed'
      ? cp01.elevation.railTopElevationM
      : cp01.elevation.schematicElevationM;

  const extensionVertices: TrackVertex[] = [];
  if (extraNorthM > 0) {
    for (let step = extensionSteps; step >= 1; step -= 1) {
      const dist = (extraNorthM * step) / extensionSteps;
      extensionVertices.push({
        x: cp01.position.x + ux * dist,
        z: cp01.position.z + uz * dist,
        elevation: {
          kind: 'schematic',
          railTopElevationM: null,
          schematicElevationM: cp01Elev,
          basedOn: 'ground_dem',
        },
      });
    }
  }

  const baseVertices: TrackVertex[] = basePoints.map((pt) => ({
    x: pt.position.x,
    z: pt.position.z,
    elevation: { ...pt.elevation },
    ...(pt.controlPoint !== undefined ? { controlPoint: pt.controlPoint } : {}),
  }));

  const fullVertices = [...extensionVertices, ...baseVertices];
  const segmentRef = baseCompiled.track.orderedSegmentRefs[0];

  const compiled = compilePhysicalTrack({
    physicalTrackId: baseCompiled.track.physicalTrackId,
    frameId: TOKYO_CORRIDOR_FRAME.frameId,
    direction: baseCompiled.track.direction,
    operatingKm: baseCompiled.track.operatingKm,
    sections: [
      {
        vertices: fullVertices.toReversed(),
        reversed: true,
        ...(segmentRef !== undefined ? { segmentId: segmentRef.segmentId } : {}),
      },
    ],
  });

  const cp02Index = extensionVertices.length + 1;
  const cp02Point = compiled.track.points[cp02Index];
  const cp09Point = compiled.track.points.at(-1);
  const northLimitPoint = compiled.track.points[0];

  if (cp02Point === undefined || cp09Point === undefined || northLimitPoint === undefined) {
    throw new Error('Buffered corridor track missing expected control points.');
  }

  return {
    track: compiled.track,
    warnings: compiled.warnings,
    cp02ArcSM: cp02Point.arcSM,
    cp09ArcSM: cp09Point.arcSM,
    northBufferFromCp02M: cp02Point.arcSM,
    northExtensionBeyondCp01M: extraNorthM,
    northLimitLocal: northLimitPoint.position,
  };
}
