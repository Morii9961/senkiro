import type { Locale } from '@senkiro/contracts';

export interface Rail3dEntryMessages {
  readonly card: {
    readonly sectionTitle: string;
    readonly stamp: string;
    readonly routeTitle: string;
    readonly vehicleLabel: string;
    readonly vehicleValue: string;
    readonly fidelityLabel: string;
    readonly fidelityValue: string;
    readonly sourcesLabel: string;
    readonly sourcesValue: string;
    readonly disclaimer: string;
    readonly enterAction: string;
  };
  readonly shinjukuBridge: {
    readonly track14Title: string;
    readonly track14Note: string;
    readonly routeToNorthConcourse: string;
    readonly returnToPlatformTrain: string;
    readonly returnToAtlas: string;
    readonly streetExitTitle: string;
    readonly streetExitAction: string;
    readonly streetExitStepFreeBlocked: string;
  };
  readonly sandboxEntry: {
    readonly eyebrow: string;
    readonly title: string;
    readonly subtitle: string;
    readonly action: string;
    readonly compactAction: string;
  };
}

export const RAIL_3D_ENTRY_MESSAGES: Readonly<Record<Locale, Rail3dEntryMessages>> = {
  'zh-CN': {
    card: {
      sectionTitle: '3D 走廊视景',
      stamp: '示意',
      routeTitle: '山手线内环 · 新大久保 → 新宿（14 番线）',
      vehicleLabel: '代表车型',
      vehicleValue: 'E235-000（11 辆编组）',
      fidelityLabel: '停靠口径',
      fidelityValue: '示意进站（非实测停车位）',
      sourcesLabel: '数据来源',
      sourcesValue: 'PLATEAU 2025 · GSI DEM · 国土数值情报 N02\u201124',
      disclaimer: '※ 演示脚本，不生成乘车记录，不展示关东票价。',
      enterAction: '进入 3D 视景',
    },
    shinjukuBridge: {
      track14Title: 'JR 14 番线 · 山手线内环（13/14 岛台西侧）',
      track14Note: '已保留 14 番线上下文，不与 13 番线混淆。',
      routeToNorthConcourse: '查看至 B1F 北通道换乘指引',
      returnToPlatformTrain: '站台侧回看列车',
      returnToAtlas: '返回 2D Atlas',
      streetExitTitle: '已核实街面出口',
      streetExitAction: '从 {exit} 返回街面视景',
      streetExitStepFreeBlocked: '※ {exit} 无障碍状态未核实，无台阶模式不建议直出。',
    },
    sandboxEntry: {
      eyebrow: '3D 活铁道沙盘',
      title: '东京都心 7 区 3D 沙盘',
      subtitle: 'PLATEAU 2025 · 8 枢纽飞跃 · 连续日照 · 足迹夜景',
      action: '进入东京 3D 沙盘',
      compactAction: '东京 3D 沙盘',
    },
  },
  ja: {
    card: {
      sectionTitle: '3D 走行ビュー',
      stamp: '示意',
      routeTitle: '山手線内回り · 新大久保 → 新宿（14 番線）',
      vehicleLabel: '代表形式',
      vehicleValue: 'E235-000（11 両編成）',
      fidelityLabel: '停車基準',
      fidelityValue: '示意入線（実測停止位置ではありません）',
      sourcesLabel: '出典要約',
      sourcesValue: 'PLATEAU 2025 · 国土地理院 DEM · 国土数値情報 N02-24',
      disclaimer: '※ 演示スクリプトです。乗車記録の作成や運賃表示は行いません。',
      enterAction: '3D 走行ビューを開く',
    },
    shinjukuBridge: {
      track14Title: 'JR 14 番線 · 山手線内回り（13/14 番線ホーム）',
      track14Note: '14 番線コンテキストを保持しています（13 番線と分離）。',
      routeToNorthConcourse: 'B1F 北通路への乗換経路を見る',
      returnToPlatformTrain: 'ホーム視点で列車へ戻る',
      returnToAtlas: '2D Atlas へ戻る',
      streetExitTitle: '確認済み地上出口',
      streetExitAction: '{exit} から地上ビューへ戻る',
      streetExitStepFreeBlocked:
        '※ {exit} は段差なし経路が未確認のため無段差モードでは非推奨です。',
    },
    sandboxEntry: {
      eyebrow: '3D サンドボックス',
      title: '東京都心 7 区 3D 鉄道空間',
      subtitle: 'PLATEAU 2025 · 8 拠点飛行 · 連続日照 · 足跡夜景',
      action: '東京 3D 沙盤を開く',
      compactAction: '東京 3D 空間',
    },
  },
  en: {
    card: {
      sectionTitle: '3D Corridor View',
      stamp: 'Schematic',
      routeTitle: 'Yamanote Inner Loop · Shin-Okubo → Shinjuku (Track 14)',
      vehicleLabel: 'Representative train',
      vehicleValue: 'E235-000 (11-car consist)',
      fidelityLabel: 'Arrival fidelity',
      fidelityValue: 'Schematic arrival (not surveyed stop position)',
      sourcesLabel: 'Data sources',
      sourcesValue: 'PLATEAU 2025 · GSI DEM · MLIT N02-24',
      disclaimer: '※ Demo script only. Does not record a ride or quote Tokyo fares.',
      enterAction: 'Open 3D Corridor',
    },
    shinjukuBridge: {
      track14Title: 'JR Track 14 · Yamanote Inner Loop (13/14 Island)',
      track14Note: 'Track 14 context preserved separately from Track 13.',
      routeToNorthConcourse: 'Route to B1F North Concourse',
      returnToPlatformTrain: 'Return to Platform View',
      returnToAtlas: 'Return to 2D Atlas',
      streetExitTitle: 'Verified street exit',
      streetExitAction: 'Return to street view via {exit}',
      streetExitStepFreeBlocked:
        '※ Step-free status for {exit} is unverified; avoid direct exit in step-free mode.',
    },
    sandboxEntry: {
      eyebrow: '3D Sandbox',
      title: 'Tokyo Core 7-Ward 3D Sandbox',
      subtitle: 'PLATEAU 2025 · 8-hub fly-to · 24h solar · Footprint glow',
      action: 'Open Tokyo 3D Sandbox',
      compactAction: 'Tokyo 3D Sandbox',
    },
  },
};
