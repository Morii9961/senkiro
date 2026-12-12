# 车型精模：Blender 建模管线与参考资料调研（P3.5-W3-S4）

- 调研日期：2026-12-12
- 对应反馈：第二轮第 8 条（列车模型太粗糙，问要不要引入 Blender）
- 配套数据：[vehicle-models.json](vehicle-models.json)
- 状态标记：**官方**＝运营方或官方站点直接给出；**二手**＝维基百科或新闻等，需官方核对；**未核实**＝已尝试但没能读到原文；**未找到**＝已找过的地方都没有

## 1. 给总控的推荐与待裁定问题

### 1.1 对 D3 的推荐

**推荐：采用 Blender 脚本化建模，按“参数表 → bpy 脚本 → 压缩 glb → 按需加载”的管线替换程序化几何。** 理由：

- 模型由脚本从尺寸参数生成，可以复现，数据来源（车体长、宽、高）可以直接写进参数表，可追溯。
- 仓库和平时构建不依赖 Blender，只有重新生成资产时才需要安装，符合 D3 原定方案。
- three.js 的 GLTFLoader 已支持 Draco 和 Meshopt 两种压缩，加载端改动小（见 3.3 节）。

**风险：**

- 车体尺寸的官方来源不全（见第 4 节）。JR 西日本 223、225、281 系的车体高、281 系的车体长、N700S 全部尺寸都未找到官方数值，只能先用二手数值，并在模型里标注来源和“待官方核对”。
- Blender 与 bpy 的版本、导出器的压缩选项在不同构建里可能不同（见 3.2 节），需要在本机安装后用同一版本复核一次。
- 参考照片多为 CC BY-SA 授权，若把照片描出来的形状当作衍生作品，可能触发相同方式共享的义务。推荐只取尺寸数值，不从照片描线（见第 5 节）。

### 1.2 需总控裁定的问题

| 编号 | 问题 | 推荐 | 理由与风险 |
|---|---|---|---|
| Q1 | 确认 D3：安装 Blender 作为本机建模工具 | 确认，装 **Blender 5.2 LTS**（二手来源，见 2.1） | LTS 有较长维护期，适合长期复现。风险：blender.org 页面本次 403，版本与支持期未直接核对；winget 包 id `BlenderFoundation.Blender` 未核实，安装前先 `winget search Blender` |
| Q2 | 运行时压缩方式 | 第一版用 **Draco** | 导出器与 three.js 都有明确的 Draco 支持。Meshopt 是否可用取决于 Blender 构建里是否含 `bf_intern_meshopt_bridge`，官方 Windows 构建未核实（见 3.2）。若要用 Meshopt，可改为先导出未压缩 glb，再用离线工具压缩（需要新依赖，须先请示） |
| Q3 | 试点车系 | **京阪 8000 系** | 有官方尺寸（keihan.co.jp，2023 年 8 月数据）；车体为较规整的箱形加圆角车头，适合验证管线；有 CC BY-SA/CC BY 参考照片。备选：JR 西日本 223 系，主力车型，但官方尺寸未找到，只能用二手数值 |
| Q4 | 照片与资料的使用方式 | **只作参考，不入库**，不从照片描线，不下载图片入库 | 多数照片是 CC BY-SA，若入库或作衍生，需要按授权署名并继承相同方式共享。仅取官方尺寸数值，可避免这一问题 |
| Q5 | 尺寸缺口怎么办 | 先用二手数值建模并标注；由 Morii 或总控另行请官方核对（见第 4 节缺口表） | 缺口集中在车体高（223、225）、281 系车体长、N700S 全部、近鉄 80000 官方来源。不影响试点 |
| Q6 | 模型资产放在哪里 | 建议 `packages/rolling-stock/assets/models/`（glb）与 `packages/rolling-stock/models-src/`（Blender 脚本与参数表） | 在 W4-S7 的 ownedPaths 内；路径由续做词最终确定 |

## 2. Blender 版本与安装

### 2.1 版本

- **当前 LTS：Blender 5.2 LTS**，2026-07-14 发布，支持至 2028-07。**二手**：[digitalproduction.com 报道](https://digitalproduction.com/2026/07/21/blender-5-2-lts-lands-with-node-physics/)、[Phoronix 报道](https://www.phoronix.com/news/Blender-5.2-Released)。
- 官方页 https://www.blender.org/releases/5-2/ 与 https://www.blender.org/download/lts/ 两次访问均返回 **403**，未能直接核对。
- 上一代 LTS：Blender 4.5 LTS，4.5.10 于 2026-05-25 发布（[PortableApps 报道](https://portableapps.com/news/2026-05-25--blender-portable-lts-4.5.10-released)）。维护截止日期仅有一个来源（2027 年 7 月），**未核实**。

### 2.2 Windows 安装

- 官方下载页 403，**未核实** msi 与 zip 的具体文件名。
- winget 包 id `BlenderFoundation.Blender` 是派单提示的，**未核实**。安装前运行 `winget search Blender` 确认。
- **本机现状**：2026-12-12 检查 `PATH`、`C:\Program Files\Blender Foundation`、常见安装目录与 Downloads 等，**未找到 blender.exe**。另一会话（install-blender）仍在核对安装，本单没有等待它。

### 2.3 命令行无界面运行

第二段的脚本运行方式（推荐，待本机 Blender 复核）：

```powershell
blender --background --python-exit-code 1 --python models-src/build_one.py -- --spec models-src/specs/keihan-8000.json --out assets/models/keihan-8000.glb
```

- `--background` 不开窗口；`--` 之后的参数交给脚本。
- `--python-exit-code 1` 让脚本出错时进程返回非零，便于构建脚本判断。

## 3. 建模与导出管线

### 3.1 用脚本建模能做到什么精度

- 车体、车窗带、车门、车头曲面等可以用脚本的基本体、倒角修改器、布尔或曲面函数生成，尺寸直接取自参数表，精度取决于参数表的数据。
- 本次试验只做了一个**最小验证**：用 bpy 生成一个倒角长方体（车体示意，尺寸只是测试值，不代表任何车型），导出 glb。试验结果见第 3.5 节。
- 车头曲面、窗户细节的精度上限未做评估，需要试点时用实际模型确认。

### 3.2 glTF 导出器的压缩选项

来源：[KhronosGroup/glTF-Blender-IO 的 `addons/io_scene_gltf2/__init__.py`（main 分支，bl_info 版本 5.4.24）](https://github.com/KhronosGroup/glTF-Blender-IO/blob/main/addons/io_scene_gltf2/__init__.py)，经 `gh api` 读取。**官方源码，但是 main 分支**，不一定与 Blender 5.2 LTS 内置版本一致，需本机复核。

- **Draco**：`export_draco_mesh_compression_enable`（默认关闭）；压缩级别 `export_draco_mesh_compression_level` 默认 6，范围 0–10；量化位数默认值：位置 14、法线 10、纹理坐标 12、颜色 10。
- **Meshopt**：`export_meshopt_compression_enable`（默认关闭）；扩展名 `export_meshopt_extension` 默认 `EXT_meshopt_compression`，可选 `KHR_meshopt_compression`。
- **Meshopt 有门槛**：源码中只有 `is_meshopt_available()` 为真（构建中含 `bf_intern_meshopt_bridge`）时才会写入压缩设置，否则强制关闭，界面也不显示该面板。**官方 Windows 构建是否含该模块：未核实**。
- 其他相关选项：`export_yup`、`export_apply`（导出前应用修改器）、`export_format`（选 GLB）。

### 3.3 three.js 的加载方式

来源：[GLTFLoader 文档](https://threejs.org/docs/pages/GLTFLoader.html)、[DRACOLoader 文档](https://threejs.org/docs/pages/DRACOLoader.html)、[meshopt 解码器源码（dev 分支）](https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/jsm/libs/meshopt_decoder.module.js)。官方文档。

- 解码 Draco：`loader.setDRACOLoader(dracoLoader)`，并用 `dracoLoader.setDecoderPath(...)` 指定解码器文件路径。
- 解码 Meshopt：`loader.setMeshoptDecoder(MeshoptDecoder)`；解码器模块在 `examples/jsm/libs/meshopt_decoder.module.js`。**在 three/addons 下的导入路径未核实**。
- 文档对两个挂载方法都写明“Required”：文件若使用对应扩展，运行时必须挂载对应解码器，否则加载失败。
- 文档页未显示 three.js 版本号，**未找到**。
- 当前仓库：`packages/rolling-stock/src/glb-cache.ts` 没有用到 DRACOLoader 或 MeshoptDecoder（已用 grep 确认）。第二段需要新增加载器，属于 W4-S7 写区内的改动。

### 3.4 预算（建议值）

以下是调研建议，不是来源事实，需总控裁定：

| 项目 | 建议上限 |
|---|---|
| 单车型 glb（压缩后） | 1.5 MB |
| 单车型三角面 | 40,000 |
| 六个主力车型懒加载合计 | 8 MB |
| 解码器（Draco 或 Meshopt）文件 | 随 public 按需加载，首屏不加载 |

按需加载：只有车型详情打开时才请求 glb；没有 WebGL 时保留现有程序化模型作为回退。

### 3.5 本机验证试验

- 环境：scratchpad 下 `uv 0.13.14` 建的 CPython 3.11.18 虚拟环境，安装 `bpy==5.0.0`（PyPI 上 5.0.0 要求 Python 3.11，见 3.6 节）。
- 脚本：生成倒角长方体、应用修改器、导出 GLB（`export_yup=True`、`export_apply=True`）。脚本与产物都放在 scratchpad，不入库。
- 结果（2026-12-12，本机）：
  - `bpy 5.0.0` 在 CPython 3.11.18 下正常导入（`bpy.app.version_string` = 5.0.0）。
  - 倒角长方体建模与 GLB 导出成功：`test.glb` 约 14 KB，魔数为 `glTF`，约 98 个多边形面（三角面估算约 188）。
  - Draco 导出可用：开启 `export_draco_mesh_compression_enable` 导出一个立方体，产物 1128 字节。
  - **Meshopt 导出选项在 bpy 5.0.0 中不存在**：设置 `export_meshopt_compression_enable` 报 “keyword unrecognized”。第 3.2 节的 Meshopt 选项来自 main 分支源码（5.4.24），与本机 5.0.0 不一致。Blender 5.2 LTS 是否带该选项，需用本机 Blender 复核。
  - 本试验只能说明 Blender 管线可以建模并导出 glb，不能说明车体精度或 Blender 5.2 LTS 的行为。

### 3.6 bpy 模块

来源：[PyPI bpy 项目页](https://pypi.org/project/bpy/)、[bpy 5.0.0](https://pypi.org/project/bpy/5.0.0/)。官方。

- 最新版 **bpy 5.3.1**，2026-12-08 发布，要求 **Python 3.13**。
- bpy 5.0.0 要求 **Python 3.11**（cp311 wheel，win_amd64 可用）。
- PyPI 页写明每个 Blender 版本只支持一个 Python 版本。
- Blender 官方 API 文档页 https://docs.blender.org/api/current/info_quickstart.html 返回 403，**未找到**官方说明。
- 因此：若走 bpy 路线，需要 Python 3.11 或 3.13 的独立环境，且 bpy 版本要与 Blender 版本匹配。**推荐仍以 `blender --background` 为主**，bpy 只用于开发时快速试验。

## 4. 参考资料与尺寸来源

单位均为毫米（mm）。“车体长”取自二手或官方页所列的值，不等同于“全长”。

| 车型 | 车体长（先頭/中間） | 车体幅 | 车体高 / 全高 | 来源与类型 |
|---|---|---|---|---|
| 京阪 8000 系 | 18,900 / 18,700（官方页写“最大寸法”行） | 2,780 | 全高 4,205 | **官方** [keihan.co.jp 8000 页（2023 年 8 月）](https://www.keihan.co.jp/traffic/railfan/vehicle/8000.html)；维基同值 [ja.wikipedia 京阪8000系](https://ja.wikipedia.org/wiki/京阪8000系電車) |
| 近鉄 80000 系 | 21,350 / 20,000 | 2,790（全幅 2,800） | 全高 4,135；**车体高未找到**；屋根高さ 3,740 | **二手** [ja.wikipedia 近鉄80000系](https://ja.wikipedia.org/wiki/近鉄80000系電車)；近鉄官方页未找到尺寸 |
| JR 西日本 223 系 0 番台 | 19,670 / 19,500 | 2,950 | 屋根高さ 3,640；全高 4,140；**车体高未找到** | **二手** [ja.wikipedia JR西日本223系電車](https://ja.wikipedia.org/wiki/JR西日本223系電車) |
| JR 西日本 225 系 0 番台 | 19,570 / 19,500 | 2,950 | 屋根高さ先頭 3,680 / 中間 3,630；**车体高未找到** | **二手** [ja.wikipedia JR西日本225系電車](https://ja.wikipedia.org/wiki/JR西日本225系電車) |
| JR 西日本 281 系 | **未找到**（信息框只有全長 20,000，先頭車 20,740，不能当车体长） | 2,915 | 屋根高さ 3,550；全高 3,935（空调装置）/ 4,140（受电弓折畳） | **二手** [ja.wikipedia JR西日本281系電車](https://ja.wikipedia.org/wiki/JR西日本281系電車) |
| 新幹線 N700S | **未找到** | **未找到** | **未找到** | JR 東海首页证书主机名不匹配，取得失败；JR 西日本首页无车辆规格；ja.wikipedia “N700系電車” 返回 404 |

### 4.1 官方数据册尝试

- [西日本旅客鉄道 data2026_15.pdf](https://www.westjr.co.jp/company/info/issue/data/pdf/data2026_15.pdf) 返回 200（约 1.47 MB），但文字层为 Adobe-Japan1 字体且无 ToUnicode 映射，pdftotext 输出乱码；本机没有 pdftoppm，无法渲染页面。**本次没有从该文件取得车体数值**，状态：未核实。
- JR 西日本官方网站首页与车辆页面未能找到车辆规格页。

### 4.2 缺口与补救

- 车体高（223、225）、281 系车体长、N700S 全部尺寸、近鉄 80000 系车体高：**未找到官方数值**。
- 补救：请 Morii 在能访问 JR 西日本数据册或车辆资料的环境下读取 `data2026_15.pdf` 第 114–123 页（索引中标注的车辆章节），或确认是否接受二手数值。

## 5. 照片与授权

**原则：参考照片只用于确认外观（比例、配色、窗位、车头形状），不入库，不作为模型纹理，不从照片描线建模。** 原因见 1.1 节风险。

| 车型 | 文件 | 授权 | 署名 | 视角 | 用途 |
|---|---|---|---|---|---|
| 京阪 8000 | [File:Keihan8000-newcolor.JPG](https://commons.wikimedia.org/wiki/File:Keihan8000-newcolor.JPG) | CC BY-SA 3.0（+GFDL） | jr223 | 未核实 | 参考 |
| 京阪 8000 | [File:Keihan_8000_series_2017-01-01.jpg](https://commons.wikimedia.org/wiki/File:Keihan_8000_series_2017-01-01.jpg) | CC BY 2.0 | yagi-s（Flickr） | 未核实 | 参考 |
| 京阪 8000 | [File:Keihan_8000_8007.jpg](https://commons.wikimedia.org/wiki/File:Keihan_8000_8007.jpg) | CC BY-SA 3.0（+GFDL） | Rsa | 未核实 | 参考 |
| 近鉄 80000 | [File:KINTETSU80000-Hinotori_side1.jpg](https://commons.wikimedia.org/wiki/File:KINTETSU80000-Hinotori_side1.jpg) | CC BY-SA 4.0 | Hinotori 80000（Own work） | 侧面 | 参考 |
| 近鉄 80000 | [File:Kintetsu_80000_series_side_view_(49703547941).jpg](https://commons.wikimedia.org/wiki/File:Kintetsu_80000_series_side_view_(49703547941).jpg) | CC BY-SA 2.0 | Hiroaki Sakuma（Flickr） | 侧面 | 参考 |

- 分类页：[京阪 8000 系](https://commons.wikimedia.org/wiki/Category:Keihan_8000_series)（列 107 个文件，未逐一核对）；[近鉄 80000 系](https://commons.wikimedia.org/wiki/Category:Kintetsu_80000_series)（36 个文件）。
- 223、225、281、N700S 的 Commons 分类页返回 **404**，**未找到**分类，个别文件的授权未核实。
- 搜索摘要显示 RailPictures.net 上一张 223-1000 系照片标注 All Rights Reserved（[railpictures.net/photoexif/832611](https://www.railpictures.net/photoexif/832611)），**不能使用**；仅依据搜索摘要，未打开原页核实。
- 注意：多数 Commons 照片是 CC BY-SA，若以后要入库照片或作纹理，必须逐张核对授权、保留署名、并遵守相同方式共享。

## 6. 现成 CC 授权模型（备选）

- 搜索未找到京阪 8000 系的 CC BY 三维模型。
- Steam 创意工坊的 Kaluté 京阪 8000 模组：授权未说明，且是游戏模组，**不使用**（[来源](https://catalogue.smods.ru/?p=455739)，未核实原页）。
- CGTrader、RenderHub 上的 Tobu Series 8000 是付费模型，且是东武车型，**不使用**。
- 没有找到可直接使用的 CC 车型。若要继续找，可在 Sketchfab 的 CC-BY 筛选中搜索，并核对授权与署名；这一步本次没有做。

## 7. 试点与分步计划（第二段）

1. **装机与核对**：确认本机 Blender 版本（`blender --version`）、记录安装路径；用本机 Blender 复核第 3.2 节的压缩选项。
2. **试点建模**：按 Q3 选定车系（推荐京阪 8000），写参数表（尺寸只用第 4 节的官方或二手值，并写明来源），用 `blender --background` 生成 glb；用 Draco 压缩。
3. **体积与面数检查**：对照第 3.4 节预算；超标先请示。
4. **运行时接入**：在 `packages/rolling-stock` 新增 Draco 解码器挂载，车型详情按需加载；保留程序化模型作回退；与现有模型并排截图（深浅色各一张）给总控和 Morii。
5. **扩展**：试点通过后，按第 4 节数据补全其余主力车型；缺口尺寸先用二手数值并标注。
6. **验收**：单测与 E2E 全绿，资产来源与授权登记在仓库内。

## 8. 未找到与未核实清单

- blender.org 官方页（403）：LTS 版本、支持期、下载文件名。
- docs.blender.org bpy 与 glTF 手册页（403）。
- Blender 官方 Windows 构建是否含 Meshopt 模块。
- winget 包 id。
- three/addons 下的 Meshopt 导入路径；three.js 版本号。
- 223、225 系车体高；281 系车体长；N700S 全部尺寸；近鉄 80000 车体高。
- JR 西日本数据册 PDF 的车辆章节（文字层不可读）。
- 223、225、281、N700S 的 Commons 分类与授权。
- 可用的 CC 授权车型模型。
