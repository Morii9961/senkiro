# 派单书 · P4-S6-F 新枢纽接入网页，站内 3D 与实景互跳

- **模型**：Claude Opus 5.6 · High
- **署名行**：`Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>`
- **分支 / 工作树**：以会话实际目录为准（桌面版创建）
- **前置**：3D V3 已合流（`d128265`）；P4-S6-A、D1–D3、G1–G4 已合入
- **先读**：[README](README.md) §3、§6「留待处理」15、18–25、§7.6；[横滨报告](../reports/p4-hub-yokohama.md) §4；[名古屋与札幌](../reports/p4-hubs-nagoya-sapporo.md) §4、[难波与三宫](../reports/p4-hubs-namba-sannomiya.md) §4、[东京](../reports/p4-hub-tokyo.md)、[博多](../reports/p4-hub-hakata.md)、[品川](../reports/p4-hub-shinagawa.md)、[池袋](../reports/p4-hub-ikebukuro.md)、[涩谷](../reports/p4-hub-shibuya.md) 各自的契约请求；[V3-W3 报告](../reports/p35-3dv3-exit.md) §2、§4；`DESIGN.md`
- **报告**：`docs/dispatch/reports/p4-hubs-wiring.md`

## 1. 目标

用户能在网页里打开横滨、名古屋、札幌、难波、三宫、东京・大手町、博多、品川、池袋、涩谷十处的站内 3D，看法、寻路和分享链接与新宿、梅田、京都一致。

## 2. 主控已定的事

1. **地区**：`AppRegion` 仍只有关西与关东，不新增地区。横滨、东京、品川、池袋、涩谷归关东，难波、三宫归关西；名古屋、札幌、博多不属任何一个，`HUB_REGION` 允许为 `null`，表示在哪个地区都能打开，不因地区不符被丢掉。
2. **大手町**：东京与大手町是两个车站复合体、一个数据包、一个枢纽 `tokyo`。从大手町打开时，默认选中大手町一侧的楼层与位置。`HUB_COMPLEX_IDS` 因此要允许一个枢纽对应多个复合体。
3. **第三家付费区**：寻路默认不穿过既非起点也非终点的公司付费区。只有这样才走得通时仍给出路线，但要在步骤里写明经过哪家的改札内、车票未核实。池袋「只走电梯」时去東口（中央）、東口（南）、西口（南）按此显示；品川有站外走法，不再借道，「只走电梯」时站外那条也已确认全程无台阶。「只走电梯」依次比较：不借道第三家、检票口最少、全程无台阶都已核实、换层次数少、未核实段数少。选出的路线含未核实段而另有全程已核实的走法时，在路线面板写一行提示并可切换查看（M3）。十三座枢纽用同一套规则，新宿、梅田、京都也改，改动单独一笔提交并在报告里逐类说明（主控 2026-12-24 定）。两家共用的改札内不算第三家。
4. **不确定的内容照实显示**：台阶未知写「未核实」，不当成无台阶。

## 3. 交付内容

1. **契约**（只加可选字段，旧数据包不用改）：`APP_HUBS` 加十处；一个站台可挂多个车站；一条轨道两侧都有站台；同层坡道与半层台阶；跨楼层的坡道与动く歩道，用 `passage` 的可选字段 `ways` 表示（涩谷 B2F ↔ B3F 的主通道因此没有录进去，加上后按涩谷报告补建）；单条番线的尽头。先看各报告的契约请求，合并同类项，界面或寻路用不到的不加，写进报告。
2. **登记**：数据包按需加载，每座单独分块；更新路线引擎的枢纽换乘生成器、`station-3d` 预览与各处枢纽列表测试。
3. **入口**：地图右侧的枢纽卡片现在只排得下三座。改成按地区分组、可收起的列表，当前地区在前，另设「其他城市」一组。手机上不得遮住地图操作。车站百科里属于枢纽的车站也要有入口。
4. **站内跳实景**（V3-W4 合流后做）：把 `ShinjukuTrackBridge` 改成按数据登记的通用组件。新宿行为不变；没有实景的站台不显示按钮，也不显示「即将推出」之类的文字。P4-S6-B 之后只加登记。
5. **全屏模式**：默认全屏、切换过渡与全屏时的「进入该站台 3D 实景」按钮由 3D 线 V3-W4-S2 完成，本单不做；合流后让十处新枢纽沿用同一套行为。
6. **默认全部楼层**，没有调试文字；横滨登记固定镜头。
7. **品川换乘类型**：按 README 第 22 条，从生成源改正 `kanto-meta.ts`，重新生成，不手改生成物。池袋四站的 `gateType` 现在是 `unknown`，按[池袋报告](../reports/p4-hub-ikebukuro.md) §2「换乘判定」一并补上。
8. **打开应用即同步**：`main.tsx` 调用一次 `requestSync('open')`（README 第 25 条），不增加入口首包的同步代码。

## 4. 界面要求

- 沿用 `DESIGN.md` 与 `@senkiro/ui-kit`。中日英三语、浅色与深色、桌面与手机都要看过；键盘可操作。
- 用网址表达，刷新与后退回到同一处；旧链接不变。
- 入口首包小于 200 KiB gzip（现为 184.4 KiB）。新文案会用到新汉字，改完运行 `fonts:subset`。

## 5. ownedPaths

**V3-W4 合流前**，`apps/web/src/features/rail-3d/**`、`apps/web/src/app/**`、`packages/station-3d/src/ui` 里与全屏有关的代码归 V3-W4-S2，本单不碰；`shell/HubPanel.tsx` 里引用跳转组件的几行也先不动。新用例写在新文件里。

- `packages/contracts/src/{app-search-params,station,route,route-worker}.ts` 与对应测试
- `apps/web/src/{data/hubs.ts,main.tsx,shell/**,slots/**,i18n/**}`、`apps/web/src/features/atlas/**`（只改枢纽登记与入口）、`apps/web/src/features/rail-3d/{ShinjukuTrackBridge*,coverage*,entry-messages.ts,return-snapshot.ts}`、`apps/web/src/assets/fonts/**`（只由脚本生成）
- `apps/web/tests/**`（新用例；写死三座枢纽的旧断言可改，逐条写进报告）
- `packages/station-3d/**`（另给 `kyoto-render`、`plan-chips` 两个慢用例加显式时限，不改断言）、`packages/route-engine/{scripts,src,tests}/**`
- `packages/data-stations/tests/{hubs,platform-names}.test.ts`、`packages/data-stations/src/` 下十处新枢纽的 `presentation` 与新契约字段
- `packages/data-kansai` 中生成 `kanto-meta.ts` 的脚本与生成物
- 主控 2026-12-24 追加，只为补建涩谷 B2F ↔ B3F 的坡道与动く歩道：`packages/data-stations/src/hub-kit/{parts,hub-builder}.ts`（只增不改）、`packages/data-stations/src/shibuya/{underground,unconfirmed}.ts`、`packages/data-stations/tests/shibuya.test.ts`。坡度没有来源，无台阶写「未核实」；其余枢纽的数据逐字节不变
- `packages/data-stations/tests/{hakata,ikebukuro,shibuya,shinagawa}.test.ts`：只改因新寻路规则而变的期望值，不删用例、不放宽检查，逐条写进报告；以后同类改动不必再申请
- 本单报告

**不碰**：`packages/data-stations/src/hub-kit/**` 的其余改动；`apps/web/src/features/{passes,route}/**`（P4-S4 正在返修选站候选）；`packages/world-3d-runtime/**`；`apps/web/src/modules/rail-3d/**`。

## 6. 里程碑

- **M1 · 契约与寻路规则**：可选字段、枢纽登记、第三家付费区规则；现有三座枢纽的寻路结果先不变，提交后合入一次；随后单独一笔提交，把三座也换成 §2 第 3 条的规则。
- **M2 · 十处可打开**：按需加载、入口列表、大手町、横滨镜头。
- **M3 · 互跳与同步**：品川与池袋换乘类型、打开即同步；V3-W4 合流后做通用跳转组件。
- **M4 · 验收**：每座枢纽打开、寻路、只走电梯、刷新、后退的 Playwright 用例；桌面与手机、浅色与深色截图逐张看过。

完成后按 README §3 第 11、12 条合入并汇报，附 6 张代表截图的路径。
