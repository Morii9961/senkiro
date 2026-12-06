import {
  type Locale,
  type LocalizedNames,
  makeLocalizedNames,
  resolveLocalizedName,
  type SkId,
} from '@senkiro/contracts';
import { ROLLING_STOCK_CATALOG } from './catalog.ts';

export interface SearchableRollingStockItem {
  readonly id: SkId<'vehicle'>;
  readonly seriesCode: string;
  readonly names: LocalizedNames;
  readonly nickname: LocalizedNames | null;
}

/**
 * Service → series candidates handed to Journey (P3.5-W1-S3) and Exit (P3.5-W2).
 *
 * Source: W0-S1 ledger `docs/mvp-revision-data/facts/airport.md`, claims A-S01…A-S04,
 * A-X01, A-V01…A-V06, A-U01, A-X05. A candidate only says that first-hand material supports
 * the series on that service; it never says which set ran a given train. The user still
 * confirms what they actually rode, and only an explicit confirmation on a specific ride
 * record writes `vehicleSeriesId`.
 *
 * Boundary (A-X05): belonging to the same operator, or appearing in the same catalogue, is a
 * search condition only. A series reached through free-text search is labelled
 * `manual-search` and keeps `inServiceCandidates: false` unless the service rule lists it.
 */
export type ServiceKey =
  | 'jr-west:kanku-rapid'
  | 'jr-west:kishuji-rapid'
  | 'jr-west:haruka'
  | 'jr-west:airport-local'
  | 'jr-west:direct-rapid';

export interface ServiceSeriesCandidate {
  /** Catalogue series, or `null` when the series has no catalogue entry yet (271). */
  readonly seriesId: SkId<'vehicle'> | null;
  readonly externalLabel: LocalizedNames | null;
  /** Ledger claim backing the candidate. */
  readonly claimId: string;
  readonly scope: LocalizedNames;
  readonly evidenceUrl: string;
  readonly validFrom: string | null;
}

export interface ServiceCandidateRule {
  readonly serviceKey: ServiceKey;
  /** Production service IDs; `[]` when the ledger records the production ID as `null`. */
  readonly serviceIds: readonly SkId<'service'>[];
  readonly names: LocalizedNames;
  readonly lineIds: readonly SkId<'line'>[];
  readonly serviceClaimId: string;
  readonly sampleTrains: readonly string[];
  readonly candidates: readonly ServiceSeriesCandidate[];
  /** Why candidates are absent or incomplete. `null` when nothing is missing. */
  readonly evidenceGap: LocalizedNames | null;
}

const AIRPORT_LINE: SkId<'line'> = 'sk:line:kansai:jr-west-kansai-airport';
const HANWA_LINE: SkId<'line'> = 'sk:line:kansai:jr-west-hanwa';
const JR_2018_PDF =
  'https://www.westjr.co.jp/press/article/items/171215_00_keihanshin_1.pdf#page=5';
const JR_225_2011 = 'https://www.westjr.co.jp/press/article/2011/12/page_1183.html';

const n = (zh: string, ja: string, en: string): LocalizedNames =>
  makeLocalizedNames({ zh, ja, en });

const RAPID_223: ServiceSeriesCandidate = {
  seriesId: 'sk:vehicle:jp:jr-west-223',
  externalLabel: null,
  claimId: 'A-V01',
  scope: n(
    '阪和线天王寺—日根野快速的候选车系；当日编组与番台待交路证据',
    '阪和線天王寺―日根野の快速の候補系列。当日の編成・番台は運用資料待ち',
    'Candidate on Hanwa Line rapids Tennoji–Hineno; daily set and sub-series await roster evidence',
  ),
  evidenceUrl: JR_2018_PDF,
  validFrom: '2018-03-17',
};

const RAPID_225: ServiceSeriesCandidate = {
  seriesId: 'sk:vehicle:jp:jr-west-225',
  externalLabel: null,
  claimId: 'A-V02',
  scope: n(
    '225 系 5000 番台用于关空/纪州路快速（2011 公告）；具体车次车组未知',
    '225系5000番台が関空・紀州路快速に充当（2011年発表）。列車ごとの編成は不明',
    '225-5000 assigned to Airport / Kishuji Rapid (2011 notice); per-train sets unknown',
  ),
  evidenceUrl: JR_225_2011,
  validFrom: null,
};

export const SERVICE_CANDIDATE_RULES: readonly ServiceCandidateRule[] = [
  {
    serviceKey: 'jr-west:kanku-rapid',
    serviceIds: [],
    names: n('关空快速', '関空快速', 'Kansai Airport Rapid'),
    lineIds: [AIRPORT_LINE, HANWA_LINE],
    serviceClaimId: 'A-S01',
    sampleTrains: ['5101M', '4120M'],
    candidates: [RAPID_223, RAPID_225],
    evidenceGap: n(
      '生产服务 ID 为 null；0/2500、5100 番台缺 2026-12-04 一手交路（A-V03）',
      '本番サービスIDは null。0/2500・5100番台は 2026-12-04 の一次運用資料なし（A-V03）',
      'Production service ID is null; 0/2500 and 5100 sub-series lack a 2026-12-04 roster (A-V03)',
    ),
  },
  {
    serviceKey: 'jr-west:kishuji-rapid',
    serviceIds: [],
    names: n('纪州路快速', '紀州路快速', 'Kishuji Rapid'),
    lineIds: [HANWA_LINE],
    serviceClaimId: 'A-X01',
    sampleTrains: ['5505H'],
    candidates: [RAPID_223, RAPID_225],
    evidenceGap: n(
      '生产服务 ID 为 null；日根野后往和歌山，不进机场支线',
      '本番サービスIDは null。日根野から和歌山方面で空港支線に入らない',
      'Production service ID is null; runs on to Wakayama after Hineno, not to the airport',
    ),
  },
  {
    serviceKey: 'jr-west:haruka',
    serviceIds: [
      'sk:service:kansai:jr-west-haruka-forward',
      'sk:service:kansai:jr-west-haruka-reverse',
    ],
    names: n('特急 HARUKA', '特急はるか', 'Limited Express HARUKA'),
    lineIds: [AIRPORT_LINE, HANWA_LINE, 'sk:line:kansai:jr-west-tokaido-express'],
    serviceClaimId: 'A-S02',
    sampleTrains: ['1001M', '1002M'],
    candidates: [
      {
        seriesId: 'sk:vehicle:jp:jr-west-281',
        externalLabel: null,
        claimId: 'A-V04',
        scope: n(
          'HARUKA 基本编组常态候选（1994-09-04 起）；当日编组 null',
          'はるかの基本編成の常態候補（1994-09-04〜）。当日の編成は null',
          'Usual HARUKA base set (since 1994-09-04); the day’s set is null',
        ),
        evidenceUrl: 'https://www.westjr.co.jp/company/info/history/',
        validFrom: '1994-09-04',
      },
      {
        seriesId: null,
        externalLabel: n(
          'JR西日本 271系（目录未收录）',
          'JR西日本 271系（未収録）',
          'JR West 271 (not catalogued)',
        ),
        claimId: 'A-V05',
        scope: n(
          'HARUKA 3 辆增结用途（2020-03-14 起）；具体车次是否增结未知',
          'はるか増結3両（2020-03-14〜）。列車ごとの増結有無は不明',
          'Three-car HARUKA add-on (since 2020-03-14); which trains carry it is unknown',
        ),
        evidenceUrl: 'https://www.westjr.co.jp/press/article/2019/06/page_14402.html',
        validFrom: '2020-03-14',
      },
    ],
    evidenceGap: n(
      '现有 HARUKA 服务 ID 只覆盖京都—新大阪（A-X04）；271 无目录 ID',
      '既存のはるかサービスIDは京都―新大阪のみ（A-X04）。271系はカタログID なし',
      'Existing HARUKA service IDs cover Kyoto–Shin-Osaka only (A-X04); 271 has no catalogue ID',
    ),
  },
  {
    serviceKey: 'jr-west:airport-local',
    serviceIds: [],
    names: n('普通（机场支线）', '普通（空港支線）', 'Local (airport branch)'),
    lineIds: [AIRPORT_LINE],
    serviceClaimId: 'A-S03',
    sampleTrains: ['3901M', '3910M'],
    candidates: [],
    evidenceGap: n(
      '证据缺失：机场支线普通的车号、番台无一手资料（A-U01），请手动检索并自述',
      '証拠なし：空港支線普通の車号・番台に一次資料がない（A-U01）。手動検索で自己申告',
      'No evidence: no first-hand set or sub-series for airport-branch locals (A-U01); search manually',
    ),
  },
  {
    serviceKey: 'jr-west:direct-rapid',
    serviceIds: [],
    names: n('直通快速', '直通快速', 'Direct Rapid'),
    lineIds: [AIRPORT_LINE, HANWA_LINE],
    serviceClaimId: 'A-S04',
    sampleTrains: ['4302M'],
    candidates: [],
    evidenceGap: n(
      '证据缺失：直通快速的车系无一手资料（A-U01），请手动检索并自述',
      '証拠なし：直通快速の車種に一次資料がない（A-U01）。手動検索で自己申告',
      'No evidence: no first-hand series for the Direct Rapid (A-U01); search manually',
    ),
  },
];

export type VehicleChoiceBasis = 'service-candidate' | 'manual-search';

export interface VehicleChoice {
  readonly seriesId: SkId<'vehicle'>;
  readonly basis: VehicleChoiceBasis;
  /** True only when the service rule lists the series. */
  readonly inServiceCandidates: boolean;
  readonly claimId: string | null;
}

export interface VehicleChoiceResult {
  readonly rule: ServiceCandidateRule | null;
  readonly candidates: readonly VehicleChoice[];
  /** Candidates the ledger names but the catalogue cannot offer (271). */
  readonly externalCandidates: readonly ServiceSeriesCandidate[];
  readonly searchResults: readonly VehicleChoice[];
  readonly evidenceGap: LocalizedNames | null;
}

export function getServiceCandidateRule(key: string): ServiceCandidateRule | null {
  return SERVICE_CANDIDATE_RULES.find((rule) => rule.serviceKey === key) ?? null;
}

/** Map a production service ID (e.g. HARUKA) to its rule, if one exists. */
export function getServiceCandidateRuleByServiceId(id: string): ServiceCandidateRule | null {
  return SERVICE_CANDIDATE_RULES.find((rule) => rule.serviceIds.some((sid) => sid === id)) ?? null;
}

function normalise(text: string): string {
  return text
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\s·・「」『』（）()\-_/]+/g, '');
}

function searchTexts(item: SearchableRollingStockItem): string[] {
  const out: string[] = [item.seriesCode, item.id];
  for (const names of [item.names, item.nickname]) {
    if (names) {
      for (const value of [names.ja, names.zh, names.en, names.ja_kana]) {
        if (value) {
          out.push(value);
        }
      }
    }
  }
  return out.map(normalise);
}

/** Free-text search over the whole catalogue, independent of any service. */
export function searchRollingStock(
  query: string,
  catalog: readonly SearchableRollingStockItem[] = ROLLING_STOCK_CATALOG,
): readonly SearchableRollingStockItem[] {
  const needle = normalise(query);
  if (needle.length === 0) {
    return [];
  }
  return catalog.filter((item) => searchTexts(item).some((text) => text.includes(needle)));
}

/**
 * Candidates for a service plus, separately, the results of an explicit search. Search results
 * are never merged into the candidate list, so a series outside the service (e.g. 281 for the
 * Airport Rapid) stays visibly a manual choice.
 */
export function resolveVehicleChoices(input: {
  readonly serviceKey?: string | null;
  readonly serviceId?: string | null;
  readonly query?: string | null;
  readonly catalog?: readonly SearchableRollingStockItem[];
}): VehicleChoiceResult {
  const catalog = input.catalog ?? ROLLING_STOCK_CATALOG;
  const rule =
    (input.serviceKey ? getServiceCandidateRule(input.serviceKey) : null) ??
    (input.serviceId ? getServiceCandidateRuleByServiceId(input.serviceId) : null);
  const known = new Set(catalog.map((item) => item.id));
  const candidates: VehicleChoice[] = [];
  const externalCandidates: ServiceSeriesCandidate[] = [];
  for (const candidate of rule?.candidates ?? []) {
    if (candidate.seriesId && known.has(candidate.seriesId)) {
      candidates.push({
        seriesId: candidate.seriesId,
        basis: 'service-candidate',
        inServiceCandidates: true,
        claimId: candidate.claimId,
      });
    } else {
      externalCandidates.push(candidate);
    }
  }
  const candidateIds = new Set(candidates.map((c) => c.seriesId));
  const searchResults = input.query
    ? searchRollingStock(input.query, catalog).map(
        (item): VehicleChoice => ({
          seriesId: item.id,
          basis: 'manual-search',
          inServiceCandidates: candidateIds.has(item.id),
          claimId: null,
        }),
      )
    : [];
  return {
    rule,
    candidates,
    externalCandidates,
    searchResults,
    evidenceGap: rule ? rule.evidenceGap : null,
  };
}

export function serviceRuleLabel(rule: ServiceCandidateRule, lang: Locale): string {
  return resolveLocalizedName(rule.names, lang).text;
}
