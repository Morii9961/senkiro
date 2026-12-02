export const phaseFiles = [0, 1, 2].map((phase) => 'docs/dispatch/phase-' + phase + '/README.md');
export const labScores = 'docs/lab-reports/scores.md';
export const statusFile = 'docs/status/project-status.json';
export const protocolFile = 'docs/dispatch/HANDOFF_PROTOCOL.md';
export const planFile = 'docs/plan-v1.0.md';
export const rescueGuide = 'docs/dispatch/phase-1/p1-s3-sol-round3-guide.md';
export const coordHandoff = 'docs/dispatch/phase-2/P2-COORD-HANDOFF-GEMINI.md';

export const labs = [
  { id: 'Lab A', folder: 'a-tokyo-atlas-fare', crew: [], worktree: 'E:\\SENKIRO（归档时）', migrate: ['P0-S1', 'P0-S3'] },
  { id: 'Lab B', folder: 'b-umeda-3d', crew: ['Codex'], worktree: 'E:\\SENKIRO\\labs\\_worktrees\\umeda-b', migrate: ['P0-S2', 'P0-S3'], modelEvidence: '梅田交接记录与 Codex Sol 实施历史' },
  { id: 'Lab C', folder: 'c-shinjuku-3d', crew: ['Claude'], migrate: ['P0-S2', 'P0-S3'], modelEvidence: '归档记录中的 Claude 联调分支' },
];

// Dispatch metadata interprets the cited records. Git owns all hashes, times, parents and paths.
export const phases = [
  { phase: 0, gate: '0f7b764', title: 'Monorepo 筑基', units: [
    ['Coord', '归档与冻结契约', ['Claude'], 'coord', [], { coords: ['a7d94cb'], worktree: 'E:\\SENKIRO\\worktrees\\integration-phase-0', brief: 'docs/01-domain-contract-v1.0.md' }],
    ['W0', '根工程与领域契约', ['Claude'], 'contract', [['0c2a18a', 'Wave 0 合入']]],
    ['S1', '领域内核、运价与 SQLite', ['Claude', 'Codex'], 'parallel-1', [['d8f67cf', '并线验收']], { relay: 'Claude 完成 M1，Codex 接手 M2/M3。' }],
    ['S2', '梅田／新宿与 3D 引擎', ['Claude', 'Codex'], 'parallel-2', [['6416d5e', '并线验收']], { relay: 'Claude 启动 M1，Codex 完成 M1 收尾至 M3。' }],
    ['S3', '三语 Web 壳与导视', ['Claude'], 'parallel-3', [['65a9af6', '并线验收']]],
    ['W2', '接线与 Exit Gate 0', ['Claude'], 'exit', [['eb77275', '验收合入集成线'], ['0f7b764', 'Exit Gate 0 → main', 'gate']]],
  ] },
  { phase: 1, gate: '45156b1', title: '京阪神 Atlas', units: [
    ['Coord', '冻结关西 ID 与瓦片规范', ['Gemini'], 'coord', [], { coords: ['734aa5a'], decision: '已有契约与车站接口覆盖需求，裁定跳过 P1-W0。' }],
    ['S1', '八社数据与离线 PMTiles', ['Gemini'], 'parallel-1', [['0f1e70e', '并线验收']]],
    ['S2', '交互图鉴与铁道百科', ['Claude'], 'parallel-2', [['82ea02a', '并线验收']]],
    ['S3', '京都四社枢纽与 R3 救援', ['Codex', 'Claude', 'Codex', 'Claude'], 'parallel-3', [['f71c62e', 'R3 指南救援合入'], ['8d94f82', 'Opus 验收开通']], {
      launch: '734aa5a', relay: 'Codex 前两轮交付 → Claude Opus 审查并发布指南 → Codex Sol 第三轮复做 → Claude Opus 验收修复。',
      extras: [[rescueGuide, '第三轮救援指南'], ['docs/design/station-style-v1.md', '三站统一风格定稿']],
      signals: [['f2511dc', 'R2 抑止退回'], ['bb118dd', 'Sol 第三轮交付']],
    }],
    ['S4', '三枢纽事实核查与打磨', ['Claude'], 'parallel-4', [['30a63d9', 'Wave 2 并线验收']]],
    ['W2', '京都接线与 Exit Gate 1', ['Claude'], 'exit', [['ac29690', '验收合入集成线'], ['45156b1', 'Exit Gate 1 → main', 'gate'], ['cca0715', '收尾与 Phase 2 移交', 'gate']]],
  ] },
  { phase: 2, title: 'Route + Tickets Core', units: [
    ['Coord', '发布契约与主控接力', ['Claude', 'Gemini'], 'coord', [], {
      coords: ['cdf45a0', 'c586b90', 'a4cf86c', '983073e', '6ee0bcf', '11356f1', 'b763646', '7115037', 'c52cfa7', '5d77039', '2dc6008', '2b84658', '5cbb642', 'fde8fc4', '8c98e6c', 'e84f659', 'a87e51e'],
      state: 'coord-running', decisionIds: ['phase2_wave0_decisions', 'phase2_model_assignment', 'wave1_all_parallel', 'coord_to_gemini'], extras: [[coordHandoff, '主控交接书']],
      relay: 'Claude 周额度将尽，按主控交接书交给 Gemini。',
    }],
    ['W0', '路由、频率与 Worker 契约', ['Codex'], 'contract', [['76fd655', 'Wave 0 合入']]],
    ['D1', '关西营业キロ、时刻与三语', ['Codex', 'Gemini', 'Codex'], 'parallel-4', [['3a58591', 'M1 营业キロ先行合入'], ['d163027', 'M2 / M3 数据合入'], ['0d15691', 'M3.1 真实数据联调']], {
      milestoneRefs: [['M3.1', '1aca694']], launch: 'a4cf86c', decisionIds: ['d1_m0_rulings', 'd1_m1_residual_nulls', 'through_boundary_handover', 'codex_quota_reset_w2'],
      relay: 'Codex 完成 M0/M1 与 M2 初版，Gemini 完成 M2/M3，Codex 接手 M3.1 并完成真实数据联调。',
    }],
    ['S1', 'RAPTOR 路由与直通边界', ['Codex', 'Gemini'], 'parallel-1', [['ca83558', 'M1–M3 路由引擎'], ['9976cce', 'M4 直通边界交接']], {
      milestoneRefs: [['M1', '58aee38'], ['M2', 'f8ee5aa'], ['M3', '38d5851']], decisionIds: ['s1_service_day_ruling', 'through_boundary_handover'], relay: 'Codex 实现 M1–M3，Gemini 执行 M4。',
    }],
    ['S2', '关西票价、座席与对账', ['Codex', 'Gemini'], 'parallel-2', [['c9f4f67', 'CR-01 座席档位特批'], ['19e738e', '关西运价合入'], ['cb88a69', 'Osaka Metro 漏项补丁']], {
      decisionIds: ['cr01_hinotori_tiers'], relay: 'Codex 完成 M1–M3，Gemini 接手 Osaka Metro 补丁。',
    }],
    ['S3', '方案比较、费用拆解与换乘', ['Claude'], 'parallel-3', [['bd9526c', 'Route / Tickets UI 合入']]],
    ['W2', 'Exit Gate 2 收官联调', ['Codex'], 'exit', [], {
      state: 'ready', decisionIds: ['w2_model_gemini', 'codex_quota_reset_w2'],
      decision: 'P2-D1 M3.1 已合入。S0–S5 前置齐备，验收仍待执行。',
    }],
  ] },
];

export const validationPoints = [
  ['P0-W0', '0c2a18a', 0, /\|.*P0-W0.*已合并验收/, { reportCheck: true }],
  ['P0-S2', '6416d5e', '6502354', /merge verification/],
  ['P0-S1', 'd8f67cf', '98cd371', /merge verification/],
  ['P0-S3', '65a9af6', '249e932', /Wave 1 complete/],
  ['P0-W2', 'eb77275', 0, /主控在合入点.*307 项/],
  ['P1-S2', '82ea02a', 1, /主控在合入点清缓存复跑.*364\/364/],
  ['P1-S1', '0f1e70e', 1, /主控在合入点清缓存复跑.*384\/384/],
  ['P1-S3', '8d94f82', 1, /主控在 .*清缓存复跑.*486\/486/],
  ['P1-S4', '30a63d9', 1, /主控在合入点清缓存复跑.*503\/503/],
  ['P1-W2', 'ac29690', 1, /主控在合入点清缓存复跑.*544\/544/],
  ['P2-W0', '76fd655', 2, /主控在合入点.*619\/619/],
  ['P2-S2', 'c9f4f67', 2, /主控在 .*TURBO_FORCE.*692\/692/],
  ['P2-S3', 'bd9526c', 2, /主控在 .*TURBO_FORCE.*738\/738/],
  ['P2-S2', '19e738e', 2, /主控在 .*TURBO_FORCE.*913\/913/],
  ['P2-S1', '9976cce', 2, /主控在 .*TURBO_FORCE.*920\/920/],
  ['P2-S2', 'cb88a69', 2, /主控在 .*TURBO_FORCE.*921\/921/],
  ['P2-D1', '0d15691', 2, /主控在 .*TURBO_FORCE.*940\/940/],
  ['P2-D1', 'd163027', 2, /主控在 .*TURBO_FORCE.*932\/932/],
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
