# 派单书 · P3.5-3D-V2-W1-S2（CC0 PBR 写实材质库 + `postprocessing` / `N8AO` / 选择性 `HDR Bloom` / 物理天空与 HDRI）

- **单号**：`P3.5-3D-V2-W1-S2`
- **所属波次**：SENKIRO 3D v2 · Wave 1（真东京 3D 引擎核心三路并行 · 路 ②）
- **指定执行模型**：**Gemini 4 Neon**
- **署名行（唯一允许，正文后空一行）**：
  `Co-authored-by: gemini-code-assist[bot] <176961590+gemini-code-assist[bot]@users.noreply.github.com>`
- **Base Branch**：`integration/phase-3.5-3d`（已含 `V2-W0-S1` CC0 PBR/HDRI 实测台账与 `V2-W0-S2` 双线合流）
- **Target Branch / Worktree**：`feat/p35-3dv2-pbr-postfx` · `E:\Workteree\SENKIRO\p35-3dv2-pbr-postfx`
- **交接报告**：`docs/dispatch/reports/p35-3dv2-pbr-postfx.md`

---

## 1. 目标与核心铁律

落实 3D v2 视觉铁律 #2（**写实光影四件套强制实装**）与 §1.5（**多规格 ATOS LED 点阵 Shader**），彻底告别 v1 的“灰模塑料感”，同时保证兼容档与低端核显零崩溃平滑退化：

1. **CC0 PBR 真实材质管线与离线压制工具（消费 `v2-pbr-hdri-manifest.json`）**：
   - 在 `packages/rail-3d-assets/src/materials-v2/` 实现标准 CC0 PBR 材质目录与运行时懒加载器，直接对接 `docs/3d-research/v2-pbr-hdri-manifest.json` 的 8 套 Poly Haven CC0 材质（沥青、人行道混凝土、碎石道砟 proxy、做旧站台/桥面板混凝土、风化桥墩混凝土、锈蚀钢桁架、防滑盲道 proxy、花岗岩地砖）与 4 时段 HDRI（正午 / 落日 / 蓝调 / 夜空）。
   - **本机 `toktx` 未安装时的双轨适配（主控已实查本机无 `toktx`）**：
     - 提供可复用的离线压制脚本 `packages/rail-3d-assets/scripts/build-v2-pbr-ktx2.mjs`（自动检测 `toktx` PATH；存在时按 `W0-S1` 推荐口径生成 KTX2 Basis ETC1S/UASTC；缺失时明确提示安装命令并安全退出，绝不伪造 KTX2）；
     - 运行时加载器支持 **KTX2（优先） → 压缩 WebP/PNG → 升级版程序化微纹理 PBR（离线/断网/测试零失败回退）** 三级退化链，并严守 `SRGBColorSpace`（albedo）与 `NoColorSpace`（normal / roughness / metalness / ao）分离；
     - 针对 `W0-S1` 标注的 `anti_slip_concrete`（日本 JIS 黄色盲道近似）与 `gravel_stones`（道砟近似），提供高质量程序化法线/颜色增强选项（如 JIS 黄色线状/点状盲道砖程序材质），绝不入库第三方大体积原始二进制贴图。
2. **专用多规格 ATOS LED 点阵着色器模块（落实 README §1.5）**：
   - 在 `packages/rail-3d-assets/src/materials-v2/atos-led-shader.ts` 实现可供 `W2-S1/S2/S3` 与 `W3-S1` 直接调用的 **LED Dot-Matrix Fragment Shader** + 4 档硬件规格配置表（`16dot-3color`、`16dot-fullcolor`、`24dot-fullcolor`、`fpd-stretch-lcd`）：
     - 精确参数化筐体与有效发光区黑边留白比例（文字绝不顶满灯箱边缘）；
     - 逐点渲染离散圆形/圆角方形 LED 灯珠 + 灯珠间黑色物理网格间隙 + 未点亮区域的暗黑灯珠底纹（`off-LED grid`）；
     - 预留 HDR 自发光输出增益（供选择性 HDR Bloom 触发柔和光晕）及真实色温亮度差（红字延误略暗于翠绿/琥珀 LED）；
     - 配套离屏 Canvas 点阵帧缓冲接口，支持日/英双语定时切换、进站闪烁与停站/发车状态驱动（严守诚实边界：默认演示排班模式标明 `mode: 'demo_schedule'`）。
3. **电影级后处理管线与物理大气天空 / 4 时段 HDRI 反射**：
   - 在 `packages/rail-3d-scene` 接入 `postprocessing` 与 `n8ao`（仅限 `packages/rail-3d-scene/package.json`，绝不泄漏进 `apps/web` 首包），在 `packages/rail-3d-scene/src/postfx/` 实现：
     - **`V2PostFxPipeline`**：封装 `EffectComposer`（`HalfFloatType` 自适应检测，缺失 `EXT_color_buffer_float` 自动退 LDR）+ **`N8AO`**（高/中档开启接触阴影，`halfRes` 按画质档切换，兼容档自动关闭）+ **选择性 `HDR Bloom`**（`luminanceThreshold > 1.0`，仅触发车灯、ATOS 点阵、站牌、夜窗与足迹发光带，绝不把白昼建筑糊白）+ **AgX ToneMapping + SMAA**；
     - **`PhysicalSkyAndHdriRig`**：基于连续太阳高度角/方位角驱动的物理大气瑞利/米氏散射天空（`Sky` + 柔和体积感云层平面/天穹）+ 4 时段真拍 HDRI（2k `.hdr` 经 `PMREMGenerator` 预滤波）平滑插值，驱动金属车漆（E235 不锈钢/绿带）与玻璃的高真实度反射；保留 `[0.88, 1.38]` 入棚曝光钳位；
     - 完整接入 `GpuResourceRegistry`，保证 10× 创建/销毁后渲染目标、材质、纹理全部归零。

### 严格隔离边界（与 `W1-S1` / `W1-S3` 并行零冲突）
- **严禁修改** `packages/rail-3d-scene/src/engine.ts`、`packages/rail-3d-scene/src/index.ts`、`packages/rail-3d-scene/src/plateau/**`、`packages/rail-3d-scene/src/terrain/**`、`packages/rail-3d-scene/src/camera/**`、`packages/rail-3d-scene/src/sim/**`、`packages/rail-3d-assets/src/index.ts`、`packages/rail-3d-assets/src/{rail,station,city,shaders}/**`、`apps/web/**`；
- **严禁**提交 Poly Haven 原始大体积纹理/HDRI 二进制进 Git 仓库（运行时懒加载或按脚本生成至 ignored 目录，测试全用内存合成夹具）；
- **严禁**改动 `E:\SENKIRO` 或 7 棵未合入的 Astra 先行树；不合并、不推送。

---

## 2. `ownedPaths`（独占写区）

- `packages/rail-3d-assets/src/materials-v2/**`（新建：CC0 PBR 目录/三级退化加载器、JIS 黄色盲道/道砟增强程序材质、多规格 ATOS LED 点阵 Shader 与帧缓冲驱动）
- `packages/rail-3d-assets/scripts/build-v2-pbr-ktx2.mjs`（新建：`toktx` 检测与 KTX2 压制脚本）
- `packages/rail-3d-assets/tests/v2-w1-s2-*.test.ts`（新建：材质退化链、颜色空间分离、4 档 ATOS 黑边与点阵着色器 GLSL 静态校验、双语轮播状态单测）
- `packages/rail-3d-assets/package.json`（仅允许新增 `./materials-v2` subpath export）
- `packages/rail-3d-scene/src/postfx/**`（新建：`V2PostFxPipeline`、`N8AO` / `Bloom` 分档策略、`PhysicalSkyAndHdriRig` 与 `PMREM` 混合器）
- `packages/rail-3d-scene/tests/v2-w1-s2-*.test.ts`（新建：high/default/compat 三档退化、无 float buffer 降级 LDR、HDR Bloom 阈值守卫、连续太阳角天空/HDRI 插值与 10× 回收归零单测）
- `packages/rail-3d-scene/package.json`（仅允许新增 `postprocessing`、`n8ao` 依赖与 `./postfx` subpath export）
- `pnpm-lock.yaml`（由 `pnpm install` 同步锁定；若与 `W1-S1` 合并冲突由主控统一重锁）
- `docs/dispatch/reports/p35-3dv2-pbr-postfx.md`（标准交接报告）

---

## 3. 原子里程碑（M1 / M2 / M3）

- **M1 · CC0 PBR 目录、三级退化加载器与 `toktx` 离线脚本**：
  - 消费 `v2-pbr-hdri-manifest.json`，建立 8 套材质 + 4 时段 HDRI 类型注册表与三级退化加载器、JIS 盲道程序增强、以及 `build-v2-pbr-ktx2.mjs`（实跑无 `toktx` 时的清晰提示与安全退出）。
- **M2 · 多规格 ATOS LED 点阵 Shader 与 4 档硬件边框规格**：
  - 实现 `16dot-3color` / `16dot-fullcolor` / `24dot-fullcolor` / `fpd-stretch-lcd` 硬件黑边留白与点阵二极管 + `off-LED grid` Shader、离屏 Canvas 双语轮播/进站闪烁驱动及 GLSL 编译语法单测。
- **M3 · `postprocessing` / `N8AO` / 选择性 `HDR Bloom` + 物理大气天空 / HDRI 管线与验证**：
  - 接入 `postprocessing` + `n8ao`，实现三档画质自适应与 10× `dispose()` 归零；
  - 跑通 `pnpm check`、`pnpm --filter @senkiro/rail-3d-assets test`、`pnpm --filter @senkiro/rail-3d-scene test`、`pnpm build`；提交报告 `docs/dispatch/reports/p35-3dv2-pbr-postfx.md` 并回交 `READY_FOR_MERGE`。
