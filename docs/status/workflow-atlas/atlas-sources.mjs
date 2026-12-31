export const phaseFiles = Object.fromEntries([0, 1, 2, 3, '3.5', 4].map((phase) => [phase, 'docs/dispatch/phase-' + phase + '/README.md']));
export const labScores = 'docs/lab-reports/scores.md';
export const statusFile = 'docs/status/project-status.json';
export const protocolFile = 'docs/dispatch/HANDOFF_PROTOCOL.md';
export const planFile = 'docs/plan-v1.0.md';
export const rescueGuide = 'docs/dispatch/phase-1/p1-s3-sol-round3-guide.md';
export const coordHandoff = 'docs/dispatch/phase-2/P2-COORD-HANDOFF-GEMINI.md';

export const labs = [
  { id: 'Lab A', folder: 'a-tokyo-atlas-fare', crew: ['Gemini'], worktree: 'E:\\SENKIRO（归档时）', migrate: ['P0-S1', 'P0-S3'], modelEvidence: 'Morii 2026-12-13 确认由 Gemini 执行' },
  { id: 'Lab B', folder: 'b-umeda-3d', crew: ['Codex'], worktree: 'E:\\SENKIRO\\labs\\_worktrees\\umeda-b', migrate: ['P0-S2', 'P0-S3'], modelEvidence: '梅田交接记录与 Codex Sol 实施历史' },
  { id: 'Lab C', folder: 'c-shinjuku-3d', crew: ['Claude'], migrate: ['P0-S2', 'P0-S3'], modelEvidence: '归档记录中的 Claude 联调分支' },
];

// Dispatch metadata interprets the cited records. Git owns all hashes, times, parents and paths.
export const phases = [
  { phase: 0, gate: 'c5ab27b', title: 'Monorepo 筑基', units: [
    ['Coord', '归档与冻结契约', ['Claude'], 'coord', [], { coords: ['a7d94cb'], worktree: 'E:\\SENKIRO\\worktrees\\integration-phase-0', brief: 'docs/01-domain-contract-v1.0.md' }],
    ['W0', '根工程与领域契约', ['Claude'], 'contract', [['169a5bc', 'Wave 0 合入']]],
    ['S1', '领域内核、运价与 SQLite', ['Claude', 'Codex'], 'parallel-1', [['749c7d1', '并线验收']], { relay: 'Claude 完成 M1，Codex 接手 M2/M3。' }],
    ['S2', '梅田／新宿与 3D 引擎', ['Claude', 'Codex'], 'parallel-2', [['86d3470', '并线验收']], { relay: 'Claude 启动 M1，Codex 完成 M1 收尾至 M3。' }],
    ['S3', '三语 Web 壳与导视', ['Claude'], 'parallel-3', [['717cd17', '并线验收']]],
    ['W2', '接线与 Exit Gate 0', ['Claude'], 'exit', [['fe6faf5', '验收合入集成线'], ['c5ab27b', 'Exit Gate 0 → main', 'gate']]],
  ] },
  { phase: 1, gate: 'f899f91', title: '京阪神 Atlas', units: [
    ['Coord', '冻结关西 ID 与瓦片规范', ['Gemini'], 'coord', [], { coords: ['c82793c'], decision: '已有契约与车站接口覆盖需求，裁定跳过 P1-W0。' }],
    ['S1', '八社数据与离线 PMTiles', ['Gemini'], 'parallel-1', [['ab33146', '并线验收']]],
    ['S2', '交互图鉴与铁道百科', ['Claude'], 'parallel-2', [['4e7fd8d', '并线验收']]],
    ['S3', '京都四社枢纽与 R3 救援', ['Codex', 'Claude', 'Codex', 'Claude'], 'parallel-3', [['bcc04d0', 'R3 指南救援合入'], ['3ad443d', 'Opus 验收开通']], {
      launch: 'c82793c', relay: 'Codex 前两轮交付 → Claude Opus 审查并发布指南 → Codex Sol 第三轮复做 → Claude Opus 验收修复。',
      extras: [[rescueGuide, '第三轮救援指南'], ['docs/design/station-style-v1.md', '三站统一风格定稿']],
      signals: [['8c75d39', 'R2 抑止退回'], ['d5811fd', 'Sol 第三轮交付']],
    }],
    ['S4', '三枢纽事实核查与打磨', ['Claude'], 'parallel-4', [['79d15e5', 'Wave 2 并线验收']]],
    ['W2', '京都接线与 Exit Gate 1', ['Claude'], 'exit', [['4618ba3', '验收合入集成线'], ['f899f91', 'Exit Gate 1 → main', 'gate'], ['5b11889', '收尾与 Phase 2 移交', 'gate']]],
  ] },
  { phase: 2, gate: '060242c', title: 'Route + Tickets Core', units: [
    ['Coord', '发布契约与主控接力', ['Claude', 'Gemini'], 'coord', [], {
      coords: ['e95ff73', '1e8e78d', 'c83f74f', 'f7c2e5e', 'e2e2170', 'ca6d3db', '3072c7c', '433b32a', 'e403b81', '6258699', 'fc96031', 'edab92b', '202177a', '8c3868a', 'b4ceb33', '0b638e2', 'ce6d3e1'],
      decisionIds: ['phase2_wave0_decisions', 'phase2_model_assignment', 'wave1_all_parallel', 'coord_to_gemini'], extras: [[coordHandoff, '主控交接书']],
      relay: 'Claude 周额度将尽，按主控交接书交给 Gemini。',
    }],
    ['W0', '路由、频率与 Worker 契约', ['Codex'], 'contract', [['9348e1c', 'Wave 0 合入']]],
    ['D1', '关西营业キロ、时刻与三语', ['Codex', 'Gemini', 'Codex'], 'parallel-4', [['acc01f2', 'M1 营业キロ先行合入'], ['70abefc', 'M2 / M3 数据合入'], ['5058e7b', 'M3.1 真实数据联调']], {
      milestoneRefs: [['M3.1', 'bb516ba']], launch: 'c83f74f', decisionIds: ['d1_m0_rulings', 'd1_m1_residual_nulls', 'through_boundary_handover', 'codex_quota_reset_w2'],
      relay: 'Codex 完成 M0/M1 与 M2 初版，Gemini 完成 M2/M3，Codex 接手 M3.1 并完成真实数据联调。',
    }],
    ['S1', 'RAPTOR 路由与直通边界', ['Codex', 'Gemini'], 'parallel-1', [['3ccb247', 'M1–M3 路由引擎'], ['08563b1', 'M4 直通边界交接']], {
      milestoneRefs: [['M1', '76fac6c'], ['M2', '18f6cc4'], ['M3', 'c731870']], decisionIds: ['s1_service_day_ruling', 'through_boundary_handover'], relay: 'Codex 实现 M1–M3，Gemini 执行 M4。',
    }],
    ['S2', '关西票价、座席与对账', ['Codex', 'Gemini'], 'parallel-2', [['0430c75', 'CR-01 座席档位特批'], ['ab5809e', '关西运价合入'], ['d528d5d', 'Osaka Metro 漏项补丁']], {
      decisionIds: ['cr01_hinotori_tiers'], relay: 'Codex 完成 M1–M3，Gemini 接手 Osaka Metro 补丁。',
    }],
    ['S3', '方案比较、费用拆解与换乘', ['Claude'], 'parallel-3', [['0276011', 'Route / Tickets UI 合入']]],
    ['W2', 'Exit Gate 2 收官联调', ['Codex'], 'exit', [['b3c0e48', '验收合入集成线'], ['060242c', 'Exit Gate 2 → main', 'gate']], {
      decisionIds: ['w2_model_gemini', 'codex_quota_reset_w2'],
    }],
  ] },
  { phase: 3, gate: 'a1a4eb6', title: 'Journey + Tickets Web MVP', units: [
    ['Coord', '规范 04 与五份派单', ['Codex'], 'coord', [], {
      coords: ['0e4b8f7', '37cd91d', '92a5b17', '3a3716e', 'f5227d2', '565bfc3', '51f6865', '3383c27'],
      brief: 'docs/04-phase3-journey-ticket-spec.md', extras: [['docs/dispatch/phase-3/P3-COORD-HANDOFF.md', '主控交接书']],
    }],
    ['W0', '共享契约、行政区边界与站映射', ['Codex'], 'contract', [['1237bb1', 'Wave 0 合入']], {
      extras: [['docs/dispatch/phase-3/p3-w0-contracts-brief.md', '派单书'], ['docs/dispatch/reports/p3-w0-contracts.md', '交接报告']],
    }],
    ['S1', 'SQLite 制霸存储与恢复', ['Codex'], 'parallel-1', [['75928e7', '并线验收']], {
      extras: [['docs/dispatch/phase-3/p3-sqlite-journey-brief.md', '派单书'], ['docs/dispatch/reports/p3-sqlite-journey.md', '交接报告']],
    }],
    ['S2', '纪念票、收藏册与旅程海报', ['Gemini'], 'parallel-2', [['4dfdbd1', 'R1 合入']], {
      extras: [['docs/dispatch/phase-3/p3-ticket-museum-brief.md', '派单书'], ['docs/dispatch/reports/p3-ticket-museum.md', '交接报告']],
      signals: [['3a3716e', '首轮退回 R1']],
    }],
    ['S3', '车辆图鉴、手选段与点亮图', ['Gemini'], 'parallel-3', [['faaedc8', 'R1 合入']], {
      extras: [['docs/dispatch/phase-3/p3-journey-vehicles-brief.md', '派单书'], ['docs/dispatch/reports/p3-journey-vehicles.md', '交接报告']],
      signals: [['3a3716e', '首轮退回 R1']],
    }],
    ['W2', '正式接线与 Exit Gate 3', ['Codex'], 'exit', [['b9c4970', '验收合入集成线'], ['a1a4eb6', 'Exit Gate 3 → main', 'gate']], {
      extras: [['docs/dispatch/phase-3/p3-w2-exit-gate-brief.md', '派单书'], ['docs/dispatch/reports/p3-w2-exit-gate.md', '交接报告']],
    }],
  ] },
  { phase: '3.5', gate: '1cd9458', title: 'Web MVP 体验修订', units: [
    ['Coord', '13 项反馈派单与主控接力', ['Codex', 'Claude'], 'coord', [], {
      coords: ['065146c', '74df290', 'a471ffe', 'b87f165', 'c85a320', 'b8a6103', '4540739', '50364e2', 'fa5d5fc',
        '9698b7a', '27e29d4', 'fe11bb2', '2fd3cbf', '15a5333', '89f4451', '5be1637', '1f1316f', '8ff2c3f', '6110d4b', '17a5100'],
      brief: 'docs/05-phase3.5-web-mvp-revision-spec.md', state: 'published',
      relay: 'Codex 发布派单并完成署名改写，2026-12-05 交 Claude 接任总控。',
    }],
    ['W0-S1', '车站与服务事实', ['Codex'], 'contract', [['2e0f089', 'W0 研究合入']], {
      extras: [['docs/dispatch/phase-3.5/p3.5-w0-s1-facts.md', '派单书'], ['docs/dispatch/reports/mvpr-facts.md', '交接报告']], branch: 'feat/mvpr-facts', worktree: 'E:\\Workteree\\SENKIRO\\mvpr-facts',
    }],
    ['W0-S2', '票样、照片与官方素材', ['Codex'], 'parallel-6', [['f0f5632', 'W0 研究合入']], {
      extras: [['docs/dispatch/phase-3.5/p3.5-w0-s2-references.md', '派单书'], ['docs/dispatch/reports/mvpr-references.md', '交接报告']], branch: 'feat/mvpr-references', worktree: 'E:\\Workteree\\SENKIRO\\mvpr-references',
    }],
    ['W0-S3', '站内 3D 帧率与全屏', ['Codex'], 'parallel-7', [['6c7224d', 'R1 合入']], {
      extras: [['docs/dispatch/phase-3.5/p3.5-w0-s3-station3d.md', '派单书'], ['docs/dispatch/reports/mvpr-station3d.md', '交接报告']], branch: 'feat/mvpr-station3d', worktree: 'E:\\Workteree\\SENKIRO\\mvpr-station3d', signals: [['c85a320', '首轮退回 R1']],
    }],
    ['W1-S1', 'Atlas 多命中、复合体与底图', ['Claude', 'Gemini'], 'parallel-1', [['b413d4d', 'Wave 1 合入']], {
      extras: [['docs/dispatch/phase-3.5/p3.5-w1-s1-map.md', '派单书'], ['docs/dispatch/reports/mvpr-map.md', '交接报告']], branch: 'feat/mvpr-map', worktree: 'E:\\Workteree\\SENKIRO\\mvpr-map', relay: 'Claude 先做前几步，额度暂停后交 Gemini 4 Neon 续做并回交。',
    }],
    ['W1-S2', '地图选端点与票价分项', ['Codex'], 'parallel-2', [['e7e3c5f', 'R1 合入']], {
      extras: [['docs/dispatch/phase-3.5/p3.5-w1-s2-route.md', '派单书'], ['docs/dispatch/reports/mvpr-route.md', '交接报告']], branch: 'feat/mvpr-route', worktree: 'E:\\Workteree\\SENKIRO\\mvpr-route', signals: [['fe11bb2', '站名计数退回 R1']],
    }],
    ['W1-S3', '上下车站录入与跨日往返', ['Codex'], 'parallel-3', [['1adb02d', 'R2 合入']], {
      extras: [['docs/dispatch/phase-3.5/p3.5-w1-s3-journey.md', '派单书'], ['docs/dispatch/reports/mvpr-journey.md', '交接报告']], branch: 'feat/mvpr-journey', worktree: 'E:\\Workteree\\SENKIRO\\mvpr-journey', signals: [['fe11bb2', '跨日批次前置补丁'], ['2fd3cbf', 'Atlas 旧用例 R2']],
    }],
    ['W1-S4', '票种票面与纪念票收藏', ['Claude', 'Gemini'], 'parallel-4', [['d9afcee', 'Wave 1 合入']], {
      extras: [['docs/dispatch/phase-3.5/p3.5-w1-s4-museum.md', '派单书'], ['docs/dispatch/reports/mvpr-museum.md', '交接报告']], branch: 'feat/mvpr-museum', worktree: 'E:\\Workteree\\SENKIRO\\mvpr-museum', relay: 'Claude 先做前几步，额度暂停后交 Gemini 4 Neon 续做并回交。',
    }],
    ['W1-S5', '车型识别与实拍图鉴', ['Claude', 'Gemini'], 'parallel-5', [['9f6358c', 'Wave 1 合入']], {
      extras: [['docs/dispatch/phase-3.5/p3.5-w1-s5-vehicles.md', '派单书'], ['docs/dispatch/reports/mvpr-vehicles.md', '交接报告']], branch: 'feat/mvpr-vehicles', worktree: 'E:\\Workteree\\SENKIRO\\mvpr-vehicles', relay: 'Claude 先做前几步，额度暂停后交 Gemini 4 Neon 续做并回交。',
    }],
    ['W2', '全链接线与 Exit Gate 3.5', ['Claude'], 'exit', [['2e6784b', '验收合入集成线'], ['1cd9458', 'Exit Gate 3.5 → main', 'gate'], ['a489c20', 'Phase 3.5 收尾 → main', 'gate']], {
      extras: [['docs/dispatch/phase-3.5/p3.5-w2-exit.md', '派单书'], ['docs/dispatch/reports/mvpr-exit.md', '交接报告']], branch: 'feat/mvpr-exit', worktree: 'E:\\Workteree\\SENKIRO\\mvpr-exit',
      relay: '派单写 Codex Sol，实际由 Claude 执行并按实际执行者署名。', decision: 'CR-2 收入，CR-1 冻结待 F1；13 项反馈 11 项通过，#9 #10 有条件通过。',
    }],
    ['F1', '票册券面持久化', ['Gemini'], 'parallel-6', [['dc2089b', '验收合入集成线']], {
      extras: [['docs/dispatch/phase-3.5/p3.5-f1-museum-face.md', '派单书'], ['docs/dispatch/reports/mvpr-museum-face.md', '交接报告']], branch: 'feat/mvpr-museum-face', worktree: 'E:\\Workteree\\SENKIRO\\mvpr-museum-face',
      relay: '派单写 Codex，实际由 Gemini 4 Neon 执行并按实际执行者署名。', decision: 'S0 批复追加 city-zone.ts 与 exit-gate-3-data.spec.ts 各一处；落实 CR-1 冻结的三字段。',
    }],
    ['F3', 'Atlas 镜位恢复与站条目跳转', ['Gemini'], 'parallel-5', [['debe329', '验收合入集成线']], {
      extras: [['docs/dispatch/phase-3.5/p3.5-f3-atlas-camera.md', '派单书'], ['docs/dispatch/reports/mvpr-atlas-camera.md', '交接报告']], branch: 'feat/mvpr-atlas-camera', worktree: 'E:\\Workteree\\SENKIRO\\mvpr-atlas-camera',
      decision: '落实 W2 的 CR-4 与 S-2；恢复镜位后无条件跳过首次居中的边界情况留给 UI 合入单。',
    }],
    ['F2', '录入起点类型可选', ['Gemini'], 'parallel-7', [['ffde4a4', '验收合入集成线']], {
      extras: [['docs/dispatch/phase-3.5/p3.5-f2-entry-type.md', '派单书'], ['docs/dispatch/reports/mvpr-entry-type.md', '交接报告']], branch: 'feat/mvpr-entry-type', worktree: 'E:\\Workteree\\SENKIRO\\mvpr-entry-type',
      decision: '落实 W2 的 CR-3，删除站条目预填的类型强转。',
    }],
    ['UI', 'UI 重构合入（Exhibition Timetable）', ['Claude', 'Gemini'], 'parallel-3', [['bf9f3ad', '总控合入集成线']], {
      extras: [['docs/dispatch/phase-3.5/p3.5-ui-merge.md', '合入与问题清单'], ['DESIGN.md', '设计定稿']], branch: 'redesign/final', worktree: 'E:\\\\SENKIRO-wt\\\\final',
      relay: 'Claude 起设计探索基线，Gemini 收敛定稿；总控把 4 笔提交接到新历史后合入。', decision: '11 个冲突按 P3.5 结构优先解决；问题清单 A1–A5、B1–B7、C1 待分批派修。',
    }],
    ['R2', 'Atlas 镜位恢复的换选边界', ['Gemini'], 'parallel-2', [['86aea8e', '验收合入集成线']], {
      extras: [['docs/dispatch/phase-3.5/p3.5-r2-camera-edge.md', '派单书'], ['docs/dispatch/reports/mvpr-camera-edge.md', '交接报告']], branch: 'feat/mvpr-camera-edge', worktree: 'E:\\Workteree\\SENKIRO\\mvpr-camera-edge',
      decision: '关闭 UI 合入清单 A5：只有选中对象与离开时相同才跳过首次居中。',
    }],
    ['R1', '字体加载与包体', ['Gemini'], 'parallel-1', [['59bfe24', '验收合入集成线']], {
      extras: [['docs/dispatch/phase-3.5/p3.5-r1-fonts.md', '派单书'], ['docs/dispatch/reports/mvpr-fonts.md', '交接报告']], branch: 'feat/mvpr-fonts', worktree: 'E:\\Workteree\\SENKIRO\\mvpr-fonts',
      decision: '关闭 A1、A2：测试侧只放过 Firefox 本地字体分片中止；9 个 CJK 字重都在用，A3 暂不处理。',
    }],
    ['R3', '新界面设计收尾', ['Gemini'], 'parallel-4', [['8a2863e', '第二轮合入集成线']], {
      extras: [['docs/dispatch/phase-3.5/p3.5-r3-design-refine.md', '派单书'], ['docs/dispatch/reports/mvpr-design-refine.md', '交接报告']], branch: 'feat/mvpr-design-refine', worktree: 'E:\\Workteree\\SENKIRO\\mvpr-design-refine',
      decision: '第一轮因 WebKit ResizeObserver 循环退回；第二轮锁定手机导航栏行高后合入，关闭 A4、B1–B7。',
    }],
    ['R5', '中文字体瘦身', ['Gemini'], 'contract', [['7ee4bf7', '验收合入集成线']], {
      extras: [['docs/dispatch/phase-3.5/p3.5-r5-font-subset.md', '派单书'], ['docs/dispatch/reports/mvpr-font-subset.md', '交接报告']], branch: 'feat/mvpr-font-subset', worktree: 'E:\\Workteree\\SENKIRO\\mvpr-font-subset',
      decision: '方案先报后批；按实际用字子集化并合并，字体 26.07 MiB → 2.82 MiB，关闭 A3。',
    }],
    ['R4', '测试稳定性与平面图圆角', ['Gemini', 'Claude'], 'parallel-6', [['7bea6bb', '验收合入集成线']], {
      extras: [['docs/dispatch/phase-3.5/p3.5-r4-stability.md', '派单书'], ['docs/dispatch/reports/mvpr-stability.md', '交接报告']], branch: 'feat/mvpr-stability', worktree: 'E:\\Workteree\\SENKIRO\\mvpr-stability',
      relay: 'Gemini 4 Neon 留下未提交改动后额度用尽，总控另开 Claude 会话审读接手，只署 Claude。', decision: 'A6 查清为 WebKit 加载器日志，测试侧精确放过；关闭 A6、A7、A8、B8。',
    }],
    ['R6', '行政区几何单测冷启动超时', ['Claude'], 'parallel-7', [['1808808', '验收合入集成线']], {
      extras: [['docs/dispatch/phase-3.5/p3.5-r6-municipal-timeout.md', '派单书'], ['docs/dispatch/reports/mvpr-municipal-timeout.md', '交接报告']], branch: 'feat/mvpr-municipal-timeout', worktree: 'E:\\Workteree\\SENKIRO\\mvpr-municipal-timeout',
      decision: '先量后修：几何加载挪进 beforeAll，钩子上限 30 秒；关闭 A9。',
    }],
  ] },
];

// Round 2 is sealed at f21f272 (Wave 6 7/7) and merged into integration/phase-3.5-3d via 0502b01.
export const roundTwoEnd = 'f21f272';
export const roundThreeFork = 'b5a55e1';
// Where integration/phase-3.5-3d was sealed; phaseFourSyncs lists the merge that brought it in.
export const roundThreeEnd = 'bfdcecd';
export const roundThreeBoard = 'docs/dispatch/phase-3.5/3d-v2/board.json';
export const roundThreeDir = 'docs/dispatch/phase-3.5/3d-v2/';
export const roundThreeV3Board = 'docs/dispatch/phase-3.5/3d-v3/board.json';
export const roundThreeV3Dir = 'docs/dispatch/phase-3.5/3d-v3/';
export const roundThreeV1Dir = 'docs/dispatch/phase-3.5/3d/';

export const roundThreeV1Units = [
  ['3D-W0-S1', 'V1-W0', 'parallel-1', '空间授权、PLATEAU/GSI 基准与样本勘测', ['Gemini'], [['0be0a52', 'W0 空间基准合入']], 'docs/dispatch/reports/p35-3d-spatial-research.md', 'feat/p35-3d-spatial-research'],
  ['3D-W0-S2', 'V1-W0', 'parallel-2', '新大久保—新宿股道、9 点控制与门禁', ['Gemini'], [['1f9bc19', 'W0 股道证据合入']], 'docs/dispatch/reports/p35-3d-track-research.md', 'feat/p35-3d-track-research'],
  ['3D-W0-S3', 'V1-W0', 'parallel-3', 'E235 规格、四时段光照与相机规约', ['Gemini'], [['f93af36', 'W0 视觉规格合入']], 'docs/dispatch/reports/p35-3d-visual-research.md', 'feat/p35-3d-visual-research'],
  ['3D-W1-S1', 'V1-W1', 'parallel-1', 'rail-3d-core 契约、双精度轨迹与时钟', ['Codex'], [['176b280', 'W1 核心内核合入']], 'docs/dispatch/reports/p35-3d-core.md', 'feat/p35-3d-core'],
  ['3D-W1-S2', 'V1-W1', 'parallel-2', 'rail-3d-pipeline 与 data-tokyo-3d 分块', ['Gemini'], [['c137a52', 'W1 离线管线合入']], 'docs/dispatch/reports/p35-3d-pipeline.md', 'feat/p35-3d-pipeline'],
  ['3D-W1-S3', 'V1-W1', 'parallel-3', 'Blender 5.3.1 E235-000 编组与客舱 R1', ['Codex'], [['953d62c', 'E235 R1 资产合入']], 'docs/dispatch/reports/p35-3d-blender-e235.md', 'feat/p35-3d-blender-e235'],
  ['3D-W1-S4', 'V1-W1', 'parallel-4', 'Blender 重点站场与大ガード 18 件套 R1', ['Codex'], [['4e13468', '站场初版合入'], ['84e74b0', '站场写实 R1 18 件套合入']], 'docs/dispatch/reports/p35-3d-blender-station.md', 'feat/p35-3d-blender-station'],
  ['3D-W2-S1', 'V1-W2', 'parallel-1', '沿轨扫掠道床/接触网与三档站台装配', ['Gemini'], [['68a2d27', '沿轨建模合入'], ['c2e6307', 'R1 立柱与 JY16 适配']], 'docs/dispatch/reports/p35-3d-model-rail.md', 'feat/p35-3d-model-rail'],
  ['3D-W2-S2', 'V1-W2', 'parallel-2', '256 m 贴地街区与夜窗/高度编码街灯着色', ['Gemini'], [['76ec67e', '程序街区合入']], 'docs/dispatch/reports/p35-3d-model-city.md', 'feat/p35-3d-model-city'],
  ['3D-W2-S3', 'V1-W2', 'parallel-3', 'WebGL2 列车场景引擎、四时段光照与流式', ['Gemini'], [['8a167ef', '阶段一引擎合入'], ['b847d45', '阶段二实景总装合入'], ['692cb31', '前望遮挡与夜景补光修复']], 'docs/dispatch/reports/p35-3d-scene-engine.md', 'feat/p35-3d-scene-engine'],
  ['3D-W3-S1', 'V1-W34', 'parallel-1', '懒加载 3D 槽位、零圆角 HUD 与 14 番线联动', ['Gemini'], [['b53e8f3', 'Web 3D 接线合入']], 'docs/dispatch/reports/p35-3d-web-slice.md', 'feat/p35-3d-web-slice'],
  ['3D-W3-S2', 'V1-W34', 'parallel-2', '3D 回归压测、隔离 E2E 与四时段审片工具', ['Codex'], [['c260f08', 'QA 回归工具合入']], 'docs/dispatch/reports/p35-3d-qa-harness.md', 'feat/p35-3d-qa-harness'],
  ['3D-W4', 'V1-W34', 'parallel-3', '3D v1 性能门控清零与贴图材质隔离微修', ['Gemini'], [['80bad7c', 'v1 门控清零合入'], ['1212185', 'JY16/17 材质隔离微修']], 'docs/dispatch/reports/p35-3d-exit.md', 'feat/p35-3d-exit'],
];

export const roundThreeV2Merges = {
  'P3.5-3D-V2-W0-S1': [['e4f6513', '东京 7 区 PLATEAU 2025 实测源、CORS 直连结论与 CC0 台账']],
  'P3.5-3D-V2-W0-S2': [['0502b01', '双线合流（Wave 6 7/7）、JS Decode Worker 根治与 183.8 kB 入口']],
  'P3.5-3D-V2-W1-S1': [['14430c7', '东京都心 7 区真 PLATEAU 2025 流式、GSI 5m 地形与四时段城市着色器']],
  'P3.5-3D-V2-W1-S2': [['4bd906d', 'CC0 PBR 材质库、4 档 ATOS LED 点阵 Shader 与 N8AO/Bloom/物理天空']],
  'P3.5-3D-V2-W1-S3': [['ffe624d', '自由 3D 相机、清 10 处尖刺多车运行与站台状态机、足迹夜景光带']],
  'P3.5-3D-V2-W2-S1': [['f637999', '新宿大ガード、回忆横丁与 14 番线 R2 英雄景箱 GLB（2.41 MB）']],
  'P3.5-3D-V2-W2-S2': [['0f74a60', '涩谷十字路口、QFRONT/109/八公像/改札与高架 R2 英雄景箱 GLB（2.59 MB）']],
  'P3.5-3D-V2-W2-S3': [['9a9d308', '21 件 Blender 5.3.1 站台动态微件、高架与多车系编组 GLB（1.31 MiB）']],
  'P3.5-3D-V2-W3-S1': [['8191b62', 'V2 东京 3D 总装引擎 + 双模式控制舱、连续日照、8 枢纽飞跃与 184.0 kB 入口']],
  'P3.5-3D-V2-W3-S2': [['6828914', 'Wave 2 共享动态微件、多车系 GLB 编组与双英雄景箱总装接线']],
  'P3.5-3D-V2-W3-S3': [['103cc6a', 'WebGL2 双英雄景箱 PBR 写实材质升级、109 裁切对齐与 16 MiB 放宽']],
  'P3.5-3D-V2-W4': [['7705b00', '4 项 P0 视觉清零、2 段 60fps 录屏与 20 包 1,605 单测 / 47 E2E 终验封板']],
};

export const phaseFourBoard = 'docs/dispatch/phase-4/board.json';
export const phaseFourDir = 'docs/dispatch/phase-4/';
// Unit id -> [[merge SHA, label]], one entry per first-parent merge into integration/phase-4.
export const phaseFourMerges = {
  'P4-S14': [['f541905', '大阪全环与梅田区间接入 323 系']],
  'P4-S6-I': [
    ['2fc6d73', '大阪环状线站点判定与双向闭环修复'],
    ['4308654', '大阪全环线形与提取配置格式补正'],
    ['0b90232', '横滨海岸缺口修复及两桥候选复验'],
  ],
  'P4-S12-A': [['9856e1e', '学割、环线票、料金表与近郊区间']],
  'P4-S12-B': [['fc4042f', '九张版式样票与纪念馆发行标记']],
  'P4-S12-C': [['2294d05', '车票实物版式与资料来源']],
  'P4-S13': [['ac6b6ed', '四家时刻表接入路线页和站点页']],
  'P4-S8': [['a828350', '车型图鉴页与合并后的字体子集']],
  'P4-S5-A-R1': [
    ['b747d20', 'E235-1000 方向幕与车内屏按实拍重做'],
    ['f3e1e46', 'E235-1000 灯组按七个编成的实拍返工'],
    ['91337b9', 'E235-1000 前面方向幕按 336×48 点改正比例'],
    ['dbbdd94', 'E235-1000 侧面方向幕改成 4:1'],
    ['a5ed8ee', '外观 20 项对照实拍精修'],
  ],
  'P4-S6-D3': [['d31ab5c', '东京与大手町站内 3D 数据包']],
  'P4-S4': [
    ['e34aba2', '通票工作台、覆盖地图与账户同步界面'],
    ['feb4fe2', '返修：选站候选不再被上一次的计时器关掉'],
  ],
  'P4-S5-C': [
    ['f038945', 'E233-0 中央线快速六件车模'],
    ['c179f66', '阪急 9300 五件车模与涂装车模板'],
    ['13e8322', 'E233-0 灯组返工与阪急 9300 侧面屏比例'],
  ],
  'P4-S6-G1': [['41c94f9', '博多站内 3D 数据包与公共录入工具']],
  'P4-S7': [
    ['5439d11', '数据驱动的案内板引擎与两块 JR 西日本发车板'],
    ['8ca81b7', '其余发车标、站名标、导视牌与动态设施'],
  ],
  'P4-S6-E': [
    ['5e61635', '站台套件包契约、三十张实拍与尺寸依据'],
    ['d317dd5', '21 件地下站台模组出包'],
  ],
  'P4-S6-F': [
    ['ee1ab3c', '十处枢纽进契约与网页，路线避开第三家付费区'],
    ['b2a0ea0', '十三座统一路线规则、按地区列枢纽、涩谷坡道与已核实走法提示'],
    ['10283e7', '共用站台标注与报告'],
    ['a755b0f', '十三座枢纽与实景站台通用互跳'],
  ],
  'P4-S6-B1': [
    ['b47333c', '城市编译器：下载重试、断点续编与按字节解析 GML'],
    ['04094cc', '札幌、难波、梅田三城瓦片，超长建筑按瓦片边界切开'],
    ['0663785', '京都、横滨、名古屋三城瓦片与全环干跑'],
  ],
  'P4-S6-G4': [['69dd2a1', '涩谷站内 3D 数据包']],
  'P4-S6-G3': [['0766178', '池袋站内 3D 数据包']],
  'P4-S6-G2': [['88c8361', '品川站内 3D 数据包']],
  'P4-W0-R4': [
    ['9463714', 'N700S、225 系 100 番台与 E259 资料缺口'],
    ['0b2f8dd', '关东与新干线其余车型资料'],
    ['bb229a7', '三款车的灯组排布、默认车次核对与各车系补查'],
    ['7ca3067', '其余九款车的灯组排布与屏面比例'],
  ],
  'P4-W0-R5': [['1a9c913', '关西、中京与北海道十一款车资料']],
  'P4-S5-C3': [['3d62e0c', '清漆检查分三类车体'], ['85b8324', '225 系 100 番台五件车模'], ['a3ceb94', 'E259 五件车模与 E235-000 样本灯组'], ['16c1f5f', '第二批车模报告'], ['dd7cad5', 'E259 车内屏按公布时刻']],
  'P4-S5-F': [['174a679', '四款车的近中远三级分级包'], ['e2b9fd3', 'E259 的分级包'], ['8b8a53f', 'E235-1000 新包的分级包'], ['0ea6cf8', 'E233-3000 的分级包'], ['44fec5a', '五款车按新规则重出分级包'], ['48c9c42', '225 系重出，车门色带连续']],
  'P4-FIX1': [['23310c7', '站内 3D 关闭按钮与字体缺字'], ['2263630', '补 31 字，图鉴条数改为按目录计算']],
  'P4-S11': [['b2a05e2', '借道原因、官方图标记与半层通道'], ['39e5d52', '界面借道说明与半层图例'], ['823eed3', '新宿站外连接']],
  'P4-S5-H': [['ada300f', 'E233 系 3000 番台十三件车体']],
  'P4-S5-G': [['2d4ec46', 'Gemini 线：二十八款席位图，附 323、阪急 2300 与 PRiVACE']],
  'P4-S5-C2': [['d4c228d', 'Codex 收工交接'], ['fa20024', 'N700S 十六辆，未终审'], ['779ee9b', 'N700S 十六辆候选与分级']],
  'P4-S9': [['50186e4', '四家真实时刻表与查询']],
  'P4-S5-D1': [['b6129fb', '东急 2020 首轮源文件，未登记成品包']],
  'P4-S5-D2': [
    ['130e1a6', 'Gemini 三组共七款新车、Y500 和阪神 1000 返修'],
    ['799e8b5', 'Gemini 线：四款返修与三款新车'],
    ['96af6c5', '六款车跨线实拍复核记录（含阪急 9300）'],
  ],
  'P4-S5-E3': [['67352ac', 'Codex 线：转向架与车底设备，附车头曲面工具与分块编译']],
  'P4-S5-D3': [
    ['a4fdff6', 'Gemini 线：E353 与京阪 8000，外观待返修'],
    ['73b22df', 'E353 第二轮车头返修及分级'],
    ['8ea8171', '函馆 9600 首轮源文件，未登记成品包'],
    ['c431832', '函馆 9600 车内外显示修正及两车配置格式统一'],
  ],
  'P4-S10': [['3bc399f', '全国 JR 营业公里来源核对：没有可再分发的来源']],
  'P4-S5-R3': [['85dbf39', 'E233-0 按实拍复查，E233-3000 席位图车种']],
  'P4-S6-B': [
    ['6655438', 'M1：七条线路线形与封闭的地下站台'],
    ['36ae927', '六城实景、站台互跳、1:1 列车与分级'],
    ['deb254e', '测试从清单读车模版本'],
  ],
  'P4-W0-R7': [['95611ac', '二十款车的照片与参数缺口']],
  'P4-W0-R6': [['bf1d822', '涩谷、池袋、品川、博多站内图来源']],
  'P4-S6-D1': [
    ['edbf821', '名古屋与札幌（含大通）站内 3D 数据包'],
    ['e18cfdc', '穷举寻路用例时限放宽到 60 秒'],
  ],
  'P4-S6-D2': [['22ea288', '难波与三宫站内 3D 数据包']],
  'P4-W0-S1': [['3e02cf8', '同步、通票与长距离运价、仓外资源包契约 v1.3']],
  'P4-W0-R1': [['aeb6308', '首批六款车型的实车资料']],
  'P4-W0-R2': [['c238932', '长距离运价条文与八款通票条款']],
  'P4-S6-C': [['fd4f517', '京都、横滨、名古屋与大阪难波的城市包配置']],
  'P4-S5-A': [['7ce67e9', '车模工艺模板与 E235-1000 五节车']],
  'P4-S2': [['7884756', '自托管同步后端与同步客户端']],
  'P4-S3': [['b0e98b2', '长距离运价与八款通票回本引擎']],
  'P4-S6-A': [['c893d31', '横滨六社站内 3D 数据包']],
  'P4-S5-B': [['7cd30ca', '七款车的 2D 席位布局数据与 SVG 组件']],
  'P4-W0-R3': [['108c3c2', '五城 3D 数据、时刻表许可与六处枢纽站内图来源']],
  'P4-S1': [['fe71cff', '全国 9,515 站、1,898 市区町村与仓外瓦片包']],
};
// First-parent merges that bring in another integration line instead of a dispatch.
export const phaseFourSyncs = ['d128265', '0be377a'];
// The commit integration/phase-4 was cut from.
export const phaseFourFork = '38ba910';

export const roundThreeV3Merges = {
  'P3.5-3D-V3-W0': [['66bf5f8', '多城市 19 带空间与 SENK3D v1 契约 + 真拍 10 套 PBR 与 3 时段 HDRI 落盘硬门禁']],
  'P3.5-3D-V3-W1-S1': [['044c156', '多城市离线 3D 编译器、Worker 流式瓦片层与 53 瓦片/5,040 栋东京西实编包']],
  'P3.5-3D-V3-W1-S2': [['847ef11', '真拍 PBR DataArray、Ray-Boxed 室内视差、SSR、物理大气、双层街灯与 6 方向 3D 体积 GI 渲染引擎']],
  'P3.5-3D-V3-W1-S3': [['f1962ef', 'Float64 高斯轨道动力学、11 节刚体与 6 视角自由相机 + 连续扫掠轨道与 rail-v4 阳光遮蔽']],
  'P3.5-3D-V3-W1-S4': [
    ['af09575', 'Blender 5.3.1 一体化高精 E235-000 R1（1:1 扁长风挡/实车方向幕/驾驶室/客室/48 扇动画门）与多城通用站台高架套件'],
    ['a228690', 'R2 取消体积上限：2048² 双质感拉丝/喷砂不锈钢 PBR、屋顶天线/表示灯/扶手/标贴/熏黑玻璃（晋升 P4 全车系黄金标杆）'],
  ],
  'P3.5-3D-V3-W2-S1': [['1778633', '新宿↔原宿↔涩谷 1:1 垂直实景切片总装 R1（53 瓦片/5,040 栋零 404/R2 黄金 E235/6 视角 75–225 FPS）']],
  'P3.5-3D-V3-W3': [['1f3f7ec', '实机 6 项精修（代々木建筑/1:1 ATOS 与 E235 方向幕/晴空与蓝调/站内 3D 双向联动/半光 SSR 与拖影）+ 大阪/札幌实编与 Exit Gate 7/7 封板']],
  'P3.5-3D-V3-W4-S1': [['666188f', 'E235-000 实拍 1:1 并排前尾灯（外 2×2 白灯 + 内纵向竖条红尾灯）与静态 GLB 方向幕校准']],
  'P3.5-3D-V3-W4-S2': [['0e6262c', '连续曲线扫掠站台/统一花岗岩/SSR 前景防鬼影/JR 东日本 1:1 4国语站牌与无雾灯箱导视/ATOS 去假词/楼梯微提示与全屏站内 3D（9/9 封板）']],
};

export const roundTwoMerges = {
  'W3-S1': [['fd3eba9', '官方线路记号、站号与素材来源清单']],
  'W3-S2': [['270343d', '核对八家运营方和连络券实物票样']],
  'W3-S3': [['0fe712e', '全国底图、区域分层与数据边界']],
  'W3-S4': [['4251d80', 'Blender 管线、京阪试点与 Draco 压缩方案']],
  'W4-S1': [['b8f7452', '统一半屏与全屏布局'], ['691977d', '修复 Journey 切页镜位与 WebKit 回归']],
  'W4-S2': [['a34f070', '隐藏空栏、调整低缩放标签'], ['f446d4e', '接入官方与 Commons 线路记号']],
  'W4-S3': [['b5a55e1', '合并路线规划与票价查询，保留旧地址']],
  'W4-S4': [['b66138d', '车站优先录入与多段候选经路']],
  'W4-S5': [['b12ff9b', '整页足迹地图'], ['8e7a8a6', '全国底图与分层完成度'], ['8384902', '关东车站都县归属']],
  'W4-S6': [['147612b', '按运营方匹配仿真票面'], ['3bf9a7a', '补记票面契约版本']],
  'W4-S7': [['b229406', '移除特征表，六款车型精模按需加载']],
  'W5-S1': [['3fcd223', '线路记号与站号徽标接线'], ['bbb1ee5', '补齐录入界面线路记号']],
  'W5-S2': [['f869acb', '释放探测上下文、隔离 Windows 浏览器进程、核对资源请求与执行顺序']],
  'W5-S3': [['cee6b14', '足迹接入统一半屏与全屏布局']],
  'W5-S4': [['2860249', '九条原话与三轮复核，修正字体、半屏按钮和配属线路布局']],
  'W6-S1': [['242b8ec', '五条登记来源按行程方向切换，保留推导性质']],
  'W6-S2': [['da81cdb', '关东短标避让，手机首次选站避开抽屉'], ['b2a2a51', '修正 WebKit 拖动惯性导致的重选误触']],
  'W6-S3': [['d3141d0', '主动选择实乘、核对直通对端，三语许可可查原文']],
  'W6-S4': [['a0c7f00', '明确同票后匹配 JR 与私铁连络券，原子保存覆盖快照']],
  'W6-S5': [['10e0ebe', '单段纪念票详情优先显示可读站名，原站 ID 收纳于可键盘展开核对区']],
  'W6-S6': [['bbbf326', '按候选规则动态核验并补充三语车辆筛选范围说明']],
  'W6-S7': [['41e7588', '修复英日文下拉溢出、经由站占位裁切与 200% 缩放顶栏布局（Wave 6 封板）']],
};

// [merge, evidence file in round-2, Vitest passed, Playwright passed, skipped]
export const roundTwoChecks = [
  ['2860249', 'w5-s4-exit.md', 1263, 302, 2],
  ['242b8ec', 'w5-s4-exit.md', 1264, 305, 2],
  ['b2a2a51', 'w5-s4-exit.md', 1266, 313, 2],
  ['d3141d0', 'e1-e7-followup.md', 1272, 321, 2],
  ['a0c7f00', 'e1-e7-followup.md', 1283, 325, 2],
];

export const validationPoints = [
  ['P0-W0', '169a5bc', 0, /\|.*P0-W0.*已合并验收/, { reportCheck: true }],
  ['P0-S2', '86d3470', 'c0ae433', /merge verification/],
  ['P0-S1', '749c7d1', '2b22d76', /merge verification/],
  ['P0-S3', '717cd17', 'd0f432b', /Wave 1 complete/],
  ['P0-W2', 'fe6faf5', 0, /主控在合入点.*307 项/],
  ['P1-S2', '4e7fd8d', 1, /主控在合入点清缓存复跑.*364\/364/],
  ['P1-S1', 'ab33146', 1, /主控在合入点清缓存复跑.*384\/384/],
  ['P1-S3', '3ad443d', 1, /主控在 .*清缓存复跑.*486\/486/],
  ['P1-S4', '79d15e5', 1, /主控在合入点清缓存复跑.*503\/503/],
  ['P1-W2', '4618ba3', 1, /主控在合入点清缓存复跑.*544\/544/],
  ['P2-W0', '9348e1c', 2, /主控在合入点.*619\/619/],
  ['P2-S2', '0430c75', 2, /主控在 .*TURBO_FORCE.*692\/692/],
  ['P2-S3', '0276011', 2, /主控在 .*TURBO_FORCE.*738\/738/],
  ['P2-S2', 'ab5809e', 2, /主控在 .*TURBO_FORCE.*913\/913/],
  ['P2-S1', '08563b1', 2, /主控在 .*TURBO_FORCE.*920\/920/],
  ['P2-S2', 'd528d5d', 2, /主控在 .*TURBO_FORCE.*921\/921/],
  ['P2-D1', '5058e7b', 2, /主控在 .*TURBO_FORCE.*940\/940/],
  ['P2-D1', '70abefc', 2, /主控在 .*TURBO_FORCE.*932\/932/],
  // Gate 3 E2E total comes from the README's row 8 (全量 E2E 143 项), which has no N/N form.
  ['P3-W2', 'b9c4970', 3, /^\| 1 工程与回归 \| 通过/, { e2e: [143, 143] }],
  ['P3.5-W1-S4', 'd9afcee', '3.5', /合入点 `d9afcee`.*1055 项单测/],
  ['P3.5-W1-S2', 'e7e3c5f', '3.5', /合入点 `e7e3c5f`.*1061 项单测/],
  ['P3.5-W1-S5', '9f6358c', '3.5', /合入点 `9f6358c`.*1075 项单测/],
  ['P3.5-W1-S3', '1adb02d', '3.5', /合入点 `1adb02d`.*1084 项单测/],
  ['P3.5-W1-S1', 'b413d4d', '3.5', /合入点 `b413d4d`.*1111 项单测/],
  ['P3.5-W2', '2e6784b', '3.5', /合入点 `2e6784b`.*1127 项单测/, { e2e: [144, 144] }],
  ['P3.5-F1', 'dc2089b', '3.5', /合入点 `dc2089b`.*1134 项单测/, { e2e: [146, 146] }],
  ['P3.5-F2', 'ffde4a4', '3.5', /合入点 `ffde4a4`.*1144 项单测/, { e2e: [149, 149] }],
  ['P3.5-R2', '86aea8e', '3.5', /合入点 `86aea8e`.*1146 项单测/, { e2e: [151, 151] }],
  ['P3.5-R1', '59bfe24', '3.5', /合入点 `59bfe24`.*1146 项单测/, { e2e: [152, 152] }],
  ['P3.5-R3', '8a2863e', '3.5', /合入点 `8a2863e`.*1146 项单测/],
  ['P3.5-R5', '7ee4bf7', '3.5', /合入点 `7ee4bf7`.*1146 项单测/, { e2e: [153, 153] }],
  ['P3.5-R4', '7bea6bb', '3.5', /合入点 `7bea6bb`.*1151 项单测/, { e2e: [153, 153] }],
  ['P3.5-R6', '1808808', '3.5', /合入点 `1808808`.*1151 项单测/],
];

export const matrixSlices = [
  { id: 'P0-W1', units: ['P0-S1', 'P0-S2', 'P0-S3'] },
  { id: 'P1-W1', units: ['P1-S1', 'P1-S2', 'P1-S3'] },
  { id: 'P1-W2', units: ['P1-S4', 'P1-W2'] },
  { id: 'P2-W1', units: ['P2-D1', 'P2-S1', 'P2-S2', 'P2-S3'] },
];

export const readOnly = {
  'P0-S1': ['contracts'],
  'P0-S2': ['contracts'],
  'P0-S3': ['contracts'],
  'P1-S2': ['data-kansai'],
  'P1-W2': ['station-3d', 'data-stations'],
  'P2-S1': ['data-kansai', 'data-stations'],
  'P2-S2': ['data-kansai'],
};

export const sectionRefs = {
  'P0-W2': [[0, /^## 4\./]],
  'P1-S3': [[1, /^### 5\.5 /]],
  'P1-W2': [[1, /^### 5\.7 /], [1, /^### 5\.8 /]],
  'P2-W0': [[2, /^### 6\.1 /]],
  'P2-D1': [[2, /^### 6\.12 /], [2, /^### 6\.13 /]],
  'P2-S1': [[2, /^### 6\.10 /]],
  'P2-S2': [[2, /^### 6\.5 /], [2, /^### 6\.11 /]],
  'P2-S3': [[2, /^### 6\.7 /]],
};
