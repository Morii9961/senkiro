# 派单书 · P4-S5-G 其余 21 款车的席位图

- **主控**：P4-GM-Coord（Gemini），规则见[三主控并行规则](lanes/README.md)
- **模型**：Gemini 4 Neon · High
- **署名行**：`Co-authored-by: gemini-code-assist[bot] <176961590+gemini-code-assist[bot]@users.noreply.github.com>`
- **分支**：`gm/p4-seat-layouts`；报告 `docs/dispatch/reports/p4-seat-layouts-2.md`
- **用途**：本单不开 Blender，与三路车模同时推进；等显卡或内存时做这里的

## 1. 内容

全车系 27 款，有席位图的只有 E235-0、N700S、225 系、281 系、京阪 8000、近铁 80000。补齐其余 21 款：

- **关东**：E235-1000、E233-0、E233-3000、E259、E353、东京地铁 17000、18000、2000、东急 2020、小田急 70000、横滨高速 Y500
- **关西**：323、阪急 9300、阪急 2300、阪神 1000、大阪地铁 400
- **其他**：E5/H5、315、名铁 2000、733-3000、函馆 9600

另把近铁 80000 缺的 `サ80300`（41 席）补上，依据见[缺口补齐](research/fleet-d-gaps.md) §3.1。这一件原在 P4-S5-D2，改由本单做。

## 2. 要求

- 先读[第一批报告](../reports/p4-seat-layout.md)，沿用同一套数据格式、核实标记（官方图或推定）和 SVG 样式，不另起一套。
- 每节车写清座席数、门位、优先席、轮椅空间、厕所和绿色车厢。有官方平面图的照官方图；没有的标「推定」，座席数与公布定员核对，对不上就写明差异。
- 查不到的车厢标缺失，写原因和查过的网址，不拿相近车型顶替。
- 资料先看 [`research/`](research/) 下五份车系文档。不收录官方席位图的原图。

## 3. 写区

`packages/rolling-stock/src/seat-layout/**`、`packages/rolling-stock/tests/seat-layout-*.test.*`。车型目录数据缺字段时写进 `STATUS.md` 的「请求」。

## 4. 完成标准

按 `lanes/README.md` §6 实跑。每款车在浅色、深色、390 px 窄屏各截一组图，自己逐张看过没有重叠和裁切，结论写进报告。可以按地区分三次合入。
