# Dispatch Report — p4-w0-fleet-d-gaps（P4-W0-R7）

- **Status**: `READY_FOR_MERGE`
- **Branch**: `feat/p4-w0-fleet-d-gaps`
- **Base Commit**: `b6268d9`（已 `git merge integration/phase-4` 快进同步自 `0be377a`）
- **Model Used**: Gemini Helium · High
- **Evidence Source**: 接续前会话 `47bd162d-5988-4314-9e1b-b427d89f9694` 已落盘抓取与缩略图核验成果（零重复抓取），并补验 `odakyu_wd_down.pdf` 与 `kintetsu_nagoya.pdf`（均为 `2026-03-14` 改点官方 PDF）及全部外部链接 HTTP 状态。

## 1. Owned Paths Check

- 改动全部在 `ownedPaths` 内：`YES`
  - `docs/dispatch/phase-4/research/fleet-d-gaps.md`
  - `docs/dispatch/reports/p4-w0-fleet-d-gaps.md`
- 未修改任何代码（包括未改动 `packages/rolling-stock/src/seat-layout/data/kintetsu-80000.ts`）或旧调研文档。
- 严禁将照片或 PDF 二进制提交入 Git：已核查工作区仅新增上述两份 Markdown 文档。

## 2. Milestones Completed（覆盖 S5-D 全部 20 车系 + 阪急 PRiVACE `2359`）

- [x] **S5-D1（Tier 1 · 7 车系）**：`323`、`y500`、`e233-3000`、`315`、`metro-17000`、`metro-18000`、`tokyu-2020`
  - 补齐 `323` 中心距 `13,800` / 轴距 `2,100` / 轮径 `860` / 门宽 `1,300` mm、3s EXIF 轮换连拍、`LS20` 尾灯点亮照（CC BY 4.0）与 `LS08` 车顶空调双弓照。
  - 补齐 `y500` 更新前后两版 LED 点阵（`mothji52` 全彩前面 `32×32/48×32/96×32`、侧面 `144×24`）、`Y517F` 2024-10 灯组及 2025-12 `彩Vision` 侧面 LCD 与 2026 车内 LCD。
  - 补齐 `e233-3000` 前面 `160×32` / 列番 `64×16` / 侧面 `128×32`、平塚站尾灯点亮照（CC0）及 `U626` `2548Y` 俯视尾部+车顶照。
  - 补齐 `315` 前面各 `80×32` / 侧面 `176×32`、`C11` 绿色「区間快速」与 `C108` `Semi Rapid`、`C5-C4` 尾灯点亮照。
  - 补齐 `metro-17000` / `metro-18000` 运番 `48×32` / 前面行先·侧面 `160×32` 与 `17000` 尾灯点亮照；如实标出 `18000` Commons 无尾灯亮照。
  - 补齐 `tokyu-2020` J-TREC 主尺寸（中心距 `13,800` / 轴距 `2,100` / 轮径 `860` / 门宽 `1,300` mm）、运番 `96×24` / 种别+行先 `288×48` / 侧面 `128×32` 与曳舟站尾灯点亮照。
- [x] **S5-D2（Tier 2 · 7 车系 + PRiVACE `2359`）**：`hankyu-2300`（+ 9300 `2359`）、`keihan-8000`、`kintetsu-80000`、`hanshin-1000`、`jr-west-281`、`meitetsu-2000`、`odakyu-70000`
  - **近铁 80000 `サ80300`（41 席）修正依据**：凭官方 `hinotori_leaf.pdf?v=2026` 与 5 张 Commons 高清实拍（CC BY-SA 4.0），锁定 6 辆第 4 车 / 8 辆第 6 车、名古屋端甲板设施与 `10×2+2 + 第11排 D 侧单人轮椅席`（合计 41 席）坐标布局；注明 `31D` 仅为第三方游记/问答次级来源。
  - **近铁 80000 & 小田急 70000 现行 `2026-03-14` 官方时刻表核对**：锁定近铁平日 `ひのとり 7` 号（大阪难波 `07:00` → 名古屋 `09:12`）；纠偏小田急 `はこね3号`（`0003`）在 `2026-03-14` 表中为 `▲`（变更车型日），补充固定 **`展`（GSE 70000）** 的 `0727` `はこね27号`（新宿 `13:20` → 箱根汤本 `14:56`）等 6 趟车次。
  - **阪急 `2359` PRiVACE** 确认 `9304F` 第 4 车（梅田端）编入与 `2302F` 驾驶室照；**阪神 1000** 明确双涂装**默认朱红 Re Vermilion** 并补 `1202F` / `1205F` 实拍与 `SS171M/T` 诸元；**JR 西 281** 补齐车顶俯视照（双 `WAU703` + 浅蓝 `JR` 大标）与门宽 `1,010 mm`；**京阪 8000** 补 `KW-88/B` 轴距 `2,100` / 轮径 `860`；**名铁 2000** 补 `SS064` 轴距 `2,100` / 轮径 `860` 及 `2003F` 2026 全彩 LED 实拍。
- [x] **S5-D3（Tier 2/3 · 6 车系）**：`e5-h5`、`e353`、`osaka-metro-400`、`metro-2000`、`jr-hokkaido-733-3000`、`hakodate-9600`
  - 补齐 `e5-h5` `U14+H2` 双车尾灯点亮实拍、`e353` `あずさ33号`（`33M`）尾灯亮与 `T'c-8` 车顶照、`osaka-metro-400` LED 点阵（`96×32` / `160×32`）与驾驶室照、`metro-2000` `SC108`（轴距 `2,000` / 轮径 `860`）与 `2109F` 尾灯亮及丸窗照、`733-3000` `B3109` 特别快速机场 82 与 `N-DT733` 近照、`9600` `SS05`（回转中心 `8,600` / 轴距 `1,600` / 轮径 `610`）及 `2026-05-10` 官方 CSV 时刻表。

## 3. 诚实缺口与「不做驾驶室」清单

- **不做驾驶室（无可用实拍）**：`jr-west-281`、`jr-hokkaido-733-3000`、`hakodate-9600`。
- **关键 `null` 项**：`metro-18000` 尾灯点亮照；`323` LED 点阵行列数与纯正俯视车顶照；`y500` Y517F 2026-02 后前面 LED 照；`metro-2000` 集电靴近照；`osaka-metro-400` / `odakyu-70000` 纯正俯视车顶照；若干车系未在本次核验一手页面直读的转向架中心距/轴距/轮径/门宽（全量明细见 [fleet-d-gaps.md §5](../phase-4/research/fleet-d-gaps.md)）；`kintetsu-80000` `サ80300` 售票席号 `31D` 仍缺官方席位图直证；`jr-hokkaido-733-3000` 门宽存在 `1,150 mm` 与 `1,200 mm` 两源差异。

## 4. External URL HTTP Verification Summary

对 [fleet-d-gaps.md](../phase-4/research/fleet-d-gaps.md) 提取的全部去重外部 URL 进行逐条 HTTP 核验（2026-12-26，`SENKIRO-Research-LinkCheck/1.0`，`HEAD` 回退 `GET`）：

| 类别 | 数量 | HTTP `200` | 非 `200` / 错误 |
|---|---|---|---|
| Wikimedia Commons 图片页 | 78 | **78** | 0 |
| 官方 PDF / 厂商 / 铁路媒体 / 百科 / 参考页 | 55 | **55** | 0 |
| **合计（去重）** | **133** | **133** | **0** |

完整逐条日志留存于仓外临时目录 `C:\Users\Morii\.gemini\antigravity\brain\47e28653-46cd-486f-a14a-7fb25e11a9f8\scratch\url_check.txt`。

## 5. Verification Results (Real Runs Only)

- `git merge integration/phase-4` → Exit `0`（Fast-forward `0be377a..b6268d9`）。
- 外部 URL 核验脚本（133 条去重 URL）→ Exit `0`（`133 / 133` 全部 HTTP `200`）。
- `pnpm install --frozen-lockfile --prefer-offline --ignore-scripts` → Exit `0`（工作树首次安装，`pnpm-lock.yaml` 未变动，274 包全部复用离线缓存，耗时 `13.7s`）。
- `$env:TURBO_CACHE_DIR='E:\Workteree\SENKIRO\p4-w0-fleet-d-gaps\.turbo\cache'; pnpm check` → Exit `0`（`biome check --error-on-warnings .` 检查 `1595` 文件零告警；`turbo run typecheck` **28/28** 任务成功，耗时 `31.46s`）。
- 本单仅新增两份 Markdown 文档，未运行 `pnpm test`、`pnpm build` 或 Blender 渲染。

## 6. Open-Source & Honesty Self-Check

- [x] No API keys, tokens, `.env`, `data/raw/`, or image/PDF binaries committed
- [x] No fabricated station/fare/schedule/dimension facts; unknowns explicitly marked `null`
- [x] 严格未包含英文停站误译或孤立日文停站词句（正文与报告已避开禁词）
- [x] 未自合并至 `integration/phase-4`，未推送远端
