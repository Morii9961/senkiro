import { z } from 'zod';

import type { Provenance } from './base.ts';
import type { SkId } from './ids.ts';

export const GEOID_MODELS = ['GSIGEO2011', 'JPGEO2024'] as const;
export type GeoidModel = (typeof GEOID_MODELS)[number];

export type TaggedHeight =
  | {
      readonly heightKind: 'ellipsoidal_h';
      readonly heightM: number;
      readonly geoidModelApplied: null;
    }
  | {
      readonly heightKind: 'orthometric_tp';
      readonly heightM: number;
      readonly geoidModelApplied: GeoidModel | null;
    }
  | { readonly heightKind: 'unknown'; readonly heightM: null; readonly geoidModelApplied: null };

export interface Zone9Position {
  readonly eastM: number;
  readonly northM: number;
}

export interface LocalMetricPosition {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

export type SpatialFrameSpec = Pick<TaggedHeight, 'heightKind' | 'geoidModelApplied'> & {
  readonly frameId: string;
  readonly horizontalCRS: 'EPSG:6677';
  readonly datum: 'JGD2011/JGD2024';
  readonly verticalDatum: 'TP';
  readonly geoidModel: GeoidModel;
  /** Horizontal Zone IX origin. World Y is always absolute TP height. */
  readonly origin: Zone9Position;
  readonly tileSizeM: 256;
  readonly rebaseThresholdM: 8000;
};

export type RailElevation =
  | {
      readonly kind: 'surveyed';
      readonly railTopElevationM: number;
      readonly provenance: Provenance;
    }
  | {
      readonly kind: 'schematic';
      readonly railTopElevationM: null;
      readonly schematicElevationM: number;
      readonly basedOn: 'ground_dem' | 'road_surface';
    };

export interface PhysicalTrackPoint {
  readonly position: LocalMetricPosition;
  readonly arcSM: number;
  readonly elevation: RailElevation;
  readonly controlPoint?: 'platform' | 'bridgehead' | 'tunnel_portal';
  /** Right rail above left is positive. Null means unverified. */
  readonly cantRad: number | null;
}

export interface PhysicalTrack {
  readonly physicalTrackId: string;
  readonly frameId: string;
  readonly direction: string;
  readonly orderedSegmentRefs: readonly {
    readonly segmentId: SkId<'segment'>;
    readonly reversed: boolean;
  }[];
  /** Cumulative geometric length and stated operating distance have separate sources. */
  readonly lengthM: number;
  readonly operatingKm: number | null;
  readonly points: readonly PhysicalTrackPoint[];
}

export type OpeningSide = 'left' | 'right' | 'unknown';

export interface StoppingAnchor {
  readonly stationId: SkId<'station'>;
  readonly complexId: SkId<'complex'> | null;
  readonly levelId: SkId<'level'> | null;
  readonly placeId: SkId<'place'> | null;
  readonly trackNumber: string;
  readonly physicalTrackId: string;
  readonly stopRefType: 'lead_coupler' | 'lead_body_end';
  readonly arcSM: number;
  readonly openingSide: OpeningSide;
  readonly platformDoors: 'installed' | 'none' | 'unknown';
  readonly arrivalFidelity: 'schematic' | 'surveyed';
  readonly doorAlignmentStatus: 'unverified' | 'aligned' | 'misaligned';
  readonly doorSyncAllowed: boolean;
}

export const RAIL_RUN_FIDELITIES = [
  'demo_synthetic',
  'timetable_estimated',
  'live_interpolated',
] as const;
export type RailRunFidelity = (typeof RAIL_RUN_FIDELITIES)[number];

export interface RailRunSnapshot {
  readonly runId: string;
  readonly fidelity: RailRunFidelity;
  readonly physicalTrackId: string;
  readonly arcSM: number;
  readonly speedMps: number;
}

export const RAIL_SCENE_CAMERAS = ['forward', 'side_window', 'platform_side'] as const;
export type RailSceneCamera = (typeof RAIL_SCENE_CAMERAS)[number];
export const railSceneCameraSchema = z.enum(RAIL_SCENE_CAMERAS);

export interface CorridorCoverageEntry {
  readonly corridorId: string;
  readonly sceneVersion: string;
  readonly fromStationId: SkId<'station'>;
  readonly toStationId: SkId<'station'>;
  readonly physicalTrackId: string;
  readonly cameraPresets: readonly RailSceneCamera[];
  readonly provenance: Provenance;
}

export interface AtlasReturnSnapshot {
  readonly url: string;
  /** WGS84 [longitude, latitude]. */
  readonly center: readonly [number, number];
  readonly zoom: number;
  readonly operatorIds: readonly SkId<'operator'>[];
  readonly stationId: SkId<'station'> | null;
  readonly complexId: SkId<'complex'> | null;
  readonly focusId: string | null;
}
