import {
  type EntityIdPrefix,
  isSkId,
  type PhysicalTrack,
  type LocalMetricPosition as Point,
  type SkId,
  type StationHubDataset,
  type StationLink,
  type StoppingAnchor,
} from '@senkiro/contracts';
import { z } from 'zod';

import { SHINJUKU_TRACK_14_ID } from './corridor.ts';
import { TOKYO_CORRIDOR_FRAME, wgs84ToLocal } from './spatial-frame.ts';
import { sampleTrack } from './track.ts';
import { norm, sub } from './vector.ts';

const COMPLEX_ID = 'sk:complex:kanto:shinjuku';
const TRACK_PLACE_ID = 'sk:place:shinjuku:jr-east-shinjuku-13-14';
const TRACK_LEVEL_ID = 'sk:level:shinjuku:jr-east-shinjuku-1f';
const NORTH_ELEVATOR_ID = 'sk:link:shinjuku:jr-elevator-l';
const OUTDOOR_DISTRICTS_BLOCKED = [
  'sk:place:shinjuku:west-exit-underground-plaza',
  'sk:place:shinjuku:subnade-underground-mall',
] as const;

function id<T extends EntityIdPrefix>(kind: T) {
  return z.custom<SkId<T>>((value) => isSkId(value, kind));
}

const pair = z.tuple([z.number(), z.number()]);
const coefficients = z.tuple([z.number(), z.number(), z.number()]);
const control = z.object({
  id: z.string(),
  role: z.enum([
    'control',
    'independent_check',
    'independent_check_centerline_offset',
    'out_of_hull_stretch_stress',
  ]),
  placeId: id('place'),
  levelId: id('level'),
  worldLonLat: pair,
  localEastNorthM: pair,
  groundDemM: z.number(),
  schematicXZ: pair,
  affineResidualUnits: z.number().nonnegative(),
});
const evidenceSchema = z.object({
  dispatchId: z.literal('P3.5-3D-W0-S2'),
  stationPlatformChecks: z.object({
    shinjukuTrack14: z.object({
      stationId: id('station'),
      complexId: z.literal(COMPLEX_ID),
      levelId: z.literal(TRACK_LEVEL_ID),
      placeId: z.literal(TRACK_PLACE_ID),
      trackNumber: z.literal('14'),
      placeTrackSide: z.literal('z+'),
    }),
  }),
  shinjukuAnchorTransform: z.object({
    affineFitJrCore: z.object({ sxFromLocalEN: coefficients, szFromLocalEN: coefficients }),
    controlPoints: z.array(control).min(3),
    checkPoints: z.array(control).min(1),
  }),
  indoorLinksAndStreetExits: z.object({
    platform13_14ToNorthConcourse: z.array(
      z.object({
        linkId: id('link'),
        kind: z.enum(['elevator', 'stairs', 'escalator']),
        stepFree: z.boolean(),
        hasSteps: z.boolean().nullable(),
      }),
    ),
    verifiedStreetExitCandidates: z.array(
      z.object({
        placeId: id('place'),
        streetLevelPlaceId: id('place'),
        entranceLinkId: id('link'),
        worldLonLat: pair,
        groundDemM: z.number(),
        stepFree: z.boolean().nullable(),
        eligibleForStepFreeMode: z.boolean(),
        requires2fRouteVia: id('link').optional(),
      }),
    ),
    undergroundMallExclusionZones: z.array(z.object({ placeId: id('place') })),
  }),
});

export interface IndoorAnchor {
  readonly hub: 'shinjuku';
  readonly levelId: SkId<'level'>;
  readonly placeId: SkId<'place'>;
  readonly trackNumber?: '13' | '14';
}

function isVerifiedStepFree(link: StationLink | undefined): boolean {
  return (
    link?.connection === 'verified' &&
    link.stepFree === true &&
    link.hasSteps !== true &&
    link.kind !== 'stairs' &&
    link.kind !== 'escalator'
  );
}

function localGround([lon, lat]: readonly [number, number], heightM: number): Point {
  return wgs84ToLocal(
    { lon, lat },
    { heightKind: 'orthometric_tp', geoidModelApplied: null, heightM },
  );
}

/** Uses IDs for actual transitions. The archived affine fit only measures residuals. */
export function createShinjukuAnchorMap(
  rawEvidence: unknown,
  station: Pick<StationHubDataset, 'complex' | 'levels' | 'places' | 'links'>,
) {
  if (station.complex.id !== COMPLEX_ID) {
    throw new RangeError('Expected the Shinjuku station graph');
  }
  const evidence = evidenceSchema.parse(rawEvidence);
  const places = new Map(station.places.map((place) => [place.id, place]));
  const links = new Map(station.links.map((link) => [link.id, link]));
  const levels = new Set(station.levels.map((level) => level.id));
  const indoor = evidence.indoorLinksAndStreetExits;
  const excludedPlaces = new Set<SkId<'place'>>([
    ...OUTDOOR_DISTRICTS_BLOCKED,
    ...indoor.undergroundMallExclusionZones.map(({ placeId }) => placeId),
  ]);
  const { affineFitJrCore, controlPoints, checkPoints } = evidence.shinjukuAnchorTransform;
  const residuals = [...controlPoints, ...checkPoints].map((point) => {
    const place = places.get(point.placeId);
    const [east, north] = point.localEastNorthM;
    const [x, z] = point.schematicXZ;
    const apply = ([e, n, bias]: readonly [number, number, number]) => e * east + n * north + bias;
    const affineResidualUnits = Math.hypot(
      apply(affineFitJrCore.sxFromLocalEN) - x,
      apply(affineFitJrCore.szFromLocalEN) - z,
    );
    return {
      id: point.id,
      role: point.role,
      placeId: point.placeId,
      affineResidualUnits,
      archivedResidualUnits: point.affineResidualUnits,
      schematicResidualUnits:
        place?.levelId === point.levelId
          ? Math.hypot(place.anchor.x - x, place.anchor.z - z)
          : null,
    };
  });

  const exits = indoor.verifiedStreetExitCandidates.flatMap((candidate) => {
    const place = places.get(candidate.placeId);
    const street = places.get(candidate.streetLevelPlaceId);
    const link = links.get(candidate.entranceLinkId);
    const control = [...controlPoints, ...checkPoints].find(
      (point) => point.placeId === candidate.placeId,
    );
    const diagnostic = residuals.find(({ id }) => id === control?.id);
    if (
      !place ||
      !street ||
      !levels.has(place.levelId) ||
      !levels.has(street.levelId) ||
      excludedPlaces.has(place.id) ||
      excludedPlaces.has(street.id) ||
      link?.connection !== 'verified' ||
      link.direction !== 'both' ||
      link.fromPlaceId !== place.id ||
      link.toPlaceId !== street.id ||
      !control ||
      diagnostic?.schematicResidualUnits === null ||
      diagnostic?.schematicResidualUnits === undefined ||
      diagnostic.schematicResidualUnits > 0.01 ||
      Math.abs(control.groundDemM - candidate.groundDemM) > 0.01
    ) {
      return [];
    }
    const world = localGround(candidate.worldLonLat, candidate.groundDemM);
    const observed = localGround(control.worldLonLat, control.groundDemM);
    if (norm(sub(world, observed)) > 0.01) {
      return [];
    }
    const via = candidate.requires2fRouteVia ? links.get(candidate.requires2fRouteVia) : undefined;
    return [
      {
        target: {
          hub: 'shinjuku',
          placeId: place.id,
          levelId: place.levelId,
        } satisfies IndoorAnchor,
        streetLevelPlaceId: street.id,
        entranceLinkId: link.id,
        world,
        worldHeightKind: 'ground_dem' as const,
        stepFree:
          candidate.stepFree === true &&
          candidate.eligibleForStepFreeMode &&
          isVerifiedStepFree(link) &&
          (candidate.requires2fRouteVia === undefined ||
            (via?.kind === 'elevator' && isVerifiedStepFree(via))),
        requires2fRouteVia: candidate.requires2fRouteVia ?? null,
      },
    ];
  });

  const platform = places.get(TRACK_PLACE_ID);
  function platformTarget(trackNumber: '13' | '14') {
    const expectedSide = trackNumber === '14' ? 'z+' : 'z-';
    const side = platform?.tracks?.find(({ number }) => number === trackNumber)?.side;
    if (
      platform?.levelId !== TRACK_LEVEL_ID ||
      !levels.has(TRACK_LEVEL_ID) ||
      side !== expectedSide
    ) {
      return null;
    }
    return {
      hub: 'shinjuku',
      placeId: TRACK_PLACE_ID,
      levelId: TRACK_LEVEL_ID,
      trackNumber,
      side,
    } as const;
  }

  function platformWorld(target: IndoorAnchor, track: PhysicalTrack, stop: StoppingAnchor) {
    const verified = evidence.stationPlatformChecks.shinjukuTrack14;
    if (
      !platformTarget('14') ||
      target.hub !== 'shinjuku' ||
      target.trackNumber !== verified.trackNumber ||
      target.levelId !== verified.levelId ||
      target.placeId !== verified.placeId ||
      stop.trackNumber !== verified.trackNumber ||
      stop.placeId !== verified.placeId ||
      stop.levelId !== verified.levelId ||
      stop.complexId !== verified.complexId ||
      stop.stationId !== verified.stationId ||
      stop.physicalTrackId !== SHINJUKU_TRACK_14_ID ||
      track.physicalTrackId !== stop.physicalTrackId ||
      track.frameId !== TOKYO_CORRIDOR_FRAME.frameId
    ) {
      return null;
    }
    return sampleTrack(track, stop.arcSM).position;
  }

  return {
    residuals,
    platformTarget,
    platformWorld,
    platformFromWorld(
      world: Point,
      track: PhysicalTrack,
      stop: StoppingAnchor,
      toleranceM: number,
    ) {
      const target = platformTarget('14');
      const expected = target && platformWorld(target, track, stop);
      return expected &&
        Number.isFinite(toleranceM) &&
        toleranceM >= 0 &&
        norm(sub(expected, world)) <= toleranceM
        ? target
        : null;
    },
    worldFromExit(target: IndoorAnchor, stepFreeOnly = false) {
      return (
        exits.find(
          (exit) =>
            target.hub === 'shinjuku' &&
            target.trackNumber === undefined &&
            exit.target.placeId === target.placeId &&
            exit.target.levelId === target.levelId &&
            (!stepFreeOnly || exit.stepFree),
        ) ?? null
      );
    },
    exitFromWorld(world: Point, toleranceM: number, stepFreeOnly = false) {
      if (!(Number.isFinite(toleranceM) && toleranceM >= 0)) {
        return null;
      }
      const matches = exits.filter(
        (exit) => (!stepFreeOnly || exit.stepFree) && norm(sub(exit.world, world)) <= toleranceM,
      );
      return matches.length === 1 ? (matches[0] ?? null) : null;
    },
    northConcourseLinks: indoor.platform13_14ToNorthConcourse.map((link) => {
      const actual = links.get(link.linkId);
      return {
        id: link.linkId,
        kind: link.kind,
        stepFree:
          link.linkId === NORTH_ELEVATOR_ID &&
          link.kind === 'elevator' &&
          link.stepFree &&
          link.hasSteps === false &&
          actual?.kind === 'elevator' &&
          isVerifiedStepFree(actual),
        boarding: link.linkId === NORTH_ELEVATOR_ID ? { carNumber: 4, doorNumber: 2 } : null,
      };
    }),
    isExcludedPlace: (placeId: SkId<'place'>) => excludedPlaces.has(placeId),
  };
}
