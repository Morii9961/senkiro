# 交接报告 · P2-S1 路由引擎

- **Status** `BLOCKED`
- **Branch** `feat/p2-route-engine`
- **Base Commit** `6ee0bcff3f4228e7809872960b69dce9a8d4ac54`
- **Head Commit** `6ee0bcff3f4228e7809872960b69dce9a8d4ac54` 是本报告提交前的代码基线，已包含 P2-W0。
- **Model Used** GPT-6（Codex）

## 1. 路径核对

本轮唯一改动为 `docs/dispatch/reports/p2-s1-route-engine.md`，在派单白名单内。

## 2. 里程碑

- [ ] M1 网络索引、节假日和换乘预留规则。
- [ ] M2 双时间模型 RAPTOR、排序及方案组装。
- [ ] M3 枢纽画像、Worker 消息处理、冒烟与基准。

初始化和契约核对完成。发现逐班路由的运营日契约缺口后，按交接规程在实现前停止。本轮核对的 `integration/phase-2` 尚未包含 P2-D1 M2。

## 3. 实际验证

- `pnpm install --offline --frozen-lockfile` 在指定工作树退出 0，从离线存储安装 199 个依赖。默认沙箱首次尝试时，工作树内创建安装临时文件被拒绝（`EPERM`），获准在该工作树写入后重试成功。
- `git status --short --branch`、`git rev-parse HEAD integration/phase-2 feat/p2-d1-kansai-data` 和两条分支日志确认工作树初始干净，`HEAD` 等于包含 P2-W0 的 `integration/phase-2`，P2-D1 分支此时尚未完成 M2。
- 新包检查、测试、基准和全仓验收均未运行，真实数据与夹具冒烟均未运行。

## Contract Requests

**请为逐班时刻补齐运营日的输入契约。** 规范 §2.4 要求查询携带日期，§3.2 要求逐班模式按实际时刻查最早到达，§3.1 规定网络输入的服务数据来自 `ServiceGraph`。`Trip.calendarId`、`StopTime` 和 `ServiceGraph` 目前只提供日历标识、服务日内时刻和实体有效期，缺少从 `calendarId` 到实际运营日期的映射。实体有效期无法表达班次每周只在特定日期类型运行，或某天加开、停运。现有 `domain-core` 夹具使用 `weekday` 字符串，契约未规定这些标识具有日期语义。内阁府节假日表可以匹配 `HeadwayBand.dayType`，也无法解析任意逐班数据的 `calendarId`。[现有服务契约](../../../packages/contracts/src/service.ts)

复现条件为两个 `timetable` 班次共用同一服务模式和实体有效期，分别引用 `service-a`、`service-b`。即使 `StopTime` 全部有效，当前输入也无法判断查询日启用哪个班次。默认每天运行或从标识猜测都会把未经证实的运营日期当作事实。

建议在契约层为 `ServiceGraph` 增加可选的运营日记录，按 `calendarId` 关联。记录应能表达有效日期范围、星期规则及按日期加开和停运的例外，或等价地提供精确的有效日期集合。同时请主控确认未解析到日历时的降级语义，以及拥有合法逐班数据但无 `ServiceFrequency` 的模式是否可进入逐班索引。后者涉及 §3.1 的频率索引准入语句与 §3.2 的本地逐班输入。恢复时应至少覆盖有效日、非运营日和例外日。

## 5. 来源与诚实性核对

已核对内阁府公布的 2026–2027 年节假日表及其许可。官网利用条款对未另行注明的内容适用《公共データ利用規約（第1.0版）》。该规约允许商业利用和再分发，要求标注来源和加工情况，与 CC BY 4.0 兼容，无相同方式共享要求。页面同时列出补假和国民休日。恢复 M1 时使用来源 ID `sk:source:jp:cao-syukujitsu`，在 `SourceRecord` 登记内阁府、2026-11-30 核对日期、PDL 1.0、商业使用和再分发 `yes`、`shareAlike: false`，并注明将两年日期摘录成 `YYYY-MM-DD`。本轮尚未写入数据或 `SourceRecord`。[内阁府节假日表](https://www8.cao.go.jp/chosei/shukujitsu/gaiyou.html) · [内阁府网站利用条款](https://www.cao.go.jp/notice/rule.html) · [日本数字厅 PDL 1.0](https://www.digital.go.jp/resources/open_data/public_data_license_v1.0)

本轮未纳入原始数据副本、密钥、合成班次或运价。`packages/contracts` 未改动。

## 6. 恢复步骤

主控确认上述运营日契约并合入 `integration/phase-2` 后，在指定工作树合入更新后的集成分支，再从 M1 开始实现并逐里程碑验证、提交。M3 前复核 P2-D1 M2 的合入状态，再按派单要求选择真实数据或夹具冒烟。
