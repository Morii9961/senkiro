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
  | 'missing_pack'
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
  readonly v2: {
    readonly modes: {
      readonly groupLabel: string;
      readonly sandbox: string;
      readonly diorama: string;
      readonly subCorridor: string;
      readonly subShinjukuDiorama: string;
      readonly subShibuyaDiorama: string;
    };
    readonly sandboxPlacard: {
      readonly eyebrow: string;
      readonly title: string;
      readonly stampSimulated: string;
      readonly notice: string;
      readonly offlineNotice: string;
    };
    readonly dioramaPlacard: {
      readonly shinjukuTitle: string;
      readonly shibuyaTitle: string;
      readonly mountedNotice: string;
      readonly shinjukuPlace: string;
      readonly shibuyaPlace: string;
      readonly baseOnlyNotice: string;
      readonly freeCameraHint: string;
      readonly resetCamera: string;
      readonly enterShinjukuGuide: string;
    };
    readonly hubs: {
      readonly groupLabel: string;
      readonly flyToPrefix: string;
    };
    readonly shots: {
      readonly groupLabel: string;
      readonly forward: string;
      readonly side_window: string;
      readonly platform: string;
      /** Shibuya's `platform` shot frames Hachiko Square, not a platform. */
      readonly platformShibuya: string;
      readonly street_corner: string;
      readonly aerial: string;
    };
    readonly solar: {
      readonly sliderLabel: string;
      readonly jstUnit: string;
    };
    readonly footprint: {
      readonly toggleLabel: string;
      readonly litCount: string;
      readonly emptyCount: string;
      readonly offLabel: string;
    };
    readonly follow: {
      readonly title: string;
      readonly followFirstAction: string;
      readonly releaseAction: string;
      readonly seriesLabel: string;
      readonly carsUnit: string;
      readonly speedLabel: string;
      readonly phaseRunning: string;
      readonly phaseDwelling: string;
      readonly modeTag: string;
    };
    readonly liveBoard: {
      readonly heading: string;
      readonly honestyTag: string;
      readonly phaseIdle: string;
      readonly phaseApproaching: string;
      readonly phaseStopped: string;
      readonly phaseDeparting: string;
      readonly nextLabel: string;
      readonly followingLabel: string;
      readonly signalLabel: string;
      readonly signalGreen: string;
      readonly signalRed: string;
      readonly secondsUnit: string;
      readonly noTrackNumber: string;
    };
    readonly sim: {
      readonly play: string;
      readonly pause: string;
      readonly speedLabel: string;
    };
    readonly attributionV2: {
      readonly heading: string;
      readonly plateauLabel: string;
      readonly gsiLabel: string;
      readonly polyHavenLabel: string;
      readonly yamanoteHeading: string;
      readonly yamanoteSummary: string;
      readonly missingStationsLabel: string;
      readonly straightChordsLabel: string;
      readonly straightChordsValue: string;
    };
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
        missing_pack: '缺少这座城市的 3D 数据包',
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
        missing_pack:
          '这条线路的街区、车站或列车模型没有安装在当前环境，因此不显示任何替代画面。可以换一座城市，或返回 2D 地图。',
        runtime_error: '3D 视口运行异常已被隔离，不影响 2D 线网地图与关西路由/运价功能。',
      },
      returnAtlas: '返回 2D Atlas',
      openShinjuku2d: '打开新宿站内 2D/3D 导览',
      retry: '重试加载',
    },
    v2: {
      modes: {
        groupLabel: '3D 视景模式',
        sandbox: '东京都心 3D 沙盘',
        diorama: '景箱 / 走廊精览',
        subCorridor: '新大久保→新宿走廊',
        subShinjukuDiorama: '新宿景箱（自由环顾）',
        subShibuyaDiorama: '涩谷景箱（自由环顾）',
      },
      sandboxPlacard: {
        eyebrow: 'TOKYO CORE · PLATEAU 2025 · 7 区实景沙盘',
        title: '东京都心 3D 活铁道沙盘',
        stampSimulated: '频次推演',
        notice:
          '※ 山手环（仓内 23/30 站）与中央快速频次推演 · 轨顶未实测 · 门同步关闭 · 左拖旋转 / 右拖平移 / 滚轮缩放 / 点击跟车',
        offlineNotice: '※ 离线或外部瓦片受限，已自动保持清理后铁道骨架、多车运行与物理天空兜底',
      },
      dioramaPlacard: {
        shinjukuTitle: '新宿 JY17 · 14 番线英雄景箱',
        shibuyaTitle: '涩谷 JY20 · 山手线英雄景箱',
        mountedNotice: '※ 精细景箱 · {place}，四周为 PLATEAU 2025 真实城市底座',
        shinjukuPlace: '新宿大ガード、回忆横丁与 14 番线',
        shibuyaPlace: '涩谷十字路口、109 与八公广场',
        baseOnlyNotice:
          '※ 当前显示 PLATEAU 2025 真实城市底座与既有机位（精细景箱加载中或暂不可用），可 360° 自由环绕与转头',
        freeCameraHint: '自由环绕已解锁 · 拖拽旋转 / 滚轮缩放',
        resetCamera: '复位视角',
        enterShinjukuGuide: '进入新宿站 1F · 14 番线站内导览',
      },
      hubs: {
        groupLabel: '8 大枢纽飞跃',
        flyToPrefix: '飞往',
      },
      shots: {
        groupLabel: '自由景箱机位',
        forward: '前望',
        side_window: '车窗',
        platform: '站台环顾',
        platformShibuya: '广场环顾',
        street_corner: '街角',
        aerial: '俯瞰',
      },
      solar: {
        sliderLabel: '连续日照时间（00:00–24:00 JST）',
        jstUnit: 'JST',
      },
      footprint: {
        toggleLabel: '实乘足迹夜景发光',
        litCount: '已点亮 {count} 区间',
        emptyCount: '实乘 0 区间',
        offLabel: '已关闭',
      },
      follow: {
        title: '列车跟车展签',
        followFirstAction: '跟车山手内环',
        releaseAction: '解除跟车',
        seriesLabel: '代表车型',
        carsUnit: '辆编组',
        speedLabel: '推演速度',
        phaseRunning: '区间运行中',
        phaseDwelling: '站内停靠中',
        modeTag: '频次推演（非真实时刻表）',
      },
      liveBoard: {
        heading: '站台实时发车标',
        honestyTag: '频次推演 · 轨顶未实测 · 门同步关闭',
        phaseIdle: '待机',
        phaseApproaching: '即将进站',
        phaseStopped: '停靠中',
        phaseDeparting: '发车中',
        nextLabel: '先发',
        followingLabel: '次发',
        signalLabel: '出发信号',
        signalGreen: '进行',
        signalRed: '停止',
        secondsUnit: '秒',
        noTrackNumber: '番线未核实',
      },
      sim: {
        play: '运行',
        pause: '暂停',
        speedLabel: '推演倍率',
      },
      attributionV2: {
        heading: 'V2 东京 3D 沙盘数据源（7 区 PLATEAU + GSI DEM + CC0 PBR）',
        plateauLabel: '建筑群（7 区 60 组 URL）',
        gsiLabel: '地形高程（5m/10m DEM）',
        polyHavenLabel: 'PBR 材质与 4 时段 HDRI',
        yamanoteHeading: '山手线数据边界与诚实披露',
        yamanoteSummary:
          '当前仓内山手线闭环含 23 / 30 站（东半环借用东北/东海道走廊），不做未收录站点的虚构插值。',
        missingStationsLabel: '明确缺失 7 站',
        straightChordsLabel: '3 段两点直线弦',
        straightChordsValue: '日暮里 → 上野 · 上野 → 秋叶原 · 东京 → 新桥（均为原始两点直连）',
      },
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
        missing_pack: 'この都市の 3D データがありません',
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
        missing_pack:
          'この路線の街区、駅、車両のデータがこの環境に入っていないため、代わりの画面は表示しません。別の都市を選ぶか、2D 地図へ戻ってください。',
        runtime_error: '3D ビュー内の例外は隔離されており、2D 路線図と関西機能に影響しません。',
      },
      returnAtlas: '2D Atlas へ戻る',
      openShinjuku2d: '新宿駅構内 2D/3D 案内を開く',
      retry: '再試行',
    },
    v2: {
      modes: {
        groupLabel: '3D モード切替',
        sandbox: '東京都心 3D サンドボックス',
        diorama: 'ジオラマ / 走行精覧',
        subCorridor: '新大久保→新宿走行',
        subShinjukuDiorama: '新宿ジオラマ（自由視点）',
        subShibuyaDiorama: '渋谷ジオラマ（自由視点）',
      },
      sandboxPlacard: {
        eyebrow: 'TOKYO CORE · PLATEAU 2025 · 7 区実景空間',
        title: '東京都心 3D 活鉄道サンドボックス',
        stampSimulated: '頻度推演',
        notice:
          '※ 山手線（収録 23/30 駅）と中央快速の頻度シミュレーション · レール天端高未実測 · ドア同期無効 · ドラッグ回転 / クリック追従',
        offlineNotice:
          '※ オフラインまたは外部タイル取得制限のため、整理済み線路骨格と物理空で代替表示中',
      },
      dioramaPlacard: {
        shinjukuTitle: '新宿 JY17 · 14 番線ジオラマ',
        shibuyaTitle: '渋谷 JY20 · 山手線ジオラマ',
        mountedNotice: '※ 精細ジオラマ · {place}、周囲は PLATEAU 2025 の実在都市ベース',
        shinjukuPlace: '新宿大ガード・思い出横丁・14 番線',
        shibuyaPlace: '渋谷スクランブル交差点・109・ハチ公前広場',
        baseOnlyNotice:
          '※ PLATEAU 2025 実在都市ベースと既存視点を表示中（精細ジオラマは読込中または利用不可）。360° 自由視点・首振り可',
        freeCameraHint: '自由視点解放中 · ドラッグ回転 / ホイール拡縮',
        resetCamera: '視点リセット',
        enterShinjukuGuide: '新宿駅 1F · 14 番線構内案内へ',
      },
      hubs: {
        groupLabel: '8 大拠点ジャンプ',
        flyToPrefix: '移動',
      },
      shots: {
        groupLabel: '自由ジオラマ視点',
        forward: '前面',
        side_window: '車窓',
        platform: 'ホーム見回し',
        platformShibuya: 'ハチ公前',
        street_corner: '街角',
        aerial: '俯瞰',
      },
      solar: {
        sliderLabel: '連続日照時刻（00:00–24:00 JST）',
        jstUnit: 'JST',
      },
      footprint: {
        toggleLabel: '乗車足跡の夜景発光',
        litCount: '{count} 区間点灯中',
        emptyCount: '乗車 0 区間',
        offLabel: 'オフ',
      },
      follow: {
        title: '列車追従ラベル',
        followFirstAction: '山手内回りを追従',
        releaseAction: '追従解除',
        seriesLabel: '代表形式',
        carsUnit: '両編成',
        speedLabel: '推演速度',
        phaseRunning: '走行中',
        phaseDwelling: '停車中',
        modeTag: '頻度推演（実時刻表ではありません）',
      },
      liveBoard: {
        heading: 'ホーム発車標（リアルタイム推演）',
        honestyTag: '頻度推演 · 天端高未実測 · ドア同期無効',
        phaseIdle: '待機',
        phaseApproaching: 'まもなく到着',
        phaseStopped: '停車中',
        phaseDeparting: '発車中',
        nextLabel: '先発',
        followingLabel: '次発',
        signalLabel: '出発信号',
        signalGreen: '進行',
        signalRed: '停止',
        secondsUnit: '秒',
        noTrackNumber: '番線未確認',
      },
      sim: {
        play: '再生',
        pause: '一時停止',
        speedLabel: '速度倍率',
      },
      attributionV2: {
        heading: 'V2 東京 3D データ出典（7 区 PLATEAU + GSI DEM + CC0 PBR）',
        plateauLabel: '建築群（7 区 60 URL）',
        gsiLabel: '標高タイル（5m/10m DEM）',
        polyHavenLabel: 'PBR 材質・4 時間帯 HDRI',
        yamanoteHeading: '山手線データ範囲と誠実開示',
        yamanoteSummary:
          '収録中の山手線閉ループは 23 / 30 駅（東半周は東北・東海道線区間を借用）で、未収録駅の仮補間は行いません。',
        missingStationsLabel: '未収録 7 駅',
        straightChordsLabel: '2 点直線区間（3 箇所）',
        straightChordsValue: '日暮里 → 上野 · 上野 → 秋葉原 · 東京 → 新橋（元データの 2 点直線）',
      },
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
        missing_pack: 'The 3D data of this city is not installed',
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
        missing_pack:
          'The streets, stations or trains of this line are not installed here, and nothing is shown in their place. Choose another city or return to the 2D map.',
        runtime_error:
          'The 3D viewport encountered an error and has been isolated without affecting 2D Atlas or Kansai services.',
      },
      returnAtlas: 'Return to 2D Atlas',
      openShinjuku2d: 'Open Shinjuku 2D/3D Guide',
      retry: 'Retry',
    },
    v2: {
      modes: {
        groupLabel: '3D Mode',
        sandbox: 'Tokyo Core 3D Sandbox',
        diorama: 'Diorama / Corridor',
        subCorridor: 'Shin-Okubo → Shinjuku',
        subShinjukuDiorama: 'Shinjuku Diorama (Free)',
        subShibuyaDiorama: 'Shibuya Diorama (Free)',
      },
      sandboxPlacard: {
        eyebrow: 'TOKYO CORE · PLATEAU 2025 · 7-WARD SANDBOX',
        title: 'Tokyo Core 3D Live Rail Sandbox',
        stampSimulated: 'Frequency Sim',
        notice:
          '※ Yamanote (23/30 repo stations) & Chuo Rapid frequency sim · railTopElevationM = null · door sync off · Drag to orbit / Click train to follow',
        offlineNotice:
          '※ Offline or remote tiles unavailable; showing cleaned rail corridors, multi-train sim & physical sky fallback',
      },
      dioramaPlacard: {
        shinjukuTitle: 'Shinjuku JY17 · Track 14 Diorama',
        shibuyaTitle: 'Shibuya JY20 · Yamanote Diorama',
        mountedNotice: '※ Detailed diorama · {place}, set in the real PLATEAU 2025 city.',
        shinjukuPlace: 'Shinjuku O-Guard, Omoide Yokocho & Track 14',
        shibuyaPlace: 'Shibuya Scramble Crossing, 109 & Hachiko Square',
        baseOnlyNotice:
          '※ Showing the real PLATEAU 2025 city and preset cameras (detailed diorama loading or unavailable). Full 360° free orbit & head-turn.',
        freeCameraHint: 'Free camera unlocked · Drag to orbit / Wheel zoom',
        resetCamera: 'Reset View',
        enterShinjukuGuide: 'Enter Shinjuku 1F · Track 14 Guide',
      },
      hubs: {
        groupLabel: '8 Tokyo Hubs',
        flyToPrefix: 'Fly to',
      },
      shots: {
        groupLabel: 'Free Diorama Shots',
        forward: 'Forward',
        side_window: 'Window',
        platform: 'Platform Look',
        platformShibuya: 'Plaza Orbit',
        street_corner: 'Street',
        aerial: 'Aerial',
      },
      solar: {
        sliderLabel: 'Continuous Solar Time (00:00–24:00 JST)',
        jstUnit: 'JST',
      },
      footprint: {
        toggleLabel: 'Ridden Footprint Night Glow',
        litCount: '{count} segs lit',
        emptyCount: '0 local rides',
        offLabel: 'Off',
      },
      follow: {
        title: 'Following Consist',
        followFirstAction: 'Follow Yamanote Train',
        releaseAction: 'Release Follow',
        seriesLabel: 'Series',
        carsUnit: 'cars',
        speedLabel: 'Sim speed',
        phaseRunning: 'Running',
        phaseDwelling: 'Dwelling',
        modeTag: 'Frequency simulation (not timetable)',
      },
      liveBoard: {
        heading: 'Live Platform Board',
        honestyTag: 'Frequency sim · Rail top unknown · Door sync off',
        phaseIdle: 'Idle',
        phaseApproaching: 'Approaching',
        phaseStopped: 'Stopped',
        phaseDeparting: 'Departing',
        nextLabel: 'Next',
        followingLabel: 'Following',
        signalLabel: 'Signal',
        signalGreen: 'Proceed',
        signalRed: 'Stop',
        secondsUnit: 's',
        noTrackNumber: 'Track unverified',
      },
      sim: {
        play: 'Run',
        pause: 'Pause',
        speedLabel: 'Sim rate',
      },
      attributionV2: {
        heading: 'V2 Tokyo 3D Data Sources (7-Ward PLATEAU + GSI DEM + CC0 PBR)',
        plateauLabel: 'Buildings (7 wards, 60 URLs)',
        gsiLabel: 'Elevation (5m/10m DEM)',
        polyHavenLabel: 'PBR Textures & 4-Period HDRI',
        yamanoteHeading: 'Yamanote Coverage & Honesty Disclosure',
        yamanoteSummary:
          'Repo Yamanote loop holds 23 of 30 stations (east arc borrowed from Tohoku/Tokaido segments); missing stations are never interpolated.',
        missingStationsLabel: '7 Missing Stations',
        straightChordsLabel: '3 Two-Vertex Straight Chords',
        straightChordsValue:
          'Nippori → Ueno · Ueno → Akihabara · Tokyo → Shimbashi (raw 2-vertex segments)',
      },
    },
  },
};
