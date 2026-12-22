# @senkiro/data-japan — sources and reproduction

`tiles/japan-national.pmtiles` is the all-Japan **display** layer of the full-screen footprint
map (P3.5-W4-S5 stage 2). It is drawn in grey under the Kansai and Kanto catalogues. Nothing in
it is lit or counted: completion stays on those two station catalogues (decision D4).

## Sources (both CC BY 4.0)

| Layer | Source | Edition | Licence | Official page |
|---|---|---|---|---|
| `rail` | 国土数値情報（鉄道データ）N02 | 2025年度版（N02-25） | CC BY 4.0 | https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-N02-2025.html |
| `prefectures` | 国土数値情報（行政区域データ）N03 | 2026年版（2026年1月1日時点） | CC BY 4.0 | https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-N03-2026.html |

Credit lines, as required by the KSJ terms of use (§1.1) for edited data:

- 「国土数値情報（鉄道データ）」（国土交通省）（https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-N02-2025.html）をもとに SENKIRO 作成
- 「国土数値情報（行政区域データ）」（国土交通省）（https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-N03-2026.html）をもとに SENKIRO 作成

The footprint map shows both lines in its attribution control and in the panel's 出典 section;
the archive's metadata carries them too.

## What was changed (加工)

- N02-25: every `RailroadSection` line kept, Douglas–Peucker simplified (0.00008°) before
  tiling; only the operator-type code is kept as an attribute. Station geometry is not used.
- N03-2026: municipality polygons of each prefecture dissolved into the prefecture outline by
  cancelling the edges two municipalities share, simplified (0.0004°), parts smaller than about
  0.05 km² dropped. Statistical or legal boundary questions are out of scope: the outlines are
  for display and for “not collected” clicks only. Kansai municipality attribution stays on the
  e-Stat 2020 census boundaries (`@senkiro/data-kansai/municipalities`).
- Both layers are tiled z3–z12 by the existing pure TypeScript PMTiles writer; geojson-vt
  simplifies each zoom further.
- Camera frames and label points in `src/generated/national.ts` are measured from the
  simplified outlines (frames cover the parts at least a tenth the size of the largest one).

## Reproduce

The raw archives are never committed. Put them under `SENKIRO_RAW_DIR` (default
`E:\Workteree\SENKIRO-raw`):

```text
n02/N02-25_GML.zip
n03/N03-20260101_01_GML.zip … n03/N03-20260101_47_GML.zip
```

Each file's official URL, byte size and SHA-256 are recorded in `src/raw-archives.ts`; the
build refuses any file that does not match. Then:

```powershell
pnpm --filter @senkiro/data-japan run data:build
```

The N02-25 archive used here is the one the W3-S3 research session downloaded from the official
URL on 2026-12-12 (same bytes, checked by SHA-256); the N03-2026 archives were downloaded from
the official per-prefecture URLs on 2026-12-12/13.

## National catalogue and tile pack (P4-S1)

The same two sources, read a second time for facts instead of a grey backdrop. The archive above
and the package root are unchanged; everything here has its own subpath and is loaded on demand.

| Subpath | Content |
|---|---|
| `./stations` | 9,515 stations in 9,046 N02 station groups, with 市区町村 |
| `./lines` | 176 operators and 596 lines with 事業者種別 and 鉄道区分 |
| `./municipalities` | 1,898 市区町村 (wards in place of the 20 designated cities) |
| `./prior-ids` | audit of the 1,360 published Kansai and Kanto station IDs |
| `./tile-pack` | version and SHA-256 of the pack outside Git |
| `./gtfs` | GTFS static files → `ServiceGraph`; ships no timetable |

- **Station**: one per operator (N02_004) and station group (N02_005g). Its point is the midpoint
  of the platform line nearest the mean of all its platforms.
- **IDs**: a published station keeps its ID when its N02 codes exist, operator and normalised
  name agree and it lies within 300 m. Exceptions need a reviewed entry in
  `scripts/lib/station-inputs.ts` naming the checks that fail. Other stations use
  `sk:station:jp:ksj-<lowest code>`. A later N02 edition must be matched against this catalogue
  in the same way, because a new line can change the lowest code.
- **Lines and new operators** use a hash of the source's own name as slug. `relatedLineIds` links
  to the Kansai and Kanto lines; a KSJ line and a service line are not the same thing.
- **市区町村**: point in polygon at source precision. When another municipality lies within 50 m,
  or none contains the point, the code is `null` and the candidates are listed.
- **Borders** are simplified per shared edge at three levels (0.0035°, 0.0005°, 0.00007°). They
  are for display and look-up, not legal boundaries.
- **Source correction**: one N02-25 rail section has 路線名 and 運営会社 exchanged
  (`src/source-corrections.ts`). Nothing else is altered; names are not translated.

Build, checks, PostGIS import and deployment: `scripts/tiles/README.md`.
