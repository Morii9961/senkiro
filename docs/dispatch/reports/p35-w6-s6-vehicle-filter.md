# Dispatch Report — P3.5-W6-S6 (原 E11)

- **Status**: `READY_FOR_MERGE`
- **Branch**: `feat/p35-w6-s6-vehicle-filter`
- **Worktree**: `E:\Workteree\SENKIRO\p35-w6-s6-vehicle-filter`
- **Integration Target**: `integration/phase-3.5`
- **Base Commit**: `75e8da35ae7dc0c1d08c92c72af3018a2802c739`
- **Code Commit**: `c74fca5a2b29cdba451923f5c87c2f83653b61c3`
- **Model Used**: `Gemini 4 Neon`
- **Evidence Directory**: `E:\Workteree\SENKIRO-evidence\2026-12-18\p35-w6-s6-vehicle-filter\`（仓外保存，未入库）

## 1. Owned Paths Check

- Modified/created files stay strictly inside `ownedPaths`: `YES`
- Output of `git diff --name-only 75e8da35ae7dc0c1d08c92c72af3018a2802c739...HEAD` (after report commit, includes the 5 owned paths below):
  - `apps/web/src/features/vehicles/VehicleGallery.tsx`
  - `apps/web/src/features/vehicles/vehicles-messages.ts`
  - `apps/web/tests/mvpr-vehicles/vehicles-mvpr.test.tsx`
  - `apps/web/tests/e2e/p35v2-vehicles.spec.ts`
  - `docs/dispatch/reports/p35-w6-s6-vehicle-filter.md`

## 2. Milestones Completed

- [x] **M1**: 核对 `E:\Workteree\SENKIRO\p35-w6-s6-vehicle-filter`、`feat/p35-w6-s6-vehicle-filter`、基线 `75e8da35ae7dc0c1d08c92c72af3018a2802c739` 与干净工作区，执行 `pnpm install --frozen-lockfile --ignore-scripts`；核实 `packages/rolling-stock/src/service-candidates.ts` 中 `SERVICE_CANDIDATE_RULES` 共 5 条规则（`jr-west:kanku-rapid`、`jr-west:kishuji-rapid`、`jr-west:haruka`、`jr-west:airport-local`、`jr-west:direct-rapid`），全部来自 `airport.md`，其 `lineIds` 均属于关西机场线走廊（`sk:line:kansai:jr-west-kansai-airport`、`sk:line:kansai:jr-west-hanwa`、`sk:line:kansai:jr-west-tokaido-express`），且筛选独立于已保存乘车记录。检索全库旧文案断言，确认仅 `apps/web/tests/mvpr-vehicles/vehicles-mvpr.test.tsx` 引用 `serviceFilterLabel` 文案。
- [x] **M2**: 在 `apps/web/src/features/vehicles/vehicles-messages.ts` 与 `VehicleGallery.tsx` 中：
  - 新增运行时 `isKansaiAirportServiceScopeOnly(SERVICE_CANDIDATE_RULES)` 校验，仅在规则 `lineIds` 确属关西机场线走廊时显示关西机场线限定文案，否则回退为通用已收录服务文案（不写死错误结论）。
  - 更新三语短标签（`按服务筛选（仅关西机场线）` / `種別で絞る（関西空港線のみ）` / `Filter by service (Kansai Airport only)`）及通过 `aria-describedby` 关联的 `[data-service-filter-scope]` 可访问提示，明确说明仅覆盖关西机场线相关服务候选且与已保存乘车记录无关。
  - 复用既有 `.controlField` / `.hintNote` 与 `alignContent: 'start'` 保持桌面两列齐平，未改动 `vehicles.module.css`、筛选候选逻辑、确认写入逻辑及 `W6-S3`（原 E7）的空选、无关 JR 排除与三语许可展示；`fonts:check` 核实新增三语字形零缺字（1,809 CJK 码位 100% 覆盖），未触发字体重建。
- [x] **M3**: 在 `apps/web/tests/mvpr-vehicles/vehicles-mvpr.test.tsx` 与 `apps/web/tests/e2e/p35v2-vehicles.spec.ts` 新增覆盖：
  - 空行程下中日英三语短标签、`aria-describedby` 关联、`[data-service-filter-scope]` 可见文本与无候选分区默认态；
  - 真实录入非机场线（JR 京都线 西大路 → 桂川）乘车记录后，筛选默认保持空选、卡片不暗示已实乘、切换及清除筛选恢复全量卡片，且 `W6-S3`（E7）京阪 8000 排除无关 JR 逻辑保持完整；
  - 1440×900 与 390×844 下键盘焦点可达、无横向溢出、范围提示无裁切。

## 3. Verification Results (Real Runs Only)

Turbo 缓存均显式隔离在 `$env:TURBO_CACHE_DIR = "E:\Workteree\SENKIRO\p35-w6-s6-vehicle-filter\.turbo\p35-w6-s6-cache"`。

- `pnpm install --frozen-lockfile --ignore-scripts` → Exit `0`（工作树内 16 个 workspace 项目就绪）
- `pnpm --filter @senkiro/web fonts:check` → Exit `0`（`fonts:check OK (9 subsets, 1809 CJK codepoints covered 100%).`）
- `pnpm exec biome check --write apps/web/src/features/vehicles/vehicles-messages.ts apps/web/src/features/vehicles/VehicleGallery.tsx apps/web/tests/mvpr-vehicles/vehicles-mvpr.test.tsx apps/web/tests/e2e/p35v2-vehicles.spec.ts` → Exit `0`（`Checked 4 files in 17ms. Fixed 1 file.`）
- `pnpm check`（含 `biome check --error-on-warnings .` 702 files 与 `turbo run typecheck` 15/15 包）→ Exit `0`（`15 successful, 15 total`）
- `pnpm --filter @senkiro/web test tests/mvpr-vehicles/vehicles-mvpr.test.tsx` → Exit `0`（`1 passed, 12 passed`）
- `pnpm --filter @senkiro/web test tests/mvpr-vehicles/vehicles-mvpr.test.tsx tests/journey-vehicles/vehicles-catalog.test.tsx` → `2 passed (2), 17 passed (17)`（在合并命令中与端口探测混用时末尾端口命令返非零，随后单独复跑 `vehicles-mvpr.test.tsx` 退出 `0`）
- `apps/web`: `pnpm exec vite build` → Exit `0`（`built in 1.42s`, `dist/index.html` SHA-256: `97C126F2D3884020D1E92EFD8BC9D01A56FFBAB0041503C42EC21BC1EC83FDB0`）
- `apps/web`（`$env:SENKIRO_E2E_PORT = '27815'`）: `pnpm exec playwright test p35v2-vehicles.spec.ts '--reporter=list,json' '--output=E:\Workteree\SENKIRO-evidence\2026-12-18\p35-w6-s6-vehicle-filter\e2e-artifacts'` → Exit `0`（`35 passed (3.5m)`：`chromium` 9/9、`chromium-software` 8/8、`firefox` 9/9、`webkit` 9/9；结果 JSON: `E:\Workteree\SENKIRO-evidence\2026-12-18\p35-w6-s6-vehicle-filter\e2e-vehicles.json`）
- 仓外同机位实拍（端口 `27816`，`vite preview` + Playwright Chromium）: `node 'E:\Workteree\SENKIRO-evidence\2026-12-18\p35-w6-s6-vehicle-filter\capture-shots.mjs'` → Exit `0`（生成 14 张截图并逐张打开核看通过）
- Unrun checks: 全量 15 包 `pnpm test`、全量 `test:e2e` 其他 spec（非本单写区/范围，交由主控合流后统一验收）。

## 4. 仓外截图索引与视觉核看

索引文件：`E:\Workteree\SENKIRO-evidence\2026-12-18\p35-w6-s6-vehicle-filter\shots\INDEX.md`（及 `index.json`）。14 张全部逐张打开核看，均零横向溢出、零控制台错误、无缺字/方块字/截断，明暗对比度与 1440/390 布局正常：

- `17-vehicles-zh-CN-1440-light.png` / `17-vehicles-zh-CN-1440-dark.png`（1440×900 简体中文明/暗，默认未选服务、6 卡未实乘，两列控件齐平）
- `17-vehicles-zh-CN-390-light.png` / `17-vehicles-zh-CN-390-dark.png`（390×844 简体中文明/暗，竖向堆叠自然、无溢出）
- `17-vehicles-ja-1440-light.png` / `17-vehicles-ja-1440-dark.png`（1440×900 日语明/暗，默认未选服务、无缺字）
- `17-vehicles-ja-390-light.png` / `17-vehicles-ja-390-dark.png`（390×844 日语明/暗，折行正常、无溢出）
- `17-vehicles-en-1440-light.png` / `17-vehicles-en-1440-dark.png`（1440×900 英语明/暗，两列齐平、对比清晰）
- `17-vehicles-en-390-light.png` / `17-vehicles-en-390-dark.png`（390×844 英语明/暗，折行正常、无溢出）
- `17-vehicles-filtered-zh-CN-1440-light.png` / `17-vehicles-filtered-zh-CN-390-light.png`（选择 `jr-west:kanku-rapid` 交互态，仅列 223/225 候选与证据边界框，卡片仍显示未确认实乘）

## 5. Contract Requests (if any)

- None.

## 6. Open-Source & Honesty Self-Check

- [x] No API keys, tokens, `.env` or `data/raw/` committed
- [x] No fabricated station/fare/schedule facts; scope hint derives dynamically from `SERVICE_CANDIDATE_RULES`
- [x] Evidence screenshots & capture script stored strictly outside the repo; local production preview automation not claimed as physical mobile device or human sign-off

## 7. Unverified Boundaries

- 浏览器验证与截图均基于 Windows 桌面端 Playwright + `vite preview` 模拟（1440×900 与 390×844 视口），未在真实手机/平板、非 Windows 系统、其他 GPU 或线上环境验证，亦未替代人工签收。
- 本单仅跑了车辆图鉴相关定点单测与 `p35v2-vehicles.spec.ts`，未跑全仓 15 包 `pnpm test` 及其他模块 E2E。
- 尚未合并至 `integration/phase-3.5`，未推送远端，等待主控 P3.5-Coord（Gemini 4 Neon）核验合入。
