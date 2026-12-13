# P3.5-3D-W2-S2 · 程序化东京街区 3D 建模与材质着色器（立面、窗光、屋顶与植被）

| 正式单号 | 波次 | 执行模型 | 工作树 / 分支 | 放行前提 |
|---|---|---|---|---|
| `P3.5-3D-W2-S2` | Wave 2（程序化 3D 建模主力） | **Gemini 4 Neon** | `E:\Workteree\SENKIRO\p35-3d-model-city` / `feat/p35-3d-model-city` | 等 `W1-S1`、`W1-S2` 合入后建树放行 |

**来由**　[技术预研](technical-research.md) §2.1–§2.2、§3.5、§4 明确指出：新大久保→新宿沿线要摆脱旧 Lab A 的「白地表、单调立面、地面闪烁、蓝调偏弱」，既不能为几百栋街区楼全做手模，也不能靠未核权的斜拍墙面拉花。本单由 **Gemini 4 Neon** 主导程序化城市 3D 建模与定制着色器，把 `W1-S2` 编译出的 256 m 空间分块转化为可辨认、层次分明、四时段光影可信的东京街区。

**要做的事（M1 / M2 / M3 原子里程碑）**
- **M1 · 分用途程序化建筑 3D 建模器（住宅/商业/办公/西新宿摩天群）**
  1. 在 `packages/rail-3d-assets/src/city/**` 实现建筑网格与实例化构件生成：消费 `packages/data-tokyo-3d` 分块轮廓与高度，按建筑用途（大久保住宅/商业混合、歌舞伎町密排商楼、西新宿超高层天际线）、楼层模数、屋顶女儿墙/设备间/水箱轮廓进行程序化 3D 细分与退级（LOD0 近走廊立面 + 阳台/雨庇细节，LOD1 中景盒体 + 屋顶特征，LOD2 远景天际线簇）。
  2. 解决旧 Lab A「白地表」与「地面闪烁」根因：消费 `W1-S2` 共三角面贴地地表/道路/人行道/路缘掩膜，为沥青、混凝土、公园绿地、铁道沿线边坡建立米制可重复粗糙度与底色程序贴图（无外链、缺航片自动优雅降级），严禁双层共面叠加。
  3. 树木、行道灯杆、围墙与沿线小型道具走 `InstancedMesh` 且严格遵守 `W1-S2` 的铁路净空避让掩膜（绝不侵占轨道、架空线、桥下或建筑内部）。
- **M2 · 立面窗格视差、夜窗发光与屋顶混合着色器**
  1. 在 `packages/rail-3d-assets/src/shaders/**` 编写可维护的 WebGL2 线性 PBR 定制着色器（兼容 `Three 0.187.0` 线性工作流，sRGB 颜色输入与数据贴图分离）：
     - 米制立面模数网格 + 房间深度视差 + 窗帘/玻璃粗糙度掩膜；
     - 基于稳定建筑/楼层种子的**夜窗发光系统**（与太阳高度/场景时段联动，随日落/蓝调自然分批亮灯，切换镜头绝不重新随机）；
     - 屋顶支持授权真实航拍/低分降级平滑混合，无贴图或 404 时无缝回退程序屋顶材质；
     - 高度编码街灯照地采样支持（配合 `W2-S3` 的俯视灯斑图，防止高架上下层串光）。
- **M3 · 显存预算门控与四症状对照单测**
  1. 强制执行技术预研 §3.4 显存约束：高分贴图按距离与屏占比按需启用，远景用低分/程序化退级；单块 256 m 几何与实例化缓冲提供精确 `byteLength` 统计函数供 `W2-S3` / `W3-S2` 预算监控。
  2. 在 `packages/rail-3d-assets/src/index.ts` 追加导出，编写 `tests/procedural-city.test.ts` 验证：着色器编译源码合法性、稳定种子确定性（重复构建输出逐位一致）、无 NaN/越界 UV、净空避让零侵入、缺图降级不抛错。

**ownedPaths**
- `packages/rail-3d-assets/src/city/**`
- `packages/rail-3d-assets/src/shaders/**`
- `packages/rail-3d-assets/src/index.ts`（仅追加导出）
- `packages/rail-3d-assets/tests/procedural-city*.test.ts`
- 报告：`docs/dispatch/reports/p35-3d-model-city.md`

严禁修改 `rail/**`、`station/**`、`blender-src/**` 或 `assets/glb/**`。

**验收**
- 根目录 `pnpm check`、`pnpm --filter @senkiro/rail-3d-assets test`、`pnpm build` 退出 0。
- 报告附程序化街区每块 256 m 典型三角面数、实例化 Draw Call 数与着色器参数表（对照旧 Lab A 四症状逐条说明解决机制）。

## 独立窗口启动词（待 W1-S1/S2 合入后由主控更新基线并放行）

```text
你负责 SENKIRO Phase 3.5 3D 并行线程序化 3D 建模任务 P3.5-3D-W2-S2「程序化东京街区 3D 建模与材质着色器（立面、窗光、屋顶与植被）」，执行模型 Gemini 4 Neon。在 E:\Workteree\SENKIRO\p35-3d-model-city 打开独立窗口，分支 feat/p35-3d-model-city。请用简体中文。先核对路径、分支、HEAD 与干净状态，再 pnpm install --frozen-lockfile。严禁在 E:\SENKIRO 或 E:\SENKIRO\worktrees\integration-phase-3.5 中写入。本线集成目标为 integration/phase-3.5-3d。
先读集成树 E:\SENKIRO\worktrees\integration-phase-3.5-3d 下 docs/dispatch/phase-3.5/3d/w2-s2-model-city.md、README.md、technical-research.md（§2.1–§2.2、§3.4–§3.5、§4）、docs/3d-research/visual-lighting-camera-spec.md 与 docs/dispatch/HANDOFF_PROTOCOL.md。
按 M1/M2/M3 推进，只改 ownedPaths 内文件；着色器与程序化材质严守线性 PBR 工作流、稳定种子与缺图降级，不挪用外部样本 A/B/E 的受限贴图或代码。每完成一里程碑绿灯 commit。
署名：每笔提交正文后空一行，只加 Co-authored-by: gemini-code-assist[bot] <176961590+gemini-code-assist[bot]@users.noreply.github.com>，不加其他执行者的行；每次提交后用 git log -1 --format=%(trailers) 核对。
五小时额度近 95% 时写 PAUSED_QUOTA。完成后提交 docs/dispatch/reports/p35-3d-model-city.md，标注 P3.5-3D-W2-S2，回交 READY_FOR_MERGE、完整 HEAD、命令及退出码与显存/面数估算表。合并和推送由主控 P3.5-3D-Coord 负责。
```
