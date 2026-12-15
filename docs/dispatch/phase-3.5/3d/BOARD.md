# Phase 3.5 · SENKIRO 3D 会话进度看板

更新时间：2026-12-15 · 集成线：`integration/phase-3.5-3d`（树 `E:\SENKIRO\worktrees\integration-phase-3.5-3d`） · 主控：**P3.5-3D-Coord**（Gemini 4 Neon）

> 本看板独立维护 3D 并行线状态，不侵入功能线第二轮（`integration/phase-3.5`）的 `docs/status/PROJECT_STATUS.md`；待 W4 双线汇合时统一并入全仓指令盘。

**总览**：共 13 单（5 波） · **已稳固合入 12.5（Wave 0 / 1 / 2 / 3 全收官 + `W4` Stage 1 `80bad7c`，3D 线自身 100% 过 Exit Gate 门控）** · 仅余终签 1（`W4` Stage 2 等功能线 `integration/phase-3.5` W5 封板后由 Codex Sol 双线汇合）

| 波次 | 单号 | 内容 | 指定模型 | 署名行 | 工作树 | 状态 | 下一步 |
|---|---|---|---|---|---|---|---|
| W0 | [P3.5-3D-W0-S1](w0-s1-spatial-research.md) | 数据源授权、PLATEAU/GSI 空间基准与样本片勘测 | **Gemini 4 Hydrogen** | Gemini | `p35-3d-spatial-research` | **已合入 `0be0a52`** | 无（`Q1–Q5` 已裁定） |
| W0 | [P3.5-3D-W0-S2](w0-s2-track-research.md) | 新大久保→新宿 14 番线方向轨、纵断控制点与站内锚点核查 | **Gemini 4 Hydrogen** | Gemini | `p35-3d-track-research` | **已合入 `1f9bc19`** | 无（`D3D-1` 已锁定） |
| W0 | [P3.5-3D-W0-S3](w0-s3-visual-research.md) | E235-000 尺寸门表、四时段光照与双机位美术尺度调研 | **Gemini 4 Neon** | Gemini | `p35-3d-visual-research` | **已合入 `f93af36`** | 无（`D3D-2a–2d` 已裁定） |
| W1 | [P3.5-3D-W1-S1](w1-s1-core-engine.md) | 3D 共享契约、双精度空间框架与轨道运动/时钟纯引擎 | **Codex GPT-6.2 Sol** | Codex | `p35-3d-core` | **已合入 `176b280`** | 无（已放行 `W1-S2` 第二段 M2/M3） |
| W1 | [P3.5-3D-W1-S2](w1-s2-spatial-pipeline.md) | PLATEAU/GSI 离线空间编译器与走廊分块产线 | **Gemini 4 Neon** | Gemini | `p35-3d-pipeline` | **已合入 `c137a52`** | 无（28 块 256 m 0 m 接缝，已放行 `W2-S2`） |
| W1 | [P3.5-3D-W1-S3](w1-s3-blender-e235.md) | **Blender 精模**：E235-000 编组、独立门层级与单窗段简化客舱 | **Codex GPT-6.3 Astra** | Codex | `p35-3d-blender-e235` | **已合入 `953d62c`** | 无（R1 6 件 433 KB，已放行 `W1-S4` 与 `W2-S3`） |
| W1 | [P3.5-3D-W1-S4](w1-s4-blender-station.md) | **Blender 精模**：新宿 14 番线雨棚、站牌、屏蔽门与大ガード桥构 | **Codex GPT-6.3 Astra** | Codex | `p35-3d-blender-station` | **R1 已合入 `84e74b0`** | 无（18 件 2.243 MiB 高精写实、36 图、56/56 资产单测全过） |
| W2 | [P3.5-3D-W2-S1](w2-s1-model-rail.md) | **程序化 3D 建模**：铁路轨道、高架桥、站台面与合批装配 | **Gemini 4 Neon** | Gemini | `p35-3d-model-rail` | **已合入 `68a2d27`** | 无（36 Draw Call / 0 m 接缝 / 51/51 单测，已放行 `W2-S3` 第二段） |
| W2 | [P3.5-3D-W2-S2](w2-s2-model-city.md) | **程序化 3D 建模与着色器**：东京街区立面、窗光、屋顶与植被 | **Gemini 4 Neon** | Gemini | `p35-3d-model-city` | **已合入 `76ec67e`** | 无（23/23 单测、四症状全过、900 m 显存 3.47 MiB） |
| W2 | [P3.5-3D-W2-S3](w2-s3-scene-engine.md) | **WebGL2 列车场景引擎**：独立 Worker 流送、四时段光照与三机位 | **Gemini 4 Neon** | Gemini | `p35-3d-scene-engine` | **已合入 `b847d45`** | 无（Wave 2 全波收官，18/18 单测、241–306 Draw Call，已放行 `W3-S1`） |
| W3 | [P3.5-3D-W3-S1](w3-s1-web-slice.md) | 垂直切片 V 前端集成、双向站内联动与返回快照 | **Gemini 4 Neon** | Gemini | `p35-3d-web-slice` | **已合入 `b53e8f3`** | 无（294/294 单测、8/8 bundle 198.4 kB、24/24 实拍 PASS） |
| W3 | [P3.5-3D-W3-S2](w3-s2-qa-harness.md) | K0–K5 四时段巡游、性能门控与故障隔离 QA 基建 | **Codex GPT-6.2 Sol** | Codex | `p35-3d-qa-harness` | **已合入 `c260f08`** | 无（21/21 E2E、48 图、抓出 1.9M 三角形与 compat CPU P95 移交 W4） |
| W4 | [P3.5-3D-W4](w4-exit-gate.md) | Exit Gate 3.5-3D 终验与双线汇合准备 | **Gemini 4 Neon（Stage 1）+ Codex GPT-6.2 Sol（Stage 2）** | 按实 | `p35-3d-exit` | **Stage 1 已合入 `80bad7c` · 待 Stage 2** | 3D 线自身 100% 过门控（三角形 ≤ 825k / CPU P95 ≤ 4.32ms / 4 组 `--enforce` 全 0 / 21 E2E 过）；等功能线 W5 封板启动 Stage 2 双线汇合 |
