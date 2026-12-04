# Wave 1 · Atlas 轨道连续性、背景地理与复合体选取

对应问题 1、2、5、6（图 1–3、6–9），与问题 7 的地图选站联动。开工基线为 Wave 0 已合入的总控放行点。

**ownedPaths**　`apps/web/src/features/atlas/**`（排除 `journey/**`）、`apps/web/src/slots/adapters/atlas-*.ts`、`packages/data-pipeline/**`、`packages/data-kansai/scripts/build-{datasets,kansai,kanto-preview}.ts`、`packages/data-kansai/scripts/*basemap*`、`packages/data-kansai/tiles/**`、`packages/data-kansai/src/kansai/{catalog.ts,generated/**,manual/station-names.ts}`、`packages/data-kansai/src/kanto-preview/**`、`packages/data-kansai/src/hub-lines.ts`、`packages/data-kansai/src/basemap/**`、`packages/data-kansai/tests/*atlas*`、`apps/web/tests/atlas*.test.*`、`apps/web/tests/mvpr-map/**` 与本单报告。关西现有生成数据按生成器维护。正式导航与跨模块回调绑定归 Exit。

### S0 · 给断线和选不中建立可重复样本

固定大阪市中心与难波镜位，至少 3 档缩放跨越瓦片边缘；记录 tile z/x/y、line/segment ID、输入 geometry 端点、瓦片解码坐标、偏移与屏幕像素。逐层比较原始几何、瓦片、样式和遮挡，分别登记“源缺口”“裁剪或简化造成”“有意表示的线路终点”。对九段下、饭田桥、神保町逐次记录点击返回的所有 feature、选中对象及筛除原因。

### S1 · 连续轨道与名称

同一有据连续区段在相邻瓦片、共轨偏移与缩放过渡时均相接。以连续边界作为回归样本；另设真实终点、不相连平行线、立交无换乘三类反例。站点图形不能用作补洞遮挡。标出沿线名称或线号，在有空间时优先完整线路名，密集处避让、平移后重算，保留无文字时仍可点线查询的入口。若原始空间几何确实缺失，按来源另取几何或在图例披露覆盖缺口，严禁补一条可用于路由的虚构连接。

### S2 · OSM 背景独立图层

#13 先按素材主表核对官方线路、车站、运营商品牌标记的适用范围及再分发许可；有授权时使用官方素材，未取得授权时用规范站号文字与自绘中性形状。图 3 仅提供信息分组参考。使用区域 extract 在本机预处理并自托管轻量矢量背景，京阪神首发和图 7–9 所在关东预览窗均验证。第一版优先岸线、水系、主要道路与少量地名，控制随缩放显隐、线宽与标签密度，沿用和纸、石墨色阶。轨道数据和路由继续用原有目录。登记下载源、日期、裁切范围、过滤条件、输入校验值、重建命令、授权、数据包与归属说明；原始 PBF 存可配置的本地输入目录，本单自有产物与原铁道资料分开发布。检查在线、断开公网但本机同源可达、背景资源缺失三种情况。按变更前后实测报告首屏、可见瓦片请求数和传输体积。[区域提取数据](https://download.geofabrik.de/asia/japan/index.html) · [署名及 ODbL 说明](https://www.openstreetmap.org/copyright) · [标准瓦片服务政策](https://operations.osmfoundation.org/policies/tiles/)

### S3 · 从总览下钻到实际车站

总览对已确认复合体显示一个可点名称及去重运营商标记（文字或自有符号）。点击图标、名称、成员重叠区能打开同一聚合详情，可查看全部成员、各站所属线路/站号及有据换乘。同坐标不同运营商须可选择；放大或主动展开后才进入成员，返回保留镜位与原选择。空间距离只辅助绘制与命中，成员采用已核实的身份关系；相离较远的同一复合体展示实际位置与步行依据，邻近异站、多线交叉无车站、商圈/复合体分别设反例。键盘和窄屏都可遍历。把 Wave 0 核实的天王寺、难波、九段下、饭田桥、神保町事实按证据落入目录，卡片区分所属线路、停靠服务、运营公司和预览覆盖。传给 Route 的候选包含精确类型与稳定 ID，当对方需要成员消歧时提供可选项，普通浏览不改变起终点。给 Exit 交接回调示例及 URL 往返回归。

### S4 · 像素和证据验收

1440×900 拍大阪概览与线路标签、跨瓦片连续性、难波聚合与成员展开、天王寺服务表、九段下选择、饭田桥与神保町点击、无换乘交叉。390×844 拍名称拥挤与点按消歧。每个场景深浅各一张，记录变更前后坐标与 zoom；逐图查空隙、文字遮挡、触控误选、低对比和 OSM 署名。留独立切片端点断言、命中多候选与禁止误并测试。组件或包内交互与正式壳接线分开记。

### S5 · 可重建交接

同源重建两次比对本单瓦片；PowerShell 运行受影响包 check、typecheck、test、build，加正式预览地图回归。向 Route/Exit 给出单站、复合体与多候选事件；对待查字段列旧值、新值、原文出处和未解原因。总控依据截图里的线路连续性和点击实测判定。

## 独立窗口启动词（总控定稿）

```text
你负责 SENKIRO 本轮「Atlas 地理底图、线路与选站」。在 E:\Workteree\SENKIRO\mvpr-map 打开独立窗口，分支 feat/mvpr-map。请用简体中文。先核对路径、分支、HEAD 与干净状态，记录开工基线。
从图1大阪断线开始，跟踪一条真实区段从源几何到瓦片到屏幕的端点；留一例不该相接的交叉线。画沿线名称，加入自托管 OSM 低对比矢量水系、道路和地名。再按图2/7–9做复合体总览、运营商标、成员下钻和重叠点命中；距离不能成为换乘依据。使用 facts 的稳定 ID 与 references 中许可明确的官方图标。给 Route 返回可消歧的候选，不在此修改规划器或共享外壳。固定三个缩放和对应站点录前后图。
先读本树 docs/dispatch/mvp-revision/map.md 全文（含 ownedPaths、S0–S5 和各验收机位）、同目录 README.md、original.md、sources.md 与 docs/dispatch/HANDOFF_PROTOCOL.md。16 张原图在 E:\Workteree\SENKIRO-evidence\2026-12-04\originals。按派单在自己的写区实施，跨区依赖列明输入输出及反例交总控。复杂页面依 p1-s3-sol-round3-guide.md 与 p2-w2-exit-gate-brief.md，在 PowerShell 按派单逐机位实拍桌面/窄屏和深浅主题，打开每张记录观察；有问题保留原图、同机位复拍。
提交前核对实际差异；每次本地 commit 末尾加完整署名：
Co-authored-by: gemini-code-assist[bot] <176961590+gemini-code-assist[bot]@users.noreply.github.com>
五小时额度近 95% 时停在干净提交点并写 PAUSED_QUOTA。完成后提交 docs/dispatch/reports/mvpr-map.md，回交 READY_FOR_MERGE、完整 HEAD、命令及退出码、已测与未测。合并和推送由总控负责。
```
