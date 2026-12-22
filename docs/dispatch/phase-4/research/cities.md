# 重点城市数据源与许可（P4-W0-R3）

查阅日期：**2026-12-22**。调研单元：P4-W0-R3（Claude Sonnet 5.6）。
请求方式：`curl`，客户端标识 `research-link-check/1.0`；网页与瓦片用 `HEAD`，大压缩包只用 `Range: bytes=0-99`。未注册账号，未申请密钥。
`null` 表示查过但没查到，旁边写明查过哪里。

| 章节 | 内容 | 读者 |
|---|---|---|
| 1 | 五城 3D 数据字段（M1） | P4-S6-C |
| 2 | 公开时刻表数据许可（M2） | P4-S1 |
| 3 | 六处枢纽站内图来源（M3） | P4-S6-D |

---

# 1. 城市 3D 数据

## 1.1 结论一览

| 城市 | PLATEAU | 平面直角坐标系 | 年度 / 规格 | 建筑 LOD | Geofabrik | DEM5A z15 | DEM10B z14 | 航拍 z18 | 能否过现行校验器 |
|---|---|---|---|---|---|---|---|---|---|
| 京都 | 有（26100） | VI · EPSG:6674 | 2025 / 5.0 | 1–3 | kansai | 12/12 | 4/4 | 抽查 6/6 | **能**（草案 §1.3，165 瓦片） |
| 横滨 | 有（14100） | IX · EPSG:6677 | 2024 / 4.1 | 1–3（LOD4 只有濑谷区） | kanto | 16/16 | 6/6 | 抽查 6/6 | **能**（§1.4，182 瓦片） |
| 名古屋 | 有（23100） | VII · EPSG:6675 | 2022 / 4.1 | 1–2 | chubu | 15/15 | 6/6 | 抽查 6/6 | **能**（§1.5，128 瓦片） |
| 神户 | **无** | V · EPSG:6673 | — | — | kansai | 16/16 | 6/6 | 抽查 6/6 | **不能**（§1.6） |
| 函馆 | **无** | XI · EPSG:6679 | — | — | hokkaido | 22/25 | 8/9 | 抽查 7/7 | **不能**（§1.7） |

DEM、航拍按各城 bbox 实际请求地理院瓦片（分母是请求数）。函馆缺的几张位于 bbox 边缘的海面一带（推断，未逐张核对）。五城 `dem5b`、`dem5c` 全部 404，所以沿用现有配置的 `dem5a` 加 `dem10b` 两级即可。

分带依据：国土地理院[平面直角座标系告示](https://www.gsi.go.jp/LAW/heimencho.html)（兵库 V；京都、大阪 VI；爱知 VII；神奈川 IX；函馆市 XI；札幌所在的北海道其余地区 XII）。

## 1.2 P4-S6-C 开工前必须知道的事（Contract Requests）

1. **神户和函馆没有 PLATEAU 数据，而 `plateauDatasets` 要求至少 1 项。** 两份草案实测报 `plateauDatasets: Too small: expected array to have >=1 items`。需要主控决定：放宽为允许空数组，并给建筑另开来源字段；或这两城暂不出城市包。
2. **配置里没有替代建筑来源的位置。** `OSM_LAYERS` 没有 `buildings`，也没有 DSM 类来源。用 OSM 轮廓或兵库县 DSM 做建筑，需要改 schema 和编译器。
3. **LOD3 道路只覆盖很小一块**（按 tileset 根包围盒实测）：
   - 京都 `26100_tran_lod3`、`frn_lod3`：135.7710–135.7752 E、35.0039–35.0067 N（四条河原町一带），不含京都站。
   - 横滨 `14100_tran_lod3`：139.6328–139.6430 E、35.4423–35.4503 N（关内一带），不含横滨站和港未来。
   - 名古屋没有 LOD3，也没有都市设备、植生、桥梁模型。
4. **现有札幌配置的 bbox 覆盖了东区（约 9%）却没有列 `01103_bldg`。** 见 §1.8。
5. 三份草案的建筑与道路网址都通过了请求，但**没有跑过编译器**，也没有解过任何几何。

## 1.3 京都（`kyoto-station-shijo`）

- 行政区：下京 26106、东山 26105、中京 26104、南 26107。bbox 东北角另有约 1.7% 属左京区 26103，未列入。区划占比按国土数值情报 N03-2026 抽样计算。
- 坐标来源：国土数值情报 N02-25 车站线段中点。`stationRef` 取自 `packages/data-kansai` 现有目录。
- CityGML 压缩包：`https://api.plateauview.mlit.go.jp/datacatalog/citygml/26100-latest/citygml.zip`（206，全量 2,700,713,512 字节）。
- 东山区的 LOD3 建筑在，南区没有 LOD3。

<details><summary>配置草案（JSON，可直接作为 <code>city-packs/kyoto-station-shijo.json</code>）</summary>

```json
{
  "schemaVersion": 1,
  "cityId": "kyoto-station-shijo",
  "displayName": {"ja": "京都 京都駅・四条河原町", "en": "Kyoto: Kyoto Station and Shijo-Kawaramachi"},
  "epsgZone": 6674,
  "originLonLat": [135.75858, 34.985663],
  "bboxWgs84": {"west": 135.75, "south": 34.979, "east": 135.778, "north": 35.012},
  "tileSizeM": 256,
  "verticalDatum": {"target": "orthometric_tp", "geoidModel": "JPGEO2024", "geoidAttributionId": "gsi-jpgeo2024"},
  "sourceSnapshot": {
    "plateauCatalogApiUrl": "https://api.plateauview.mlit.go.jp/datacatalog/plateau-datasets",
    "retrievedAt": "2026-12-22"
  },
  "plateauDatasets": [
    {"catalogId": "26104_bldg_lod2", "name": "建築物モデル（中京区）", "municipalityCode": "26104", "featureType": "bldg", "lod": "2", "year": 2025, "specVersion": "5.0", "textured": true, "format": "3dtiles", "url": "https://assets.cms.plateau.reearth.io/assets/04/eaac56-936e-49e2-a91b-0db31a6ed192/26100_kyoto-shi_city_2025_citygml_1_op_bldg_3dtiles_26104_nakagyo-ku_lod2/tileset.json", "citygmlZipUrl": "https://api.plateauview.mlit.go.jp/datacatalog/citygml/26100-latest/citygml.zip", "attributionId": "plateau-26100-2025"},
    {"catalogId": "26104_bldg_lod3", "name": "建築物モデル（中京区）", "municipalityCode": "26104", "featureType": "bldg", "lod": "3", "year": 2025, "specVersion": "5.0", "textured": true, "format": "3dtiles", "url": "https://assets.cms.plateau.reearth.io/assets/3b/cc2d98-1c15-46ee-b026-f7dc851d884a/26100_kyoto-shi_city_2025_citygml_1_op_bldg_3dtiles_26104_nakagyo-ku_lod3/tileset.json", "citygmlZipUrl": "https://api.plateauview.mlit.go.jp/datacatalog/citygml/26100-latest/citygml.zip", "attributionId": "plateau-26100-2025"},
    {"catalogId": "26105_bldg_lod2", "name": "建築物モデル（東山区）", "municipalityCode": "26105", "featureType": "bldg", "lod": "2", "year": 2025, "specVersion": "5.0", "textured": true, "format": "3dtiles", "url": "https://assets.cms.plateau.reearth.io/assets/25/dd4c50-5342-4a0b-ac51-05ffb138b8b5/26100_kyoto-shi_city_2025_citygml_1_op_bldg_3dtiles_26105_higashiyama-ku_lod2/tileset.json", "citygmlZipUrl": "https://api.plateauview.mlit.go.jp/datacatalog/citygml/26100-latest/citygml.zip", "attributionId": "plateau-26100-2025"},
    {"catalogId": "26105_bldg_lod3", "name": "建築物モデル（東山区）", "municipalityCode": "26105", "featureType": "bldg", "lod": "3", "year": 2025, "specVersion": "5.0", "textured": true, "format": "3dtiles", "url": "https://assets.cms.plateau.reearth.io/assets/dd/3e0851-94fb-4fed-8e44-289d0e3fb41f/26100_kyoto-shi_city_2025_citygml_1_op_bldg_3dtiles_26105_higashiyama-ku_lod3/tileset.json", "citygmlZipUrl": "https://api.plateauview.mlit.go.jp/datacatalog/citygml/26100-latest/citygml.zip", "attributionId": "plateau-26100-2025"},
    {"catalogId": "26106_bldg_lod2", "name": "建築物モデル（下京区）", "municipalityCode": "26106", "featureType": "bldg", "lod": "2", "year": 2025, "specVersion": "5.0", "textured": true, "format": "3dtiles", "url": "https://assets.cms.plateau.reearth.io/assets/f0/2ed501-5480-4ccb-8293-9469a3856f9a/26100_kyoto-shi_city_2025_citygml_1_op_bldg_3dtiles_26106_shimogyo-ku_lod2/tileset.json", "citygmlZipUrl": "https://api.plateauview.mlit.go.jp/datacatalog/citygml/26100-latest/citygml.zip", "attributionId": "plateau-26100-2025"},
    {"catalogId": "26106_bldg_lod3", "name": "建築物モデル（下京区）", "municipalityCode": "26106", "featureType": "bldg", "lod": "3", "year": 2025, "specVersion": "5.0", "textured": true, "format": "3dtiles", "url": "https://assets.cms.plateau.reearth.io/assets/d3/4c620c-1c8b-44fa-9168-b50ed86f27f1/26100_kyoto-shi_city_2025_citygml_1_op_bldg_3dtiles_26106_shimogyo-ku_lod3/tileset.json", "citygmlZipUrl": "https://api.plateauview.mlit.go.jp/datacatalog/citygml/26100-latest/citygml.zip", "attributionId": "plateau-26100-2025"},
    {"catalogId": "26107_bldg_lod2", "name": "建築物モデル（南区）", "municipalityCode": "26107", "featureType": "bldg", "lod": "2", "year": 2025, "specVersion": "5.0", "textured": true, "format": "3dtiles", "url": "https://assets.cms.plateau.reearth.io/assets/1c/596e87-af58-4394-a4e7-ef429ba5732c/26100_kyoto-shi_city_2025_citygml_1_op_bldg_3dtiles_26107_minami-ku_lod2/tileset.json", "citygmlZipUrl": "https://api.plateauview.mlit.go.jp/datacatalog/citygml/26100-latest/citygml.zip", "attributionId": "plateau-26100-2025"},
    {"catalogId": "26100_tran_lod1", "name": "交通（道路）モデル（京都市）", "municipalityCode": "26100", "featureType": "tran", "lod": "1", "year": 2025, "specVersion": "5.0", "textured": null, "format": "mvt", "url": "https://assets.cms.plateau.reearth.io/assets/89/762da6-8d40-490a-b9a9-20decdab2486/26100_kyoto-shi_city_2025_citygml_1_op_tran_mvt_lod1/{z}/{x}/{y}.mvt", "citygmlZipUrl": "https://api.plateauview.mlit.go.jp/datacatalog/citygml/26100-latest/citygml.zip", "attributionId": "plateau-26100-2025"},
    {"catalogId": "26100_tran_lod3", "name": "交通（道路）モデル（京都市）", "municipalityCode": "26100", "featureType": "tran", "lod": "3", "year": 2025, "specVersion": "5.0", "textured": true, "format": "3dtiles", "url": "https://assets.cms.plateau.reearth.io/assets/4a/f6e465-35e4-400a-94e4-6ab417fc314d/26100_kyoto-shi_city_2025_citygml_1_op_tran_3dtiles_lod3/tileset.json", "citygmlZipUrl": "https://api.plateauview.mlit.go.jp/datacatalog/citygml/26100-latest/citygml.zip", "attributionId": "plateau-26100-2025"},
    {"catalogId": "26100_frn_lod3", "name": "都市設備モデル（京都市）", "municipalityCode": "26100", "featureType": "frn", "lod": "3", "year": 2025, "specVersion": "5.0", "textured": true, "format": "3dtiles", "url": "https://assets.cms.plateau.reearth.io/assets/50/13f8b7-ee9c-4e1a-bd67-23a17e608049/26100_kyoto-shi_city_2025_citygml_1_op_frn_3dtiles_lod3/tileset.json", "citygmlZipUrl": "https://api.plateauview.mlit.go.jp/datacatalog/citygml/26100-latest/citygml.zip", "attributionId": "plateau-26100-2025"},
    {"catalogId": "26100_veg_SolitaryVegetationObject_lod3", "name": "植生モデル 単独木（京都市）", "municipalityCode": "26100", "featureType": "veg", "lod": "3", "year": 2025, "specVersion": "5.0", "textured": true, "format": "3dtiles", "url": "https://assets.cms.plateau.reearth.io/assets/06/bfc6f1-ba49-4f40-84e8-595bac2f22a1/26100_kyoto-shi_city_2025_citygml_1_op_veg_SolitaryVegetationObject_3dtiles_lod3/tileset.json", "citygmlZipUrl": "https://api.plateauview.mlit.go.jp/datacatalog/citygml/26100-latest/citygml.zip", "attributionId": "plateau-26100-2025"},
    {"catalogId": "26100_brid_lod3", "name": "橋梁モデル（京都市）", "municipalityCode": "26100", "featureType": "brid", "lod": "3", "year": 2025, "specVersion": "5.0", "textured": true, "format": "3dtiles", "url": "https://assets.cms.plateau.reearth.io/assets/9c/8616a4-ec1c-4970-9456-1c36e2d8ec85/26100_kyoto-shi_city_2025_citygml_1_op_brid_3dtiles_lod3/tileset.json", "citygmlZipUrl": "https://api.plateauview.mlit.go.jp/datacatalog/citygml/26100-latest/citygml.zip", "attributionId": "plateau-26100-2025"}
  ],
  "osmSources": [
    {"id": "osm-geofabrik-kansai", "kind": "geofabrik-pbf", "url": "https://download.geofabrik.de/asia/japan/kansai/kansai-latest.osm.pbf", "layers": ["roads", "crosswalks", "curbs", "sidewalks", "railways", "trees", "streetlights", "street_furniture", "water"], "attributionId": "osm-odbl"}
  ],
  "gsiDemSources": [
    {"id": "gsi-dem5a-png", "product": "dem5a", "tileUrlTemplate": "https://cyberjapandata.gsi.go.jp/xyz/dem5a_png/{z}/{x}/{y}.png", "zoom": 15, "encoding": "gsi-elevation-png-0.01m", "priority": 1, "attributionId": "gsi-dem5a"},
    {"id": "gsi-dem10b-png", "product": "dem10b", "tileUrlTemplate": "https://cyberjapandata.gsi.go.jp/xyz/dem_png/{z}/{x}/{y}.png", "zoom": 14, "encoding": "gsi-elevation-png-0.01m", "priority": 2, "attributionId": "gsi-dem10b"}
  ],
  "gsiOrthoSource": {
    "id": "gsi-seamlessphoto",
    "tileUrlTemplate": "https://cyberjapandata.gsi.go.jp/xyz/seamlessphoto/{z}/{x}/{y}.jpg",
    "zoom": 18,
    "attributionId": "gsi-seamlessphoto"
  },
  "railCorridors": [
    {"corridorId": "kyoto-subway-karasuma-kyoto-shijo", "name": {"ja": "京都市営地下鉄烏丸線 京都〜四条", "en": "Karasuma Line, Kyoto to Shijo"}, "lineRefs": ["sk:line:kansai:kyoto-subway-karasuma"], "anchorSequence": ["kyoto-subway", "shijo"], "bufferM": 500},
    {"corridorId": "hankyu-kyoto-karasuma-kawaramachi", "name": {"ja": "阪急京都線 烏丸〜京都河原町", "en": "Hankyu Kyoto Line, Karasuma to Kyoto-Kawaramachi"}, "lineRefs": ["sk:line:kansai:hankyu-kyoto"], "anchorSequence": ["karasuma", "kyoto-kawaramachi"], "bufferM": 400}
  ],
  "hubs": [
    {"hubId": "kyoto-station", "name": {"ja": "京都駅", "en": "Kyoto Station"}, "lonLat": [135.75858, 34.985663], "radiusM": 600},
    {"hubId": "shijo-kawaramachi", "name": {"ja": "四条河原町", "en": "Shijo-Kawaramachi"}, "lonLat": [135.768723, 35.00378], "radiusM": 600}
  ],
  "stationHeroAnchors": [
    {"anchorId": "kyoto", "stationRef": "sk:station:kansai:jr-west-kyoto", "name": {"ja": "京都", "en": "Kyoto (JR)"}, "lonLat": [135.75858, 34.985663], "coordinateAttributionId": "mlit-ksj-n02-25"},
    {"anchorId": "kyoto-subway", "stationRef": "sk:station:kansai:kyoto-subway-kyoto", "name": {"ja": "京都", "en": "Kyoto (Subway)"}, "lonLat": [135.75988, 34.986565], "coordinateAttributionId": "mlit-ksj-n02-25"},
    {"anchorId": "shijo", "stationRef": "sk:station:kansai:kyoto-subway-shijo", "name": {"ja": "四条", "en": "Shijo"}, "lonLat": [135.759675, 35.00281], "coordinateAttributionId": "mlit-ksj-n02-25"},
    {"anchorId": "karasuma", "stationRef": "sk:station:kansai:hankyu-karasuma", "name": {"ja": "烏丸", "en": "Karasuma"}, "lonLat": [135.760375, 35.0037], "coordinateAttributionId": "mlit-ksj-n02-25"},
    {"anchorId": "kyoto-kawaramachi", "stationRef": "sk:station:kansai:hankyu-kyoto-kawaramachi", "name": {"ja": "京都河原町", "en": "Kyoto-Kawaramachi"}, "lonLat": [135.768723, 35.00378], "coordinateAttributionId": "mlit-ksj-n02-25"},
    {"anchorId": "gion-shijo", "stationRef": "sk:station:kansai:keihan-gion-shijo", "name": {"ja": "祇園四条", "en": "Gion-Shijo"}, "lonLat": [135.771926, 35.003322], "coordinateAttributionId": "mlit-ksj-n02-25"}
  ],
  "attributions": [
    {"id": "plateau-26100-2025", "text": "出典：3D都市モデル（Project PLATEAU）京都市（2025年度）（国土交通省・京都市）を加工して作成", "url": "https://www.geospatial.jp/ckan/dataset/plateau-26100-kyoto-shi-2025", "license": "公共データ利用規約（第1.0版）/ CC BY 4.0 互換（PLATEAU Site Policy）"},
    {"id": "osm-odbl", "text": "© OpenStreetMap contributors", "url": "https://www.openstreetmap.org/copyright", "license": "ODbL-1.0"},
    {"id": "gsi-dem5a", "text": "出典：国土地理院 地理院タイル（標高タイル・基盤地図情報数値標高モデル DEM5A）を加工して作成", "url": "https://maps.gsi.go.jp/development/ichiran.html", "license": "国土地理院コンテンツ利用規約（公共データ利用規約 第1.0版 準拠）"},
    {"id": "gsi-dem10b", "text": "出典：国土地理院 地理院タイル（標高タイル・基盤地図情報数値標高モデル DEM10B）を加工して作成", "url": "https://maps.gsi.go.jp/development/ichiran.html", "license": "国土地理院コンテンツ利用規約（公共データ利用規約 第1.0版 準拠）"},
    {"id": "gsi-seamlessphoto", "text": "出典：国土地理院 地理院タイル（全国最新写真（シームレス））", "url": "https://maps.gsi.go.jp/development/ichiran.html", "license": "国土地理院コンテンツ利用規約（公共データ利用規約 第1.0版 準拠）"},
    {"id": "gsi-jpgeo2024", "text": "出典：国土地理院 ジオイド2024日本とその周辺（JPGEO2024）", "url": "https://www.gsi.go.jp/buturisokuchi/grageo_reference.html", "license": "基本測量成果：測量法第29条・第30条に基づく複製・使用承認が必要な場合あり"},
    {"id": "mlit-ksj-n02-25", "text": "出典：国土数値情報（鉄道データ N02-25）（国土交通省）を加工して作成", "url": "https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-N02-2025.html", "license": "CC BY 4.0"}
  ]
}
```

</details>

## 1.4 横滨（`yokohama-minatomirai`）

- 行政区：西 14103、神奈川 14102、中 14104（bbox 其余约 13% 是海面或无区划）。
- 神奈川区没有 LOD3 建筑。桥梁 `brid_lod3` 覆盖港未来一带。
- 新高岛、港未来、樱木町在 SENKIRO 现有关东预览目录里没有按坐标匹配到，`stationRef` 为 `null`。
- CityGML：`…/citygml/14100-latest/citygml.zip`（206，2,777,093,929 字节）。
- 站内 3D 由 P4-S6-A 负责，这里只给城景配置。

<details><summary>配置草案（JSON，可直接作为 <code>city-packs/yokohama-minatomirai.json</code>）</summary>

```json
{
  "schemaVersion": 1,
  "cityId": "yokohama-minatomirai",
  "displayName": {"ja": "横浜 横浜駅・みなとみらい", "en": "Yokohama: Yokohama Station and Minato Mirai"},
  "epsgZone": 6677,
  "originLonLat": [139.622253, 35.465407],
  "bboxWgs84": {"west": 139.612, "south": 35.446, "east": 139.646, "north": 35.474},
  "tileSizeM": 256,
  "verticalDatum": {"target": "orthometric_tp", "geoidModel": "JPGEO2024", "geoidAttributionId": "gsi-jpgeo2024"},
  "sourceSnapshot": {
    "plateauCatalogApiUrl": "https://api.plateauview.mlit.go.jp/datacatalog/plateau-datasets",
    "retrievedAt": "2026-12-22"
  },
  "plateauDatasets": [
    {"catalogId": "14102_bldg_lod2", "name": "建築物モデル（神奈川区）", "municipalityCode": "14102", "featureType": "bldg", "lod": "2", "year": 2024, "specVersion": "4.1", "textured": true, "format": "3dtiles", "url": "https://assets.cms.plateau.reearth.io/assets/67/51cc26-b148-4296-892d-807ba6798fa8/14100_yokohama-shi_city_2024_citygml_2_op_bldg_3dtiles_14102_kanagawa-ku_lod2/tileset.json", "citygmlZipUrl": "https://api.plateauview.mlit.go.jp/datacatalog/citygml/14100-latest/citygml.zip", "attributionId": "plateau-14100-2024"},
    {"catalogId": "14103_bldg_lod2", "name": "建築物モデル（西区）", "municipalityCode": "14103", "featureType": "bldg", "lod": "2", "year": 2024, "specVersion": "4.1", "textured": true, "format": "3dtiles", "url": "https://assets.cms.plateau.reearth.io/assets/4a/84f474-71c4-4b33-a328-0c5798b79f2f/14100_yokohama-shi_city_2024_citygml_2_op_bldg_3dtiles_14103_nishi-ku_lod2/tileset.json", "citygmlZipUrl": "https://api.plateauview.mlit.go.jp/datacatalog/citygml/14100-latest/citygml.zip", "attributionId": "plateau-14100-2024"},
    {"catalogId": "14103_bldg_lod3", "name": "建築物モデル（西区）", "municipalityCode": "14103", "featureType": "bldg", "lod": "3", "year": 2024, "specVersion": "4.1", "textured": true, "format": "3dtiles", "url": "https://assets.cms.plateau.reearth.io/assets/57/4b4e13-9239-4570-b4c3-18f695ef7035/14100_yokohama-shi_city_2024_citygml_2_op_bldg_3dtiles_14103_nishi-ku_lod3/tileset.json", "citygmlZipUrl": "https://api.plateauview.mlit.go.jp/datacatalog/citygml/14100-latest/citygml.zip", "attributionId": "plateau-14100-2024"},
    {"catalogId": "14104_bldg_lod2", "name": "建築物モデル（中区）", "municipalityCode": "14104", "featureType": "bldg", "lod": "2", "year": 2024, "specVersion": "4.1", "textured": true, "format": "3dtiles", "url": "https://assets.cms.plateau.reearth.io/assets/94/a960a4-7e19-439f-8249-b743e939102a/14100_yokohama-shi_city_2024_citygml_2_op_bldg_3dtiles_14104_naka-ku_lod2/tileset.json", "citygmlZipUrl": "https://api.plateauview.mlit.go.jp/datacatalog/citygml/14100-latest/citygml.zip", "attributionId": "plateau-14100-2024"},
    {"catalogId": "14104_bldg_lod3", "name": "建築物モデル（中区）", "municipalityCode": "14104", "featureType": "bldg", "lod": "3", "year": 2024, "specVersion": "4.1", "textured": true, "format": "3dtiles", "url": "https://assets.cms.plateau.reearth.io/assets/98/34e4f3-a849-4f12-8bd2-50826a53fa62/14100_yokohama-shi_city_2024_citygml_2_op_bldg_3dtiles_14104_naka-ku_lod3/tileset.json", "citygmlZipUrl": "https://api.plateauview.mlit.go.jp/datacatalog/citygml/14100-latest/citygml.zip", "attributionId": "plateau-14100-2024"},
    {"catalogId": "14100_tran_lod1", "name": "交通（道路）モデル（横浜市）", "municipalityCode": "14100", "featureType": "tran", "lod": "1", "year": 2024, "specVersion": "4.1", "textured": null, "format": "mvt", "url": "https://assets.cms.plateau.reearth.io/assets/69/36a0fb-7483-4086-9e0e-ef5fa3c3672c/14100_yokohama-shi_city_2024_citygml_2_op_tran_mvt_lod1/{z}/{x}/{y}.mvt", "citygmlZipUrl": "https://api.plateauview.mlit.go.jp/datacatalog/citygml/14100-latest/citygml.zip", "attributionId": "plateau-14100-2024"},
    {"catalogId": "14100_tran_lod3", "name": "交通（道路）モデル（横浜市）", "municipalityCode": "14100", "featureType": "tran", "lod": "3", "year": 2024, "specVersion": "4.1", "textured": true, "format": "3dtiles", "url": "https://assets.cms.plateau.reearth.io/assets/51/8e3f96-c5d3-4d89-9397-0aa810b096f7/14100_yokohama-shi_city_2024_citygml_2_op_tran_3dtiles_lod3/tileset.json", "citygmlZipUrl": "https://api.plateauview.mlit.go.jp/datacatalog/citygml/14100-latest/citygml.zip", "attributionId": "plateau-14100-2024"},
    {"catalogId": "14100_frn_lod3", "name": "都市設備モデル（横浜市）", "municipalityCode": "14100", "featureType": "frn", "lod": "3", "year": 2024, "specVersion": "4.1", "textured": true, "format": "3dtiles", "url": "https://assets.cms.plateau.reearth.io/assets/b2/ad775b-a4bb-42f3-a86a-22e29d386130/14100_yokohama-shi_city_2024_citygml_2_op_frn_3dtiles_lod3/tileset.json", "citygmlZipUrl": "https://api.plateauview.mlit.go.jp/datacatalog/citygml/14100-latest/citygml.zip", "attributionId": "plateau-14100-2024"},
    {"catalogId": "14100_veg_SolitaryVegetationObject_lod3", "name": "植生モデル 単独木（横浜市）", "municipalityCode": "14100", "featureType": "veg", "lod": "3", "year": 2024, "specVersion": "4.1", "textured": true, "format": "3dtiles", "url": "https://assets.cms.plateau.reearth.io/assets/83/75c1ef-9ab7-4e3a-87be-ba98230726d0/14100_yokohama-shi_city_2024_citygml_2_op_veg_SolitaryVegetationObject_3dtiles_lod3/tileset.json", "citygmlZipUrl": "https://api.plateauview.mlit.go.jp/datacatalog/citygml/14100-latest/citygml.zip", "attributionId": "plateau-14100-2024"},
    {"catalogId": "14100_brid_lod3", "name": "橋梁モデル（横浜市）", "municipalityCode": "14100", "featureType": "brid", "lod": "3", "year": 2024, "specVersion": "4.1", "textured": true, "format": "3dtiles", "url": "https://assets.cms.plateau.reearth.io/assets/e5/3c3edb-548c-4d53-9bff-8085bd64946a/14100_yokohama-shi_city_2024_citygml_2_op_brid_3dtiles_lod3/tileset.json", "citygmlZipUrl": "https://api.plateauview.mlit.go.jp/datacatalog/citygml/14100-latest/citygml.zip", "attributionId": "plateau-14100-2024"}
  ],
  "osmSources": [
    {"id": "osm-geofabrik-kanto", "kind": "geofabrik-pbf", "url": "https://download.geofabrik.de/asia/japan/kanto/kanto-latest.osm.pbf", "layers": ["roads", "crosswalks", "curbs", "sidewalks", "railways", "trees", "streetlights", "street_furniture", "water"], "attributionId": "osm-odbl"}
  ],
  "gsiDemSources": [
    {"id": "gsi-dem5a-png", "product": "dem5a", "tileUrlTemplate": "https://cyberjapandata.gsi.go.jp/xyz/dem5a_png/{z}/{x}/{y}.png", "zoom": 15, "encoding": "gsi-elevation-png-0.01m", "priority": 1, "attributionId": "gsi-dem5a"},
    {"id": "gsi-dem10b-png", "product": "dem10b", "tileUrlTemplate": "https://cyberjapandata.gsi.go.jp/xyz/dem_png/{z}/{x}/{y}.png", "zoom": 14, "encoding": "gsi-elevation-png-0.01m", "priority": 2, "attributionId": "gsi-dem10b"}
  ],
  "gsiOrthoSource": {
    "id": "gsi-seamlessphoto",
    "tileUrlTemplate": "https://cyberjapandata.gsi.go.jp/xyz/seamlessphoto/{z}/{x}/{y}.jpg",
    "zoom": 18,
    "attributionId": "gsi-seamlessphoto"
  },
  "railCorridors": [
    {"corridorId": "minatomirai-line-yokohama-minatomirai", "name": {"ja": "みなとみらい線 横浜〜みなとみらい", "en": "Minatomirai Line, Yokohama to Minatomirai"}, "lineRefs": [], "anchorSequence": ["yokohama", "shin-takashima", "minatomirai"], "bufferM": 500}
  ],
  "hubs": [
    {"hubId": "yokohama-station", "name": {"ja": "横浜駅", "en": "Yokohama Station"}, "lonLat": [139.622253, 35.465407], "radiusM": 700},
    {"hubId": "minatomirai", "name": {"ja": "みなとみらい", "en": "Minato Mirai"}, "lonLat": [139.63246, 35.457675], "radiusM": 700}
  ],
  "stationHeroAnchors": [
    {"anchorId": "yokohama", "stationRef": "sk:station:kanto:jr-east-yokohama", "name": {"ja": "横浜", "en": "Yokohama (JR)"}, "lonLat": [139.622253, 35.465407], "coordinateAttributionId": "mlit-ksj-n02-25"},
    {"anchorId": "shin-takashima", "stationRef": null, "name": {"ja": "新高島", "en": "Shin-Takashima"}, "lonLat": [139.626485, 35.461955], "coordinateAttributionId": "mlit-ksj-n02-25"},
    {"anchorId": "minatomirai", "stationRef": null, "name": {"ja": "みなとみらい", "en": "Minatomirai"}, "lonLat": [139.63246, 35.457675], "coordinateAttributionId": "mlit-ksj-n02-25"},
    {"anchorId": "sakuragicho", "stationRef": null, "name": {"ja": "桜木町", "en": "Sakuragicho"}, "lonLat": [139.63088, 35.4511], "coordinateAttributionId": "mlit-ksj-n02-25"}
  ],
  "attributions": [
    {"id": "plateau-14100-2024", "text": "出典：3D都市モデル（Project PLATEAU）横浜市（2024年度）（国土交通省・横浜市）を加工して作成", "url": "https://www.geospatial.jp/ckan/dataset/plateau-14100-yokohama-shi-2024", "license": "公共データ利用規約（第1.0版）/ CC BY 4.0 互換（PLATEAU Site Policy）"},
    {"id": "osm-odbl", "text": "© OpenStreetMap contributors", "url": "https://www.openstreetmap.org/copyright", "license": "ODbL-1.0"},
    {"id": "gsi-dem5a", "text": "出典：国土地理院 地理院タイル（標高タイル・基盤地図情報数値標高モデル DEM5A）を加工して作成", "url": "https://maps.gsi.go.jp/development/ichiran.html", "license": "国土地理院コンテンツ利用規約（公共データ利用規約 第1.0版 準拠）"},
    {"id": "gsi-dem10b", "text": "出典：国土地理院 地理院タイル（標高タイル・基盤地図情報数値標高モデル DEM10B）を加工して作成", "url": "https://maps.gsi.go.jp/development/ichiran.html", "license": "国土地理院コンテンツ利用規約（公共データ利用規約 第1.0版 準拠）"},
    {"id": "gsi-seamlessphoto", "text": "出典：国土地理院 地理院タイル（全国最新写真（シームレス））", "url": "https://maps.gsi.go.jp/development/ichiran.html", "license": "国土地理院コンテンツ利用規約（公共データ利用規約 第1.0版 準拠）"},
    {"id": "gsi-jpgeo2024", "text": "出典：国土地理院 ジオイド2024日本とその周辺（JPGEO2024）", "url": "https://www.gsi.go.jp/buturisokuchi/grageo_reference.html", "license": "基本測量成果：測量法第29条・第30条に基づく複製・使用承認が必要な場合あり"},
    {"id": "mlit-ksj-n02-25", "text": "出典：国土数値情報（鉄道データ N02-25）（国土交通省）を加工して作成", "url": "https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-N02-2025.html", "license": "CC BY 4.0"}
  ]
}
```

</details>

## 1.5 名古屋（`nagoya-meieki-sakae`）

- 行政区：中村 23105、中 23106、西 23104、东 23102（荣以东）。bbox 西南另有约 0.8% 属中川区 23110，未列入。
- PLATEAU 只有 2022 年度：建筑 LOD1–2 与道路 LOD1（MVT）。
- 全部车站 `stationRef` 为 `null`：SENKIRO 现有目录不含中京圈。
- CityGML：`…/citygml/23100-latest/citygml.zip`（206，2,776,827,480 字节）。

<details><summary>配置草案（JSON，可直接作为 <code>city-packs/nagoya-meieki-sakae.json</code>）</summary>

```json
{
  "schemaVersion": 1,
  "cityId": "nagoya-meieki-sakae",
  "displayName": {"ja": "名古屋 名駅・栄", "en": "Nagoya: Meieki and Sakae"},
  "epsgZone": 6675,
  "originLonLat": [136.881663, 35.171402],
  "bboxWgs84": {"west": 136.874, "south": 35.16, "east": 136.915, "north": 35.178},
  "tileSizeM": 256,
  "verticalDatum": {"target": "orthometric_tp", "geoidModel": "JPGEO2024", "geoidAttributionId": "gsi-jpgeo2024"},
  "sourceSnapshot": {
    "plateauCatalogApiUrl": "https://api.plateauview.mlit.go.jp/datacatalog/plateau-datasets",
    "retrievedAt": "2026-12-22"
  },
  "plateauDatasets": [
    {"catalogId": "23102_bldg_lod2", "name": "建築物モデル（東区）", "municipalityCode": "23102", "featureType": "bldg", "lod": "2", "year": 2022, "specVersion": "4.1", "textured": true, "format": "3dtiles", "url": "https://assets.cms.plateau.reearth.io/assets/8c/61d87b-1235-4a68-8f92-d9fabc3a83a6/23100_nagoya-shi_city_2022_citygml_4_op_bldg_3dtiles_23102_higashi-ku_lod2/tileset.json", "citygmlZipUrl": "https://api.plateauview.mlit.go.jp/datacatalog/citygml/23100-latest/citygml.zip", "attributionId": "plateau-23100-2022"},
    {"catalogId": "23104_bldg_lod2", "name": "建築物モデル（西区）", "municipalityCode": "23104", "featureType": "bldg", "lod": "2", "year": 2022, "specVersion": "4.1", "textured": true, "format": "3dtiles", "url": "https://assets.cms.plateau.reearth.io/assets/39/2a339e-9442-4e4e-bed6-ee48d5ca8feb/23100_nagoya-shi_city_2022_citygml_4_op_bldg_3dtiles_23104_nishi-ku_lod2/tileset.json", "citygmlZipUrl": "https://api.plateauview.mlit.go.jp/datacatalog/citygml/23100-latest/citygml.zip", "attributionId": "plateau-23100-2022"},
    {"catalogId": "23105_bldg_lod2", "name": "建築物モデル（中村区）", "municipalityCode": "23105", "featureType": "bldg", "lod": "2", "year": 2022, "specVersion": "4.1", "textured": true, "format": "3dtiles", "url": "https://assets.cms.plateau.reearth.io/assets/e2/807542-e5d2-4f05-a1e2-85fa59db11b3/23100_nagoya-shi_city_2022_citygml_4_op_bldg_3dtiles_23105_nakamura-ku_lod2/tileset.json", "citygmlZipUrl": "https://api.plateauview.mlit.go.jp/datacatalog/citygml/23100-latest/citygml.zip", "attributionId": "plateau-23100-2022"},
    {"catalogId": "23106_bldg_lod2", "name": "建築物モデル（中区）", "municipalityCode": "23106", "featureType": "bldg", "lod": "2", "year": 2022, "specVersion": "4.1", "textured": true, "format": "3dtiles", "url": "https://assets.cms.plateau.reearth.io/assets/40/8090fa-6b99-4e7c-b21c-0e2634f65e01/23100_nagoya-shi_city_2022_citygml_4_op_bldg_3dtiles_23106_naka-ku_lod2/tileset.json", "citygmlZipUrl": "https://api.plateauview.mlit.go.jp/datacatalog/citygml/23100-latest/citygml.zip", "attributionId": "plateau-23100-2022"},
    {"catalogId": "23100_tran_lod1", "name": "交通（道路）モデル（名古屋市）", "municipalityCode": "23100", "featureType": "tran", "lod": "1", "year": 2022, "specVersion": "4.1", "textured": null, "format": "mvt", "url": "https://assets.cms.plateau.reearth.io/assets/bf/376fe4-747a-48a6-b119-5f63c4c44d3b/23100_nagoya-shi_city_2022_citygml_4_op_tran_mvt_lod1/{z}/{x}/{y}.mvt", "citygmlZipUrl": "https://api.plateauview.mlit.go.jp/datacatalog/citygml/23100-latest/citygml.zip", "attributionId": "plateau-23100-2022"}
  ],
  "osmSources": [
    {"id": "osm-geofabrik-chubu", "kind": "geofabrik-pbf", "url": "https://download.geofabrik.de/asia/japan/chubu/chubu-latest.osm.pbf", "layers": ["roads", "crosswalks", "curbs", "sidewalks", "railways", "trees", "streetlights", "street_furniture", "water"], "attributionId": "osm-odbl"}
  ],
  "gsiDemSources": [
    {"id": "gsi-dem5a-png", "product": "dem5a", "tileUrlTemplate": "https://cyberjapandata.gsi.go.jp/xyz/dem5a_png/{z}/{x}/{y}.png", "zoom": 15, "encoding": "gsi-elevation-png-0.01m", "priority": 1, "attributionId": "gsi-dem5a"},
    {"id": "gsi-dem10b-png", "product": "dem10b", "tileUrlTemplate": "https://cyberjapandata.gsi.go.jp/xyz/dem_png/{z}/{x}/{y}.png", "zoom": 14, "encoding": "gsi-elevation-png-0.01m", "priority": 2, "attributionId": "gsi-dem10b"}
  ],
  "gsiOrthoSource": {
    "id": "gsi-seamlessphoto",
    "tileUrlTemplate": "https://cyberjapandata.gsi.go.jp/xyz/seamlessphoto/{z}/{x}/{y}.jpg",
    "zoom": 18,
    "attributionId": "gsi-seamlessphoto"
  },
  "railCorridors": [
    {"corridorId": "nagoya-subway-higashiyama-nagoya-sakae", "name": {"ja": "名古屋市営地下鉄東山線 名古屋〜栄", "en": "Higashiyama Line, Nagoya to Sakae"}, "lineRefs": [], "anchorSequence": ["nagoya-subway", "fushimi", "sakae"], "bufferM": 500}
  ],
  "hubs": [
    {"hubId": "nagoya-station", "name": {"ja": "名古屋駅", "en": "Nagoya Station"}, "lonLat": [136.881663, 35.171402], "radiusM": 700},
    {"hubId": "sakae", "name": {"ja": "栄", "en": "Sakae"}, "lonLat": [136.908587, 35.16995], "radiusM": 500}
  ],
  "stationHeroAnchors": [
    {"anchorId": "nagoya", "stationRef": null, "name": {"ja": "名古屋", "en": "Nagoya (JR)"}, "lonLat": [136.881663, 35.171402], "coordinateAttributionId": "mlit-ksj-n02-25"},
    {"anchorId": "nagoya-subway", "stationRef": null, "name": {"ja": "名古屋", "en": "Nagoya (Subway)"}, "lonLat": [136.8837, 35.171605], "coordinateAttributionId": "mlit-ksj-n02-25"},
    {"anchorId": "meitetsu-nagoya", "stationRef": null, "name": {"ja": "名鉄名古屋", "en": "Meitetsu Nagoya"}, "lonLat": [136.88387, 35.17044], "coordinateAttributionId": "mlit-ksj-n02-25"},
    {"anchorId": "kintetsu-nagoya", "stationRef": null, "name": {"ja": "近鉄名古屋", "en": "Kintetsu Nagoya"}, "lonLat": [136.88375, 35.16936], "coordinateAttributionId": "mlit-ksj-n02-25"},
    {"anchorId": "fushimi", "stationRef": null, "name": {"ja": "伏見", "en": "Fushimi"}, "lonLat": [136.89738, 35.169213], "coordinateAttributionId": "mlit-ksj-n02-25"},
    {"anchorId": "sakae", "stationRef": null, "name": {"ja": "栄", "en": "Sakae"}, "lonLat": [136.908587, 35.16995], "coordinateAttributionId": "mlit-ksj-n02-25"}
  ],
  "attributions": [
    {"id": "plateau-23100-2022", "text": "出典：3D都市モデル（Project PLATEAU）名古屋市（2022年度）（国土交通省・名古屋市）を加工して作成", "url": "https://www.geospatial.jp/ckan/dataset/plateau-23100-nagoya-shi-2022", "license": "公共データ利用規約（第1.0版）/ CC BY 4.0 互換（PLATEAU Site Policy）"},
    {"id": "osm-odbl", "text": "© OpenStreetMap contributors", "url": "https://www.openstreetmap.org/copyright", "license": "ODbL-1.0"},
    {"id": "gsi-dem5a", "text": "出典：国土地理院 地理院タイル（標高タイル・基盤地図情報数値標高モデル DEM5A）を加工して作成", "url": "https://maps.gsi.go.jp/development/ichiran.html", "license": "国土地理院コンテンツ利用規約（公共データ利用規約 第1.0版 準拠）"},
    {"id": "gsi-dem10b", "text": "出典：国土地理院 地理院タイル（標高タイル・基盤地図情報数値標高モデル DEM10B）を加工して作成", "url": "https://maps.gsi.go.jp/development/ichiran.html", "license": "国土地理院コンテンツ利用規約（公共データ利用規約 第1.0版 準拠）"},
    {"id": "gsi-seamlessphoto", "text": "出典：国土地理院 地理院タイル（全国最新写真（シームレス））", "url": "https://maps.gsi.go.jp/development/ichiran.html", "license": "国土地理院コンテンツ利用規約（公共データ利用規約 第1.0版 準拠）"},
    {"id": "gsi-jpgeo2024", "text": "出典：国土地理院 ジオイド2024日本とその周辺（JPGEO2024）", "url": "https://www.gsi.go.jp/buturisokuchi/grageo_reference.html", "license": "基本測量成果：測量法第29条・第30条に基づく複製・使用承認が必要な場合あり"},
    {"id": "mlit-ksj-n02-25", "text": "出典：国土数値情報（鉄道データ N02-25）（国土交通省）を加工して作成", "url": "https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-N02-2025.html", "license": "CC BY 4.0"}
  ]
}
```

</details>

## 1.6 神户（无 PLATEAU）

**查过的地方**，结果都没有神户市的 PLATEAU 数据：

- PLATEAU 数据目录接口（7,744 条）：兵库县只有朝来、加古川、三木、姬路、たつの五市。
- [G 空间情报中心 PLATEAU 门户](https://front.geospatial.jp/plateau_portal_site/)的城市清单：同样只有这五市。
- `…/datacatalog/citygml/28100-latest/citygml.zip`：404。
- G 空间情报中心 CKAN 检索 `神戸市 3D都市モデル`：0 条；神户市开放数据门户检索 `PLATEAU`：0 条。

**可填的配置字段**（除 `plateauDatasets` 外与其它城市同结构）：

| 字段 | 值 |
|---|---|
| `cityId` | `kobe-sannomiya-bay` |
| `epsgZone` / `originLonLat` | 6673 / `[135.19504, 34.694795]` |
| `bboxWgs84` | 135.170–135.206 E，34.672–34.702 N（中央区 28110 约 71%，兵库区 28105 约 12%，其余海面） |
| `osmSources` | Geofabrik `kansai` |
| `hubs` | `sannomiya` `[135.19504, 34.694795]` r700；`harborland` `[135.17822, 34.67922]` r600 |
| `stationHeroAnchors` | 三ノ宮 `sk:station:kansai:jr-west-sannomiya`；神戸三宮 `…:hankyu-kobe-sannomiya` `[135.192855, 34.693145]`、`…:hanshin-kobe-sannomiya` `[135.195233, 34.69382]`；元町 `…:jr-west-ksj-007160` `[135.187374, 34.689586]`；神戸 `…:jr-west-kobe` `[135.17822, 34.67922]` |
| `railCorridors` | JR 神户线 三ノ宮→元町→神戸，`sk:line:kansai:jr-west-kobe` |

**可合法使用的替代来源**

| 来源 | 内容 | 许可 | 实测 |
|---|---|---|---|
| [神户市开放数据「3次元データ(数値地形図)_三宮」](https://catalog.city.kobe.lg.jp/dataset/3d) | 兵库县数据的三宫周边裁切：标高栅格、CS 立体图（TIF zip），DSM、DEM 链到 G 空间情报中心 | 页面标「クリエイティブ・コモンズ 表示」，出典写兵库县 | 200；标高栅格 zip 25,883,880 字节 |
| [兵库县全域 DSM（2010–2018）](https://www.geospatial.jp/ckan/dataset/2010-2018-hyogo-geo-dsm) / [DEM](https://www.geospatial.jp/ckan/dataset/2010-2018-hyogo-geo-dem) | 航空激光 1 m 网格，XYZ 文本，**测地成果2000** 第 V 系 | 许可字段写「独自利用規約」，说明文字末尾挂 CC BY 4.0 徽章 | 200 |
| OpenStreetMap（Geofabrik kansai） | 建筑轮廓。bbox 内带 `building:levels` 的建筑 2,600 个；建筑总数和带 `height` 的数量 `null`（Overpass 两轮 502） | ODbL-1.0 | 压缩包 200，358,010,566 字节 |
| [地理院最适化矢量瓦片](https://cyberjapandata.gsi.go.jp/xyz/optimal_bvmap-v1/optimal_bvmap-v1.pmtiles) | 建筑外形；是否带高度 `null`（未解瓦片） | 国土地理院内容利用规约 | 200，16.9 GB，只取了响应头 |

建议：建筑高度用 DSM 减 DEM，轮廓用 OSM。注意 DSM 是 2010–2018 年测量，三宫近年改建的楼对不上。

## 1.7 函馆（无 PLATEAU）

**结论：函馆市目前没有公开的 PLATEAU 数据。** 查过：

- PLATEAU 数据目录接口：北海道只有札幌市、室兰市、更别村。
- G 空间情报中心 PLATEAU 门户城市清单：同样三个。
- `…/datacatalog/citygml/01202-latest/citygml.zip`：404；G 空间情报中心按 `01202`、`函館 3D都市モデル`、`函館市` 检索：0 条。
- 联网检索「函館市 3D都市モデル 2026年度」：没有查到整备或公开计划。

**可填的配置字段**

| 字段 | 值 |
|---|---|
| `cityId` | `hakodate-bay` |
| `epsgZone` / `originLonLat` | 6679 / `[140.726407, 41.774003]` |
| `bboxWgs84` | 140.700–140.740 E，41.750–41.780 N（函馆市 01202 约 64%，其余海面） |
| `osmSources` | Geofabrik `hokkaido` |
| `hubs` | `hakodate-station` `[140.726407, 41.774003]` r500；`jujigai-bay` `[140.718685, 41.76408]` r700 |
| `stationHeroAnchors`（`stationRef` 全为 `null`） | 函館 `[140.726407, 41.774003]`；函館駅前 `[140.72797, 41.772315]`；市役所前 `[140.725515, 41.769185]`；魚市場通 `[140.72283, 41.766495]`；十字街 `[140.718685, 41.76408]`；末広町 `[140.71242, 41.766655]`；大町 `[140.70914, 41.770185]`；函館どつく前 `[140.705005, 41.77273]` |
| `railCorridors` | 函馆市电本线 函館駅前→…→函館どつく前，`lineRefs` 为空 |

**替代来源**

| 来源 | 内容 | 许可 / 状态 |
|---|---|---|
| OpenStreetMap（Geofabrik hokkaido） | bbox 内建筑 9,551 个；带高度或层数的数量 `null`（Overpass 502） | ODbL-1.0；压缩包 200，190,386,982 字节 |
| 地理院 DEM5A、全国最新写真 | 地形与屋顶纹理参考 | 国土地理院内容利用规约；上表瓦片实测 |
| 地理院最适化矢量瓦片 | 建筑外形 | 同上 |
| [北海道航空激光测量数据](https://www.harp.lg.jp/opendata/dataset/1845.html) | 道实施测量的一部分公开 | 是否覆盖函馆站周边 `null`；许可条款未读到 `null` |
| [国土地理院点群数据](https://www.gsi.go.jp/gazochosa/gazochosa61004.html) | 含建筑高度的点群，北海道部分按计划陆续提供 | 是否覆盖函馆市街 `null` |

## 1.8 现有三城：复核与扩充

| 范围 | 现状 | 扩充时要加的东西 |
|---|---|---|
| 札幌（`sapporo-chuo`） | 中央 01101、北 01102，2020 / 4.1 | 补 `01103_bldg_lod2`（东区占 bbox 约 9%）。可选 `01100_ubld_lod4`：地下街 LOD4，包围盒 141.3496–141.3568 E、43.0550–43.0655 N，覆盖札幌站到大通之间，对 S6-D 很有用（schema 已允许 `ubld`） |
| 大阪 难波 | 现有 `osaka-umeda-loop` 只含北区 | 难波 bbox 135.488–135.512 E、34.657–34.674 N：浪速 27111（约 51%）、中央 27128（36%）、西 27106（10%）、天王寺 27109（3%）。`27111_bldg` 只有 LOD1–2，`27128_bldg` 有 LOD3。道路与设备沿用现有 `27100_*`，其 LOD3 包围盒含难波。枢纽坐标：Osaka Metro なんば `[135.500212, 34.665943]`，`sk:station:kansai:osaka-metro-namba` |
| 东京 大手町 | 现有 `tokyo-yamanote-west` 不含千代田 | 千代田 13101（约 70%）与中央 13102（30%），2025 年度。`13101` 有 LOD3 道路、设备、植生，以及 `ubld_lod4`（139.7677–139.7716 E、35.6785–35.6828 N）。枢纽坐标：丸之内线大手町 `[139.766177, 35.68677]`，`sk:station:kanto:tokyo-metro-otemachi` |

DEM5A、DEM10B、航拍在札幌、难波、大手町的 bbox 上全部请求成功（难波一张 DEM10B 首次超时，重试 200）。

## 1.9 许可与归因

| 来源 | 许可 | 原条款页 | 归因要点 |
|---|---|---|---|
| PLATEAU | 公共数据利用规约（第1.0版），页面声明与 CC BY 4.0 兼容，也不妨碍按 ODC BY / ODbL 使用；3D 城市模型开放数据的著作权归各地方公共团体 | [PLATEAU Site Policy](https://www.mlit.go.jp/plateau/site-policy/) | 标出处；加工过要另行写明，不得让人以为是国交省制作 |
| 国土数值情报 N02-25 | CC BY 4.0 | [N02 2025 数据页](https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-N02-2025.html) | 「国土数値情報（鉄道データ）」（国土交通省）を加工して作成 |
| 地理院瓦片 | 公共数据利用规约（第1.0版） | [国土地理院内容利用规约](https://www.gsi.go.jp/kikakuchousei/kikakuchousei40182.html) | 标出处。同页提示：测量成果的复制、使用另受测量法约束 |
| JPGEO2024 | 同上；页面提示复制、使用测量成果时可能需要按测量法申请 | [大地水准面页](https://www.gsi.go.jp/buturisokuchi/grageo_reference.html) | 沿用现有配置文字 |
| OpenStreetMap | ODbL-1.0 | [copyright](https://www.openstreetmap.org/copyright) | © OpenStreetMap contributors |

## 1.10 网址请求记录

2026-12-22 复查三份草案与两份缺项草案里的全部 42 个网址（含 `citygmlZipUrl`、数据目录接口、归因页、Geofabrik）：39 个 200，3 个 206，无失败。
所选 PLATEAU 图层的 tileset 与 MVT（z14）另做了逐个请求，均为 200；例外只有大阪的 `27100_tran_lod2`，它在 z14、z16 返回 404（z10 为 200），现有配置和草案都没有用它。
Geofabrik 的 `…/japan/<区域>-latest.osm.pbf` 会 301 到现有配置使用的 `…/japan/<区域>/<区域>-latest.osm.pbf`，现有写法正确。
