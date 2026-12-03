import {
  COMMEMORATIVE_WATERMARK,
  type CommemorativeTemplateId,
  type CommemorativeTicket,
  type JourneyTicketCandidate,
  type LocalizedNames,
  makeLocalizedNames,
  type SkId,
} from '@senkiro/contracts';

export interface CityZoneDefinition {
  readonly zoneKey: 'osaka' | 'kyoto' | 'kobe';
  readonly names: LocalizedNames;
  readonly ruleRef: string;
  readonly stationIds: ReadonlySet<SkId<'station'>>;
}

/**
 * Verified JR Passenger Operating Rules (旅客営業規則 第2編第3章 第86条) specific
 * city-zone station memberships present in the Kansai track graph.
 * Stations outside this verified set always fall back to actual station names.
 */
export const VERIFIED_JR_CITY_ZONES: readonly CityZoneDefinition[] = [
  {
    zoneKey: 'osaka',
    names: makeLocalizedNames({
      ja: '大阪市内',
      ja_kana: 'おおさかしない',
      en: 'Osaka City Zone',
      zh: '大阪市内',
    }),
    ruleRef: 'JR旅客営業規則 第86条第1項第7号（特定都区市内：大阪市内）',
    stationIds: new Set<SkId<'station'>>([
      'sk:station:kansai:jr-central-shinosaka',
      'sk:station:kansai:jr-west-shinosaka',
      'sk:station:kansai:jr-west-osaka',
      'sk:station:kansai:jr-west-kitashinchi',
      'sk:station:kansai:jr-west-kyobashi',
      'sk:station:kansai:jr-west-tennoji',
      'sk:station:kansai:jr-west-jr-namba',
    ]),
  },
  {
    zoneKey: 'kyoto',
    names: makeLocalizedNames({
      ja: '京都市内',
      ja_kana: 'きょうとしない',
      en: 'Kyoto City Zone',
      zh: '京都市内',
    }),
    ruleRef: 'JR旅客営業規則 第86条第1項第6号（特定都区市内：京都市内）',
    stationIds: new Set<SkId<'station'>>([
      'sk:station:kansai:jr-central-kyoto',
      'sk:station:kansai:jr-west-kyoto',
      'sk:station:kansai:jr-west-tofukuji',
      'sk:station:kansai:jr-west-yamashina',
    ]),
  },
  {
    zoneKey: 'kobe',
    names: makeLocalizedNames({
      ja: '神戸市内',
      ja_kana: 'こうべしない',
      en: 'Kobe City Zone',
      zh: '神户市内',
    }),
    ruleRef: 'JR旅客営業規則 第86条第1項第8号（特定都区市内：神戸市内）',
    stationIds: new Set<SkId<'station'>>([
      'sk:station:kansai:jr-west-kobe',
      'sk:station:kansai:jr-west-sannomiya',
    ]),
  },
];

export interface CityZoneResolutionInput {
  readonly candidate: JourneyTicketCandidate;
  readonly operatorScope?: 'jr' | 'private' | 'unknown';
  readonly oneWayOperatingKm?: number | null;
}

export interface TicketEndpointResolution {
  readonly displayOrigin: LocalizedNames;
  readonly displayDestination: LocalizedNames;
  readonly appliedRuleRef: string | null;
  readonly originZoneApplied: boolean;
  readonly destinationZoneApplied: boolean;
}

function findVerifiedCityZone(stationId: SkId<'station'>): CityZoneDefinition | null {
  for (const zone of VERIFIED_JR_CITY_ZONES) {
    if (zone.stationIds.has(stationId)) {
      return zone;
    }
  }
  return null;
}

/**
 * Resolves ticket display endpoints without ever altering the underlying ride's
 * actual `originStationId` / `destinationStationId` evidence.
 *
 * City-zone names (`大阪市内` / `京都市内` / `神戸市内`) apply ONLY when:
 * 1. `operatorScope === 'jr'`, AND
 * 2. `oneWayOperatingKm !== null && oneWayOperatingKm > 200` (JR Article 86 threshold), AND
 * 3. the station is in `VERIFIED_JR_CITY_ZONES` and origin/destination are not in the same zone.
 * Otherwise, exact station names are preserved.
 */
export function resolveTicketDisplayEndpoints(
  input: CityZoneResolutionInput,
): TicketEndpointResolution {
  const { candidate, operatorScope = 'unknown', oneWayOperatingKm = null } = input;
  const { ride, originNames, destinationNames } = candidate;

  if (operatorScope !== 'jr' || oneWayOperatingKm === null || oneWayOperatingKm <= 200) {
    return {
      displayOrigin: originNames,
      displayDestination: destinationNames,
      appliedRuleRef: null,
      originZoneApplied: false,
      destinationZoneApplied: false,
    };
  }

  const originZone = findVerifiedCityZone(ride.originStationId);
  const destinationZone = findVerifiedCityZone(ride.destinationStationId);

  if (
    originZone !== null &&
    destinationZone !== null &&
    originZone.zoneKey === destinationZone.zoneKey
  ) {
    return {
      displayOrigin: originNames,
      displayDestination: destinationNames,
      appliedRuleRef: null,
      originZoneApplied: false,
      destinationZoneApplied: false,
    };
  }

  const rules = new Set<string>();
  if (originZone !== null) {
    rules.add(originZone.ruleRef);
  }
  if (destinationZone !== null) {
    rules.add(destinationZone.ruleRef);
  }

  return {
    displayOrigin: originZone ? originZone.names : originNames,
    displayDestination: destinationZone ? destinationZone.names : destinationNames,
    appliedRuleRef: rules.size > 0 ? [...rules].join(' / ') : null,
    originZoneApplied: originZone !== null,
    destinationZoneApplied: destinationZone !== null,
  };
}

export interface BuildTicketFromCandidateInput {
  readonly ticketId: SkId<'ticket'>;
  readonly templateId: CommemorativeTemplateId;
  readonly candidate: JourneyTicketCandidate;
  readonly seatClassLabel?: string | null;
  readonly operatorScope?: 'jr' | 'private' | 'unknown';
  readonly oneWayOperatingKm?: number | null;
}

/**
 * Builds a contract-valid `CommemorativeTicket` from a `JourneyTicketCandidate`.
 * Always locks `nonValidWatermark = COMMEMORATIVE_WATERMARK` and `allowsBarcode = false`.
 */
export function buildCommemorativeTicketFromCandidate(
  input: BuildTicketFromCandidateInput,
): CommemorativeTicket {
  const endpoints = resolveTicketDisplayEndpoints({
    candidate: input.candidate,
    ...(input.operatorScope !== undefined ? { operatorScope: input.operatorScope } : {}),
    ...(input.oneWayOperatingKm !== undefined
      ? { oneWayOperatingKm: input.oneWayOperatingKm }
      : {}),
  });
  const trimmedSeat = input.seatClassLabel?.trim() ?? '';
  const nowDate = input.candidate.ride.travelDate;

  return {
    id: input.ticketId,
    externalIds: {},
    names: makeLocalizedNames({
      ja: `${input.candidate.originNames.ja ?? '—'} → ${input.candidate.destinationNames.ja ?? '—'}`,
      en: `${input.candidate.originNames.en ?? input.candidate.originNames.ja ?? '—'} → ${input.candidate.destinationNames.en ?? input.candidate.destinationNames.ja ?? '—'}`,
      zh: `${input.candidate.originNames.zh ?? input.candidate.originNames.ja ?? '—'} → ${input.candidate.destinationNames.zh ?? input.candidate.destinationNames.ja ?? '—'}`,
    }),
    provenance: {
      sourceIds: [...input.candidate.ride.provenance.sourceIds],
      dataNature: input.candidate.ride.provenance.dataNature,
      lastVerifiedAt: input.candidate.ride.provenance.lastVerifiedAt,
    },
    validFrom: nowDate,
    validTo: null,
    rideId: input.candidate.ride.id,
    templateId: input.templateId,
    displayOrigin: endpoints.displayOrigin,
    displayDestination: endpoints.displayDestination,
    travelDate: nowDate,
    seatClassLabel: trimmedSeat.length > 0 ? trimmedSeat : null,
    nonValidWatermark: COMMEMORATIVE_WATERMARK,
    allowsBarcode: false,
  };
}
