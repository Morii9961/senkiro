# 关西市区町村数据来源

版本 `estat-a002005212020-v1`，基准时点 2020-10-01。发布覆盖三重、滋贺、京都、大阪、兵库、奈良、和歌山的普查区域。政令市使用区级代码。目录名称使用源日语，其余语种留空，按契约回退日语。

- 边界和行政代码源自总务省「令和２年国勢調査 町丁・字等境界データ」，数据编号 `A002005212020`。e-Stat GIS 条款第 6 条援引 e-Stat 利用规约。可在按规约署名、注明加工的前提下商用和再分发，规约兼容 CC BY 4.0。建议展示署名「総務省『令和２年国勢調査 町丁・字等境界データ』（e-Stat）を加工して作成」。[下载说明](https://www.e-stat.go.jp/help/data-definition-information/download) · [GIS 条款](https://www.e-stat.go.jp/gis-terms) · [利用规约](https://www.e-stat.go.jp/terms-of-use)
- 出版方用地方政府划定的调查区制作边界，并提示跨县接缝与正式行政界可能有偏差。本包用于足迹统计和地图展示。京都市南区和伏见区于 2022-08-20 发生区界变动，目录为两个旧区边界设置有效终点。该版本在此日期及以后无法单独证明落在这两区的站点归属。[普查边界注意事项](https://www.e-stat.go.jp/pdf/gis/notes/00200521.pdf) · [统计局变化清单](https://www.stat.go.jp/data/kokusei/2025/kekka/sankou.html) · [京都市行政区沿革](https://www2.city.kyoto.lg.jp/sogo/toukei/Publish/YearBook/Data/chap02/02.pdf)
- 空间连接使用 SENKIRO 关西轨道目录的 `Station.coordinates`（WGS 84 经度、纬度），来自国交省 N02-24 铁路线形代表点和既有人工补录。站点坐标是代表点，无法代表所有站房、站台或出入口。N02 使用公共数据利用规约 1.0，兼容 CC BY 4.0。既有 SENKIRO 参考表按 CC0 1.0。沿用各自 `SourceRecord` 和署名。[国交省 N02-24](https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-N02-2024.html) · [公共数据利用规约](https://www.digital.go.jp/resources/open_data/public_data_license_v1.0)

## 重建

使用 Node 24 和 Python 3.12。几何依赖只用于离线重建。以下命令从工作树根运行，输入和虚拟环境位于系统临时目录。

```powershell
$boundaryWork = Join-Path ([IO.Path]::GetTempPath()) 'senkiro-p3-w0-boundary'
New-Item -ItemType Directory -Force -Path $boundaryWork | Out-Null
foreach ($prefecture in '24','25','26','27','28','29','30') {
  $url = "https://www.e-stat.go.jp/gis/statmap-search/data?dlserveyId=A002005212020&code=$prefecture&coordSys=1&format=shape&downloadType=5&datum=2011"
  $archive = Join-Path $boundaryWork "A002005212020-$prefecture.zip"
  curl.exe -fLsS --retry 1 --max-time 420 $url -o $archive
  if ($LASTEXITCODE -ne 0) { throw "Download failed for $prefecture" }
}
py -3.12 -m venv (Join-Path $boundaryWork 'venv')
$boundaryPython = Join-Path $boundaryWork 'venv/Scripts/python.exe'
& $boundaryPython -m pip install 'shapely==2.1.2' 'pyshp==2.3.1' 'pyproj==3.7.2' 'numpy==2.2.6'
& $boundaryPython -B packages/data-kansai/scripts/test-municipalities.py
& $boundaryPython -B packages/data-kansai/scripts/build-municipalities.py $boundaryWork
```

输入为经纬度 JGD2011 Shapefile（EPSG:6668），属性表为 CP932。按七个府县选取源覆盖范围，按 `PREF + CITY` 五位代码溶解调查区，并保留 Polygon 的洞和 MultiPolygon 的离散区域。用 WGS 84 站点代表点在 JGD2011 平面直角 VI（EPSG:6674）做归属。候选区边缘 25 米以内、重叠、无坐标、无覆盖或与既有明确区名冲突均保留 null。矢量显示文件另作 20 米保形简化并输出六位小数 WGS 84。显示几何的边缘与站点归属使用的原始边界可能略有差异。

产物仅包含目录、边界和站点索引。未知站点及其原因记录在 `src/municipalities/generated/stations.ts`。站点代码索引属于固定数据版本，保存证据时用 `getKansaiStationMunicipalityEvidence` 校验乘车日和目录版本。地图使用 `loadKansaiMunicipalityBoundaries` 并按目录有效期选择图层。国交省 N03 和 OpenStreetMap 均未参与派生。
