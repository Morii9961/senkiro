# Dispatch Report — P3.5-W3-S4「Blender 建模管线与参考资料调研」

- **Status**: `READY_FOR_MERGE`
- **Branch**: `feat/p35v2-model-research`
- **Base Commit**: `5094a31`（开工时 HEAD）
- **Integration merge**: `d491881`（`integration/phase-3.5`，fast-forward 合入，未加署名行）
- **Head Commit**: 见本报告末尾“提交”小节（报告提交的 SHA）
- **Model Used**: `claude-haiku-5-5`（Claude Haiku 5.5）
- **Work date**: 2026-12-12

## 1. 结论与需总控裁定的问题

详见 [vehicle-models.md 第 1 节](../../mvp-revision-data/round-2/vehicle-models.md)。摘要：

- **推荐 D3**：采用 Blender 脚本化建模（参数表 → `blender --background` 脚本 → 压缩 glb → 按需加载）。仓库构建不依赖 Blender。
- **运行时压缩**：第一版用 **Draco**。本机 bpy 5.0.0 的 Draco 导出已验证；Meshopt 导出选项在该版本不存在，main 分支源码中有但依赖构建门槛，需用本机 Blender 复核后再定。
- **试点车系**：推荐 **京阪 8000 系**（官方尺寸可用，箱形车体便于验证管线）。备选 JR 西日本 223 系（官方尺寸未找到）。
- **照片**：只作参考，不入库，不描线（多为 CC BY-SA，有衍生作品义务风险）。
- **待裁定**：Q1 确认 Blender 5.2 LTS（D3）；Q2 压缩方式；Q3 试点车系；Q4 照片用法；Q5 尺寸缺口处理；Q6 资产路径。

## 2. Owned Paths Check

- 本单只写 `docs/mvp-revision-data/round-2/vehicle-models.md`、`docs/mvp-revision-data/round-2/vehicle-models.json` 与本报告：`YES`
- 未改任何代码、包或配置；`pnpm install --frozen-lockfile` 产生的变化只在 `node_modules`，未纳入提交。
- 实验文件（`model_test.py`、`probe.py`、`test.blend`、`test.glb`、`bpy311` 虚拟环境、`uvtool`）全部放在 scratchpad，未入库。
- 未触碰 `E:\SENKIRO`（main 检出）。

`git diff --name-only d491881...HEAD`（报告提交前）：

- `docs/mvp-revision-data/round-2/vehicle-models.json`
- `docs/mvp-revision-data/round-2/vehicle-models.md`

## 3. 本机验证（真实运行）

### 3.1 Blender 本机安装检查

- 命令：`blender --version`（经 `which blender` 与 PowerShell `Get-Command blender`）→ **未找到**（退出码非零）。
- 检查过的位置：`PATH`、`C:\Program Files\Blender Foundation`、`C:\Program Files (x86)`、`%LOCALAPPDATA%\Programs`、`%USERPROFILE%\Downloads`、`D:\` 下深度 4 内的 `blender.exe`，均未找到。
- 结论：本机当前没有可执行的 Blender。另一会话 install-blender 仍在核对安装，本单未等待。**因此 `blender --background` 的完整管线未在本机直接运行**，以下实验改用 PyPI 的 bpy 模块代替。

### 3.2 bpy 建模与 glTF 导出试验

- 环境：`uv 0.13.14`（经 scratchpad 下的临时 venv 安装）+ CPython 3.11.18（uv 下载）+ `bpy==5.0.0`（PyPI，win_amd64 wheel）。
- 安装命令：`uv pip install -p <scratchpad>\bpy311\Scripts\python.exe "bpy==5.0.0"` → 退出码 `0`。
- 运行 `model_test.py`（倒角长方体，尺寸为测试值，不代表任何车型）：退出码 `0`，结果 `faces: 98`，三角面估算 `188`，导出 `test.glb` 约 14 KB，魔数 `glTF`。
- 探测 `probe.py`：
  - Draco 导出：`ok`，产物 1128 字节。
  - Meshopt 导出选项：报错 `keyword "export_meshopt_compression_enable" unrecognized`。**该版本不支持**。
  - `bf_intern_meshopt_bridge` 检查：探测脚本的导入路径写错，未得出结果，**未核实**。
- 限制：这只验证管线能建模与导出，不验证车体精度，也不代表 Blender 5.2 LTS 的行为。

### 3.3 本仓库检查（只读）

- `pnpm install --frozen-lockfile`：退出码 `0`。
- `pnpm check`（集成后基线，修改前运行）：退出码 `0`，turbo 结果 `14 successful, 14 total`（缓存命中）。
- `grep` 确认 `packages`、`apps/web/src` 中没有 DRACOLoader、MeshoptDecoder、GLTFLoader 的使用。`glb-cache.ts` 只用 three.js 几何体生成程序化模型。

## 4. 参考资料获取情况

| 资料 | 状态 | 说明 |
|---|---|---|
| blender.org 官方页（5-2 发布页、LTS 下载页） | 403，未核实 | LTS 版本信息来自二手新闻（digitalproduction.com、Phoronix） |
| docs.blender.org（bpy 与 glTF 手册） | 403，未核实 | 改读 PyPI 与 GitHub 源码 |
| Blender glTF 导出器源码 | 已读 | `KhronosGroup/glTF-Blender-IO`（main，bl_info 5.4.24），经 `gh api` 读取 |
| PyPI bpy | 已读 | 最新 5.3.1（要求 Python 3.13），5.0.0（要求 Python 3.11） |
| three.js GLTFLoader / DRACOLoader 文档 | 已读 | 官方文档，页面未显示版本号 |
| three.js meshopt 解码器 | 已读（dev 分支 raw） | three/addons 导入路径未核实 |
| 京阪 8000 官方页 | 已读 | keihan.co.jp，2023 年 8 月数据 |
| JR 西日本数据册 PDF（`data2026_15.pdf`） | 200 但文字层不可读 | Adobe-Japan1 字体无 ToUnicode；无 pdftoppm；未取得车体数值 |
| 223、225、281、近鉄 80000、N700S 维基页 | 已读（维基，二手） | N700 系维基页 404 |
| Commons 分类（223、225、281、N700S） | 404 | 未找到分类 |
| Commons 分类（京阪 8000、近鉄 80000）与具体文件 | 已读 | 授权见数据表 |

## 5. 未找到 / 未核实（不推测补空）

- 官方车体高（223、225）、281 系车体长、N700S 全部尺寸、近鉄 80000 车体高。
- Blender 5.2 LTS 的官方支持期、官方 Windows 安装文件名与 winget 包 id（`BlenderFoundation.Blender` 未核实）。
- Blender 官方构建是否含 Meshopt 导出模块；本机 bpy 5.0.0 不含该选项。
- three/addons 下 Meshopt 解码器的导入路径；three.js 版本号。
- 可直接使用的 CC 授权车型模型。

## 6. 未做的检查

- `blender --background` 的实际运行（本机无 Blender）。
- Blender 5.2 LTS 的导出器行为复核。
- 车型精度、车头曲面、窗户细节的实际效果。
- 运行时 Draco 解码的实际加载测试（本单只写文档，不改代码）。
- 按派单，未跑单测和 E2E；`pnpm check` 已跑。

## 7. Contract Requests

- None.

## 8. 署名与提交

- 每笔提交正文后空一行，只加 `Co-Authored-By: Claude Haiku 5.5 <noreply@anthropic.com>`。
- 集成合并为 fast-forward，不产生新提交，不加署名行。

## 9. Open-Source & Honesty Self-Check

- [x] 没有提交 API key、token、`.env` 或 `data/raw/`
- [x] 没有推测补空：未找到的数值写“未找到”，未核实的写“未核实”
- [x] 未下载或入库任何照片、模型文件或第三方资产
- [x] 照片仅记录链接与授权，未下载

## 10. Resume Instructions

无（本单已完成，不是 PAUSED_QUOTA）。第二段续做要点见 vehicle-models.md 第 7 节。

## 提交

- 文档提交：`7a46474`（`docs(phase-3.5): add Blender model pipeline research (P3.5-W3-S4)`）
- 报告提交：见下方 `git log -1` 结果（报告提交的 SHA 由总控核对）
