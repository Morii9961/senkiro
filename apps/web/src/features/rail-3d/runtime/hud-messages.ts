import type { Locale, RailSceneCamera } from '@senkiro/contracts';
import type {
  Rail3dLightingPreset,
  Rail3dQualityTier,
  Rail3dSideWindowSide,
} from '../rail-3d-store.ts';

export type Rail3dFallbackKind =
  | 'unsupported_corridor'
  | 'version_incompatible'
  | 'webgl2_unavailable'
  | 'context_lost'
  | 'bad_tile'
  | 'runtime_error';

export interface Rail3dHudMessages {
  readonly placard: {
    readonly lineLabel: string;
    readonly routeTitle: string;
    readonly stampSchematic: string;
    readonly notice: string;
    readonly sourcesButton: string;
    readonly exitButton: string;
    readonly assetFallbackNote: string;
    readonly tileDegradedNote: string;
  };
  readonly playback: {
    readonly play: string;
    readonly pause: string;
    readonly seekLabel: string;
    readonly checkpoints: {
      readonly K0: string;
      readonly K1: string;
      readonly K2: string;
      readonly K3: string;
      readonly K4: string;
    };
    readonly statusRunning: string;
    readonly statusPaused: string;
    readonly statusArrived: string;
  };
  readonly cameras: {
    readonly groupLabel: string;
    readonly labels: Record<RailSceneCamera, string>;
    readonly sideWindowGroupLabel: string;
    readonly sideWindowSides: Record<Rail3dSideWindowSide, string>;
  };
  readonly lighting: {
    readonly groupLabel: string;
    readonly labels: Record<Rail3dLightingPreset, string>;
  };
  readonly quality: {
    readonly groupLabel: string;
    readonly labels: Record<Rail3dQualityTier, string>;
  };
  readonly arrival: {
    readonly title: string;
    readonly subtitle: string;
    readonly enterStation: string;
    readonly inspectPlatform: string;
  };
  readonly attribution: {
    readonly title: string;
    readonly close: string;
    readonly honestyHeading: string;
    readonly honestyBody: string;
    readonly dataNatureLabel: string;
    readonly verifiedAtLabel: string;
    readonly attributionsHeading: string;
    readonly sourcesHeading: string;
    readonly licenseLabel: string;
  };
  readonly fallback: {
    readonly titles: Record<Rail3dFallbackKind, string>;
    readonly descriptions: Record<Rail3dFallbackKind, string>;
    readonly returnAtlas: string;
    readonly openShinjuku2d: string;
    readonly retry: string;
  };
}

export const RAIL_3D_HUD_MESSAGES: Readonly<Record<Locale, Rail3dHudMessages>> = {
  'zh-CN': {
    placard: {
      lineLabel: 'JR 东日本 · 山手线内环',
      routeTitle: '新大久保 JY16 → 新宿 JY17（14 番线）',
      stampSchematic: '示意',
      notice: '※ 演示脚本 · 代表车型 E235-000 · 示意进站（非实测停车位）',
      sourcesButton: '来源与归因',
      exitButton: '返回线网 (Esc)',
      assetFallbackNote: '※ 部分精模未就绪，已自动保持程序化几何兜底',
      tileDegradedNote: '※ 显存预算保护已触发，远景瓦片自动降级',
    },
    playback: {
      play: '播放',
      pause: '暂停',
      seekLabel: '脚本运行进度',
      checkpoints: {
        K0: '发车',
        K1: '起步',
        K2: '途中',
        K3: '入站',
        K4: '停靠',
      },
      statusRunning: '演示运行中',
      statusPaused: '已暂停',
      statusArrived: '已示意停靠 · 14 番线',
    },
    cameras: {
      groupLabel: '固定机位',
      labels: {
        forward: '前望视角',
        side_window: '车窗视角',
        platform_side: '站台观察',
      },
      sideWindowGroupLabel: '车窗朝向',
      sideWindowSides: {
        left: '左窗 · 14 番线侧',
        right: '右窗 · 西新宿侧',
      },
    },
    lighting: {
      groupLabel: '时段光照（2026-10-15 新宿）',
      labels: {
        noon: '正午',
        sunset: '落日',
        blue_hour: '蓝调',
        night: '夜景',
      },
    },
    quality: {
      groupLabel: '画质档位',
      labels: {
        compat: '兼容',
        default: '默认',
        high: '高档',
      },
    },
    arrival: {
      title: '新宿 JY17 · 14 番线（示意停靠）',
      subtitle:
        '14 番线暂无实测停车位与屏蔽门同步依据，已保持车门闭合；可切入站内 1F 查看 13/14 岛台与 B1F 北通道换乘。',
      enterStation: '进入新宿站 1F · 14 番线站内导览',
      inspectPlatform: '切换站台观察',
    },
    attribution: {
      title: '3D 走廊来源、许可与口径披露',
      close: '关闭',
      honestyHeading: '诚实口径与门闸控（D3D-1）',
      honestyBody:
        '轨顶实测高程未公开（railTopElevationM = null），当前按 GSI DEM 与控制点构造示意纵断；新宿 14 番线尚未安装屏蔽门且缺实测停车位表，禁用同步开门特写；不展示关东虚构票价，也不自动写入乘车记录。',
      dataNatureLabel: '数据性质',
      verifiedAtLabel: '最近核验',
      attributionsHeading: '必需署名清单（7 项）',
      sourcesHeading: '已核验原始数据源',
      licenseLabel: '许可',
    },
    fallback: {
      titles: {
        unsupported_corridor: '当前区间未接入 3D 视景',
        version_incompatible: '3D 场景版本不兼容',
        webgl2_unavailable: '浏览器未启用 WebGL2，已隔离降级',
        context_lost: 'WebGL 渲染上下文已中断',
        bad_tile: '走廊空间数据异常，已安全停止渲染',
        runtime_error: '3D 走廊渲染发生故障，已安全隔离',
      },
      descriptions: {
        unsupported_corridor:
          '该链接指定的区间不在当前已核验 3D 覆盖清单内。原有 2D Atlas 与关西线路/票价业务未受影响。',
        version_incompatible:
          '链接要求的场景版本与当前发布版本（1.0.0）不一致，已禁止精确回放以防止空间错位。',
        webgl2_unavailable:
          '当前环境无法创建 WebGL2 上下文。您可以立即退回 2D Atlas，或打开新宿站内 2D 平面图继续查看换乘。',
        context_lost:
          '图形驱动或标签页切换导致 WebGL 上下文丢失。等待恢复或立即返回 2D Atlas 与站内平面图。',
        bad_tile: '检测到空间分块完整性异常，已中止 3D 场景渲染并保护业务状态。',
        runtime_error: '3D 视口运行异常已被隔离，不影响 2D 线网地图与关西路由/运价功能。',
      },
      returnAtlas: '返回 2D Atlas',
      openShinjuku2d: '打开新宿站内 2D/3D 导览',
      retry: '重试加载',
    },
  },
  ja: {
    placard: {
      lineLabel: 'JR 東日本 · 山手線内回り',
      routeTitle: '新大久保 JY16 → 新宿 JY17（14 番線）',
      stampSchematic: '示意',
      notice: '※ 演示スクリプト · 代表形式 E235-000 · 示意入線（実測停止位置ではありません）',
      sourcesButton: '出典・帰属',
      exitButton: '路線図へ戻る (Esc)',
      assetFallbackNote: '※ 一部精細モデル未読込のため手続き形状で代替表示中',
      tileDegradedNote: '※ GPU メモリ保護のため遠景タイルを自動縮退中',
    },
    playback: {
      play: '再生',
      pause: '一時停止',
      seekLabel: 'スクリプト進行位置',
      checkpoints: {
        K0: '発車',
        K1: '加速',
        K2: '途中',
        K3: '進入',
        K4: '停車',
      },
      statusRunning: '演示再生中',
      statusPaused: '一時停止',
      statusArrived: '示意停車 · 14 番線',
    },
    cameras: {
      groupLabel: '固定視点',
      labels: {
        forward: '前面展望',
        side_window: '車窓ビュー',
        platform_side: 'ホーム視点',
      },
      sideWindowGroupLabel: '車窓の向き',
      sideWindowSides: {
        left: '左窓 · 14 番線側',
        right: '右窓 · 西新宿側',
      },
    },
    lighting: {
      groupLabel: '時間帯（2026-10-15 新宿）',
      labels: {
        noon: '正午',
        sunset: '日没',
        blue_hour: '薄暮',
        night: '夜景',
      },
    },
    quality: {
      groupLabel: '画質',
      labels: {
        compat: '互換',
        default: '標準',
        high: '高画質',
      },
    },
    arrival: {
      title: '新宿 JY17 · 14 番線（示意停車）',
      subtitle:
        '14 番線は実測停止位置とホームドア同期根拠が未確認のためドア閉扉を維持しています。駅構内 1F で 13/14 番線ホームと B1F 北通路の乗換を確認できます。',
      enterStation: '新宿駅 1F · 14 番線構内案内へ',
      inspectPlatform: 'ホーム視点へ切替',
    },
    attribution: {
      title: '3D 走行ビュー出典・ライセンス・方針',
      close: '閉じる',
      honestyHeading: '正確性開示とドア同期制御（D3D-1）',
      honestyBody:
        '実測レール天端高は未公開（railTopElevationM = null）のため GSI DEM と制御点から示意縦断を構成しています。新宿 14 番線はホームドア未設置かつ停止位置未実測のため同期開扉を無効化し、関東運賃の仮表示や自動乗車記録は行いません。',
      dataNatureLabel: 'データ種別',
      verifiedAtLabel: '最終確認日',
      attributionsHeading: '必須帰属表示（7 件）',
      sourcesHeading: '確認済みデータソース',
      licenseLabel: 'ライセンス',
    },
    fallback: {
      titles: {
        unsupported_corridor: 'この区間は 3D ビュー未対応です',
        version_incompatible: '3D シーンバージョン不一致',
        webgl2_unavailable: 'WebGL2 を利用できないため縮退表示しました',
        context_lost: 'WebGL コンテキストが失われました',
        bad_tile: '空間タイル検証エラーのため描画を停止しました',
        runtime_error: '3D ビューの障害を隔離しました',
      },
      descriptions: {
        unsupported_corridor:
          '指定された区間は確認済み 3D カバレッジに含まれていません。2D Atlas や関西経路検索はそのまま利用できます。',
        version_incompatible:
          'リンク指定のシーンバージョンが現行（1.0.0）と一致しないため精密再生を停止しました。',
        webgl2_unavailable:
          'この環境では WebGL2 を初期化できません。2D Atlas または新宿駅構内 2D 平面図へすぐ切り替えられます。',
        context_lost:
          'GPU コンテキストが中断されました。復帰を待つか 2D Atlas・駅構内図へ戻ってください。',
        bad_tile: '空間データの不整合を検出したため 3D 描画を安全に停止しました。',
        runtime_error: '3D ビュー内の例外は隔離されており、2D 路線図と関西機能に影響しません。',
      },
      returnAtlas: '2D Atlas へ戻る',
      openShinjuku2d: '新宿駅構内 2D/3D 案内を開く',
      retry: '再試行',
    },
  },
  en: {
    placard: {
      lineLabel: 'JR East · Yamanote Inner Loop',
      routeTitle: 'Shin-Okubo JY16 → Shinjuku JY17 (Track 14)',
      stampSchematic: 'Schematic',
      notice: '※ Demo script · E235-000 representative train · Schematic arrival (not surveyed)',
      sourcesButton: 'Sources & Credits',
      exitButton: 'Back to Atlas (Esc)',
      assetFallbackNote: '※ Some hero GLBs unavailable; procedural/parametric geometry active',
      tileDegradedNote: '※ GPU memory guard active; distant tiles trimmed',
    },
    playback: {
      play: 'Play',
      pause: 'Pause',
      seekLabel: 'Script timeline progress',
      checkpoints: {
        K0: 'Depart',
        K1: 'Start',
        K2: 'Midway',
        K3: 'Approach',
        K4: 'Stopped',
      },
      statusRunning: 'Demo running',
      statusPaused: 'Paused',
      statusArrived: 'Schematic stop · Track 14',
    },
    cameras: {
      groupLabel: 'Fixed cameras',
      labels: {
        forward: 'Forward View',
        side_window: 'Side Window',
        platform_side: 'Platform View',
      },
      sideWindowGroupLabel: 'Window side',
      sideWindowSides: {
        left: 'Left · Track 14 side',
        right: 'Right · West Shinjuku side',
      },
    },
    lighting: {
      groupLabel: 'Solar period (2026-10-15 Shinjuku)',
      labels: {
        noon: 'Noon',
        sunset: 'Sunset',
        blue_hour: 'Blue Hour',
        night: 'Night',
      },
    },
    quality: {
      groupLabel: 'Quality tier',
      labels: {
        compat: 'Compat',
        default: 'Default',
        high: 'High',
      },
    },
    arrival: {
      title: 'Shinjuku JY17 · Track 14 (Schematic stop)',
      subtitle:
        'Surveyed stop position and platform-door sync are unverified (D3D-1), so doors remain closed. Continue to Shinjuku 1F Station Explorer for Platform 13/14 and B1F North Concourse transfer.',
      enterStation: 'Enter Shinjuku 1F · Track 14 Guide',
      inspectPlatform: 'Switch to Platform View',
    },
    attribution: {
      title: '3D Corridor Sources, Licenses & Honesty Disclosure',
      close: 'Close',
      honestyHeading: 'Honesty Scope & Door Sync Gate (D3D-1)',
      honestyBody:
        'Surveyed rail-top elevation is unavailable (railTopElevationM = null); the profile is schematic from GSI DEM and control points. Shinjuku Track 14 has no installed platform doors and no surveyed stop table, so synchronized door closeups are disabled. No Tokyo fares are fabricated and no rides are auto-logged.',
      dataNatureLabel: 'Data nature',
      verifiedAtLabel: 'Last verified',
      attributionsHeading: 'Required Attributions (7)',
      sourcesHeading: 'Verified Data Sources',
      licenseLabel: 'License',
    },
    fallback: {
      titles: {
        unsupported_corridor: '3D corridor is not available for this segment',
        version_incompatible: 'Incompatible 3D scene version',
        webgl2_unavailable: 'WebGL2 unavailable — degraded safely',
        context_lost: 'WebGL context was lost',
        bad_tile: 'Corridor spatial tile check failed',
        runtime_error: '3D viewport fault isolated',
      },
      descriptions: {
        unsupported_corridor:
          'This corridor is outside the verified 3D coverage table. 2D Atlas and Kansai routing remain unaffected.',
        version_incompatible:
          'The requested scene version does not match published version 1.0.0; exact replay is blocked to avoid spatial mismatch.',
        webgl2_unavailable:
          'This browser cannot create a WebGL2 context. Return to 2D Atlas or open the Shinjuku 2D station floor plan immediately.',
        context_lost:
          'The GPU context was interrupted. Wait for recovery or return immediately to 2D Atlas / station floor plan.',
        bad_tile:
          'A corridor spatial chunk failed integrity verification; 3D rendering was stopped safely.',
        runtime_error:
          'The 3D viewport encountered an error and has been isolated without affecting 2D Atlas or Kansai services.',
      },
      returnAtlas: 'Return to 2D Atlas',
      openShinjuku2d: 'Open Shinjuku 2D/3D Guide',
      retry: 'Retry',
    },
  },
};
