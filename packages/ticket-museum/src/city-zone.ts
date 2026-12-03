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
  readonly zoneKey: 'kyoto' | 'osaka' | 'kobe';
  readonly clauseNumber: 4 | 5 | 6;
  readonly centralStationId: SkId<'station'>;
  readonly names: LocalizedNames;
  readonly ruleRef: string;
  readonly stationIds: ReadonlySet<SkId<'station'>>;
}

/**
 * Verified JR Passenger Operating Rules (旅客営業規則 第2編第3章 第86条第1項)
 * specific city-zone definitions and station memberships present in the Kansai track graph.
 * Official reference: https://www.jreast.co.jp/ryokaku/02_hen/03_syo/02_setsu/13.html
 *   - 第4号: 京都市内 (central station: 京都)
 *   - 第5号: 大阪市内 (central station: 大阪)
 *   - 第6号: 神戸市内 (central station: 神戸)
 */
export const VERIFIED_JR_CITY_ZONES: readonly CityZoneDefinition[] = [
  {
    zoneKey: 'kyoto',
    clauseNumber: 4,
    centralStationId: 'sk:station:kansai:jr-west-kyoto',
    names: makeLocalizedNames({
      ja: '京都市内',
      ja_kana: 'きょうとしない',
      en: 'Kyoto City Zone',
      zh: '京都市内',
    }),
    ruleRef: 'JR旅客営業規則 第86条第1項第4号（特定都区市内：京都市内・中心駅：京都）',
    stationIds: new Set<SkId<'station'>>([
      'sk:station:kansai:jr-central-kyoto',
      'sk:station:kansai:jr-west-kyoto',
      'sk:station:kansai:jr-west-tofukuji',
      'sk:station:kansai:jr-west-yamashina',
    ]),
  },
  {
    zoneKey: 'osaka',
    clauseNumber: 5,
    centralStationId: 'sk:station:kansai:jr-west-osaka',
    names: makeLocalizedNames({
      ja: '大阪市内',
      ja_kana: 'おおさかしない',
      en: 'Osaka City Zone',
      zh: '大阪市内',
    }),
    ruleRef: 'JR旅客営業規則 第86条第1項第5号（特定都区市内：大阪市内・中心駅：大阪）',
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
    zoneKey: 'kobe',
    clauseNumber: 6,
    centralStationId: 'sk:station:kansai:jr-west-kobe',
    names: makeLocalizedNames({
      ja: '神戸市内',
      ja_kana: 'こうべしない',
      en: 'Kobe City Zone',
      zh: '神户市内',
    }),
    ruleRef: 'JR旅客営業規則 第86条第1項第6号（特定都区市内：神戸市内・中心駅：神戸）',
    stationIds: new Set<SkId<'station'>>([
      'sk:station:kansai:jr-west-kobe',
      'sk:station:kansai:jr-west-sannomiya',
    ]),
  },
];

/**
 * Verified JR Article 86 billing evidence required before a city-zone label may replace
 * an endpoint's actual station name. Any missing, non-finite, or unconfirmed field
 * forces fail-closed fallback to the exact station name.
 */
export interface JrArticle86EndpointEvidence {
  readonly isVerifiedJrOrdinaryJourney: boolean;
  /** Official operating km between the zone's central station and the opposite endpoint. */
  readonly centralStationOperatingKm: number | null;
  /** Optional actual ridden km (kept for honesty/mismatch checks; never overrides central km). */
  readonly actualRiddenKm?: number | null;
  /** Proviso check: false only when verified that the route does NOT exit and re-enter the zone. */
  readonly exitsAndReentersZone: boolean | null;
  readonly evidenceSourceRef: string | null;
}

export interface CityZoneResolutionInput {
  readonly candidate: JourneyTicketCandidate;
  readonly originEvidence?: JrArticle86EndpointEvidence | null;
  readonly destinationEvidence?: JrArticle86EndpointEvidence | null;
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

function isEvidenceEligible(evidence: JrArticle86EndpointEvidence | null | undefined): boolean {
  if (evidence === null || evidence === undefined) {
    return false;
  }
  if (evidence.isVerifiedJrOrdinaryJourney !== true) {
    return false;
  }
  const km = evidence.centralStationOperatingKm;
  if (typeof km !== 'number' || !Number.isFinite(km) || km <= 200) {
    return false;
  }
  if (evidence.exitsAndReentersZone !== false) {
    return false;
  }
  if (
    typeof evidence.evidenceSourceRef !== 'string' ||
    evidence.evidenceSourceRef.trim().length === 0
  ) {
    return false;
  }
  return true;
}

/**
 * Resolves ticket display endpoints without ever altering the underlying ride's
 * actual `originStationId` / `destinationStationId` evidence.
 *
 * City-zone names (`京都市内` / `大阪市内` / `神戸市内`) apply ONLY when:
 * 1. the endpoint station is in `VERIFIED_JR_CITY_ZONES` and origin/destination are not in the same zone;
 * 2. `isVerifiedJrOrdinaryJourney === true`;
 * 3. `centralStationOperatingKm` is finite and strictly `> 200` (actual ridden km alone never suffices);
 * 4. `exitsAndReentersZone === false` (Article 86 proviso: no exiting and re-entering the zone);
 * 5. `evidenceSourceRef` is non-empty.
 * Otherwise, exact station names are preserved.
 */
export function resolveTicketDisplayEndpoints(
  input: CityZoneResolutionInput,
): TicketEndpointResolution {
  const { candidate, originEvidence, destinationEvidence } = input;
  const { ride, originNames, destinationNames } = candidate;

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

  const originApplies = originZone !== null && isEvidenceEligible(originEvidence);
  const destinationApplies = destinationZone !== null && isEvidenceEligible(destinationEvidence);

  const rules = new Set<string>();
  if (originApplies && originZone !== null) {
    rules.add(originZone.ruleRef);
  }
  if (destinationApplies && destinationZone !== null) {
    rules.add(destinationZone.ruleRef);
  }

  return {
    displayOrigin: originApplies && originZone !== null ? originZone.names : originNames,
    displayDestination:
      destinationApplies && destinationZone !== null ? destinationZone.names : destinationNames,
    appliedRuleRef: rules.size > 0 ? [...rules].join(' / ') : null,
    originZoneApplied: originApplies,
    destinationZoneApplied: destinationApplies,
  };
}

export interface BuildTicketFromCandidateInput {
  readonly ticketId: SkId<'ticket'>;
  readonly templateId: CommemorativeTemplateId;
  readonly candidate: JourneyTicketCandidate;
  readonly seatClassLabel?: string | null;
  readonly originEvidence?: JrArticle86EndpointEvidence | null;
  readonly destinationEvidence?: JrArticle86EndpointEvidence | null;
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
    ...(input.originEvidence !== undefined ? { originEvidence: input.originEvidence } : {}),
    ...(input.destinationEvidence !== undefined
      ? { destinationEvidence: input.destinationEvidence }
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
