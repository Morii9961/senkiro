import type {
  FareBillingContext,
  FareRulePackOutcome,
  RegionalFareRulePack,
  ResolvedPath,
  SkId,
  TariffProvider,
} from '@senkiro/contracts';
import type { TrackGraphIndex } from '@senkiro/domain-core';
import { isWithinDates } from '../../engine.ts';
import { jrDistanceFare, jrSpecificFare } from './jr-tariff.ts';
import { explain, fareRule, officialSource } from './sources.ts';

const west = 'sk:operator:jp:jr-west';
const central = 'sk:operator:jp:jr-central';
const biwako = 'sk:line:kansai:jr-west-biwako';
const yasu = 'sk:station:kansai:jr-west-ksj-005772';
const centralLine = 'sk:line:kansai:jr-central-tokaido-shinkansen';
const kyoto = 'sk:station:kansai:jr-west-kyoto';
const shinOsaka = 'sk:station:kansai:jr-west-shinosaka';
const centralKyoto = 'sk:station:kansai:jr-central-kyoto';
const centralShinOsaka = 'sk:station:kansai:jr-central-shinosaka';

const westLines = new Set<string>([
  'sk:line:kansai:jr-west-kyoto',
  'sk:line:kansai:jr-west-kobe',
  biwako,
  'sk:line:kansai:jr-west-loop',
  'sk:line:kansai:jr-west-tozai',
  'sk:line:kansai:jr-west-tokaido-express',
]);

const validFrom = '2025-04-01';
const versions = [
  { ruleVersion: 'jr-kansai-2025-04-01', validFrom, validTo: '2026-03-13' },
  { ruleVersion: 'jr-kansai-2026-03-14', validFrom: '2026-03-14', validTo: null },
] as const;

const westName = 'JR西日本';
const sources = {
  main: officialSource(
    'jr-west-main-line-fares',
    westName,
    'きっぷのルール・幹線普通運賃表 A',
    'https://www.jr-odekake.net/ticket/guide/ebook/pages/pageindices/index18.html',
  ),
  electric: officialSource(
    'jr-west-kansai-electric-fares',
    westName,
    '大阪の電車特定区間の普通運賃表',
    'https://www.jr-odekake.net/railroad/keihanshin-area/assets/pdf/240814_00_futsu.pdf',
  ),
  specific: officialSource(
    'jr-west-kansai-specific-fares',
    westName,
    '特定区間（大阪地区）の運賃表',
    'https://www.jr-odekake.net/railroad/keihanshin-area/assets/pdf/240814_04_tokuteikukan.pdf',
  ),
  suburban: officialSource(
    'jr-west-suburban-rules',
    westName,
    '旅客営業規則 第2編第4章',
    'https://www.jr-odekake.net/ticket/guide/assets/pdf/stipulation/2024/covenant2-04.pdf',
  ),
  suburbanGuide: officialSource(
    'jr-west-suburban-fare-guide',
    westName,
    '大都市近郊区間内のみをご利用になる場合の特例',
    'https://www.jr-odekake.net/ticket/guide/ebook/pages/pageindices/index47.html',
  ),
  business: officialSource(
    'jr-west-fare-calculation-rules',
    westName,
    '旅客営業規則 第2編第3章',
    'https://www.jr-odekake.net/ticket/guide/assets/pdf/stipulation/2026/covenant2-03.pdf',
  ),
  icoca: officialSource(
    'jr-west-icoca-fare-rules',
    westName,
    'ICカード乗車券取扱約款',
    'https://www.jr-odekake.net/icoca/pdf/covenant_iccard.pdf',
  ),
  equivalence: officialSource(
    'jr-central-tokaido-equivalence',
    'JR東海',
    '旅客営業規則 第2編第1章',
    'https://railway.jr-central.co.jp/ticket-rule/cjr-regulation/_pdf/000044970.pdf',
  ),
};

export const kansaiJrSources = Object.values(sources);

const rules = {
  main: fareRule(
    'jr-main-line',
    'jr-west',
    'base_fare',
    sources.main,
    'JR旅客営業規則 第77・84条／運賃表A',
    'Use the JR Central and JR West trunk-line fare bands.',
    validFrom,
  ),
  electric: fareRule(
    'jr-electric-area',
    'jr-west',
    'base_fare',
    sources.electric,
    'JR旅客営業規則 第78・84・140条',
    'Use the Osaka electric-area fare bands including the station accessibility charge.',
    validFrom,
  ),
  specific: fareRule(
    'jr-specific-fare',
    'jr-west',
    'specific_section',
    sources.specific,
    'JR旅客営業規則 第79条第1項・別表第2号イの7',
    'Use the published amount for the qualifying station pair.',
    validFrom,
  ),
  suburban: fareRule(
    'jr-osaka-suburban',
    'jr-west',
    'suburban_area',
    sources.suburban,
    'JR旅客営業規則 第156条第2号ロ・第157条第2項',
    'A non-repeating paper journey within the Osaka suburban area is billed on the least expensive eligible route.',
    validFrom,
  ),
  icoca: fareRule(
    'jr-icoca-standard',
    'jr-west',
    'suburban_area',
    sources.icoca,
    'JR西日本 ICカード乗車券取扱約款 第19条',
    'ICOCA charges the adult one-way fare on the cheapest eligible route, with the shorter distance breaking ties.',
    validFrom,
  ),
  equivalence: fareRule(
    'jr-tokaido-equivalence',
    'jr-central',
    'shinkansen_equivalence',
    sources.equivalence,
    'JR東海 旅客営業規則 第16条／JR西日本 第80条第1項第1号',
    'Kyoto–Shin-Osaka is equivalent to the parallel trunk line for base fares. The Osaka electric area and eligible station-pair fares also apply.',
    validFrom,
  ),
  through: fareRule(
    'jr-west-central-through',
    'jr-west',
    'cross_company',
    sources.business,
    'JR旅客営業規則 第68・80・85条',
    'A continuous ordinary paper journey across JR West and JR Central uses one combined distance and tariff.',
    validFrom,
  ),
};

const endpointTag = 'jr-kansai:endpoint:';
const electricTag = 'jr-kansai:electric';

function equivalentStation(id: SkId<'station'>): SkId<'station'> {
  if (id === centralKyoto) {
    return kyoto;
  }
  if (id === centralShinOsaka) {
    return shinOsaka;
  }
  return id;
}

function complete(path: ResolvedPath): boolean {
  return (
    path.legs.length > 0 &&
    path.totalOperatingKm !== null &&
    path.legs.every(({ operatingKm }) => operatingKm !== null && operatingKm > 0)
  );
}

function isWestLine(graph: TrackGraphIndex, id: SkId<'segment'>): boolean {
  return graph.getSegment(id)?.railLineIds.some((line) => westLines.has(line)) === true;
}

const tariffProviders: TariffProvider[] = versions.map((version) => ({
  ...version,
  id: version.ruleVersion,
  operatorScope: 'jr-west',
  isSynthetic: false,
  disclaimer: null,
  lookupBaseFare({ operatingKm, fareZoneTags }) {
    const endpoints = fareZoneTags
      .filter((tag) => tag.startsWith(endpointTag))
      .map((tag) => tag.slice(endpointTag.length));
    const [origin, destination] = endpoints;
    if (origin && destination) {
      const amountYen = jrSpecificFare(origin, destination);
      if (amountYen !== undefined) {
        return { status: 'OK', amountYen, ruleId: rules.specific.ruleId };
      }
    }
    const electric = fareZoneTags.includes(electricTag);
    return jrDistanceFare(operatingKm, electric, electric ? rules.electric : rules.main);
  },
}));

function electricBiwakoStations(graph: TrackGraphIndex): ReadonlySet<SkId<'station'>> {
  const stations = new Set<SkId<'station'>>([kyoto]);
  const pending: SkId<'station'>[] = [kyoto];
  for (const station of pending) {
    if (station === yasu) {
      continue;
    }
    for (const edge of graph.edgesFrom(station)) {
      if (!edge.segment.railLineIds.includes(biwako) || stations.has(edge.to)) {
        continue;
      }
      stations.add(edge.to);
      pending.push(edge.to);
    }
  }
  return stations;
}

function pricingUnits(
  { request, billedPath }: FareBillingContext,
  graph: TrackGraphIndex,
  electricStations: ReadonlySet<SkId<'station'>>,
) {
  const endpoints = [request.originStationId, request.destinationStationId].map(equivalentStation);
  const operators = billedPath.operatorsInvolved;
  const electric = billedPath.legs.every(
    ({ fromStationId, toStationId, segmentId }) =>
      !graph.getSegment(segmentId)?.railLineIds.includes(biwako) ||
      (electricStations.has(fromStationId) && electricStations.has(toStationId)),
  );
  return [
    {
      operatorId: operators.length === 1 ? (operators[0] ?? null) : null,
      operatorScope: 'jr-west',
      operatingKm: billedPath.totalOperatingKm ?? 0,
      fareZoneTags: [
        ...(electric ? [electricTag] : []),
        ...endpoints.map((id) => `${endpointTag}${id}`),
      ],
    },
  ];
}

function out(status: FareRulePackOutcome['status'], statusReason: string): FareRulePackOutcome {
  return { status, statusReason, billedPath: null, steps: [] };
}

export function createKansaiJrRulePack(graph: TrackGraphIndex): RegionalFareRulePack {
  const electricStations = electricBiwakoStations(graph);
  return {
    id: 'kansai-jr',
    region: 'kansai',
    operatorScopes: ['jr-west', 'jr-central'],
    ruleVersion: versions[1].ruleVersion,
    validFrom,
    validTo: null,
    rules: Object.values(rules),
    fareZoneTags: [],
    tariffProviders,
    resolveRuleVersion(date) {
      return versions.find((version) => isWithinDates(date, version))?.ruleVersion ?? null;
    },
    resolveRoutePreference({ routePreference, originStationId, destinationStationId }) {
      const shinkansenEndpoints = [centralKyoto, centralShinOsaka];
      const usesCentralStation =
        shinkansenEndpoints.includes(originStationId) ||
        shinkansenEndpoints.includes(destinationStationId);
      return routePreference === 'shinkansen' ||
        (routePreference === 'shortest' && usesCentralStation)
        ? { allowShinkansen: true, preferredLineIds: [centralLine] }
        : null;
    },
    appliesTo: () => true,
    evaluate({ request, actualPath }) {
      const { originStationId, destinationStationId } = request;
      if (actualPath.legs.some((leg) => leg.operatorId === central && !leg.isShinkansen)) {
        return out(
          'UNSUPPORTED',
          'JR Central conventional services are outside the fare coverage.',
        );
      }
      if (
        !complete(actualPath) ||
        !actualPath.legs.every((leg) =>
          leg.operatorId === west
            ? isWestLine(graph, leg.segmentId)
            : leg.railLineId === centralLine &&
              [leg.fromStationId, leg.toStationId].includes(centralKyoto) &&
              [leg.fromStationId, leg.toStationId].includes(centralShinOsaka),
        )
      ) {
        return out('MISSING_DATA', 'The path leaves the verified Kansai JR fare coverage.');
      }
      if (
        actualPath.hasRepeatedStationOrSegment ||
        new Set(actualPath.stationIds).size !== actualPath.stationIds.length
      ) {
        return out(
          'NOT_APPLICABLE',
          'A single ordinary JR ticket cannot price a repeated station or track.',
        );
      }

      if (actualPath.usesShinkansen) {
        if (request.ticketType === 'ic_card') {
          return out('UNSUPPORTED', 'Stored-value IC fares do not cover this Shinkansen journey.');
        }
        const steps = [explain(rules.equivalence)];
        if (actualPath.operatorsInvolved.length > 1) {
          const parallel = graph.findShortestTrackPath(kyoto, shinOsaka, {
            operatorFilter: (id) => id === west,
            allowShinkansen: false,
            allowTransfers: false,
          });
          if (
            !parallel ||
            parallel.some(
              (step) =>
                step.kind !== 'track' ||
                step.segment.operatingKm === null ||
                !step.segment.railLineIds.includes('sk:line:kansai:jr-west-kyoto'),
            )
          ) {
            return out(
              'MISSING_DATA',
              'The equivalent Kyoto–Shin-Osaka conventional path is unavailable.',
            );
          }
          const parallelIds = new Set(
            parallel.flatMap((step) => (step.kind === 'track' ? [step.segment.id] : [])),
          );
          if (actualPath.segmentIds.some((id) => parallelIds.has(id))) {
            return out(
              'NOT_APPLICABLE',
              'The Shinkansen and its equivalent conventional line repeat the same track for billing.',
            );
          }
          steps.push(explain(rules.through));
        }
        return {
          status: 'OK',
          statusReason: 'Kansai JR billing path resolved.',
          billedPath: actualPath,
          steps,
        };
      }

      const steps = graph.findShortestTrackPath(originStationId, destinationStationId, {
        operatorFilter: (id) => id === west,
        allowShinkansen: false,
        allowTransfers: false,
      });
      const billedPath = steps && graph.resolveSteps(steps, originStationId);
      if (
        !billedPath ||
        !complete(billedPath) ||
        !billedPath.segmentIds.every((id) => isWestLine(graph, id))
      ) {
        return out('MISSING_DATA', 'The shortest verified Osaka suburban route is unavailable.');
      }
      const explanation = [
        explain(request.ticketType === 'ic_card' ? rules.icoca : rules.suburban),
      ];
      return {
        status: 'OK',
        statusReason: 'Kansai JR billing path resolved.',
        billedPath,
        steps: explanation,
      };
    },
    computeValidityAndStopover() {
      return { validityDays: 1, stopoverAllowed: false };
    },
    pricingUnits: (billing) => pricingUnits(billing, graph, electricStations),
  };
}
