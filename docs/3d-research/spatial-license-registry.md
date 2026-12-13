# SENKIRO 3D 空间数据源与授权总台账

- **工单编号**：`P3.5-3D-W0-S1`（Milestone M1）
- **调研基线**：`integration/phase-3.5-3d@4042a8c847213aedf91d4279aaa614df9a8e5959`
- **核验日期**：`2026-12-13`
- **机器可读清单**：[spatial-sources.json](spatial-sources.json)
- **适用范围**：新大久保（`sk:station:kanto:jr-east-shin-okubo`，`[139.70019, 35.70011]` / 派单标 `35.7013, 139.7003`）→ 新宿（`sk:station:kanto:jr-east-shinjuku`，`[139.70061, 35.68976]`）山手线内环走廊及 **±900 m 视距缓冲**（外包框：`lon 139.6900–139.7110`，`lat 35.6815–35.7100`）。

---

## 1. 走廊行政区覆盖边界（2026-12-13 实测核验）

经直查 PLATEAU Data Catalog API（`https://api.plateauview.mlit.go.jp/datacatalog/plateau-datasets`，当日共 7,744 条记录，SHA-256 `5d383e8069792101667a3a8bcee20d92cc177792f6ba70a2e0e752242d09bd66`）并逐一拉取各区 `tileset.json` 核对根包围盒与叶子瓦片：

| 行政区编码 | 行政区 | 与走廊 ±900 m 交集 | 命中地物与叶子数 | 处置说明 |
|---|---|---|---|---|
| `13104` | 東京都新宿区 | **主走廊区** | `bldg_lod1`(81)、`bldg_lod2`(226)、`bldg_lod2_no_texture`(226)、`brid_lod2`(5)、`tran_lod3`(132)、`ubld_lod1`(2)、`ubld_lod4`(160)、`frn_lod1`(117)、`frn_lod3`(287)、`veg_*`(4–5) | 核心数据源（含新大久保、歌舞伎町、大ガード、西新宿高楼群与新宿站西/东口地下街） |
| `13113` | 東京都渋谷区 | **南端交集**（`lat <= 35.6921`） | `bldg_lod1`(30)、`bldg_lod2`(70)、`brid_lod2`(54, **1.1 GLB**)、`tran_lod3`(35)、`frn_lod1`(29)、`frn_lod3`(82)；`ubld`/`veg` 命中 0 | 覆盖新宿站南口（Southern Terrace）与代代木北端；跨区桥构/建筑按 `gml:id` 去重 |
| `13114` | 東京都中野区 | **西缘交集**（`lon <= 139.6941`） | `bldg_lod1`(11)、`bldg_lod2`(11)、`bldg_lod2_no_texture`(11)、`tran_lod3`(34)；2025 目录无 `brid`/`ubld`/`veg`/`frn` | 覆盖西新宿西界 ±900 m 视距缓冲；跨区按 `gml:id` 去重 |
| `13116` | 東京都豊島区 | **缓冲外**（`lat >= 35.7124`） | 全地物命中 `0` | 位于高田马场以北，首期 ±900 m 不加载；若日后扩展北向 >1.3 km 天际线或高田马场段再行引入（注：`13116_frn_lod1/lod3` 为 3D Tiles 1.1） |

---

## 2. 获准空间与运行时来源总表（`SourceRecord` 对齐）

> 注：下表字段直接对应 `packages/contracts/src/base.ts` 的 `SourceRecord` 契约及 `W1-S2` 离线编译器门禁所需元数据；所有外部条目的完整 URL、哈希策略与撤回路径亦同步写入 [spatial-sources.json](spatial-sources.json)。

### 2.1 PLATEAU 2025 年度 3D 都市模型（Spec v5.0）

- **权利人与许可**：城市模型版权归各自地方公共团体（新宿区 / 渋谷区 / 中野区 / 豊島区），国土交通省都市局通过 Project PLATEAU 依 [PLATEAU Site Policy](https://www.mlit.go.jp/plateau/site-policy/)（[FAQ](https://www.mlit.go.jp/plateau/faq/)）以 **公共データ利用規約（第1.0版 / PDL 1.0）** 公开，并明确兼容 **CC BY 4.0**（亦允许按 ODC BY / ODbL 使用；SENKIRO 统一按 PDL 1.0 / CC BY 4.0 路径使用，严禁混入 ODbL 传染库）。
- **商用 / 再分发 / ShareAlike**：`commercialUse: "yes"`，`redistribution: "yes"`，`shareAlike: false`。
- **年度与注册年度**：`year: 2025`，`registration_year: 2025`，`spec: "5.0"`（CKAN 元数据 `metadata_created: 2026-03-16`，`metadata_modified: 2026-04-03`）。
- **3D Tiles 容器版本实查**：数据目录 API 文本对 2025 东京四区全部标为 `"format_version": "1.0"`，但直取 `tileset.json` 发现 **`13113_brid_lod2` 实际 `asset.version = "1.1"` 且叶子为原生 `.glb`**（`13116_frn_lod1/lod3` 亦为 `"1.1"`），其余四区数据集为 `"1.0"`（`.b3dm`）。**结论：`W1-S2` 解析器不可信任目录 `format_version` 或年份字段，必须以 `tileset.json` 的 `asset.version` 与叶子 URI 扩展名为准。**
- **标准署名模板**：
  `出典：3D都市モデル（Project PLATEAU）<自治体名>（2025年度）（国土交通省・<自治体名>）を加工して作成`
- **撤回路径**：任一区/要素集发生权利异议或数据损坏时，从 `packages/data-tokyo-3d` 编译清单移除对应 `gml:id` / 区块分块并自动降级至低 LOD 盒体或程序化几何。

| 资产 ID (`SkId<'source'>`) | 目录 ID / 地物 | LOD / 纹理 | 实查 3D Tiles 版本 | 原始 URL |
|---|---|---|---|---|
| `sk:source:plateau:13104-bldg-lod1-2025` | `13104_bldg_lod1`（建筑） | LOD1 / 有槽位 | `1.0` (`.b3dm`) | `https://assets.cms.plateau.reearth.io/assets/bd/858f21-55cb-46da-afcf-885d44eee90f/13104_shinjuku-ku_pref_2025_citygml_1_op_bldg_3dtiles_13104_shinjuku-ku_lod1/tileset.json` |
| `sk:source:plateau:13104-bldg-lod2-2025` | `13104_bldg_lod2`（建筑） | LOD2 / 有纹理 | `1.0` (`.b3dm`) | `https://assets.cms.plateau.reearth.io/assets/00/bed0bd-f882-4cde-b942-21d0f8d2ddc2/13104_shinjuku-ku_pref_2025_citygml_1_op_bldg_3dtiles_13104_shinjuku-ku_lod2/tileset.json` |
| `sk:source:plateau:13104-bldg-lod2-notex-2025` | `13104_bldg_lod2_no_texture`（建筑） | LOD2 / 无纹理 | `1.0` (`.b3dm`) | `https://assets.cms.plateau.reearth.io/assets/2f/d4f9a7-13ad-43cb-b984-033803199eab/13104_shinjuku-ku_pref_2025_citygml_1_op_bldg_3dtiles_13104_shinjuku-ku_lod2_no_texture/tileset.json` |
| `sk:source:plateau:13104-brid-lod2-2025` | `13104_brid_lod2`（桥梁） | LOD2 / 有纹理 | `1.0` (`.b3dm`) | `https://assets.cms.plateau.reearth.io/assets/b6/517a79-3af1-4c70-b7e1-01accf55e3f5/13104_shinjuku-ku_pref_2025_citygml_1_op_brid_3dtiles_lod2/tileset.json` |
| `sk:source:plateau:13104-tran-lod3-2025` | `13104_tran_lod3`（道路） | LOD3 / 有纹理 | `1.0` (`.b3dm`) | `https://assets.cms.plateau.reearth.io/assets/5d/8e46a6-98de-4829-8e4f-656c7cc89348/13104_shinjuku-ku_pref_2025_citygml_1_op_tran_3dtiles_lod3/tileset.json` |
| `sk:source:plateau:13104-ubld-lod4-2025` | `13104_ubld_lod4`（地下街；另含 `ubld_lod1`） | LOD4 / 有纹理 | `1.0` (`.b3dm`) | `https://assets.cms.plateau.reearth.io/assets/7d/d6f2c5-80ca-4c58-ac34-a67de3786d04/13104_shinjuku-ku_pref_2025_citygml_1_op_ubld_3dtiles_lod4/tileset.json` |
| `sk:source:plateau:13104-veg-lod3-2025` | `13104_veg_*`（植生；`PlantCover` + `Solitary` LOD1/3） | LOD1/3 / 有纹理 | `1.0` (`.b3dm`) | `https://assets.cms.plateau.reearth.io/assets/14/eaba66-7161-4b43-96b5-7a140bce6cbf/13104_shinjuku-ku_pref_2025_citygml_1_op_veg_SolitaryVegetationObject_3dtiles_lod3/tileset.json` |
| `sk:source:plateau:13104-frn-lod3-2025` | `13104_frn_lod3`（都市设备；另含 `frn_lod1`） | LOD1/3 / 有纹理 | `1.0` (`.b3dm`) | `https://assets.cms.plateau.reearth.io/assets/73/b39ed2-77ae-43fd-a874-6d24f22d8cd2/13104_shinjuku-ku_pref_2025_citygml_1_op_frn_3dtiles_lod3/tileset.json` |
| `sk:source:plateau:13113-bldg-lod2-2025` | `13113_bldg_lod2`（另含 `lod1` / `lod2_no_texture`） | LOD1/2 | `1.0` (`.b3dm`) | `https://assets.cms.plateau.reearth.io/assets/16/b016d3-42ef-4428-ad99-d229310b39fd/13113_shibuya-ku_pref_2025_citygml_1_op_bldg_3dtiles_13113_shibuya-ku_lod2/tileset.json` |
| `sk:source:plateau:13113-brid-lod2-2025` | `13113_brid_lod2`（渋谷区桥梁） | LOD2 | **`1.1` (`.glb`)** | `https://assets.cms.plateau.reearth.io/assets/37/acee1e-84d2-457d-a6a6-486d52cdb1a1/13113_shibuya-ku_pref_2025_citygml_1_op_brid_3dtiles_lod2/tileset.json` |
| `sk:source:plateau:13113-tran-frn-2025` | `13113_tran_lod3` / `frn_lod1` / `frn_lod3` | LOD1/3 | `1.0` (`.b3dm`) | `https://assets.cms.plateau.reearth.io/assets/ba/3b3ca7-270b-4fd9-b355-27b1ea7d7df5/13113_shibuya-ku_pref_2025_citygml_1_op_tran_3dtiles_lod3/tileset.json` |
| `sk:source:plateau:13114-bldg-tran-2025` | `13114_bldg_lod1/lod2` / `tran_lod3` | LOD1/2/3 | `1.0` (`.b3dm`) | `https://assets.cms.plateau.reearth.io/assets/69/c68a38-eae5-4a70-b981-497109b3e7f7/13114_nakano-ku_pref_2025_citygml_1_op_bldg_3dtiles_13114_nakano-ku_lod2/tileset.json` |
| `sk:source:plateau:13116-toshima-horizon-2025` | `13116_bldg_lod2`（缓冲外边界参考） | LOD2 | `1.0`（`frn` 为 `1.1`） | `https://assets.cms.plateau.reearth.io/assets/a6/85dfbe-994a-4da4-90fc-ec7f4661d469/13116_toshima-ku_pref_2025_citygml_1_op_bldg_3dtiles_13116_toshima-ku_lod2/tileset.json` |

### 2.2 国土地理院（GSI）、国土数值情报与运行/纹理库

| 资产 ID (`SkId<'source'>`) | 名称与来源 | 许可条款 | 商用 / 再分发 / SA | 加工与边界说明 |
|---|---|---|---|---|
| `sk:source:jp:gsi-dem5a-png` | 地理院タイル 標高タイル `dem5a_png`（ZL 1–15） | [国土地理院コンテンツ利用規約](https://www.gsi.go.jp/kikakuchousei/kikakuchousei40182.html)（[タイル一覧](https://maps.gsi.go.jp/development/ichiran.html) 第 2 项：非基本测量成果，出典明示即可） | `yes` / `yes` / `false` | 2024-10 起停更 `.txt` 版，统一用 PNG（`u=0.01 m`）；已为 TP 正高 `H`，严禁再扣 `N`；水体存在 `0x800000` 空值。注：`kikakuchousei40182.html` 直连今日遇 `CRYPT_E_REVOCATION_OFFLINE`，条款已从 `ichiran.html` 与检索核实 |
| `sk:source:jp:gsi-dem10b-png` | 地理院タイル 標高タイル `dem_png`（DEM10B，ZL 1–14） | 同上（第 2 项） | `yes` / `yes` / `false` | 用于填补 `dem5a_png` 空值与远景地形；走廊 4 块实测 `NA=0` |
| `sk:source:jp:gsi-seamlessphoto-tiles` | 地理院タイル `seamlessphoto`（ZL 14–18）及 `ort` | 同上（第 2 项） | `yes` / `yes` / `false` | 仅冲之鸟岛范围需加注 `GRUS画像（© Axelspace）`，东京走廊无该附加要求；仅作远景参照或方位复核，不直接作近景墙面贴图 |
| `sk:source:jp:gsi-pale-tiles` | 地理院タイル 淡色地図 `pale`（既有登记） | 同上（ZL 5–18 日本属第 1 项基本测量成果） | `yes` / `yes` / `false` | 在线实时引用需标注出典并附 `ichiran.html` 链接；若批量离线复制入包需另核《测量法》复制/使用审批边界 |
| `sk:source:jp:gsi-jpgeo2024-geoid` | ジオイド2024 `JPGEO2024`（及测地成果 2024） | 国土地理院コンテンツ利用規約（PDL 1.0） | `yes` / `yes` / `false` | 2025-04-01 起启用，取代 `GSIGEO2011`；**未核实边界**：本次未下载 `.isg` 实测单点 `N` 差值 |
| `sk:source:jp:mlit-ksj-n02-24` | 国土数値情報 鉄道データ N02-24（既有登记） | PDL 1.0 / CC BY 4.0 互換 | `yes` / `yes` / `false` | 仅作 2D 站位与区间 ID 关联，无方向股道区分与实测轨高 |
| `sk:source:jp:osm-geofabrik-basemap` | Geofabrik Kanto OSM Extract（既有登记） | **ODbL 1.0** | `yes` / `yes` / **`true`** | **强隔离红线**：仅允许生成独立 `*-basemap.odbl.pmtiles` 或隔离参考层，严禁混入 AGPL/MIT 建筑网格或正式 `TrackGraph` |
| `sk:source:lib:three-ktx2-basis-draco` | `three@0.187.0` 内置 Basis / Draco / ktx-parse / Zstd | `MIT` + `Apache-2.0` + `BSD-3-Clause` | `yes` / `yes` / `false` | 自托管 WASM/JS 解码器，严守懒加载与独立 Worker，不入主入口包 |
| `sk:source:cc0:polyhaven-pbr-materials` | Poly Haven 通用 PBR 材质与天空（`https://polyhaven.com/license`） | **CC0 1.0 Universal** | `yes` / `yes` / `false` | 2026-12-13 HTTP 200 实核；禁止对站站爬虫，须单件合规下载并记录单资产 SHA-256；备选 ambientCG 同为 CC0 1.0（今日直连超时未达） |
| `sk:source:senkiro:procedural-pbr-3d` | SENKIRO 原创程序化材质、着色器与自制 Blender 资产 | `AGPL-3.0-only` | `yes` / `yes` / `true`（仓库源码） | 无外部许可风险，作为所有外部贴图 404/撤回时的终极兜底 |

---

## 3. 禁用与隔离清单（Quarantine / Prohibition List）

任何 Wave 1–4 工作树**严禁**将以下资产或代码混入正式产线或仓库：

| 禁用编号 | 来源对象与固定提交 | 核验地址（2026-12-13 实访） | 禁用原因与隔离规则 |
|---|---|---|---|
| `sk:forbidden:ext-a-project-media` | 外部样本 A（`tokyo-subway-simulator` @ `be49cd7e`） | [ASSETS.md](https://github.com/oneplus7profan-jpg/tokyo-subway-simulator/blob/be49cd7e4594af7cb030ff44ded49802a2fedd07/ASSETS.md) | 实查声明 `public/art/`、`public/mark.svg`、`docs/images/`、`public/audio/field.wav` 与 `regions.json` **不在 MIT 代码许可之内**，禁止提取用于独立产品；其 ODPT 实时/统计参数亦不能用作 JR 东日本运营事实 |
| `sk:forbidden:ext-b-compiled-tky1` | 外部样本 B（`jeantimex/tokyo` @ `19847606`） | [README.md](https://github.com/jeantimex/tokyo/blob/1984760653e4800adeadcb3505b1e92347415dc3/README.md) | 实查明示编译产物 `public/tiles/<area>/`（`TKY1 v7`）**受 OSM ODbL 约束**，MIT 仅限代码；且其新宿块北界 `35.7000` 未覆盖新大久保北侧缓冲。**严禁挪用其 TKY1 编译包** |
| `sk:forbidden:ext-c-unlisted-station-branding` | 外部样本 C（`norio/tokyo-platform` @ `77e10dba`） | [CREDITS.md](https://github.com/norio/tokyo-platform/blob/77e10dba6e52ea762614c1d0130e032cb2667e5c/CREDITS.md) | `CREDITS.md` 仅覆盖清单内 CC0 物料，不可扩展至未列明的站名牌、运营商标识或高圆寺站非新宿尺寸 |
| `sk:forbidden:ext-e-unlicensed-repo-xbot-fgb` | 外部样本 E（`satoshi7190/three-plateau-tps` @ `869f53ec`） | [package.json](https://github.com/satoshi7190/three-plateau-tps/blob/869f53ecd5291af15084861d641f1da69d99ab0d/package.json) | 实查 `package.json` 无 `license` 字段且仓库无 `LICENSE` 文件；其源码、`Xbot.glb` 角色及预打包 `.fgb` **全面禁用**，仅可参考「地下分层先载可站面」交互思路并从获权 PLATEAU 13104 自建 |
| `sk:forbidden:operator-maps-redistribution` | JR 东日本等运营商官网构内图/网页原图 | 各社官网 | 仅可人工只读核验客观站台番线与换乘事实，**严禁整图抓取、描摹标志或再分发原图** |

---

## 4. `W1-S2` 离线编译器授权门禁校验规则（供下游消费）

1. **硬门禁必填项**：`id`（合法 `SkId<'source'>`）、`publisher`、`url`、`retrievedAt`、`license`、`commercialUse`、`redistribution`、`shareAlike`、`attributionText`、`meta.rightsHolder`、`meta.licenseVersion`、`meta.takedownPath`、`meta.hashStrategy` 任一缺失，或 `verificationStatus === "unverified"`，编译器**立即中止并报错**。
2. **ODbL 隔离门禁**：检测到输入源 `shareAlike === true` 且协议含 `ODbL` 时，禁止输出到 `packages/data-tokyo-3d` 主编译包（仅允许输出到标记 `.odbl.` 的独立容器或拒绝合流）。
3. **动态目录快照哈希**：`W1-S2` 构建时将 [spatial-sources.json](spatial-sources.json) 写入 `catalogSnapshot.sha256` 与各 `tileset.json` 的 HTTP `ETag` / 内容 SHA-256 绑定至产物 `manifest.json`，任一哈希漂移可触发增量重编或回滚旧指针。
