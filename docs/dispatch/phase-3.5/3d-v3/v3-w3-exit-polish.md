# 派单书 · P3.5-3D-V3-W3（实机亲审问题清零 + LED 1:1 实拍复刻 + 正午/蓝调真光影升级 + 站内 3D 原生双向联动 + 多城实证与 Exit Gate 终签）

- **单号**：`P3.5-3D-V3-W3`（SENKIRO 3D V3 最终收官与发布门禁单）
- **所属波次**：`P3.5-R3 · V3-W3`
- **指定执行模型**：**Claude Opus 5.6 (`XHigh`)**
- **署名行（按实际执行模型唯一署名，正文后空一行）**：
  `Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>`
- **Base Branch**：`integration/phase-3.5-3d`
- **Target Branch / Worktree**：`feat/p35-3dv3-exit` · `E:\Workteree\SENKIRO\p35-3dv3-exit`
- **交接报告**：`docs/dispatch/reports/p35-3dv3-exit.md`

---

## 1. 背景：Morii 2026-12-23 本机 Chrome 亲审通过方向，定下 6 项收官精修清单

Morii 在本机 Chrome 实机体验 `V3-W2-S1 R1`（1:1 新宿↔原宿↔涩谷）后给予明确正向肯定（“做得很好！差不多就是这种感觉了！”），同时精准指出 6 处必须在发版前收口的实机缺陷与体验升级，并结合此前 `@taro_wagi` 的站台光影对标，一并在本收官单一次性打穿：

### 清单 A · 4 项 Morii 实机直指的 Bug 与 LED 1:1 实拍复刻（P0 必清）
1. **代々木站建筑被硬截断 + 轨道旁白色漂浮条带 Bug（图 1）**：
   - 根因：`corridor-envelope` 按矩形走廊直接硬裁建筑三角形，把代々木站旁多栋楼宇拦腰竖劈并留下右侧白色漂浮带；
   - 修复：改为**按整栋建筑足迹（`aBldg`）剔除/避让**——凡底层轮廓侵入开放式铁道净空包络的非跨轨楼宇整栋剔除（不产生被竖劈的半截空壳墙！），同时排查并清除代々木站右侧路堤上的白色漂浮几何条带，并补单测覆盖代々木站建筑完整度。
2. **JR 东日本山手线发车案内板（`発車標`）1:1 实拍复刻 + 三段式复合吊挂结构（图 2）**：
   - **开工前必须先核对真实 JR 东日本山手线（新宿 14 番线 / 代々木 / 原宿 / 渋谷）ATOS 発車標高清实拍图**！
   - 彻底推翻当前“3 行假 `各駅停車` 黑盒”：
     - **顶栏固定金属筐体面板**：真实 JR 东日本深灰顶栏，清晰印有方面（如 `渋谷・品川方面 / for Shibuya & Shinagawa`）、山手绿竖条 **`[JY] 山手線（内回り） / Yamanote Line`** 与右侧大号白色**番线号**（新宿 `14`、代々木 `1`、原宿 `1`、渋谷 `2` 等按实际站台配置，未核实处标 `—`）；
     - **下方 2 行标准 ATOS 24 点阵 LED 发光区**：**绝对禁止写 `各駅停車`**（山手线实车无优等种别，从不显示 `各駅停車`）！严格按实车 2 行排版：第 1/2 行展示 **绿字 `山手線`**（或橙字演示发车时刻）+ **绿/橙字 `渋谷・品川方面`** + **绿字 `11両` / `4ドア`**，周期性轮播英文 **`Yamanote Line / for Shibuya & Shinagawa`**；列车接近/进站/停靠时按实车在相应行清晰切换红/橙字 **`電車がまいります`** / **`停車致します。`**，下方可选配克制的警示横条，点阵像素配柔和 HDR Bloom。
3. **山手线 E235-000 前面 & 侧面方向幕 1:1 实拍复刻 + 运行时区段动态轮播（图 3 & 图 4）**：
   - **开工前必须核对真实 JR 东日本 E235-000 前面与侧面全彩 LED 行先表示器实拍图**！
   - **前面方向幕（`sign_dest_front`）**：彻底去掉现在塞在 `山手線` 左边的虚假 `[JY] [内回り]` 并排小方框！改为运行时动态高清 Canvas 驱动实车 1:1 排版（**3 秒自动轮播**）：
     - 帧 A：居中大号纯白黑体 **`山手線`** + 下排 **`YAMANOTE LINE`** + 上下柔和山手绿渐变条；
     - 帧 B：按列车当前实际所在区段动态显示 **`渋谷・品川`**（右侧竖排小字 **`方面`**，过涩谷后切 `品川・東京 方面`）；
     - 帧 C：英文 **`for Shibuya & Shinagawa`**；
     - **尾车（1 号车后端）**发车提速后切换为 E235-000 标志性的**月替季节花像素插画**（原创像素风）；左上角小窗保持白色点阵列车番号 `1021G`，左下角保持 `01`；
   - **侧面方向幕（`sign_dest_side_L/R`）**：彻底去掉挤成一行的 `[JY] 山手線 Yamanote Line`！改为运行时动态 Canvas 1:1 复刻实车 E235-000 侧面全彩 LED 双区高密度排版（3 秒轮播）：**左/上柔和山手绿 `山手線` + 右侧大号白字 `渋谷・品川`（竖排 `方面`）** ↔ **`次は 原宿`（`Next Harajuku`，随下一站实时切换！）** ↔ 英文 **`Yamanote Line / for Shibuya & Shinagawa`**。
4. **修复进入新宿站内 3D 视图异常 + 删除红框测试按钮 + 站内 3D ↔ 实景 3D 站台原生双向联动（图 7）**：
   - **彻底删除图 7 红框内的 V1 遗留测试桥接条**（`apps/web/src/features/rail-3d/` 下的 `Shinjuku14BridgeCard` / `track14Note: '已保留 14 番线上下文，不与 13 番线混淆。'` 等旧调试横幅与 3 个测试按钮）；
   - **修复从 3D 东京进入新宿站内 3D 时被锁死在 `1F` 导致“模型残缺+地面小方块漂浮”的 bug**：进入 `<StationExplorer />` 默认展示 **`全部楼层`**（完整立体结构一目了然），同时仍优雅高亮目标站台上下文；
   - **升级为原生双向联动**：在 `<StationExplorer />` 选中任意拥有 3D 实景的站台/线路（如新宿 `JR 13·14 号站台（山手线）`）时，在站台详情卡原生呈现 **`进入该站台 3D 实景`** 按钮，一键平滑跳回真实 3D 世界的对应站台与列车前；反过来在 3D 世界站台处也能一键进入对应车站完整的 `<StationExplorer />`！

### 清单 B · 正午脱灰模、蓝调重校与站台光影质感封神精修（图 5 & 图 6 + `@taro_wagi` 对标）
5. **正午去灰模（12:00）+ 蓝调时刻（17:27）物理天光重校 + 远景地平线裙边**：
   - **正午（12:00）彻底告别灰模感**：
     - 物理天空升级为**澄澈东京晴空蓝天**（天顶湛蓝 `#286ad0` → 地平线清透浅蓝），告别平淡灰雾；大幅强化**暖白直射太阳光 vs 冷蓝天光阴影**的物理冷暖对比；
     - 提升建筑日间材质对比度与纹理清晰度（各向异性过滤拉满、高分辨率窗框/幕墙立面微反差、拉高新宿玻璃幕墙大厦的**日间蓝天/云彩镜面反射与金属框架质感**，并修复图 5 右侧茧塔顶部的浅色三角面投影违和感）；
     - 53 块核心瓦片外圈增加极轻量的**远景东京低模地平线基底 + 物理空中透视渐隐**，彻底消除城市像方豆腐块悬在空海上的硬切边！
   - **蓝调时刻（17:27 Blue Hour）重新校准**：
     - 消除地平线浑浊土褐色雾带与发褐的建筑环境光；改为真实东京蓝调：**深钴蓝/靛蓝天顶 + 地平线极克制的一抹玫红/琥珀余晖 + 冷靛蓝建筑暗面环境光**，与已大面积点亮的 2700K–3500K 暖金室内窗光和街道暖灯形成鲜明冷暖对比！
6. **站台半光花岗岩 SSR 顶灯倒影 + 彩色地面乘车贴花 + 站台彩色反弹光 + 涂装 `clearcoat` 与高档轻量运动模糊**：
   - 站台铺装砖启用半光粗糙度起伏（`0.22–0.42`）让 SSR 拉出顶灯长条倒影，与哑光黄盲道形成强烈反差，并在站台边缘贴合原创无商标彩色地面乘车位置贴花（`11両 / 4ドア`、`優先席`）；
   - 在站台与楼梯井区域为 GI/实时 `CubeCamera` 注入顶灯与墙面间接反弹光，并确保 `world-3d-renderer` 完整支持金属漆 `clearcoat`（供 Phase 4 涂装车系继承）与高画质档可开关的轻量高速列车运动模糊；
   - 收编 `W2-S1` 报告 §4.4 提到的运行时补丁（若有）并保持 `world-3d-runtime` 100% 城市无关。

### 清单 C · 扩编验证、多城实证与全仓 Exit Gate 终签
7. **东京都心 7 区仓外扩编验证 + 多城配置实证 + 全仓 Exit Gate**：
   - 按 [3d-tiering-standard.md](../../../architecture/3d-tiering-standard.md) 与「大瓦片禁入 Git」红线，实跑验证 `@senkiro/city-3d-compiler` 编译 **大阪（`osaka-umeda-loop` Zone VI `6674`）** 与 **札幌（`sapporo-chuo` Zone XII `6680`）** 多城通用链路（测试干跑/仓外验证，绝不向 Git 提交 GB 级瓦片），并在 `world-3d-runtime` 确认仓外/R2 外部 `packBaseUrl` 挂载机制畅通；
   - 设置 `$env:TURBO_CACHE_DIR = 'E:\Workteree\SENKIRO\p35-3dv3-exit\.turbo\p35-3dv3-exit-cache'`，跑通 `pnpm install --frozen-lockfile --ignore-scripts`、`pnpm --filter @senkiro/web fonts:check`、`pnpm check`、相关全部包单测、`pnpm build`（严守入口 `< 200 KiB gzip`）、Playwright `bundle.spec.ts` + V3 垂直切片与站内 3D 双向联动 E2E（顺手修复 Firefox `p35v2-symbols-wire.spec.ts:92` 接受 HTTP 200/304 若在写区内）；
   - 在 `vite preview` 真 WebGL2 环境下重拍 **6 视角 × 4 时段（正午/落日/蓝调/夜景）+ 代々木站全景 + ATOS 特写 + E235 前/侧方向幕特写 + 新宿站内 3D 完整全部楼层联动图** 至仓外 `E:\Workteree\SENKIRO-evidence\2026-12-23\p35-3dv3-exit\` 并逐张目视核看；
   - 交付 `docs/dispatch/reports/p35-3dv3-exit.md` 并回交 `READY_FOR_MERGE`！

---

## 2. `ownedPaths`（独占写区）

- `packages/world-3d-renderer/**`
- `packages/world-3d-runtime/**`
- `packages/world-3d-motion/**`（仅若站台/运动模糊接口微调需要）
- `packages/city-3d-compiler/src/**` & `packages/city-3d-compiler/tests/**`（仅若修代々木建筑截断/浮带需要；勿改动提交的大瓦片包除非必要局部重编）
- `packages/rail-3d-assets/src/manifests/v3-fleet-station.ts`（仅若需公开清单导出，严禁破坏既有 GLB 路径与节点契约）
- `apps/web/src/modules/rail-3d/**`
- `apps/web/src/features/rail-3d/**`（清理 V1 遗留红框调试横幅）
- `apps/web/src/features/station-3d/**` & `apps/web/src/modules/station-3d/**` & `apps/web/src/app/**`（修复新宿 3D 默认全部楼层 + 站内 3D 点击站台直跳 3D 实景的原生双向联动）
- `apps/web/src/assets/fonts/**`（仅由 `fonts:subset` 自动生成，且 `fonts:check` 必须 0 缺字）
- `apps/web/tests/**`
- `docs/dispatch/reports/p35-3dv3-exit.md`

> 严禁修改 `pnpm-lock.yaml`（零新增外部 npm 依赖）、`E:\SENKIRO`、`integration-phase-3.5`、`integration-phase-4`；不合并、不推送。

---

## 3. 原子里程碑（M1 / M2 / M3）

- **M1 · 4 项 P0 缺陷与 1:1 真实 LED 清零**：代々木建筑整栋剔除+浮带修复、JR 东日本山手线 ATOS 顶栏+2 行实车排版、E235 前/侧动态区段轮播方向幕与尾车季节花、新宿站内 3D 删除红框调试条+默认全部楼层+点击站台直跳 3D 实景双向联动。
- **M2 · 正午去灰模、蓝调重校与站台光影质感封神**：晴空物理天光/高对比玻璃幕墙/远景地平线裙边、蓝调冷靛蓝 vs 暖金窗光重校、站台半光花岗岩 SSR 顶灯倒影 + 彩色地面乘车贴花 + 站台彩色反弹光 + 涂装 `clearcoat` 与高档轻量运动模糊。
- **M3 · 多城实证、全套真机 4 时段+特写审片与 Exit Gate 全绿交接**：产出仓外审片证据、跑通全套校验与 E2E、提交 `docs/dispatch/reports/p35-3dv3-exit.md` 并回交 `READY_FOR_MERGE`。
