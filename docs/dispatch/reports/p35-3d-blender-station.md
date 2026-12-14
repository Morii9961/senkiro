# Dispatch Report — P3.5-3D-W1-S4 R1 · 新宿 14 番线、新大久保 2 番线与大ガード

- **Status**: `READY_FOR_MERGE`（R1 技术自检完成，Morii 视觉复核待定）
- **Branch**: `feat/p35-3d-blender-station` → `integration/phase-3.5-3d`
- **Base Commit**: `a418b66e092c58cbc27956cfdb447cdb644398ab`。开工核对独立树、分支和干净状态，原 HEAD 为 `01bbb2376c94e688022b8db479060e06110b770f`，合入集成线时快进，无新 merge commit。
- **Head Commit**: `06aa59feb487809543902d4a778b8a579925c505`（R1 资产、脚本、预览、清单及测试。报告单独提交，最终 HEAD 见回执）
- **Model Used**: Codex（GPT-6 系列。派单为 GPT-6.3 Astra，模型列表可见 `gpt-6.3-astra`，当前会话未独立显示执行型号后缀）
- **Worktree**: `E:\Workteree\SENKIRO\p35-3d-blender-station`。由 P3.5-3D-Coord 合并、推送。

## 1. Owned Paths Check

YES。相对快进基线，仅改动 `packages/rail-3d-assets/` 下的 [生成与回读脚本](../../../packages/rail-3d-assets/blender-src/corridor-hero/)、同目录 `proofs/`、[18 件 GLB](../../../packages/rail-3d-assets/assets/glb/corridor-hero/)、[清单](../../../packages/rail-3d-assets/src/manifests/corridor-hero.ts)、[测试](../../../packages/rail-3d-assets/tests/corridor-hero-glb.test.ts) 和本报告。沿用首轮导出行及全部 14 个键，新增 `stationSignJy16`、`trackSignJy16`、`column`、`columnJy16`。未改其他资产目录、station-3d、依赖清单、锁文件或其他检出树。

## 2. Milestones Completed

- [x] R1 站场。重做两站黑框灯箱、ATOS 双面点阵屏和侧挂钟、深底导视、雨棚及柱面挂件、玻璃框构内图与家具。
- [x] R1 桥构。两座梁体均增加拼接板、铆钉排、锈痕和分材质涂装，细化支座、接触网、熄灯信号机和停车标。
- [x] R1 交付。重新生成、解码、渲染与逐图自检，测试覆盖嵌入 PNG、双面 UV 通道、挂点、两站组合、禁门和体积上限。

### 模块自检与装配

局部右手系，米制，+X 沿线，+Y 向上，站台 +Z 朝轨道。全部锚点为 (0,0,0)，无非均匀缩放。台与柱均取站台面 Y=0，柱挂件投影到柱心，几何范围 Y=0.871–2.3485 m。吊件顶安装面 Y=0，装配到站台上方 3.42 m。轨取轨顶 Y=0。表内列出实际 GLB 材质槽后缀，轨加 `mat_bridge_`，其余加 `mat_stn_`。

| GLB | 三角面 | 字节 | 原点 | 材质槽（按文件顺序） |
| --- | ---: | ---: | --- | --- |
| bench | 9720 | 107072 | 台 | alloy, frame, seat |
| canopy | 17156 | 202108 | 台 | steel, enamel, zinc, conduit, roof, light_emissive, cctv |
| column-jy16 | 1504 | 108320 | 柱 | car_canvas, alloy, stop_yellow, frame, stop_red, stop_canvas, vertical_canvas |
| column | 1504 | 99192 | 柱 | car_canvas, alloy, stop_yellow, frame, stop_red, stop_canvas, vertical_canvas |
| information | 1088 | 179692 | 台 | info_canvas, frame, alloy, glazing |
| oguard | 33838 | 206492 | 轨 | rivet, steel, web, flange, oxide, galvanised, ochre |
| okubo | 28198 | 180400 | 轨 | rivet, steel, okubo_web, okubo_flange, oxide, galvanised, ochre |
| pier | 2832 | 47060 | 轨 | plinth, concrete, steel, bearing |
| platform-door | 632 | 12424 | 台 | frame, alloy, safety, glass |
| portal | 6504 | 38864 | 轨 | steel, zinc, insulator |
| signal | 4396 | 33028 | 轨 | hood, zinc, lens_unlit, rubber |
| stair-guard | 6400 | 74256 | 台 | alloy, frame, glazing |
| station-sign-jy16 | 1956 | 251820 | 吊 | station_reverse_canvas, station_canvas, frame, reveal, alloy |
| station-sign | 1956 | 199876 | 吊 | station_reverse_canvas, station_canvas, frame, reveal, alloy |
| stop-marker | 348 | 5520 | 轨 | hood, ceramic, zinc |
| track-sign-jy16 | 2492 | 243672 | 吊 | clock_canvas, led_canvas, track_canvas, frame, reveal, alloy, acrylic |
| track-sign | 2492 | 238176 | 吊 | clock_canvas, led_canvas, track_canvas, frame, reveal, alloy, acrylic |
| wayfinding | 1956 | 124164 | 吊 | guide_canvas, frame, reveal, alloy |

合计 **124,972 三角面、2,352,136 B（2.243 MiB）**，上限 2,621,440 B。两站站名牌、发车标、雨棚及两座梁体各限 400,000 B，实测最大 `station-sign-jy16` 为 251,820 B。其余限 250,000 B，最大 `information` 为 179,692 B。三角面为逐件各一份相加，运行时实例数与显存未测。

- 雨棚沿 X 每 6 m 重复，吊轨 Z=±2.3 m。灯箱 +Z 面按清单从左至右排邻站，反面交换邻站，文字正读。新大久保使用三个 JY16 变体。两站站侧不同，装配时旋转朝轨，避免负缩放。所有牌面使用独立满幅 UV，`*_canvas` 可替换，发光面同步更新颜色与自发光贴图。
- 柱挂件与柱同原点，只在需要的位置实例化。4 号车为样张，按核实位置替换。楼梯开口朝局部 −X。钟面指针静态约 10:10，点阵仅示意方向及“停車致します。”，无列车时刻。构内图标注示意，导视方向不作现场导航依据。
- 通用门单元默认禁用。`door_left`、`door_right` 沿 X 各移 −1、+1 m。新宿 14 番线 `none` 禁止摆放。新大久保 2 虽已安装，缺逐门核测表，仍禁用。两站均不联动开门。
- 大ガード跨度 16 m，两墩中心 X=±7.6 m，支座顶 Y=−1.2 m，墩底 Y=−8 m。CP-06 示意净空 37.2−31.5−1.2=4.5 m，高于 3.8 m。大久保通跨度 12 m，CP-01 示意净空 34.8−30−1=3.8 m，高于 3.7 m。以上为模型几何验算，轨顶未实测。门架居中，信号机、停车标相对轨道中心已横移至 Z=+2.72、−2.50 m。

## 3. Verification Results (Real Runs Only)

| 命令 | 退出码 | 观察 |
| --- | ---: | --- |
| `git merge integration/phase-3.5-3d` | 0 | 快进到上述基线 |
| `pnpm install --frozen-lockfile --ignore-scripts` | 0 | 安装期有 pipeline CLI 构建前的链接提示 |
| `blender.exe --version` | 0 | Blender 5.3.1，6dba84d904e6 |
| 下列 Pillow 安装与 `generate.py` | 各 0 | 临时工具目录，18 件 Draco L8 / 位置 Q16 |
| 下列 `render.py` 及追加 `-- island` | 各 0 | 导回 GLB，Cycles 同机位灰模与材质共 36 张，1440 × 810 |
| 下列 Khronos gltf-validator | 0 | 18/18，0 错误、0 警告 |
| `pnpm exec biome check --write packages/rail-3d-assets/src/manifests/corridor-hero.ts packages/rail-3d-assets/tests/corridor-hero-glb.test.ts` | 0 | 仅两份 TS，修正初检缺少花括号后通过 |
| `pnpm check` | 0 | Biome 808 文件，typecheck 19/19 |
| `pnpm --filter @senkiro/rail-3d-assets test` | 0 | 3 个测试文件，45/45 |
| `pnpm build` | 0 | 19/19，17 项命中 Turbo 缓存 |

从独立树根目录运行。使用 Windows 本机 Meiryo、Malgun Gothic、Arial 字体，仅栅格化文字。Pillow 安装一次，未写入仓库依赖。

```powershell
& 'E:\Program Files\Blender Foundation\Blender 5.3\5.3\python\bin\python.exe' -m pip install --only-binary=:all: --no-deps --target "$env:TEMP\senkiro-s4-r1-pillow" Pillow==11.3.0
& 'E:\Program Files\Blender Foundation\Blender 5.3\blender.exe' --background --factory-startup --python-exit-code 1 --python packages/rail-3d-assets/blender-src/corridor-hero/generate.py
& 'E:\Program Files\Blender Foundation\Blender 5.3\blender.exe' --background --factory-startup --python-exit-code 1 --python packages/rail-3d-assets/blender-src/corridor-hero/render.py
npm exec --yes --ignore-scripts --package=gltf-validator@2.0.0-dev.3.10 -- node -e "const v=require(require.resolve('gltf-validator',{paths:process.env.PATH.split(';')})),fs=require('fs'),dir='packages/rail-3d-assets/assets/glb/corridor-hero/'; for(const f of fs.readdirSync(dir)){v.validateBytes(new Uint8Array(fs.readFileSync(dir+f))).then(({issues:i})=>{console.log(f,i.numErrors,i.numWarnings,[...new Set(i.messages.map(m=>m.code))]); if(i.numErrors||i.numWarnings)process.exitCode=1})}"
```

Blender 提示 HIP 动态库不可用和 World.use_nodes 将弃用。Khronos 信息项包括 `UNSUPPORTED_EXTENSION`、`UNUSED_OBJECT` 和 `IMAGE_NPOT_DIMENSIONS`。验证器不解码 Draco，另用 Blender 导入实际压缩文件核看。首版大ガード超限，精简铆钉隐藏底面后在预算内。柱标下移以避开号车牌，纵向视角修正导入旋转和吊挂方向并重拍。

### 实拍对照和逐图核看

对照 Morii 提供的雨棚节点、挂钟、发车标与薄型灯箱两张参考图，以及下列公开实拍。仅提取结构和版式特征，站名与方向按 R1 裁定重排。

- [新宿 13/14 站台](https://commons.wikimedia.org/wiki/File%3AJRE-Shinjuku-STA_Home13-14.jpg) 用于比对黄绿色方钟、吊挂设施和玻璃栏板。[发车标实拍](https://railf.jp/news/2019/11/21/171000.html) 用于比对两行显示窗。按指定 ATOS 样式建模，现场不同年代还有其他屏型。
- [新大久保站名标](https://ekimeihyo.kurikomisan.com/jr_east/yamanote/shin-okubo.html) 与[岛式站台](https://commons.wikimedia.org/wiki/File%3AJRE_Shin-Okubo-STA_Platform1-2.jpg) 用于比对黑框、邻站方向及棚下管线。邻站顺序随观测面交换。
- [新宿大ガード](https://warpal.sakura.ne.jp/yamanote/09juku/2oume.htm) 用于比对绿漆板梁、铆接与管线。大久保通沿用钢梁构造语汇，未逐孔测绘。

| 机位 | 同机位证据 | 打开灰模与材质图后的观察 |
| --- | --- | --- |
| platform | [灰模](../../../packages/rail-3d-assets/blender-src/corridor-hero/proofs/platform-clay.png) · [材质](../../../packages/rail-3d-assets/blender-src/corridor-hero/proofs/platform-color.png) | 新宿 14 番线总览。核对三块吊牌之间的间隙、柱脚、铺装盖板接缝与盲道。 |
| island | [灰模](../../../packages/rail-3d-assets/blender-src/corridor-hero/proofs/island-clay.png) · [材质](../../../packages/rail-3d-assets/blender-src/corridor-hero/proofs/island-color.png) | 纵向视角能同时看到发车标、侧钟、钢梁、广播喇叭、架空线和远处导视。换机位后标头与钟面无遮挡。 |
| station-sign | [灰模](../../../packages/rail-3d-assets/blender-src/corridor-hero/proofs/station-sign-clay.png) · [材质](../../../packages/rail-3d-assets/blender-src/corridor-hero/proofs/station-sign-color.png) | 新宿灯箱的黑色窄边、吊杆卡箍、假名、韩文、山和区方标及 JY17 清晰，左新大久保、右代々木。 |
| okubo-sign | [灰模](../../../packages/rail-3d-assets/blender-src/corridor-hero/proofs/okubo-sign-clay.png) · [材质](../../../packages/rail-3d-assets/blender-src/corridor-hero/proofs/okubo-sign-color.png) | JY16 的较长站名与假名未挤入右侧多语区，左高田馬場、右新宿。 |
| atos | [灰模](../../../packages/rail-3d-assets/blender-src/corridor-hero/proofs/atos-clay.png) · [材质](../../../packages/rail-3d-assets/blender-src/corridor-hero/proofs/atos-color.png) | 灰模可见下凹显示窗及侧挂钟指针。材质图可分辨 14、渋谷・品川方面、三色点阵和钟面刻度。 |
| atos-jy16 | [灰模](../../../packages/rail-3d-assets/blender-src/corridor-hero/proofs/atos-jy16-clay.png) · [材质](../../../packages/rail-3d-assets/blender-src/corridor-hero/proofs/atos-jy16-color.png) | 2 番线标头、英文与点阵均指向新宿・渋谷，未沿用 14 番线文字。 |
| guide | [灰模](../../../packages/rail-3d-assets/blender-src/corridor-hero/proofs/guide-clay.png) · [材质](../../../packages/rail-3d-assets/blender-src/corridor-hero/proofs/guide-color.png) | 炭灰薄箱有金属折边，黄底北通路、东口西口、南口副标及 JC/JB/JA 色块可辨。 |
| canopy | [灰模](../../../packages/rail-3d-assets/blender-src/corridor-hero/proofs/canopy-clay.png) · [材质](../../../packages/rail-3d-assets/blender-src/corridor-hero/proofs/canopy-color.png) | 新大久保柱牌与发车标配套，压型屋面、檩条、纵向桥架、线管和灯组沿纵深连续。 |
| knee | [灰模](../../../packages/rail-3d-assets/blender-src/corridor-hero/proofs/knee-clay.png) · [材质](../../../packages/rail-3d-assets/blender-src/corridor-hero/proofs/knee-color.png) | 斜撑节点板、两排凸起铆钉与管夹能投影，灯管端盖与钢构分层。 |
| column | [灰模](../../../packages/rail-3d-assets/blender-src/corridor-hero/proofs/column-clay.png) · [材质](../../../packages/rail-3d-assets/blender-src/corridor-hero/proofs/column-color.png) | 竖向假名下端完整，号车牌与竖标分离，红黄按钮有凸起、指示灯与标识。 |
| info | [灰模](../../../packages/rail-3d-assets/blender-src/corridor-hero/proofs/info-clay.png) · [材质](../../../packages/rail-3d-assets/blender-src/corridor-hero/proofs/info-color.png) | 玻璃框内有新宿构内示意、换乘线及邻站图，面板可读。 |
| fittings | [灰模](../../../packages/rail-3d-assets/blender-src/corridor-hero/proofs/fittings-clay.png) · [材质](../../../packages/rail-3d-assets/blender-src/corridor-hero/proofs/fittings-color.png) | 分体弧背、扶手与地脚分离，楼梯端头、踢脚板及玻璃夹件可辨。 |
| reserve | [灰模](../../../packages/rail-3d-assets/blender-src/corridor-hero/proofs/reserve-clay.png) · [材质](../../../packages/rail-3d-assets/blender-src/corridor-hero/proofs/reserve-color.png) | 单独查看门袋和两扇滑门。两站组合图均未启用。 |
| oguard | [灰模](../../../packages/rail-3d-assets/blender-src/corridor-hero/proofs/oguard-clay.png) · [材质](../../../packages/rail-3d-assets/blender-src/corridor-hero/proofs/oguard-color.png) | 绿色梁腹、竖肋、下缘警示花纹、支座和桥墩接缝可辨。 |
| rivets | [灰模](../../../packages/rail-3d-assets/blender-src/corridor-hero/proofs/rivets-clay.png) · [材质](../../../packages/rail-3d-assets/blender-src/corridor-hero/proofs/rivets-color.png) | 梁腹近景能分清圆顶铆钉、拼接板六角螺栓和锈迹，漆面有纵向雨痕。 |
| okubo | [灰模](../../../packages/rail-3d-assets/blender-src/corridor-hero/proofs/okubo-clay.png) · [材质](../../../packages/rail-3d-assets/blender-src/corridor-hero/proofs/okubo-color.png) | 斜仰视独立蓝灰梁体，端部、横梁、腹板加劲肋与拼接螺栓有层次。 |
| portal | [灰模](../../../packages/rail-3d-assets/blender-src/corridor-hero/proofs/portal-clay.png) · [材质](../../../packages/rail-3d-assets/blender-src/corridor-hero/proofs/portal-color.png) | 门架桁架、悬式绝缘子、拉线及单独的停车标轮廓可辨。 |
| signal | [灰模](../../../packages/rail-3d-assets/blender-src/corridor-hero/proofs/signal-clay.png) · [材质](../../../packages/rail-3d-assets/blender-src/corridor-hero/proofs/signal-color.png) | 三组弧形遮光筒、未点亮透镜、螺钉和背梯可辨，远景可见下部电缆盒。 |

## 4. Contract Requests

无。W2-S1 可沿用清单中既有锚点，注意带钟发车标相对吊点不对称，局部 X 范围为 −1.7375 至 +1.105 m。两站禁门和禁同步约束保持生效。

## 5. Open-Source & Honesty Self-Check

- [x] 参数化原创几何和绘制贴图。无照片像素、外部字体文件、整幅运营商导视、E/C 未核权素材或密钥入库。
- [x] 预览中的铺装、远景建筑、照明及相邻站台为渲染环境。实拍能支持造型与版式比对，不能证明现场每一跨、每个吊点、桥面标高或涂装与模型完全一致。
- [x] 未引入真实乘车数据、虚构班次、门表、实时信号或票务功能。未验收下游运行时，也未代替 Morii 签署视觉通过。未合并回集成线，未推送。
