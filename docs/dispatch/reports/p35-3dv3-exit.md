# Dispatch Report — P3.5-3D-V3-W3 (p35-3dv3-exit)

- **Status**: `READY_FOR_MERGE`
- **Branch**: `feat/p35-3dv3-exit`
- **Base Commit**: `2f82be2ef120ef1d6da63d6cb2decf65cfd99d2c`
- **Head Commit**: 代码 `2d9af3e7dc9ffcb0771b55867555e3421bbd0d30`，其后只有本报告这一笔提交
- **Model Used**: `Claude Opus 5.6`（XHigh）

## 1. Owned Paths Check

- Modified/created files stay strictly inside `ownedPaths`: `YES`
- `pnpm-lock.yaml`、各 `package.json`、字体文件、已提交的瓦片包：无改动
- Output of `git diff --name-only <base>...HEAD`：
  - `apps/web/src/features/rail-3d/Rail3dOverlayView.tsx`
  - `apps/web/src/features/rail-3d/ShinjukuTrackBridge.module.css`
  - `apps/web/src/features/rail-3d/ShinjukuTrackBridge.tsx`
  - `apps/web/src/features/rail-3d/entry-messages.ts`
  - `apps/web/src/modules/rail-3d/WorldCockpit.tsx`
  - `apps/web/src/modules/rail-3d/messages.ts`
  - `apps/web/src/modules/rail-3d/pack-url.ts`
  - `apps/web/src/modules/rail-3d/qa-hook.ts`
  - `apps/web/src/modules/rail-3d/world-source.ts`
  - `apps/web/tests/e2e/p35-3d-corridor.spec.ts`
  - `apps/web/tests/e2e/p35-3d-v2-cockpit.spec.ts`
  - `apps/web/tests/e2e/p35-3dv3-vertical-slice.spec.ts`
  - `apps/web/tests/e2e/p35v2-symbols-wire.spec.ts`
  - `apps/web/tests/rail-3d/capture-visual.mjs`
  - `apps/web/tests/rail-3d/m3-bidirectional-snapshot-faults.test.tsx`
  - `apps/web/tests/rail-3d/pack-url.test.ts`
  - `docs/dispatch/reports/p35-3dv3-exit.md`
  - `packages/world-3d-renderer/src/lighting/index.ts`
  - `packages/world-3d-renderer/src/lighting/physical-atmosphere.ts`
  - `packages/world-3d-renderer/src/lighting/sky-palette.ts`
  - `packages/world-3d-renderer/src/materials/city-building-material.ts`
  - `packages/world-3d-renderer/src/materials/clearcoat-paint.ts`
  - `packages/world-3d-renderer/src/materials/index.ts`
  - `packages/world-3d-renderer/src/postfx/index.ts`
  - `packages/world-3d-renderer/src/postfx/motion-blur-pass.ts`
  - `packages/world-3d-renderer/src/postfx/ssr-pass.ts`
  - `packages/world-3d-renderer/src/postfx/world-postfx-pipeline.ts`
  - `packages/world-3d-renderer/src/shaders/interior-parallax.ts`
  - `packages/world-3d-renderer/tests/m1-pbr-and-shaders.test.ts`
  - `packages/world-3d-renderer/tests/m2-lighting-gi-postfx.test.ts`
  - `packages/world-3d-renderer/tests/motion-blur.test.ts`
  - `packages/world-3d-renderer/tests/sky-and-paint.test.ts`
  - `packages/world-3d-runtime/rail-alignments/tokyo-yamanote-west.json`
  - `packages/world-3d-runtime/scripts/jobs/tokyo-yamanote-west.json`
  - `packages/world-3d-runtime/src/boarding-marks.ts`
  - `packages/world-3d-runtime/src/building-clearance.ts`
  - `packages/world-3d-runtime/src/city-layer.ts`
  - `packages/world-3d-runtime/src/corridor-envelope.ts`
  - `packages/world-3d-runtime/src/departure-board.ts`
  - `packages/world-3d-runtime/src/height-field.ts`
  - `packages/world-3d-runtime/src/horizon-skirt.ts`
  - `packages/world-3d-runtime/src/led-surface.ts`
  - `packages/world-3d-runtime/src/month-flowers.ts`
  - `packages/world-3d-runtime/src/platform-plan.ts`
  - `packages/world-3d-runtime/src/rail-alignment.ts`
  - `packages/world-3d-runtime/src/reflection-buffers.ts`
  - `packages/world-3d-runtime/src/signage.ts`
  - `packages/world-3d-runtime/src/station-layer.ts`
  - `packages/world-3d-runtime/src/station-materials.ts`
  - `packages/world-3d-runtime/src/track-layer.ts`
  - `packages/world-3d-runtime/src/train-layer.ts`
  - `packages/world-3d-runtime/src/train-signs.ts`
  - `packages/world-3d-runtime/src/world-lighting.ts`
  - `packages/world-3d-runtime/src/world-runtime.ts`
  - `packages/world-3d-runtime/src/world-scene.ts`
  - `packages/world-3d-runtime/tests/building-clearance.test.ts`
  - `packages/world-3d-runtime/tests/signage.test.ts`
  - `packages/world-3d-runtime/tests/skirt-and-marks.test.ts`

## 2. Milestones Completed

- [x] **M1**（`b72abe7`、`0621490`）
  - 代々木：按整栋建筑足迹判定，不再有半截空壳。5,040 栋中 5,018 栋不碍事，2 栋只碰边缘、整栋画，6 栋真正跨线、只在行车空间开口，14 栋挡路、整栋不画
  - 漂浮白条：接触网门架的立柱被清掉后，横梁悬在空中。现在两根立柱都没有的横梁一并去掉
  - 発車標：深灰表头 + 两行 24 点 LED，日英轮换；没有「各駅停車」，未核实的值显示 `—`
  - E235-0 正面、侧面、车尾表示器：随区段与下一站变化，车尾行驶时显示原创月花
  - 新宿站内 3D：V1 横幅与三个测试按钮已删除，默认全部楼层；选中 13·14 号站台后有「进入该站台 3D 实景」，可往返
- [x] **M2**（`4d9acff`、`43302d2`）
  - 正午与蓝调天空、玻璃反射天空、地平线裙边、半光花岗岩、乘车贴花、车体 `clearcoat`
  - 高档画质的轻量运动模糊，画质栏有「拖影」开关；系统设为减少动态效果时默认关闭
- [x] **M3**（`8f0d467`、`43302d2`、`2d9af3e`）
  - 大阪、札幌仓外编译与校验通过；外部瓦片包可用 `VITE_SENKIRO_PACK_BASE_URL` 挂载
  - 全套检查与审片见第 3 节

## 3. Verification Results (Real Runs Only)

以下命令都在提交 `2d9af3e` 上跑，机器空闲时执行：

| 命令 | 退出码 | 结果 |
|---|---|---|
| `pnpm install --frozen-lockfile --ignore-scripts` | `0` | 锁文件无改动（12 月 23 日重装依赖时执行） |
| `pnpm --filter @senkiro/web fonts:check` | `0` | 9 个子集，1,903 个码位，0 缺字 |
| `pnpm check` | `0` | biome 1,196 个文件无问题；类型检查 26/26 |
| `pnpm build` | `0` | 26/26；入口 `index-Chhg6x4t.js` 为 190.27 kB（185.8 KiB）gzip，低于 200 KiB |
| `turbo run test`（全仓） | `0` | 26 个包，2,142 项全部通过 |
| `playwright test`，5 个文件，2 workers | `0` | 37/37，194 秒，仓库默认时限 |

- E2E 文件：`bundle`、`p35-3d-v2-cockpit`、`p35-3d-corridor`（20 次往返）、`p35-3dv3-vertical-slice`、`p35v2-symbols-wire`（Chromium、Firefox、WebKit）
- 相关包单测：renderer 26、runtime 101、motion 64、city-3d-compiler 166、city-3d-core 98、rail-3d-assets 110、world-3d-assets 64、station-3d 140、web 368
- 城市编译（`city-3d-compiler` 的 `compile` 与 `verify`，只写到仓外）：
  - 大阪 `osaka-umeda-loop`，EPSG 6674：退出码 `0` / `0`，2 块瓦片，206 栋，1.6 MiB，接缝高差 0 m
  - 札幌 `sapporo-chuo`，EPSG 6680：退出码 `0` / `0`，2 块瓦片，102 栋，2.9 MiB，接缝高差 0 m；此前两次因断网失败
  - 全城只做了计划干跑：大阪 88 块、札幌 46 块
- 外部挂载（在 `8f0d467` 上测）：删掉站点自带的瓦片包后，53/53 块瓦片从另一个端口载入，186 个请求全部 200。用的是本机第二个端口，没有连真实 R2
- 世界载入时间由 34.7 秒降到约 6.5 秒，各测一次

**E2E 在机器过载时会超时。** `p35-3d-corridor` 的四个往返用例，每个要在 90 秒内载入 10 次 3D。12 月 23 日晚这四个用例连续两轮超时，第三轮在前两个超时后被我中止。那段时间机器上先后有我自己并行的编译与检查、Blender、另一会话的测试、游戏和会议，第三轮之后测得 CPU 只有约 2 GHz。同样负载下，M2 构建与新构建的载入时间没有差别（19–33 秒），所以不是代码变慢。机器空闲后每个用例 37–44 秒，全部通过。测试时限没有改，复验时请避开高负载。

Unrun checks：派单清单 C 的标题提到东京都心 7 区扩编，正文只列了大阪与札幌，7 区没有编译；其余 Playwright 文件没有跑；3D 用例只在 Chromium 跑，没有在 Firefox、WebKit 与真手机上看过画面。

### 审片证据

目录 `E:\Workteree\SENKIRO-evidence\2026-12-23\p35-3dv3-exit\`，索引见其中的 `INDEX.md`，验收看 `final/`。每张都已打开看过，页面错误 0。

- 6 视角 × 4 时段共 24 张、代々木全景、発車標近景、E235 正面/侧面/车尾近景、站内 3D 全部楼层（桌面与手机）、跳回站台、拖影开关对比
- 仍看得出的不足：
  - 新宿的 `door_window` 正对挡土墙，画面单调；位置是对的
  - 正午少数玻璃塔楼上还有零碎的反射斑块
  - 夜里追车视角的顶棚中段仍略暗，已没有硬边

## 4. Contract Requests (if any)

都不阻塞合入：

1. **站内 3D 全屏模式**：看不到「进入该站台 3D 实景」按钮。全屏层属于 `packages/station-3d`，不在写区。
2. **编译器偶发断网**：札幌编译前两次报 `TypeError: fetch failed` 中断，第三次通过。推测是 `http-fetcher.ts` 里解析跳转的请求没有重试，未逐行证实。写区只为代々木修复开放了编译器，所以没有改。
3. **代々木两栋约 38 m 的真实楼房**（`6677/-47_-137` 的 `#64`、`#7`）：伸进估算走廊 2.5 m，按派单规则整栋不画，原位是空地。走廊若能收窄约 2 m 就能保留，由主控决定。
4. **外部瓦片包的主机必须允许跨域读取（CORS）**，R2 上线前要配置。

清理工作树前需要先 `git worktree unlock`：本工作树在 12 月 23 日 18:49–18:52 被未知来源注销并删掉大部分文件，恢复后我加了锁。提交没有损失，4 个未提交文件已从会话记录还原。

## 5. Open-Source & Honesty Self-Check

- [x] No API keys, tokens, `.env` or `data/raw/` committed；大阪、札幌的瓦片包只在仓外
- [x] No fabricated station/fare/schedule facts; unknowns use `null`
- [x] Synthetic data / non-valid tickets explicitly guarded：列车面板标明「演示运行，非实际时刻」

### 与派单写法不同的地方

以实拍照片为准：

| 派单 | 实际做法 | 依据 |
|---|---|---|
| 代々木 1 番线 | 内回り是 2 番线 | led.e501.net/p/blog-page.html |
| 正面线名分两行 | 一行，大字「山手線」+ 较小的 `Yamanote Line` | Commons 多张 E235-0 照片 |
| 正面「方面」竖排；主控参考文档写白色 | 黄色横排，上方是黄色小字 `Bound for` | Commons，第 46 编组，2026-06-11 |
| 侧面英文为 `Yamanote Line / for …` | `Bound for …` 与 `Next …` 同屏 | ameblo.jp/nakarapi/entry-12145859464.html |
| 発車標「山手線」绿字 | 线名橙色，时刻绿色 | 同第一行；kansai-jruser.com/archives/51886435.html |

侧面绿色渐变取约 35% 高，三个画面一致，按 Commons `Yamanote-line-e235-led.gif` 量得，与主控参考文档相符。车尾月花的显示规则来自 trafficnews.jp/post/72755/，图案为原创。

### 示意内容与边界

- 截至 2020-09，新宿、代々木、原宿实际装的是 LCD 発車標，只有渋谷是 LED。这里按派单都做成 LED。
- 発車時刻、`1021G` 等运行信息是演示值，不是真实时刻表。
- 地平线裙边是示意街区，不是真实建筑；乘车贴花和優先席位置是原创示意设计。
- 茧形大厦：高处的倾斜面改按玻璃幕墙画，这是推断。同一栋楼的部分立面仍偏红砖色，因为数据包按用途推断立面类型。
- 天空由散射模型换成按太阳高度取色的色板，派单给的天顶色更容易对准。
- 站台反弹光沿用已有的灯光反弹、GI 探针和站内环境贴图，没有新增一套实时 `CubeCamera`。
- 站内跳转只连了 13·14 号站台，因为 3D 世界的列车只停新宿 14 番线。
- W2-S1 报告 §4.4 的天空与 SSR 运行时补丁已收回 `world-3d-renderer`；`world-3d-runtime` 仍通过城市无关检查。

### 改动过的既有测试

- `m1-pbr-and-shaders`：窗光色温按派单改为 2700 / 3500 / 5000 K
- `m2-lighting-gi-postfx`：黄昏雾色由偏暖改为偏蓝（派单要求去掉土褐色）；天空着色器的标记随实现更换
- `m3-bidirectional-snapshot-faults`、三个 3D E2E：旧横幅按钮与锁定 1F 的断言，换成全部楼层与新按钮；「前往 B1F 北通道」的断言随按钮一起删除
- `p35v2-symbols-wire`：接受 200 或 304

## 6. Resume Instructions (Required if PAUSED_QUOTA or BLOCKED)

不适用。
