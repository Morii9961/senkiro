/**
 * Verified W0-S1 / W0-S2 display facts owned inside the Map boundary (P3.5-W1-S1):
 * - Line-level station numbers keyed by `stationId` + `railLineId` (while keeping single
 *   `Station.stationCode` untouched in shared contracts).
 * - Verified stopping services with explicit service dates (Tennoji `T-S01`..`T-S10` +
 *   unverified disclosure `T-U01`). Other stations stay `null` ("unrecorded").
 * - External transfer references (`I-C03` JR East Iidabashi, `N-C05` Nankai Namba,
 *   `T-C03` Hankai Tennoji-Ekimae) with `stationId: null`.
 */
import type { Locale, SkId, Station } from '@senkiro/contracts';

export interface VerifiedLineCode {
  lineId: SkId<'line'>;
  code: string;
  /** Repository compatibility spelling when official spacing differs (e.g. `HS 41` / `HS-41`). */
  repoCode?: string;
  propositionId: string;
}

export interface VerifiedServiceRow {
  propositionId: string;
  serviceDate: string;
  names: Readonly<Record<Locale, string>>;
  evidence: Readonly<Record<Locale, string>>;
}

export interface VerifiedStationServices {
  serviceDate: string;
  rows: readonly VerifiedServiceRow[];
  unverifiedNotes: readonly Readonly<Record<Locale, string>>[];
}

export interface ExternalTransferRef {
  propositionId: string;
  complexId: SkId<'complex'>;
  stationId: null;
  names: Readonly<Record<Locale, string>>;
  operatorNames: Readonly<Record<Locale, string>>;
  lineSummary: Readonly<Record<Locale, string>>;
  code: string;
  externalKey: string | null;
  note: Readonly<Record<Locale, string>>;
}

const STATION_LINE_CODES: Readonly<Record<string, readonly VerifiedLineCode[]>> = {
  // Kudanshita (K-C01, K-C02)
  'sk:station:kanto:tokyo-metro-003650': [
    { lineId: 'sk:line:kanto:tokyo-metro-tozai', code: 'T07', propositionId: 'K-C01' },
    { lineId: 'sk:line:kanto:tokyo-metro-hanzomon', code: 'Z06', propositionId: 'K-C01' },
  ],
  'sk:station:kanto:toei-003657': [
    { lineId: 'sk:line:kanto:toei-shinjuku', code: 'S-05', propositionId: 'K-C02' },
  ],
  // Jimbocho (J-C01, J-C02)
  'sk:station:kanto:tokyo-metro-003652': [
    { lineId: 'sk:line:kanto:tokyo-metro-hanzomon', code: 'Z07', propositionId: 'J-C01' },
  ],
  'sk:station:kanto:toei-003660': [
    { lineId: 'sk:line:kanto:toei-mita', code: 'I-10', propositionId: 'J-C02' },
    { lineId: 'sk:line:kanto:toei-shinjuku', code: 'S-06', propositionId: 'J-C02' },
  ],
  // Iidabashi (I-C01, I-C02)
  'sk:station:kanto:tokyo-metro-iidabashi': [
    { lineId: 'sk:line:kanto:tokyo-metro-tozai', code: 'T06', propositionId: 'I-C01' },
    { lineId: 'sk:line:kanto:tokyo-metro-yurakucho', code: 'Y13', propositionId: 'I-C01' },
    { lineId: 'sk:line:kanto:tokyo-metro-namboku', code: 'N10', propositionId: 'I-C01' },
  ],
  'sk:station:kanto:toei-iidabashi': [
    { lineId: 'sk:line:kanto:toei-oedo', code: 'E-06', propositionId: 'I-C02' },
  ],
  // Namba (N-C01..N-C04)
  'sk:station:kansai:osaka-metro-namba': [
    { lineId: 'sk:line:kansai:osaka-metro-midosuji', code: 'M20', propositionId: 'N-C01' },
    { lineId: 'sk:line:kansai:osaka-metro-yotsubashi', code: 'Y15', propositionId: 'N-C01' },
    { lineId: 'sk:line:kansai:osaka-metro-sennichimae', code: 'S16', propositionId: 'N-C01' },
  ],
  'sk:station:kansai:kintetsu-osaka-namba': [
    { lineId: 'sk:line:kansai:kintetsu-namba', code: 'A01', propositionId: 'N-C02' },
  ],
  'sk:station:kansai:hanshin-osaka-namba': [
    {
      lineId: 'sk:line:kansai:hanshin-namba',
      code: 'HS 41',
      repoCode: 'HS-41',
      propositionId: 'N-C03',
    },
  ],
  'sk:station:kansai:jr-west-jr-namba': [
    { lineId: 'sk:line:kansai:jr-west-yamatoji', code: 'JR-Q17', propositionId: 'N-C04' },
  ],
  // Tennoji (T-L01..T-L03, T-C01..T-C02)
  'sk:station:kansai:jr-west-tennoji': [
    { lineId: 'sk:line:kansai:jr-west-loop', code: 'JR-O01', propositionId: 'T-L01' },
    { lineId: 'sk:line:kansai:jr-west-yamatoji', code: 'JR-Q20', propositionId: 'T-L02' },
    { lineId: 'sk:line:kansai:jr-west-hanwa', code: 'JR-R20', propositionId: 'T-L03' },
  ],
  'sk:station:kansai:osaka-metro-tennoji': [
    { lineId: 'sk:line:kansai:osaka-metro-midosuji', code: 'M23', propositionId: 'T-C01' },
    { lineId: 'sk:line:kansai:osaka-metro-tanimachi', code: 'T27', propositionId: 'T-C01' },
  ],
  'sk:station:kansai:kintetsu-osaka-abenobashi': [
    { lineId: 'sk:line:kansai:kintetsu-minamiosaka', code: 'F01', propositionId: 'T-C02' },
  ],
};

const TENNOJI_SERVICES: VerifiedStationServices = {
  serviceDate: '2026-12-04',
  rows: [
    {
      propositionId: 'T-S01',
      serviceDate: '2026-12-04',
      names: {
        'zh-CN': '大阪环状线 普通',
        ja: '大阪環状線 普通',
        en: 'Osaka Loop Line Local',
      },
      evidence: {
        'zh-CN': '内回 04:49 发（1303 列）／外回 04:52 发（1306 列），2026-12-04 时刻表',
        ja: '内回り 04:49発（1303）／外回り 04:52発（1306）、2026-12-04 時刻表',
        en: 'Inner 04:49 dep (1303) / Outer 04:52 dep (1306), 2026-12-04 timetable',
      },
    },
    {
      propositionId: 'T-S02',
      serviceDate: '2026-12-04',
      names: {
        'zh-CN': '关空快速',
        ja: '関空快速',
        en: 'Kansai Airport Rapid',
      },
      evidence: {
        'zh-CN': '往关西机场 05:25 发（5101M，3 番）／往大阪 08:55 到（4120M，18 番），2026-12-04',
        ja: '関西空港行 05:25発（5101M・3番）／大阪方面 08:55着（4120M・18番）、2026-12-04',
        en: 'Kansai Airport 05:25 dep (5101M, Track 3) / Osaka 08:55 arr (4120M, Track 18), 2026-12-04',
      },
    },
    {
      propositionId: 'T-S03',
      serviceDate: '2026-12-04',
      names: {
        'zh-CN': '纪州路快速',
        ja: '紀州路快速',
        en: 'Kishuji Rapid',
      },
      evidence: {
        'zh-CN': '往和歌山 06:13 发（5505H）／往大阪 08:55 到（4520H），2026-12-04',
        ja: '和歌山方面 06:13発（5505H）／大阪方面 08:55着（4520H）、2026-12-04',
        en: 'Wakayama 06:13 dep (5505H) / Osaka 08:55 arr (4520H), 2026-12-04',
      },
    },
    {
      propositionId: 'T-S04',
      serviceDate: '2026-12-04',
      names: {
        'zh-CN': '关空特急 HARUKA',
        ja: '関空特急 はるか / HARUKA',
        en: 'Limited Express HARUKA',
      },
      evidence: {
        'zh-CN': '1 号 06:37 发（1001M，15 番）／2 号 07:20 到（1002M，18 番），2026-12-04',
        ja: '1号 06:37発（1001M・15番）／2号 07:20着（1002M・18番）、2026-12-04',
        en: 'No.1 06:37 dep (1001M, Track 15) / No.2 07:20 arr (1002M, Track 18), 2026-12-04',
      },
    },
    {
      propositionId: 'T-S05',
      serviceDate: '2026-12-04',
      names: {
        'zh-CN': '特急 黑潮（くろしお）',
        ja: '特急 くろしお',
        en: 'Limited Express Kuroshio',
      },
      evidence: {
        'zh-CN': '1 号南纪方向 07:59 发（51M）／2 号新大阪侧 06:00 到（2052M），2026-12-04',
        ja: '1号 07:59発（51M）／2号 06:00着（2052M）、2026-12-04',
        en: 'No.1 07:59 dep (51M) / No.2 06:00 arr (2052M), 2026-12-04',
      },
    },
    {
      propositionId: 'T-S06',
      serviceDate: '2026-12-04',
      names: {
        'zh-CN': '阪和线 普通 / 区间快速 / 快速 / R快速',
        ja: '阪和線 普通／区間快速／快速／R快速',
        en: 'Hanwa Line Local / Regional Rapid / Rapid / R-Rapid',
      },
      evidence: {
        'zh-CN': '下行 05:11、07:02、07:23、19:22 发（1505H/2301H/3101H/3123H），2026-12-04',
        ja: '下り 05:11・07:02・07:23・19:22発（1505H/2301H/3101H/3123H）、2026-12-04',
        en: 'Outbound 05:11 / 07:02 / 07:23 / 19:22 dep (1505H–3123H), 2026-12-04',
      },
    },
    {
      propositionId: 'T-S07',
      serviceDate: '2026-12-04',
      names: {
        'zh-CN': '直通快速（单向确认）',
        ja: '直通快速（上りのみ確認）',
        en: 'Direct Rapid (inbound confirmed)',
      },
      evidence: {
        'zh-CN': '关西机场发 06:36 到 / 环状线外回 06:38 发（4302M），反方向为 null，2026-12-04',
        ja: '関西空港発 06:36着・外回り 06:38発（4302M）、逆方向 null、2026-12-04',
        en: 'From Kansai Airport 06:36 arr / 06:38 dep (4302M); reverse direction null, 2026-12-04',
      },
    },
    {
      propositionId: 'T-S08',
      serviceDate: '2026-12-04',
      names: {
        'zh-CN': '大和路线 普通 / 区间快速 / 快速 / Q快速 / Q区间快速 / 大和路快速 / Q大和路快速',
        ja: '大和路線 普通／区間快速／快速／Q快速／Q区間快速／大和路快速／Q大和路快速',
        en: 'Yamatoji Line Local / Regional Rapid / Rapid / Q-Rapid / Yamatoji Rapid',
      },
      evidence: {
        'zh-CN': '王寺·奈良方向 1704K–3340K 及下行 1701K，2026-12-04 时刻表',
        ja: '王寺・奈良方面 1704K〜3340K および下り 1701K、2026-12-04 時刻表',
        en: 'Oji/Nara 1704K–3340K & outbound 1701K, 2026-12-04 timetable',
      },
    },
    {
      propositionId: 'T-S09',
      serviceDate: '2026-12-04',
      names: {
        'zh-CN': '通勤特急 らくラクやまと',
        ja: '通勤特急 らくラクやまと',
        en: 'Commuter Limited Express Rakuraku Yamato',
      },
      evidence: {
        'zh-CN': '王寺·奈良方向 20:05 发（1092M）／反向 07:57 发（1091M），2026-12-04',
        ja: '王寺・奈良方面 20:05発（1092M）／逆方向 07:57発（1091M）、2026-12-04',
        en: 'Oji/Nara 20:05 dep (1092M) / reverse 07:57 dep (1091M), 2026-12-04',
      },
    },
    {
      propositionId: 'T-S10',
      serviceDate: '2026-12-04',
      names: {
        'zh-CN': '直通 JR 樱岛线（ゆめ咲線）普通',
        ja: 'JRゆめ咲線直通 普通',
        en: 'JR Yumesaki Line Through Local',
      },
      evidence: {
        'zh-CN': '往樱岛 07:58 发（2363E）／樱岛发 09:19 到（1376E），2026-12-04',
        ja: '桜島行 07:58発（2363E）／桜島発 09:19着（1376E）、2026-12-04',
        en: 'To Sakurajima 07:58 dep (2363E) / from Sakurajima 09:19 arr (1376E), 2026-12-04',
      },
    },
  ],
  unverifiedNotes: [
    {
      'zh-CN': 'T-U01：京阪神路线图共绘的「新快速」无天王寺当日排定停靠证据，保持未核实（null）。',
      ja: 'T-U01：路線図上の「新快速」は当駅での当日停車証拠がなく未確認（null）を維持します。',
      en: 'T-U01: Special Rapid (Shinkaisoku) has no scheduled Tennoji stop evidence on 2026-12-04 (remains null).',
    },
  ],
};

const STATION_SERVICES: Readonly<Record<string, VerifiedStationServices>> = {
  'sk:station:kansai:jr-west-tennoji': TENNOJI_SERVICES,
};

const EXTERNAL_REFS: readonly ExternalTransferRef[] = [
  {
    propositionId: 'I-C03',
    complexId: 'sk:complex:kanto:iidabashi',
    stationId: null,
    names: {
      'zh-CN': 'JR 东日本 饭田桥',
      ja: 'JR東日本 飯田橋',
      en: 'JR East Iidabashi',
    },
    operatorNames: { 'zh-CN': 'JR 东日本', ja: 'JR東日本', en: 'JR East' },
    lineSummary: {
      'zh-CN': '中央·总武线各站停车（JB16）',
      ja: '中央・総武線各駅停車（JB16）',
      en: 'Chuo-Sobu Line Local (JB16)',
    },
    code: 'JB16',
    externalKey: 'JR East StationCD=99',
    note: {
      'zh-CN': '东京 Metro / 都营官方站页均标注可换乘；本数据包暂无 JR 东日本饭田桥站实体 ID。',
      ja: '東京メトロ・都営公式案内で乗換記載あり（本データに JR 駅ID未収録）。',
      en: 'Listed by Tokyo Metro & Toei official station guides; no internal JR station ID yet.',
    },
  },
  {
    propositionId: 'N-C05',
    complexId: 'sk:complex:kansai:osaka-namba',
    stationId: null,
    names: {
      'zh-CN': '南海 难波',
      ja: '南海 なんば',
      en: 'Nankai Namba',
    },
    operatorNames: { 'zh-CN': '南海电铁', ja: '南海電鉄', en: 'Nankai Electric Railway' },
    lineSummary: {
      'zh-CN': '南海本线 / 高野线方向（NK 01）',
      ja: '南海本線・高野線方面（NK 01）',
      en: 'Nankai Main Line / Koya Line (NK 01)',
    },
    code: 'NK 01',
    externalKey: null,
    note: {
      'zh-CN':
        '南海电铁不在 Phase 1 八社范围内（站 ID 为 null），仅保留近铁构内图及南海站页外部参照。',
      ja: '南海電鉄は Phase 1 対象 8 社外（駅ID null）のため外部参照のみ表示します。',
      en: 'Nankai is outside the Phase 1 8-operator scope (station ID null); source reference only.',
    },
  },
  {
    propositionId: 'T-C03',
    complexId: 'sk:complex:kansai:tennoji',
    stationId: null,
    names: {
      'zh-CN': '阪堺电轨 天王寺站前',
      ja: '阪堺電軌 天王寺駅前',
      en: 'Hankai Tennoji-Ekimae',
    },
    operatorNames: { 'zh-CN': '阪堺电气轨道', ja: '阪堺電気軌道', en: 'Hankai Tramway' },
    lineSummary: {
      'zh-CN': '上町线（HN 01）',
      ja: '上町線（HN 01）',
      en: 'Uemachi Line (HN 01)',
    },
    code: 'HN 01',
    externalKey: null,
    note: {
      'zh-CN': '近铁大阪阿部野桥构内图标注经西闸步行衔接（站 ID 为 null），未纳入产品复合体成员。',
      ja: '近鉄大阪阿部野橋構内図で西改札からの徒歩連絡を記載（駅ID null）。',
      en: 'Signed via Abenobashi West Gate walking passage (station ID null); external to complex.',
    },
  },
];

export function stationLineCodes(stationId: string): readonly VerifiedLineCode[] {
  return STATION_LINE_CODES[stationId] ?? [];
}

export function stationCodeForLine(stationId: string, lineId: string): string | null {
  const match = STATION_LINE_CODES[stationId]?.find((entry) => entry.lineId === lineId);
  return match?.code ?? null;
}

export function stationDisplayCodes(station: Pick<Station, 'id' | 'stationCode'>): string[] {
  const verified = stationLineCodes(station.id).map((entry) => entry.code);
  if (verified.length > 0) {
    return verified;
  }
  return station.stationCode === null ? [] : [station.stationCode];
}

export function stationStoppingServices(stationId: string): VerifiedStationServices | null {
  return STATION_SERVICES[stationId] ?? null;
}

export function externalTransferRefsForComplex(complexId: string): readonly ExternalTransferRef[] {
  return EXTERNAL_REFS.filter((ref) => ref.complexId === complexId);
}
