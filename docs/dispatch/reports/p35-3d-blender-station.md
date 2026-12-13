# Dispatch Report — P3.5-3D-W1-S4 · 站场与桥构精模

- **Status**: `PAUSED_QUOTA`（2026-12-13，Codex 300 分钟窗口已用 93%，按 95% 附近停机规程）
- **Branch**: `feat/p35-3d-blender-station` → `integration/phase-3.5-3d`
- **Base Commit**: `a445b72511a1dbaaeec1f38354e28e4265fe6a42`，开工时两树同 HEAD，S4 已挂出且干净。
- **Head Commit**: `b2336b4253e41e5602a873dc3c5448df704efd66`（M1 绿灯，交接报告另提交）
- **Model Used**: Codex（会话可确认 GPT-6 系列，派单标识 GPT-6.3 Astra，当前接口未独立显示执行型号后缀）

## 1. Owned Paths Check

YES。M1 相对基线新增以下文件，另有本报告。未修改 station-3d、e235、根依赖或集成树。

- `packages/rail-3d-assets/blender-src/corridor-hero/{generate,parts,station}.py`
- `packages/rail-3d-assets/assets/glb/corridor-hero/` 下表所列 8 件 GLB。

## 2. Milestones Completed

- [x] M1 站场模块。局部右手米制 +X 沿平台、+Y 向上、+Z 朝轨道。原点均为 (0,0,0)。表中「地」为铺装顶面中心，「吊」按 W0-S3 §7.2 取吊杆顶中心，安装到站台上方 3.42 m 的下弦，横向 Z = ±2.3 m。雨棚纵向步长 6 m。所有槽名共用前缀 `mat_stn_`。
- [ ] M2 大ガード与大久保通桥构、门型架、信号机和停车位置标。
- [ ] M3 清单、导出、自动化校验、渲染逐图核看和根验收。

| GLB（省略 .glb） | 三角面 | 字节 | 原点 | 材质槽后缀 |
|---|---:|---:|---|---|
| canopy | 1832 | 14684 | 地 | steel, enamel, roof, light_emissive |
| station-sign | 232 | 5728 | 吊 | station_canvas, frame, alloy |
| track-sign | 232 | 5820 | 吊 | track_canvas, frame, alloy |
| wayfinding | 232 | 5672 | 吊 | guide_canvas, frame, alloy |
| bench | 1220 | 10480 | 地 | frame, alloy, seat |
| information | 148 | 5212 | 地 | info_canvas, frame, alloy |
| stair-guard | 1648 | 8144 | 地 | frame, alloy |
| platform-door | 632 | 12424 | 地 | frame, alloy, safety, glass |

合计 68,164 B。站名、番线、线路色留给运行时 Canvas。楼梯护栏朝 -X 开口。左右门叶独立，沿 X 分别移动 -1 / +1 m，仅为通用预留，无车站实例。

## 3. Verification Results (Real Runs Only)

在 `E:\Workteree\SENKIRO\p35-3d-blender-station` 根执行，以下命令均退出 0。

```powershell
pnpm install --frozen-lockfile
& 'E:\Program Files\Blender Foundation\Blender 5.3\blender.exe' --version
& 'E:\Program Files\Blender Foundation\Blender 5.3\blender.exe' --background --factory-startup --python-exit-code 1 --python packages/rail-3d-assets/blender-src/corridor-hero/generate.py
pnpm --filter @senkiro/rail-3d-assets test
git diff --cached --check
git log -1 '--format=%(trailers)'
```

Blender 5.3.1（6dba84d904e6）。生成器逐 primitive 检查 Draco，L8/Q16，统计面数、包围盒、节点、槽和预算。另用 Blender 后台 `--python-expr` 临时探针逐件导入解码，8/8 成功，检查双面 UV 方向、法线、门叶位移与收纳空间，退出 0。包测为既有 E235 9/9，尚未覆盖 S4。M1 提交仅一条 Codex 联署。

未执行 Khronos gltf-validator、灰模与材质实拍、根 pnpm check 和 pnpm build。尚无视觉验收结论。

## 4. Contract Requests

无。

## 5. Open-Source & Honesty Self-Check

- [x] 原创参数几何，未搬运外部样本、运营商图像、密钥或原始数据。
- [x] 尺寸为示意。无实测停车标、门表或轨顶声明，不生成班次与票价。

## 6. Resume Instructions

1. 在上述 S4 树复核分支、干净状态和本报告前的 M1 SHA。读取 3D 集成树派单及 W0-S2/S3 约束，直接从 M2 继续。在同目录增加桥构构建函数并接入 generate.py。用 `mat_bridge_*`、轨顶 Y=0、墩底 -8 m，按 CP-06 和 CP-01 分别复核示意净空。每阶段包测绿灯后独立提交并核对唯一 Codex trailer。
2. M3 用生成日志填写清单，显式禁止新宿 14 番线摆门（none），新大久保 2 番线缺独立门表，禁同步。新宿航向 172.6°，站台位于南行列车左侧。只追加 index.ts 导出。补齐单测、压缩 GLB 回读渲染、逐图检查、Khronos 校验及派单三项验收。
3. 更新本报告，注明完整交付 SHA、命令与退出码。达到 READY_FOR_MERGE 后交 P3.5-3D-Coord 合并和推送。
