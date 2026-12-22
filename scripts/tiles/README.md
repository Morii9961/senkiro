# 全国瓦片包：构建、校验、预览与部署

瓦片包不进 Git，放在 `E:\Workteree\SENKIRO-packs\tiles\japan\<version>\`（可用 `SENKIRO_PACKS_DIR` 改根目录）。Git 只保存文件大小与 SHA-256，见 `packages/data-japan/src/generated/tile-pack.ts`。

| 文件 | 内容 |
|---|---|
| `japan-rail.pmtiles` | `rail`（z3–13）、`platforms`（z11–13）、`stations`（z6–13） |
| `japan-municipalities.pmtiles` | `municipalities`（z3–12，三级简化）、`municipality_labels`（z7–12） |
| `japan-municipalities.geojsonl.gz` | 最细一级边界，每行一个 GeoJSON 要素，供 PostGIS 导入 |
| `pack-index.json` | 资源包协议规定的索引（`docs/dispatch/phase-4/README.md` §4） |

## 属性

| 图层 | 属性 |
|---|---|
| `rail` | `id` 线路 ID，`name` 线路名，`op` 运营者，`t` 事业者种别，`k` 铁道区分 |
| `platforms` | `id` 车站 ID，`code` N02 站代码 |
| `stations` | `id`、`name`、`op`，`g` 站组代码，`m` 市区町村代码（判不准时没有此项），`n` 线路数，`t` 最小的事业者种别 |
| `municipalities`、`municipality_labels` | `code`，`pref` 都道府县代码，`name` |

种别代码的含义见 `@senkiro/data-japan/lines`。

## 命令

原始压缩包放在 `SENKIRO_RAW_DIR`（默认 `E:\Workteree\SENKIRO-raw`），只读，读取前核对 SHA-256。

```powershell
node --max-old-space-size=8192 scripts/tiles/build.ts
node scripts/tiles/verify.ts
node scripts/tiles/preview.ts
```

- `build.ts` 依次执行 `stations`、`municipalities`、`tiles`、`pack`，也可以只写其中几步，例如 `build.ts tiles`。
- `municipalities` 首次运行要读 47 个县，约 25 秒；结果按输入哈希缓存在 `artifacts/japan-national/`。同时读取的县数默认 4，用 `SENKIRO_JAPAN_JOBS` 调整。
- `pack` 要求构建代码已经提交，且瓦片与 Git 清单一致。同一版本已有不同内容时会停下；确认该版本从未发布，才可加 `--replace`，否则改 `scripts/lib/pack.ts` 里的 `PACK_VERSION`。
- `verify.ts` 核对索引、大小与哈希，再经本机 HTTP Range 读完最高级别的全部瓦片，确认每个车站和市区町村都在。
- `preview.ts` 只监听 `127.0.0.1:4630`，附一张可点选的地图。

## PostGIS

```powershell
node --max-old-space-size=6144 scripts/tiles/postgis.ts verify
node scripts/tiles/postgis.ts sql
```

`verify` 在 PGlite 里建表、导入全部数据并跑空间查询。`sql` 生成单个 SQL 文件（约 60 MB，默认在 `artifacts/japan-national/postgis/`），可用 `psql -v ON_ERROR_STOP=1 -f` 执行。导入在一个事务内整体替换 `japan_rail` 各表；若有其他表引用车站，导入会报错停止，不会连带清空。

尚未在 Docker 或真实 PostgreSQL 服务器上运行过。

## 部署到 Cloudflare R2

**以下步骤没有执行过**，命令格式于 2026-12-22 对照 Cloudflare 文档核对。`<BUCKET>` 与域名由部署者决定。

1. 先跑 `verify.ts`，确认本地包完整。
2. 上传，对象路径保留版本号，`pack-index.json` 最后传。三个数据文件都小于 Wrangler 的 315 MB 上限：

   ```powershell
   $pack = 'E:\Workteree\SENKIRO-packs\tiles\japan\2026.12.22-1'
   $prefix = '<BUCKET>/tiles/japan/2026.12.22-1'
   $cache = 'public, max-age=31536000, immutable'
   npx wrangler r2 object put "$prefix/japan-rail.pmtiles" --file "$pack\japan-rail.pmtiles" --content-type application/vnd.pmtiles --cache-control $cache --remote
   npx wrangler r2 object put "$prefix/japan-municipalities.pmtiles" --file "$pack\japan-municipalities.pmtiles" --content-type application/vnd.pmtiles --cache-control $cache --remote
   npx wrangler r2 object put "$prefix/pack-index.json" --file "$pack\pack-index.json" --content-type application/json --cache-control $cache --remote
   ```

   `japan-municipalities.geojsonl.gz` 只供数据库导入，网页用不到；若一并上传，不要设置 `Content-Encoding`。
3. 设置跨域规则 `cors.json`，然后执行 `npx wrangler r2 bucket cors set <BUCKET> --file cors.json`：

   ```json
   {
     "rules": [
       {
         "allowed": {
           "origins": ["https://<网站域名>"],
           "methods": ["GET", "HEAD"],
           "headers": ["range", "if-match"]
         },
         "exposeHeaders": ["ETag", "Content-Range", "Content-Length"],
         "maxAgeSeconds": 3600
       }
     ]
   }
   ```

4. 绑定自定义域名。`r2.dev` 地址有限速，只适合试用。Cloudflare 默认不缓存 `.pmtiles`，需要为 `/tiles/` 加一条缓存规则。
5. 上线后检查范围请求，应返回 `206`、`Content-Range: bytes 0-6/7388461` 和正文 `PMTiles`：

   ```powershell
   curl.exe -i -H "Range: bytes=0-6" "https://<资源域名>/tiles/japan/2026.12.22-1/japan-rail.pmtiles"
   ```

6. 已发布的版本不覆盖。数据更新时发布新版本目录，再改网页引用。

## 署名

地图必须显示下列两行，瓦片元数据和 `pack-index.json` 里也有：

- 「国土数値情報（鉄道データ）」（国土交通省）（https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-N02-2025.html）をもとに SENKIRO 作成
- 「国土数値情報（行政区域データ）」（国土交通省）（https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-N03-2026.html）をもとに SENKIRO 作成
