# 派单书 · P4-S5-E1 E5 系与 H5 系车模（Astra 单线程长任务）

- **执行**：Codex，`gpt-6.3-astra`，`xhigh`。**只开一个会话，从头做到尾**，不设主控，不开子线程，不同时做第二单（Morii，2026-12-27）
- **分支与工作树**：`cx/p4-e5-h5`，从 `origin/integration/phase-4` 切出，`E:\Workteree\SENKIRO\cx-e5-h5`
- **署名行**：`Co-authored-by: Codex <267193182+codex@users.noreply.github.com>`
- **时间**：两个 5 小时窗口，约 01:44 与 06:45 开始
- **报告**：`docs/dispatch/reports/p4-fleet-e5-h5.md`；进度写 `docs/dispatch/phase-4/lanes/codex/STATUS.md`

## 1. 要交什么

E5 与 H5 各 10 辆，共用一套车体与车头，用配色和内装参数区分。GranClass、绿色车、普通车三种客室和驾驶室都做。编组、尺寸、灯组、侧屏点阵、照片清单已经查好，见[补充资料](research/fleet-east.md) §7 与[缺口补齐](research/fleet-d-gaps.md) §4.1，不用重查；座席以 `packages/rolling-stock/src/seat-layout/data/shinkansen-e5-h5.ts` 为准。

开工前要记住的几条：

1. 前照灯 4 颗与尾灯左右各 1 块，都在驾驶室风挡上沿的黑色灯带里，鼻尖和车肩没有灯。前面没有方向幕。
2. 侧屏点阵 168 × 48，不能套通勤车贴图。默认列车はやぶさ17号 新函館北斗行（17B）。
3. 台车被裙板完全遮住，中心距和轴距查不到，按推算写并附算法，不为它花时间。
4. 受电弓在 3、7 号车，只升行进方向后侧一台。绿色车与 GranClass 只有一端有客门。
5. 侧面的列车图案、社名、商标都不画。
6. H5 的驾驶室和车顶没有实拍，写「未核实」，按 E5 做。

## 2. 可以直接用的

- `common/section_loft.py`（`from section_loft import Loft`）：自由曲面车头，N700S 用的就是它。
- `common/saloon_reclining.py`：回转躺椅客室。
- `E:\Workteree\SENKIRO\cx-n700s` 的 `n700s/`：`nose.py`、`panto.py`、`parts.py`、`saloon_shinkansen.py`，以及逐门宽度、裙板、外风挡的做法。它还没进总线，**只读**；要用就复制进 `e5-h5/`，在报告里写明出处提交。
- 分级工具 `node tools/fleet-lod/build.ts --series <车系> --version <YYYY.MM.DD-n>`，用法见 `packages/rail-3d-assets/tools/fleet-lod/README.md`。

## 3. 顺序

一步做完就提交，再做下一步。每步都要能单独停下。

| 步 | 内容 | 做完的样子 |
|---|---|---|
| M1 | 车头：长鼻曲面、风挡、灯带、色界、六个小侧窗、业务门 | 五张图（正面、侧面、四分之三、俯视、斑马纹）与实拍并排成一张。**自己先逐条比，一眼看得出差别就改到没有**，再往下做 |
| M2 | 整列车体：10 种车的门窗、裙板、车顶、受电弓与遮音板、外风挡 | 整列侧面与实拍并排一张 |
| M3 | 普通车与绿色车客室、通过台 | 每种客室一对并排图 |
| M4 | GranClass、驾驶室、`displays.json` | 同上，侧屏与车内屏各一对 |
| M5 | H5：色带、普通车地板与门内侧、遮阳帘、GranClass 地毯 | E5 与 H5 同机位对照一张 |
| M6 | 出包 `<当天日期>-1`、清单、分级包、测试、报告 | §5 全部满足 |

车头是第一优先。时间不够时，先保 M1、M2 做到位，不要为了赶到 M6 把车头放过去。

## 4. 写区

`packages/rail-3d-assets/blender-src/p4-fleet/e5-h5/**`；新文件 `packages/rail-3d-assets/src/manifests/p4-fleet-e5-h5.ts`；`p4-fleet.ts` 只加导入与展开各一行；`p4-fleet-lod.ts` 只加本车一段；新测试 `packages/rail-3d-assets/tests/p4-fleet-e5-h5.test.ts`；上面两份文档。`common/` 已有文件不改，缺能力就在 `e5-h5/` 里写模块。提交时 `spec.json` 必须完整，否则遍历目录的测试会失败。

## 5. 完成标准

1. 20 件车体审计通过，`gltf-validator` 0 错 0 警。
2. 设 `SENKIRO_PACKS_DIR=E:\Workteree\SENKIRO-packs`，在 `packages/rail-3d-assets` 里直接跑 `npx vitest run`，全过、0 跳过；`pnpm check`、`pnpm build` 退出 0。
3. 实车与模型并排的拼图：正面、四分之三、侧面、灯组、三种客室、驾驶室各一对。报告逐条写「实拍 / 模型 / 结论」。只有模型图的不验收。
4. GLB 放 `E:\Workteree\SENKIRO-packs\p4-fleet\` 下本车目录，带 `pack-index.json`，不进 Git；照片与渲染图放 `E:\Workteree\SENKIRO-evidence\<日期>\P4-S5-E1\`，记作者、许可、链接。
5. 推送 `cx/p4-e5-h5`，`STATUS.md` 写「待汇合」。**不合并**，由 Claude 主控复核后合入总线。

## 6. 省着用额度

- 只读本书点名的文件。长日志写进文件，只看末尾；审片一次看一张拼图，不逐张读原图。
- 每步只跑本车的审计与校验，整套测试、`check`、`build` 留到 M6 跑一次。
- 每次提交后更新 `STATUS.md` 开头三行：做到哪一步、下一条要执行的命令、已知问题。窗口重置后先读这三行接着做，不从头再读资料。
- 窗口用到约 90% 就提交、推送、写好这三行，然后停。
- 同一处改了三次还不像，就把差别写进报告，先做下一步，回头再改。

## 7. 夜间与机器

- 夜里有人休息，风扇要尽量安静：07:30 前以建模、解算、导出为主，审片图用低采样的小图，需要时才渲；大图和整列渲染放到 07:30 之后。
- Cycles 先取 `E:\Workteree\.blender-render.lock`，一次不超过 15 分钟。整套测试先取 `E:\Workteree\.full-test.lock`。不删别人的锁。
- 每步开始前跑 `E:\Workteree\SENKIRO-evidence\tools\machine-speed.ps1`。断了市电（电池大约只够撑一小时）就马上提交、推送，停下。
- 只停自己启动的程序；不碰 `main`、`integration/phase-4`、`v3-*` 和别人的工作树；不用裸 `git stash`。
