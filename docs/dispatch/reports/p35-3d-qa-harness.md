# 交接报告 — P3.5-3D-W3-S2

- **Status**：PAUSED_QUOTA。会话的 300 分钟额度实测 98%，按 95% 规则停机。
- **Branch**：feat/p35-3d-qa-harness
- **Target Integration Branch**：integration/phase-3.5-3d
- **Base Commit**：71dd332fd946548896799e8396e972f709b906c8。2026-12-14 12:34 CST，指定工作树路径、分支与集成基线一致，开工状态干净。
- **最新绿灯提交**：1193a8540b815548aa796d401a8442c9e228dfc1（M1）。停机报告是其后的一笔文档提交。
- **Model Used**：GPT-6.2 Sol（Codex 会话元数据 gpt-6.2-sol）
- **外置证据及恢复目录**：C:/Users/Morii/.codex/visualizations/2026/12/14/01a272d4-aa49-7a71-9ad8-a37e700aace5

## 1. 写区与里程碑

- Git 提交只包含 packages/rail-3d-scene/scripts/shots-3d.mjs 和本报告。M1 增补、M2 脚本、M3 两份 E2E 的未提交版本均原样保存在外置目录的 paused-drafts/，保留仓库相对路径。
- **M1 已提交**。四时段 K0–K5 共 24 组、40 张 1920×1080 DPR 1 回归图、36 张运动原图、32 张热图。shots-final/shots.json 含 45 项资产 SHA-256、太阳与相机遥测，日志 5 条警告、0 pageerror 或 console error。四张 review-*.png 索引已逐组核看。K1 四时段均有中心暗体挡住前望轨道。K4 夜景截取的雨棚下方和车体区域平均亮度分别为 1.56 和 0.25（8 位亮度），两区抽样像素均低于 16，车体细节难辨。K5 四轮均可看到 1F、B1F、Atlas。运动首版锁帧弧长确实前进 0.54 m，但侧窗区域无达到阈值的差分，无法据此裁定轨床。暂停前已草拟前望轨床取样和按程序化雨棚几何校准 K3 的增补，Node 24 模块导入退出 0，完整拍摄待跑。
- **M2 已首采，待交付**。Chrome 冷暖各五轮、10 秒预热、60,002.665 ms 连续实采、10 次进出均落盘。M2 有未复跑的 WebGL 实例计数、HTTP 304 和供电字段增补。
- **M3 往返已实测，隔离待复跑**。六项状态用例已绿，包括 20 次 14 番线往返、语言/主题和深链接。七项隔离在首次完整跑测中都于注入前卡在空白日记表单的错误断言；已改为允许正常表单且检查零记录、零自动生成草稿腿，根目录校验已过，浏览器尚未复跑。

## 2. 已执行命令与退出码

| 范围 | 命令及结果 |
|---|---|
| 安装 | pnpm install --frozen-lockfile --ignore-scripts。首次默认沙箱 EPERM，授权仅在 QA 树执行后 0，锁文件无需更新。 |
| Web 预览生成 | pnpm --filter @senkiro/web build → 0。 |
| M1 | node packages/rail-3d-scene/scripts/shots-3d.mjs --out <外置目录>。首跑楼层选择器阻塞后中止 1，第二轮拍完但延迟读取响应体阻塞后中止 1，shots-final 完整复跑 0。Vite 预览为应用目录 pnpm exec vite preview --host 127.0.0.1 --port 27435 --strictPort。 |
| M2 | node packages/rail-3d-scene/scripts/profile-3d.mjs --channel chrome --tier default --out <外置目录>/profile-chrome-first → 0（采集模式），强制门控尚未运行。 |
| E2E、包体 | pnpm --filter @senkiro/web exec playwright test tests/e2e/p35-3d-corridor.spec.ts tests/e2e/p35-3d-isolation.spec.ts tests/e2e/bundle.spec.ts --project=chromium --reporter=line。初次预览冲突 1，之后一轮含 8 项包体绿和楼层定位器失败 1，修复后的完整运行 1（14 绿、7 个日记前置断言失败）。8 项包体全部绿，入口 198.4 kB gzip。 |
| 根校验 | pnpm check 首次 TypeScript 失败 1。修复后 0（Biome 849 文件，Turbo 19/19，17 项共享缓存命中）。 |

## 3. 原始性能与故障证据

Windows 10.0.26300，i9-13900HX，Chrome 159.0.8154.59，RTX 4080 Laptop，驱动 32.0.16.2124，ANGLE D3D11，Windows 平衡电源方案。外置原始 profile-chrome-first/profile.json。仅单机独显和本地预览实测。

| Chrome 默认档 | 样本数 | P50 ms | P95 ms | P99 ms | 最大 ms |
|---|---:|---:|---:|---:|---:|
| 实测渲染帧间隔 | 14,395 | 4.165 | 4.235 | 4.280 | 16.780 |
| CPU 更新及提交 | 14,396 | 1.085 | 1.555 | 2.256 | 5.660 |
| GPU timer query | 14,396 | 2.913 | 3.666 | 3.989 | 14.348 |

冷启动首绘五轮为 478.94、455.55、454.56、463.86、457.18 ms，P95 475.928 ms。暖轮为 432.83、452.30、419.75、431.58、428.31 ms，P95 448.406 ms。首版探针两组显式缓存命中均为 0，HTTP 304 重验证待复测。每帧 draw calls 最大 233；主视图三角形最大 1,864,187，超 1,000,000 上限。10 次退出经浏览器 GC 后，每轮保留走廊 GL 上下文均为 0；活跃 CPU backing 12,433,088 B、估算 GPU 60,137,306 B 各轮一致。整页 JS heap 从第 1 轮约 24.75 MB 增至第 10 轮约 26.79 MB，尚不能裁定稳定平台。

| 故障 | 浏览器实测状态 |
|---|---|
| 坏瓦片 | 待复跑。草稿从浏览器响应设定项目已有坏瓦片故障值。 |
| 图集 404 | 待复跑。当前生产立面由程序化 DataTexture 生成；若滤器无真实请求，应单列缺口。 |
| 缺车模 | 待复跑。注入 E235 头车 GLB HTTP 404。 |
| 版本不兼容 | 待复跑。使用实际深链接的 sceneVersion。 |
| 禁用 WebGL2 | 待复跑。仅对走廊画布返回无 WebGL2。 |
| 强制 context lost | 待复跑。用 WEBGL_lose_context。 |
| 离线 | 待复跑。首个真实 GLB 请求触发上下文断网。 |

隔离首跑已取得真实关西 Worker 的方案、替代票价和普通运价基线；注入后的逐字段一致及关东、日记、未知 stepFree 断言仍待验收。集成基线尚未包含派工单建议等待的两项视觉修补。

## 4. 恢复步骤

1. 在 E:/Workteree/SENKIRO/p35-3d-qa-harness 核对干净状态。从外置 paused-drafts/ 按相对路径复制回四份文件。仓库外的 PNG、JSON 与草稿保持外置。
2. 先运行上表明确列出三个文件的 E2E 命令，确认日记断言修正后进入七种注入。现有 Vite 8 要求 Playwright 自启预览前停止同工作树其他 Vite 预览。
3. 另行启动 Vite 预览。用 Node 24 执行 node --experimental-transform-types packages/rail-3d-scene/scripts/shots-3d.mjs --out <新外置目录>，重拍并核对 K3 弧长及轨床热图。跑更新后的 Chrome 与 Edge profile，覆盖 default/compat 和必要的严格门控。没有第二种物理 GPU 时保留该验收缺口。
4. 按 M1 增补、M2、M3 实际通过点分别提交，仅保留 Codex trailer 并逐笔核对。重跑 pnpm check 和专项检查，更新报告，按证据裁定是否 READY_FOR_MERGE。合并与推送由 P3.5-3D-Coord 处理。
