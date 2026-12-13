# Dispatch Report — P3.5-3D-W1-S4 · 新宿 14 番线站场与大ガード桥构精模

- **Status**: `READY_FOR_MERGE`
- **Branch**: `feat/p35-3d-blender-station` → `integration/phase-3.5-3d`
- **Base Commit**: `a445b72511a1dbaaeec1f38354e28e4265fe6a42`，开工时 S4 与 3D 集成线同 HEAD，工作树干净。
- **Head Commit**: `fac7793bce33d48989d4f316d5618dd82d334748`（M3 交付，报告另提交，报告提交 SHA 见回执）
- **Model Used**: Codex（GPT-6 系列。派单为 GPT-6.3 Astra，模型列表可见 `gpt-6.3-astra`，当前会话未独立显示执行型号后缀）
- **Worktree**: `E:\Workteree\SENKIRO\p35-3d-blender-station`。由 P3.5-3D-Coord 合并、推送。

## 1. Owned Paths Check

YES。与基线的差异按目录归纳如下，模块文件逐件列于下表。

- `packages/rail-3d-assets/blender-src/corridor-hero/` 下的 `parts.py`、`station.py`、`bridge.py`、`generate.py`、`render.py` 和 `proofs/` 中七组对照图。
- `packages/rail-3d-assets/assets/glb/corridor-hero/` 下的 14 件 GLB。
- `packages/rail-3d-assets/src/manifests/corridor-hero.ts`、`packages/rail-3d-assets/tests/corridor-hero-glb.test.ts`。
- `packages/rail-3d-assets/src/index.ts` 仅新增一行具名导出。Biome 要求按模块路径排序，新增行在 E235 导出之前，原行不动。
- `docs/dispatch/reports/p35-3d-blender-station.md`。未修改依赖、锁文件、station-3d、E235 或其他工作树的检出文件。

## 2. Milestones Completed

- [x] M1 `b2336b4253e41e5602a873dc3c5448df704efd66`。8 件站场模块。额度暂停报告 `6adf89dc127f95eeab14ab0a7fb8f85cd7d3d9c5` 后从同一干净点接续。
- [x] M2 `d0a0cc140c131c345c7d3862219e89aef77660eb`。两座桥的独立梁体、大ガード桥墩、门型架、熄灯信号机与示意停车标。
- [x] M3 清单、单测、回读渲染、逐图核看及验收。核图后收薄横梁，消除与纵梁的重合底面，保留吊点基准。

### 模块自检与装配

局部右手系，单位米，+X 沿线，+Y 向上。站台组件 +Z 朝轨道。原点均为 (0,0,0)。表中「地」是站台铺装顶面，「吊」按 W0-S3 §7.2 取顶部吊杆中心，「轨」取轨道中心线的轨顶投影。地、吊槽名前缀 `mat_stn_`，轨槽名前缀 `mat_bridge_`。包围盒、节点名和 LOD 距离见 [corridorHeroAssets](../../../packages/rail-3d-assets/src/manifests/corridor-hero.ts)。

| GLB（省略 .glb） | 三角面 | 字节 | 原点 | 材质槽后缀 |
|---|---:|---:|---|---|
| bench | 1220 | 10480 | 地 | frame, alloy, seat |
| canopy | 1832 | 14688 | 地 | steel, enamel, roof, light_emissive |
| information | 148 | 5212 | 地 | info_canvas, frame, alloy |
| oguard | 5340 | 23320 | 轨 | steel, web, flange, ochre |
| okubo | 4404 | 20924 | 轨 | steel, okubo_web, okubo_flange, ochre |
| pier | 448 | 6520 | 轨 | plinth, concrete, steel |
| platform-door | 632 | 12424 | 地 | frame, alloy, safety, glass |
| portal | 1664 | 11500 | 轨 | steel, zinc, insulator |
| signal | 1404 | 11184 | 轨 | hood, zinc, lens_unlit |
| stair-guard | 1648 | 8144 | 地 | frame, alloy |
| station-sign | 232 | 5728 | 吊 | station_canvas, frame, alloy |
| stop-marker | 92 | 2932 | 轨 | hood, ceramic |
| track-sign | 232 | 5820 | 吊 | track_canvas, frame, alloy |
| wayfinding | 232 | 5672 | 吊 | guide_canvas, frame, alloy |

合计 19,528 三角面、144,548 B。单件最大 23,320 B，按十进制 250,000 B 与全套 1,572,864 B 验收。测试中的单件面数阈值和清单中的切换距离为本单建议值，远处由 W2-S1 退成轮廓或剔除。

- 站台按 W0-S2 航向与站侧装配。新宿 14 南行约 172.6°，站台在东侧，+Z 指回西侧股道。新大久保 2 站台在西侧，旋转朝轨，避免负缩放。楼梯护栏开口朝局部 -X。雨棚沿 X 每 6 m 重复，吊点 Y=3.42 m、Z=±2.3 m。正反面各自一块 [0,1]² UV，按 `*_canvas` 槽注入运行时排版及线路色。
- 通用门单元默认禁用。`door_left`、`door_right` 沿 X 各移 −1、+1 m。新宿 14 番线 `none` 禁止摆放。新大久保 2 虽已安装，缺逐门核测表，仍禁用。两站均不联动开门。
- 大ガード跨度 16 m，两墩中心 X=±7.6 m，支座顶 Y=−1.2 m，墩底 Y=−8 m。CP-06 示意净空 37.2−31.5−1.2=4.5 m，高于 3.8 m。大久保通跨度 12 m，CP-01 示意净空 34.8−30−1=3.8 m，高于 3.7 m。以上为模型几何验算，轨顶未实测。门架居中，信号机、停车标相对轨道中心已横移至 Z=+2.72、−2.50 m。

## 3. Verification Results (Real Runs Only)

工作树根目录 PowerShell，以下命令最终退出码均为 0。Blender 5.3.1 Release，hash `6dba84d904e6`。脚本固定 Draco L8、位置 Q16 和 Y-Up，日常构建无需 Blender。

```powershell
pnpm install --frozen-lockfile
& 'E:\Program Files\Blender Foundation\Blender 5.3\blender.exe' --version
& 'E:\Program Files\Blender Foundation\Blender 5.3\blender.exe' --background --factory-startup --python-exit-code 1 --python packages/rail-3d-assets/blender-src/corridor-hero/generate.py
& 'E:\Program Files\Blender Foundation\Blender 5.3\blender.exe' --background --factory-startup --python-exit-code 1 --python packages/rail-3d-assets/blender-src/corridor-hero/render.py
npm exec --yes --ignore-scripts --package=gltf-validator@2.0.0-dev.3.10 -- node -e "const v=require(require.resolve('gltf-validator',{paths:process.env.PATH.split(';')})),fs=require('fs'),dir='packages/rail-3d-assets/assets/glb/corridor-hero/'; for(const f of fs.readdirSync(dir)){v.validateBytes(new Uint8Array(fs.readFileSync(dir+f))).then(({issues:i})=>{console.log(f,i.numErrors,i.numWarnings,[...new Set(i.messages.map(m=>m.code))]); if(i.numErrors||i.numWarnings)process.exitCode=1})}"
pnpm --filter @senkiro/rail-3d-assets typecheck
pnpm --filter @senkiro/rail-3d-assets test
pnpm check
pnpm build
git diff --cached --check
git log -1 '--format=%(trailers)'
```

- 生成器校验所有 primitive 的 Draco 标记和预算。另用 Blender 后台临时探针实解 14 件，核对法线、双面 UV 方向、门叶收纳、桥底净空和埋深，退出 0。最后重导仅雨棚二进制变化，已重新回读渲染。
- Khronos 14/14 零错误、零警告。信息项 `UNSUPPORTED_EXTENSION`、`UNUSED_OBJECT` 留存，validator 不解码 Draco，几何另由 Blender 复核。
- 包测两文件 26/26，其中本单 17 条。根检查初跑因导出排序退出 1，空行未解决，依 Biome 顺序只增一行后通过。根类型检查与构建均 16/16，含 Turbo 缓存。逐笔检查仅一条 Codex 联署。

### Blender 回读实拍核看

Cycles 1120×630，固定种子 17。逐张核看下列 14 张最终图。首轮站台左侧导视、信号机基座裁切，调整机位后复拍。末轮用 `render.py -- platform canopy` 复核雨棚。Blender 5.3.1 提示 World.use_nodes 未来版本弃用，渲染退出 0。

| 机位 | 灰模 | 材质 |
|---|---|---|
| 新宿 14 | [灰模](../../../packages/rail-3d-assets/blender-src/corridor-hero/proofs/platform-clay.png) 吊杆落在下弦，横纵梁交接处黑块已消除。 | [材质](../../../packages/rail-3d-assets/blender-src/corridor-hero/proofs/platform-color.png) 站名、JY17、14 和北通路可读，灯具与立柱未遮牌，无站台门。 |
| 新大久保 | [灰模](../../../packages/rail-3d-assets/blender-src/corridor-hero/proofs/canopy-clay.png) 蝶形屋面、斜撑、灯壳和柱脚可辨。 | [材质](../../../packages/rail-3d-assets/blender-src/corridor-hero/proofs/canopy-color.png) JY16 牌与灯带分离，斜视文字有透视压缩。 |
| 设施 | [灰模](../../../packages/rail-3d-assets/blender-src/corridor-hero/proofs/fittings-clay.png) 四座扶手、支脚和三面护栏开口清楚。 | [材质](../../../packages/rail-3d-assets/blender-src/corridor-hero/proofs/fittings-color.png) 座面与金属架可区分，信息柱保留空白屏。 |
| 通用门样件 | [灰模](../../../packages/rail-3d-assets/blender-src/corridor-hero/proofs/reserve-clay.png) 左右门叶分离，中缝和收纳口可辨。 | [材质](../../../packages/rail-3d-assets/blender-src/corridor-hero/proofs/reserve-color.png) 玻璃、边框和黄条分层，仅单件展示。 |
| 大ガード | [灰模](../../../packages/rail-3d-assets/blender-src/corridor-hero/proofs/oguard-clay.png) 两端支座接梁，墩底埋入示意地面。 | [材质](../../../packages/rail-3d-assets/blender-src/corridor-hero/proofs/oguard-color.png) 绿色板梁、加劲肋、拼接板、黄黑警戒带可辨。 |
| 大久保通 | [灰模](../../../packages/rail-3d-assets/blender-src/corridor-hero/proofs/okubo-clay.png) 仰视可辨横梁、斜撑和端部，未见横撑伸出梁端。 | [材质](../../../packages/rail-3d-assets/blender-src/corridor-hero/proofs/okubo-color.png) 蓝灰短梁与大ガード区分，底部结构可辨。 |
| 沿线设施 | [灰模](../../../packages/rail-3d-assets/blender-src/corridor-hero/proofs/portal-clay.png) 门架、绝缘子、信号罩和停车标底座完整入画。 | [材质](../../../packages/rail-3d-assets/blender-src/corridor-hero/proofs/portal-color.png) 熄灯镜片与遮檐可辨，菱形标不含虚构实测位置。 |

只有预览使用临时站台、路面、样字和色条。GLB 不含字形与贴图。尚未在实际 WebGL 场景验证 30 m 可读性、动态光照、合批性能和 K0–K5 巡游，由后续装配与 QA 验收。

## 4. Contract Requests

无。

## 5. Open-Source & Honesty Self-Check

- [x] 原创参数化几何，未复制 E/C 素材或运营商导视，未入库字体文件、API 密钥或受限原始数据。
- [x] 模块尺度与布置为示意，未虚构实测停车位、轨顶、门表、实时信号、票价或班次。
- [x] 未写入真实乘车记录。无车门同步、售票或有效票证功能。
