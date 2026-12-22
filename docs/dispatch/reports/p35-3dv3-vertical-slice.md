# Dispatch Report — P3.5-3D-V3-W2-S1 · 新宿↔原宿↔涩谷 1:1 真东京垂直实景切片（p35-3dv3-vertical-slice）

- **Status**: `READY_FOR_MERGE`（核心 E2E 有 1 条偶发失败，另有 2 处需要总控裁定，见 §3.2、§1 与 §4）
- **Branch**: `feat/p35-3dv3-vertical-slice`
- **Base Commit**: `17ab2b98376449f26d8beeab82b1c010935bf0c6`
- **Commits**:
  - M1 `b2dfa004c864ca96beb2c37d8a3a907912eb29a3` — 城市无关世界运行时 + 单测
  - M2 `440d1565b07c2a3faa14d406319e04405da0cc01` — 驾驶舱、静态资产管线、字体子集
  - M3 `62ba097b72ca3ec34e844ad3934082ef3e32d44b` — E2E、审片中发现的缺陷修复
  - 报告 — 本文件
- **Head Commit**: 本报告提交后的完整 `HEAD`（与回执一致）
- **Model Used**: `Claude Opus 5.6`（每笔只署 `Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>`）

---

## 1. Owned Paths Check

- Modified/created files stay strictly inside `ownedPaths`: **`NO`，有 1 处例外，请总控裁定**
- **例外**：`apps/web/src/assets/fonts/**`（11 个文件：9 个 woff2 子集、`fonts-cjk.css`、`manifest.json`）。派单写的是 `apps/web/public/fonts/**`，但仓库里的 `fonts:subset` 脚本实际写到 `src/assets/fonts/`。新增界面文案让 `fonts:check` 报缺字，所以按派单要求只用脚本重新生成，没有手改。
- 其余改动全部在派单路径内：`packages/world-3d-runtime/**`、`apps/web/vite.config.ts`、`apps/web/package.json`、`apps/web/src/modules/rail-3d/**`、`apps/web/src/app/router.tsx`、`apps/web/tests/**`、本报告。
- `apps/web/package.json` 只加了 4 个工作区包（`city-3d-compiler`、`city-3d-core`、`world-3d-assets`、`world-3d-runtime`），零新增外部 npm 依赖。
- `packages/rail-3d-assets/**` 与根 `pnpm-lock.yaml` 相对基线无差异。没有合并、没有推送，没有改动 `E:\SENKIRO` 或集成树。

## 2. Milestones Completed

- [x] **M1 · 世界运行时**（`packages/world-3d-runtime`）：流式瓦片、严格 PBR/HDRI 加载（缺文件即报错，不画替代物）、昼夜光照、后处理、轨道与站台、11 节列车、六视角、足迹、卸载清零。
- [x] **M2 · 网页驾驶舱**（`apps/web/src/modules/rail-3d`）：`React.lazy` 槽位、零圆角 HUD、`/world-3d/**` 静态资产插件（dev / preview / 生产 dist 同一套路径，未知路径返回真 404）、`window.__SENKIRO_3D_V3_QA__`。
- [x] **M3 · 实机验证与审片**：新增 5 条 V3 E2E，迁移 3 个旧 3D 规格，18 张截图逐张核看，修掉下面的缺陷。

### 2.1 实机审片中发现并修掉的缺陷

1. **夜景跟车画面叠着一层模糊的街景照片**。建筑主材质在轨道通道处开口、并剔除背面，反射缓冲却照画整面墙，于是没画出来的墙成了看不见的镜子，把夜间 HDRI 反射到镜头前。现在反射缓冲与主画面使用同一开口和同一剔除方式，并有单测。
2. **从车站返回列车时落在原宿站台**。首帧之前镜头位置报为场景原点，最近车站因此算错。
3. **发车牌把「11 cars」显示成「1 cars」**。运行时改用实心拉丁字体绘制 LED 牌。
4. 夜间自动曝光略偏暗，已小幅提亮。

## 3. Verification Results (Real Runs Only)

环境：Windows 11，RTX 4080 Laptop / D3D11；`TURBO_CACHE_DIR = E:\Workteree\SENKIRO\p35-3dv3-vertical-slice\.turbo\p35-3dv3-vertical-slice-cache`。下列结果均在 M3 最终源码上取得。

| 命令 | 退出码 | 摘要 |
|---|---|---|
| `pnpm --filter @senkiro/web fonts:check` | `0` | 9 个子集，1,904 个 CJK 码位全覆盖 |
| `pnpm check` | `0` | 26/26（24 个命中缓存） |
| `pnpm build` | `0` | 26/26（24 个命中缓存）；入口 `index-*.js` 190.28 kB gzip（上限 200 KiB） |
| `turbo run test`（全仓单测，含 `world-3d-runtime` 59 条） | `0` | 51/51 个任务（49 个命中缓存）；web 364/364，runtime 59/59 |
| Playwright：V3 切片、`p35-3d-*` 三个规格、`bundle.spec` | `0` | 29/29 通过，3.3 分钟 |
| Playwright：Atlas、exit-gate、museum、route、`p35v2-*`（四个浏览器项目） | `1` | **336 通过、1 失败**、2 跳过，12.1 分钟；失败项见 §3.2 |

V3 E2E 断言到的事实：53/53 块瓦片、5,040 栋建筑、3 张 HDRI、`/world-3d/**` 零 404、零外部请求；六视角切换；Esc 返回地图后镜头偏移 0 px、缩放差 0；挂载 10 次后 GPU 对象与瓦片 Worker 均为 0。

### 3.1 六视角 × 三时段

截图在 `E:\Workteree\SENKIRO-evidence\2026-12-22\p35-3dv3-vertical-slice\`：18 张主图（1920×1080，生产 dist，真实 WebGL2），另有数据来源抽屉和 390×844 手机各 1 张。逐张看过，没有黑屏、灰板或 404。

| 条件 | 实测帧率（默认画质，1920×1080） |
|---|---|
| 单路运行，俯瞰 | 98–101 fps |
| 单路运行，车厢内 | 67–69 fps |
| 三路浏览器同时截图 | 11–56 fps，分辨率自动降到 0.65 倍（夜间俯瞰 0.9 倍） |

- 测量时没有关闭其他桌面程序，也没有同步记录显卡占用，数字只作参考。其余四个视角**没有**单路帧率数据，本报告不声称六视角都达到 60 fps。
- 低分辨率倍率下，站台顶棚的细波纹有摩尔纹，发车牌小字发糊。

### 3.2 偶发失败：`p35v2-symbols-wire.spec.ts:92`（仅 Firefox）

- 现象：线路符号 SVG 返回 `304`，断言只接受 `200`。单独把该规格在 Firefox 重复 12 轮，60 次执行 59 过 1 败，败的仍是这一条。改动较早的一轮核心 E2E 中它是通过的（337 通过、0 失败）。
- 分析：用例先后打开两次页面，第二次加载时浏览器可能对已缓存的 SVG 重新校验，得到 304。文件存在，用例里的界面断言没有报错。
- 与本单的关系：该规格、`apps/web/public/**` 与符号的服务代码相对基线无差异，本单插件只处理 `/world-3d/`。**没有**在基线提交上重跑，所以「基线即有」是推断，不是实测。
- 处理：没有改动该规格。建议由其负责人决定是否接受 304。

### 3.3 未覆盖

- 2 条需要 `SENKIRO_TICKET_SHOTS` 才运行的既有截图用例被跳过。
- 没有在真实手机、集成显卡或 macOS 上测过。
- 控制台有一条 ANGLE 着色器警告 X3595，未见画面影响。

## 4. Contract Requests

1. **请裁定：迁移过的旧断言**。V3 取代默认 3D 槽位后，三个旧规格里只属于 V1/V2 界面的断言已无对象，改成了 V3 的等价检查：
   - 8 个枢纽改为本城市包的 4 站（新宿、代々木、原宿、渋谷）；
   - 模式标签、微缩场景机位、跟车卡片、7 区出典条目，改为单一世界、六视角、车厢选择与新出典抽屉；
   - `atlas_404`、`missing_model` 原先断言「降级场景仍可见」，现在断言「回退面板出现、关西行程/票价不受影响」。这是行为变化：V3 缺文件就不画，不再给降级画面；
   - V1 解码 Worker 不再由界面启动，改为直接从 dist 加载验证。
2. **锁文件**：合入时请重锁，新增 importer `packages/world-3d-runtime`，`apps/web` 新增 4 个工作区依赖。本地直接依赖版本已与锁文件逐一对齐（102 个无差异），部分传递依赖比锁内略新，重锁后建议再跑一次 `pnpm build` 与 E2E。
3. **V3 模型清单**：`rail-3d-assets` 没有导出 V3 GLB 清单，本单按现有文件路径只读消费。R2 若改文件名或节点名，需要同步 `world-3d-runtime`。
4. **renderer 的运行时补丁**：天空、SSR、灯具着色器和 LED 字体的调整写在运行时一侧，因为那些包不在本单路径内。建议后续收编回 `world-3d-renderer` 与 `rail-3d-assets`。
5. **旧代码**：`apps/web/src/features/rail-3d/**` 的 V1/V2 视口不再是默认槽位，但覆盖数据、状态与回退面板仍被引用，本单没有删除。

## 5. Open-Source & Honesty Self-Check

- [x] 无密钥、token、`.env`、`data/raw/`
- [x] 界面内写明：轨面高度由地形推算；站台设施与站棚是代表性样式；穿过楼体的通廊是示意；立面、窗户与灯光按用途推定
- [x] 列车运行与发车牌标明为演示，不给实际时刻、不显示票价；`doorSyncAllowed` 保持 `false`
- [x] 树种与街具为代表性模型，不对应实物
- [x] 足迹只读本机乘车记录。目前行程只能在关西记录，所以东京这段通常为空，界面如实显示「没有这段线路的乘车记录」

## 6. Resume Instructions

不适用。
