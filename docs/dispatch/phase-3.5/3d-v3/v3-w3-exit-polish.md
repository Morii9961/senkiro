# 派单书 · P3.5-3D-V3-W3（光影质感封神精修 + 东京都心 7 区扩编 + 多城干跑实证与 Exit Gate 终签）

- **单号**：`P3.5-3D-V3-W3`（SENKIRO 3D V3 收官波次，待 `V3-W2-S1` 合入并通过 Morii 本机 Chrome 亲审后挂树放行）
- **所属波次**：`P3.5-R3 · V3-W3`
- **指定执行模型**：**Claude Opus 5.6 (`XHigh`) + Gemini 4 Neon (`High`)**（或按实分配）
- **Base Branch**：`integration/phase-3.5-3d`
- **Target Branch / Worktree**：`feat/p35-3dv3-exit` · `E:\Workteree\SENKIRO\p35-3dv3-exit`
- **交接报告**：`docs/dispatch/reports/p35-3dv3-exit.md`

---

## 1. 五项写实光影与站台细节精修（2026-12-22 对标 `@taro_wagi` 站台/车体/案内板特写）

在 `V3-W2-S1` 跑通「新宿↔原宿↔涩谷 1:1 垂直实景切片」的基础上，针对实时 WebGL2 60fps 下的 5 块最终质感短板做精准拉满，使站台光影、材质层次与发车案内板逼近离线路径追踪 CG 85%+ 观感：

1. **站台半光花岗岩/水磨石粗糙度贴图 + 顶灯拉长倒影 + 地面彩色乘车贴花**：
   - 将站台铺装砖表面从均质干哑光升级为**深色带斑点半光花岗岩/水磨石（`roughness ∈ [0.22, 0.42]` 随砖面与接缝微起伏）**，确保 `WorldPostFxPipeline` 的 SSR 在站台地坪上清晰拉出头顶连续线形荧光灯/LED 灯带的垂直倒影，与**哑光黄色 JIS 盲道**形成真实材质反差；
   - 在站台边缘铺装层叠加原创无商标的**彩色地面乘车位置贴花**（绿/橙/蓝乘车位、`11両 / 4ドア`、`優先席` 等），消灭空旷素面地板感。
2. **站台室内彩色二次反弹光（Color Bleeding）与明暗纵深对比**：
   - 在站台与雨棚/楼梯井区域为 `gi-probes` / 站台实时 `CubeCamera → PMREM` 注入**长条顶灯、灯箱与彩色楼梯壁龛的室内间接反弹光**，适度压实阴影区底光，拉出真实隧道/棚下冷暖对撞与空间纵深，消除“全棚平光发灰”。
3. **三段式复合吊挂发车案内板总成（升级既有 ATOS 点阵 Shader）**：
   - 将单独悬吊的黑壳 ATOS 升级为一体复合吊挂结构：**上方大尺寸番线+方面灯箱顶栏（如 `14 | 15` 番线大字 + 方面列表）+ 中段窄框高密度 LED 発車標 + 下挂安全警示横条（`立ち止まらないでください` / `駆け込み乗車はおやめください`）**；
   - 丰富点阵排版细节：支持**红/绿方向箭头（`← 14` / `15 →`）、琥珀色时刻、彩色反白种别徽章（`各駅停車 / 快速 / 特急`）、青/琥珀色行先与编成数（`11両編成`）**，点阵像素配极克制 HDR Bloom 柔光，清透不糊。
4. **车厢内外光学反差 + 金属漆 `clearcoat` 分支 + 站台顶灯车体流光反射**：
   - 实时端提高车厢内顶灯暖白发光强度，与较暗的站台雨棚/夜景形成清晰内外光比，并确保站台实时 `CubeCamera` 将长条顶灯锐利地映在 E235 R2 的双质感不锈钢车肩与深绿 UV 玻璃上；
   - 在渲染器与黄金车模材质契约中正式支持 **`clearcoat` 汽车级透明清漆层**（供 Phase 4 阪急/京阪/E261/Hinotori 等全涂装金属漆车系直接消费）。
5. **高档位轻量速度动态模糊（Velocity Motion Blur）**：
   - 在 `WorldPostFxPipeline` 高画质档（`high`）提供可开关的轻量速度方向运动模糊（默认低幅克制、仅列车高速掠过站台或 `chase_360` / `door_window` 高速行车时触发），兼顾 60fps 帧率预算与电影级速度感。

---

## 2. 扩编、多城实证与全仓 Exit Gate 终签

1. **东京都心 7 区扩编（遵循大瓦片禁入 Git 红线）**：使用 `@senkiro/city-3d-compiler` 实编东京都心 7 区瓦片包至仓外 `E:\Workteree\SENKIRO-packs\tokyo-core-7wards\` 并验证经本地静态/R2 协议流畅流式加载（Git 仓库内保持轻量配置与既有走廊样本，绝不塞入 GB 级瓦片）；
2. **多城通用性实证**：对 `osaka-umeda-loop`（Zone VI `EPSG:6674`）与 `sapporo-chuo`（Zone XII `EPSG:6680`）完成真实配置干跑/微片实编校验与零东京硬编码复核；
3. **本机 Chrome DevTools 硬件加速 60fps 终审与 Exit Gate**：
   - 输出 6 视角 × 多时段 60fps 审片录屏与全指标分位表至仓外证据目录；
   - 全仓 `pnpm install --frozen-lockfile --ignore-scripts`、`pnpm check`、`pnpm --filter @senkiro/web fonts:check`、`pnpm build`、`bundle.spec.ts`（`< 200 KiB gzip`）、全套 V3 与既有核心 E2E 全绿通过后，由主控签发 Phase 3.5 发布合并至 `main` 并通知 `P4-Coord` 合流。
