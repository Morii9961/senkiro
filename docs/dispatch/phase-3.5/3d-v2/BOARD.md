# Phase 3.5 · SENKIRO 3D v2 进度看板

更新时间：2026-12-20 · 集成线：`integration/phase-3.5-3d`（树 `E:\SENKIRO\worktrees\integration-phase-3.5-3d`） · 主控：**P3.5-3D-Coord**（Gemini 4 Neon）

**总览**：共 11 单（5 波，零 Codex Sol 消耗，Codex 专供 Astra 双英雄景箱） · **已合入 7（Wave 0 2/2 + Wave 1 3/3 + `V2-W2-S3` + `V2-W3-S1`）** · **三线并行放行 3（`V2-W2-S1` 新宿 R2 Astra + `V2-W2-S2` 涩谷 R2 Astra + `V2-W3-S2` 运行时总装接线 Opus 5.5）** · 待收官 1（`V2-W4`）

| 波次 | 单号 | 内容 | 指定模型 | 署名行 | 工作树 | 状态 | 下一步 |
|---|---|---|---|---|---|---|---|
| V2-W0 | [P3.5-3D-V2-W0-S1](v2-w0-s1-tokyo-sources.md) | 东京都心 7 区 PLATEAU 2025 实测源、新宿/涩谷锚点与 CC0 PBR/HDRI 台账 | **Claude Sonnet 5.5**（原派 Haiku 5.5，按实署名） | Claude Sonnet 5.5 | `p35-3dv2-sources` | **已合入 `e4f6513`** | 无（CORS 可直连、60/60 tileset 200、73/73 CC0 200、折线审计完备） |
| V2-W0 | [P3.5-3D-V2-W0-S2](v2-w0-s2-sync.md) | 汇合封板功能线 `integration/phase-3.5`（Wave 6 7/7）+ 修 `decode.worker.ts` 生产 MIME + 字体重建 | **Claude Opus 5.5** | Claude Opus 5.5 | `p35-3dv2-sync` | **已合入 `0502b01`** | 无（1,436 单测、0 `.ts` Worker、183.8 kB gzip 入口、1,848 CJK 100%、38/38 集成 E2E 全绿） |
| V2-W1 | [P3.5-3D-V2-W1-S1](v2-w1-s1-plateau-city.md) | `3d-tiles-renderer` 东京都心 7 区真实 PLATEAU 流式 + GSI 5 m 地形 + 四时段城市着色器 | **Gemini 4 Neon** | Gemini | `p35-3dv2-plateau-city` | **已合入 `14430c7`** | 无（7 区 60 URL CORS 直连、1.0/1.1 双轨、英雄裁剪盒、GSI DEM5A/10B 与四时段着色全绿） |
| V2-W1 | [P3.5-3D-V2-W1-S2](v2-w1-s2-pbr-postfx.md) | CC0 PBR 写实材质库 + 多规格 ATOS LED 点阵 Shader + `N8AO` / `HDR Bloom` / 物理天空与 HDRI | **Gemini 4 Neon** | Gemini | `p35-3dv2-pbr-postfx` | **已合入 `4bd906d`** | 无（三级 PBR 退化、4 档 ATOS 点阵 Shader、N8AO/Bloom/Sky 10× 归零全绿） |
| V2-W1 | [P3.5-3D-V2-W1-S3](v2-w1-s3-camera-sim.md) | 自由 3D 轨道/环顾相机 + 清理尖刺多车运行与站台状态机 + 足迹夜景发光内核 | **Claude Opus 5.5** | Claude Opus 5.5 | `p35-3dv2-camera-sim` | **已合入 `ffe624d`** | 无（10 处尖刺清零、自由轨道/环顾、站台实时状态机与足迹发光带全绿） |
| V2-W2 | [P3.5-3D-V2-W2-S1](v2-w2-s1-hero-shinjuku.md) | **Blender 5.3.1 英雄景箱①（R2 收口）**：新宿大ガード + 青梅街道/回忆横丁 + 14 番线深度细化 | **Codex GPT-6.3 Astra** | Codex | `p35-3dv2-hero-shinjuku` | **R2 已放行 · 立即续跑** | 沿用现有树先合基线，清零 R1 4 项审计缺陷并产出 `shinjuku-hero.glb` + 清单单测 |
| V2-W2 | [P3.5-3D-V2-W2-S2](v2-w2-s2-hero-shibuya.md) | **Blender 5.3.1 英雄景箱②（R2 写实精修）**：涩谷站 + 涩谷十字路口 + 山手/银座线高架写实景箱 | **Codex GPT-6.3 Astra** | Codex | `p35-3dv2-hero-shibuya` | **R2 已放行 · 立即续跑** | 沿用现有树先合基线，清零 R1 4 项审计缺陷（招牌巨屏/八公像/改札/高架/街树）并产出 `shibuya-hero.glb` |
| V2-W2 | [P3.5-3D-V2-W2-S3](v2-w2-s3-blender-rail-fleet.md) | **Blender 5.3.1 铁路/街景/车队**：高架/接触网/信号/棚下管线/4 档 ATOS 载体 + E235 客舱 V2 & E233/N700S 编组 | **Gemini 4 Neon** | Gemini | `p35-3dv2-blender-rail-fleet` | **已合入 `9a9d308`** | 无（21 件 Draco L8/Q16 GLB / 1.31 MiB / 51,852 面 / 26 新单测全绿，供 `W2-S1/S2` 与 `W3-S2` 消费） |
| V2-W3 | [P3.5-3D-V2-W3-S1](v2-w3-s1-ui-cockpit.md) | V2 东京 3D 场景总装 + 双模式 3D 控制舱（东京沙盘 ⇄ 景箱/走廊 ⇄ 站内 3D ⇄ Atlas）与连续时间轴 | **Gemini 4 Neon**（原派 Opus 5.5，经 Morii 授权改由 Gemini 按实署名） | Gemini | `p35-3dv2-ui-cockpit` | **已合入 `8191b62`** | 无（78+351 单测、1,893 CJK 100%、24/24 Chromium E2E、184.0 kB gzip 全绿） |
| V2-W3 | [P3.5-3D-V2-W3-S2](v2-w3-s2-hero-wiring.md) | Wave 2 共享动态微件 + 多车系 GLB 编组 + 双英雄景箱运行时总装接线与 `< 200 KiB` 守卫 | **Claude Opus 5.5** | Claude Opus 5.5 | `p35-3dv2-hero-wiring` | **已建树放行 · 立即开窗** | 与 `W2-S1/S2` 三线互斥并行：接活 21 件共享微件/车队并预接双英雄规范路径 |
| V2-W4 | `P3.5-3D-V2-W4` | 60fps 实机录屏亲审 + 全仓单测/E2E/性能/授权署名终签 → 准备合入 `main` | **Claude Opus 5.5 + Gemini 4 Neon** | 按实 | `p35-3dv2-exit` | **待 `W2-S1/S2` + `W3-S2` 三单合齐** | 三单合入后即开最终 60fps 审片与全仓终验，随后交 Morii 整装实机预览 |
