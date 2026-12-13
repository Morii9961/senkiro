import { isSkId, type SkId, type StoppingAnchor } from '@senkiro/contracts';
import { z } from 'zod';

import { TOKYO_CORRIDOR_FRAME, wgs84ToLocal } from './spatial-frame.ts';
import { compilePhysicalTrack, type TrackVertex } from './track.ts';

const controlPoint = z.object({
  id: z.string(),
  lon: z.number(),
  lat: z.number(),
  railTopElevationM: z.null(),
  surfaceObservation: z.object({ type: z.enum(['ground_dem', 'road_surface']) }),
  schematicRailTopRangeM: z.tuple([z.number(), z.number()]),
});

const corridorEvidence = z.object({
  dispatchId: z.literal('P3.5-3D-W0-S2'),
  corridor: z.object({
    direction: z.literal('inner_loop_southbound'),
    operatingKm: z.number().positive(),
    registeredSegmentId: z.custom<SkId<'segment'>>((value) => isSkId(value, 'segment')),
  }),
  corridorControlPoints: z.array(controlPoint).length(9),
});

export const SHINJUKU_TRACK_14_ID = 'shin-okubo-shinjuku-inner-loop-14';

const hardPointKinds: Readonly<Partial<Record<string, TrackVertex['controlPoint']>>> = {
  'CP-01': 'bridgehead',
  'CP-02': 'platform',
  'CP-04': 'bridgehead',
  'CP-05': 'bridgehead',
  'CP-06': 'bridgehead',
  'CP-08': 'platform',
  'CP-09': 'platform',
};

/** Build the schematic direction track directly from the W0 control file.
 * The registered Atlas segment remains a reference. Its centroid tail supplies no tangent.
 */
export function compileShinjukuCorridor(evidence: unknown) {
  const { corridor, corridorControlPoints } = corridorEvidence.parse(evidence);
  const vertices: TrackVertex[] = corridorControlPoints.map((point, i) => {
    const [low, high] = point.schematicRailTopRangeM;
    if (point.id !== `CP-0${i + 1}` || low > high) {
      throw new RangeError('Invalid order or elevation range in W0 corridor controls');
    }
    const schematicElevationM = (low + high) / 2;
    const { x, z: south } = wgs84ToLocal(point, {
      heightKind: 'orthometric_tp',
      geoidModelApplied: null,
      heightM: schematicElevationM,
    });
    const hardPoint = hardPointKinds[point.id];
    return {
      x,
      z: south,
      elevation: {
        kind: 'schematic',
        railTopElevationM: null,
        schematicElevationM,
        basedOn: point.surfaceObservation.type,
      },
      ...(hardPoint && { controlPoint: hardPoint }),
    };
  });
  // The replacement vertices are already ordered southbound; the source reference is reversed.
  return compilePhysicalTrack({
    physicalTrackId: SHINJUKU_TRACK_14_ID,
    frameId: TOKYO_CORRIDOR_FRAME.frameId,
    direction: corridor.direction,
    operatingKm: corridor.operatingKm,
    sections: [
      { vertices: vertices.toReversed(), reversed: true, segmentId: corridor.registeredSegmentId },
    ],
  });
}

type NewStop = Omit<StoppingAnchor, 'arrivalFidelity' | 'doorAlignmentStatus' | 'doorSyncAllowed'>;

export function createSchematicStop(stop: NewStop): StoppingAnchor {
  if (!(Number.isFinite(stop.arcSM) && stop.arcSM >= 0)) {
    throw new RangeError('Invalid stop reference arc length');
  }
  return {
    ...stop,
    arrivalFidelity: 'schematic',
    doorAlignmentStatus: 'unverified',
    doorSyncAllowed: false,
  };
}

/** Lead coupler positions supplied by the demonstration script. */
export function createShinjukuCorridorStops(departureSM: number, arrivalSM: number) {
  if (departureSM >= arrivalSM) {
    throw new RangeError('Corridor stops must follow the direction of travel');
  }
  return {
    departure: createSchematicStop({
      stationId: 'sk:station:kanto:jr-east-shin-okubo',
      complexId: null,
      levelId: null,
      placeId: null,
      trackNumber: '2',
      physicalTrackId: SHINJUKU_TRACK_14_ID,
      stopRefType: 'lead_coupler',
      arcSM: departureSM,
      openingSide: 'right',
      platformDoors: 'installed',
    }),
    arrival: createSchematicStop({
      stationId: 'sk:station:kanto:jr-east-shinjuku',
      complexId: 'sk:complex:kanto:shinjuku',
      levelId: 'sk:level:shinjuku:jr-east-shinjuku-1f',
      placeId: 'sk:place:shinjuku:jr-east-shinjuku-13-14',
      trackNumber: '14',
      physicalTrackId: SHINJUKU_TRACK_14_ID,
      stopRefType: 'lead_coupler',
      arcSM: arrivalSM,
      openingSide: 'left',
      platformDoors: 'none',
    }),
  };
}
