# Phase 3.5 · SENKIRO 3D v2 总计划与派单总览（真东京 + 电影级光影 + 双英雄景箱）

| 项目 | 内容 |
|---|---|
| 演进背景 | 2026-12-17 Morii 实机核看 3D v1 预览后指出 3 项根本差距：① `corridor-spec.ts` 仅含 13 个手写矩形盒子，未摄入真实 PLATEAU 东京建筑群；② 缺失 N8AO / HDR Bloom / CC0 KTX2 真实材质 / 物理天空，观感似灰模；③ 相机锁死不能自由探索。经主控与 Morii 对齐，启动 **SENKIRO 3D v2**，不脱钩发布，待功能线 `integration/phase-3.5`（E1 收尾后）汇合后全模型投入打造真东京 3D 体验 |
| 专属集成线 | 继续沿用 `integration/phase-3.5-3d`（树 `E:\SENKIRO\worktrees\integration-phase-3.5-3d`），100% 复用 v1 扎实底座（`@senkiro/rail-3d-core`、`W1-S3 R1` E235、`W1-S4 R1` 18 件套、`W3-S1` 双向接线与 `W3-S2` 回归框架） |
| 主控角色 | **P3.5-3D-Coord**（Gemini 4 Neon）——**只负责调度、视觉与工程核查、验收判定与 Git 管理，不编写任何业务/引擎/测试代码** |
| 目标双模式 | **① 宏观「东京都心 3D 活铁道沙盘」**（山手线核心环 + 中央线核心段，真实 PLATEAU 2025 7 区数万栋建筑 + GSI 5 m 地形 + 多车系运行 + 足迹发光 + 自由轨道视角）<br>**② 近景「双英雄写实景箱」**（**新宿大ガード + 14 番线** & **涩谷站 + 涩谷十字路口 Scramble Crossing + 山手/银座线高架**，300 m Blender 5.3.1 精模 + KTX2 PBR + N8AO/Bloom + 自由环绕与站台漫游 + 无缝切入既有 `StationExplorer`） |
| 额度与模型策略 | OpenAI 合并 Chat 与 Codex 额度后 Codex 极度稀缺：**Codex 仅保留给 `GPT-6.3 Astra` 专攻 2 个最高难度 Blender 5.3.1 英雄景箱（新宿 & 涩谷），全线零 `Codex Sol` 派单**；轻调研交给 **Claude Haiku 5.5**；真东京流式引擎、电影级 PBR/AO/Bloom 渲染管线及 **Blender 5.3.1 铁路构件/街景道具/列车升级**交给 **Gemini 4 Neon**；双线合流、自由相机/多线运行内核、3D 双模式 UI 探索舱及全仓终验交给 **Claude Opus 5.5** |

[V2 进度看板](BOARD.md) · [V2-W0-S1 调研派单](v2-w0-s1-tokyo-sources.md) · [v1 归档总览](../3d/README.md) · [交接与署名总规程](../../HANDOFF_PROTOCOL.md)

---

## 1. 四条 V2 不可妥协视觉铁律

1. **零假数据伪装**：彻底淘汰 `packages/data-tokyo-3d/scripts/corridor-spec.ts` 里那 13 个手写矩形盒子；任何标称 PLATEAU/GSI 的区域必须真正接入 **MLIT PLATEAU 2025 官方 3D Tiles 真实建筑群**与 **GSI 5 m DEM 地形**（新宿单区窗口真实建筑 `≥ 1,500` 栋、东京都心沙盘流式覆盖 `≥ 20,000` 栋）。
2. **写实光影四件套强制实装**：`postprocessing` + `N8AO` 接触阴影 + 选择性 `HDR Bloom`（站牌、ATOS、车灯、夜窗、足迹光带）+ `CC0 KTX2` 真拍 PBR 材质库（混凝土、道砟、沥青、锈蚀钢、地砖、盲道）+ 物理大气散射天空/云层 & 真拍 HDRI 反射（兼容档平滑关闭后处理保流畅）。
3. **视角全面解放**：
   - 宏观东京沙盘：完整自由 3D 轨道相机（旋转/平移/缩放/低空俯冲/防穿地）+ 一键飞跃东京 8 大核心枢纽（新宿/涩谷/东京/秋叶原/上野/池袋/原宿/品川）+ 点击任意列车跟车；
   - 近景英雄景箱：保留前望 / 车窗 / 站台 / 鸟瞰快捷切换，同时**全面解锁鼠标自由环绕、站台自由转头与滚轮推拉**。
4. **实机眼见为实一票否决**：每个视觉核心波次必须交付可交互预览 + 60fps `FFmpeg` 漫游录屏与关键帧截图，由主控与 Morii 亲眼确认“真实、好看、灵活”后方准合入；严守 `bundle.spec.ts` 入口 `< 200 KiB gzip`（全部 3D 渲染库与资产 100% 懒加载）。

---

## 2. 五波九单总表（零 Codex Sol 消耗，全模型协同）

> **署名总规**：每笔提交正文后空一行，**只加实际执行者对应的一行**；纯 `--no-ff` 合并提交不加共同作者行。
> - **Claude Haiku 5.5**：`Co-Authored-By: Claude Haiku 5.5 <noreply@anthropic.com>`
> - **Claude Opus 5.5**：`Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`
> - **Gemini 4 Neon**：`Co-authored-by: gemini-code-assist[bot] <176961590+gemini-code-assist[bot]@users.noreply.github.com>`
> - **Codex GPT-6.3 Astra**：`Co-authored-by: Codex <267193182+codex@users.noreply.github.com>`

| 波次 | 单号 | 内容 | 执行模型 | 工作树 / 分支 | 放行条件 |
|---|---|---|---|---|---|
| **V2-W0** | [P3.5-3D-V2-W0-S1](v2-w0-s1-tokyo-sources.md) | 东京都心 7 区 PLATEAU 2025 3D Tiles 实测源、新宿/涩谷景箱坐标锚点与 CC0 PBR/HDRI 资产台账 | **Claude Haiku 5.5** | `p35-3dv2-sources` / `feat/p35-3dv2-sources` | **立即开窗（工作树已建）** |
| **V2-W0** | `P3.5-3D-V2-W0-S2` | 汇合封板后的 `integration/phase-3.5`（含 E1/E7）、根除 `decode.worker.ts` 生产 MIME 报错、重建双线 CJK 字体 | **Claude Opus 5.5** | `p35-3dv2-sync` / `feat/p35-3dv2-sync` | 等功能线 E1 合入封板 + 周末 Claude 额度就绪 |
| **V2-W1** | `P3.5-3D-V2-W1-S1` | `3d-tiles-renderer` 真 PLATEAU 东京都心 7 区实时流式 + GSI 5 m 地形 + 统一四时段写实城市着色器（替换 13 个假盒子） | **Gemini 4 Neon** | `p35-3dv2-plateau-city` / `feat/p35-3dv2-plateau-city` | 等 `V2-W0-S1` & `V2-W0-S2` 合入 |
| **V2-W1** | `P3.5-3D-V2-W1-S2` | `toktx` CC0 KTX2 PBR 写实材质库 + `postprocessing` / `N8AO` / 选择性 `HDR Bloom` / 物理大气天空与 HDRI 反射 | **Gemini 4 Neon** | `p35-3dv2-pbr-postfx` / `feat/p35-3dv2-pbr-postfx` | 等 `V2-W0-S1` & `V2-W0-S2` 合入 |
| **V2-W1** | `P3.5-3D-V2-W1-S3` | 全面解放自由 3D 轨道与自由环顾相机 + 山手线全环/中央线多列车同步运行 + 本地 SQLite 足迹夜景发光光带 | **Claude Opus 5.5** | `p35-3dv2-camera-sim` / `feat/p35-3dv2-camera-sim` | 等 `V2-W0-S2` 合入 |
| **V2-W2** | `P3.5-3D-V2-W2-S1` | **Blender 5.3.1 英雄景箱①**：新宿大ガード + 青梅街道霓虹/斑马线 + 回忆横丁巷口 + 14 番线深度细节与 AO/KTX2 烘焙 | **Codex GPT-6.3 Astra** | `p35-3dv2-hero-shinjuku` / `feat/p35-3dv2-hero-shinjuku` | 等 `V2-W1` 基线合入（保留 Codex 额度专供 Astra） |
| **V2-W2** | `P3.5-3D-V2-W2-S2` | **Blender 5.3.1 英雄景箱②**：涩谷站 + 涩谷十字路口（Scramble Crossing）+ 山手/银座线高架与八公口/109/QFRONT 写实景箱 | **Codex GPT-6.3 Astra** | `p35-3dv2-hero-shibuya` / `feat/p35-3dv2-hero-shibuya` | 等 `V2-W1` 基线合入（与新宿景箱错峰或按额度顺序开） |
| **V2-W2** | `P3.5-3D-V2-W2-S3` | **Blender 5.3.1 铁路/街景/车辆军团**：高架箱梁/隔音墙/接触网/信号机/东京街景道具 + E235 精修（转向架/车钩/LCD）与 E233/N700S 沙盘编组 | **Gemini 4 Neon** | `p35-3dv2-blender-rail-fleet` / `feat/p35-3dv2-blender-rail-fleet` | 等 `V2-W1-S2` 合入 |
| **V2-W3** | `P3.5-3D-V2-W3-S1` | Exhibition Timetable 双模式 3D 控制舱（东京都心沙盘 ⇄ 新宿/涩谷景箱 ⇄ 站内 3D ⇄ Atlas）、连续日照滑块、8 枢纽飞跃与 `< 200 KiB` 守卫 | **Claude Opus 5.5** | `p35-3dv2-ui-cockpit` / `feat/p35-3dv2-ui-cockpit` | 等 `V2-W1` + `V2-W2` 合入 |
| **V2-W4** | `P3.5-3D-V2-W4` | 实机 60fps `FFmpeg` 审片录屏（Morii 亲审）+ 全仓 1,266+ 单测 / 313+ 功能 E2E / 3D E2E / 性能显存与授权署名终签 → 合入 `main` | **Claude Opus 5.5 + Gemini 4 Neon** | `p35-3dv2-exit` / `feat/p35-3dv2-exit` | 等 `V2-W3` 合入 |
