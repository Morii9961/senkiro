import type { AppRegion, Locale } from '@senkiro/contracts';
import type { SixViewMode } from '@senkiro/world-3d-runtime';

export interface World3dMessages {
  readonly title: string;
  readonly demo: string;
  readonly loading: Record<'materials' | 'world' | 'tiles' | 'ready', string>;
  readonly exit: string;
  readonly sources: string;
  readonly close: string;
  readonly hideHud: string;
  readonly showHud: string;
  readonly groups: Record<'view' | 'car' | 'hub' | 'sun' | 'run' | 'quality', string>;
  readonly views: Record<SixViewMode, string>;
  readonly viewHints: Record<SixViewMode, string>;
  readonly carLabel: string;
  readonly sit: string;
  readonly stand: string;
  readonly leftWindow: string;
  readonly rightWindow: string;
  readonly reset: string;
  readonly presets: Record<'noon' | 'sunset' | 'blue' | 'night', string>;
  readonly time: string;
  readonly pause: string;
  readonly loopDirections: readonly [string, string];
  readonly resume: string;
  readonly rate: string;
  readonly quality: Record<'compat' | 'default' | 'high', string>;
  readonly motionBlur: string;
  readonly footprints: string;
  readonly footprintsNone: string;
  readonly footprintsUnavailable: string;
  /** The line is on neither regional map, so no ride on it can have been saved. */
  readonly footprintsUnsupported: string;
  readonly footprintsCount: string;
  readonly board: {
    readonly track: string;
    readonly next: string;
    readonly arriving: string;
    readonly stopped: string;
    readonly distance: string;
    readonly departs: string;
    readonly speed: string;
    readonly doors: string;
    readonly doorsOpen: string;
    readonly doorsClosed: string;
  };
  readonly enterStation: string;
  /** Way to the station plan while the world itself cannot be shown. */
  readonly openGuide: string;
  readonly noStation: string;
  /** Shown instead of the running data where the trains of the line are not modelled. */
  readonly noTrain: string;
  readonly cities: {
    readonly open: string;
    readonly title: string;
    readonly regions: Record<AppRegion, string>;
    readonly everywhere: string;
    readonly here: string;
    readonly platforms: Record<'elevated' | 'underground', string>;
    readonly stationOnly: string;
    readonly missing: string;
  };
  readonly stairPrompt: string;
  readonly stairAction: string;
  readonly drawer: {
    readonly title: string;
    readonly honestyTitle: string;
    readonly honesty: readonly string[];
    /** Added for a line whose platforms are below the street. */
    readonly underground: readonly string[];
    readonly dataTitle: string;
    readonly assetsTitle: string;
    readonly assets: readonly string[];
  };
}

export const WORLD_3D_MESSAGES: Record<Locale, World3dMessages> = {
  'zh-CN': {
    title: '{route} · 1:1 实景',
    demo: '演示运行，非实际时刻',
    loading: {
      materials: '正在载入材质与天空',
      world: '正在组装轨道、站台与列车',
      tiles: '正在铺设街区',
      ready: '就绪',
    },
    exit: '返回地图',
    sources: '数据来源',
    close: '关闭',
    hideHud: '隐藏面板',
    showHud: '显示面板',
    groups: { view: '视角', car: '车厢', hub: '车站', sun: '日照', run: '运行', quality: '画质' },
    views: {
      free_fly: '俯瞰',
      chase_360: '跟车',
      cab_look: '驾驶室',
      interior_roam: '车厢内',
      door_window: '车窗',
      platform_walk: '站台',
    },
    viewHints: {
      free_fly: '拖动旋转，右键平移，滚轮缩放，WASD 移动',
      chase_360: '拖动环绕列车，滚轮调整距离',
      cab_look: '拖动环顾，滚轮调整视野',
      interior_roam: 'WASD 走动，拖动环顾',
      door_window: '拖动环顾窗外，滚轮调整视野',
      platform_walk: 'WASD 走动，按住 Shift 快走，步入楼梯口或按 E 进入站内 3D',
    },
    carLabel: '{n} 号车',
    sit: '落座',
    stand: '起身',
    leftWindow: '左侧窗',
    rightWindow: '右侧窗',
    reset: '复位',
    presets: { noon: '正午', sunset: '落日', blue: '蓝调', night: '夜景' },
    time: '时刻',
    pause: '暂停',
    loopDirections: ['内环', '外环'],
    resume: '继续',
    rate: '倍率',
    quality: { compat: '兼容', default: '默认', high: '高档' },
    motionBlur: '拖影',
    footprints: '我的足迹',
    footprintsNone: '本机没有这段线路的乘车记录',
    footprintsUnavailable: '无法读取本机记录',
    footprintsUnsupported: '这条线路暂不支持乘车记录',
    footprintsCount: '已点亮 {n} 段',
    board: {
      track: '{n} 站台',
      next: '下一站',
      arriving: '即将进站',
      stopped: '停车中',
      distance: '距离 {n} 米',
      departs: '{n} 秒后发车',
      speed: '时速',
      doors: '车门',
      doorsOpen: '开启',
      doorsClosed: '关闭',
    },
    enterStation: '进入{station}站内 3D',
    openGuide: '打开{platform}的站内导览',
    noStation: '{station}站目前没有站内 3D',
    noTrain: '本线列车（{series}）的模型尚未制作，目前只能参观车站。',
    cities: {
      open: '切换城市',
      title: '选择城市',
      regions: { kansai: '关西', kanto: '关东' },
      everywhere: '全部城市',
      here: '当前',
      platforms: { elevated: '高架站台', underground: '地下站台' },
      stationOnly: '列车模型尚未制作',
      missing: '缺少这座城市的 3D 数据包，暂时无法进入',
    },
    stairPrompt: '靠近{station}站内通道 · 步入楼梯口或按 E 进入站内 3D',
    stairAction: '进入站内 3D',
    drawer: {
      title: '数据来源与说明',
      honestyTitle: '哪些是真实的，哪些不是',
      honesty: [
        '建筑外形、地形、道路和航拍来自公开测绘数据，按 1:1 比例还原。',
        '轨道平面位置取自 OpenStreetMap；轨面高度由地形推算，并非实测。',
        '站台位置取自 OpenStreetMap，站台设施、楼梯和站棚是代表性样式。',
        '穿过车站大楼的线路上方是示意性的通廊，不是真实内部结构。',
        '建筑立面材质、窗户与室内灯光是按用途推定的，不对应真实住户或商户。',
        '夜间路灯位置部分取自 OpenStreetMap，其余路面灯光是代表性示意。',
        '列车运行与发车牌均为演示，不提供实际时刻，也不显示票价。',
      ],
      underground: [
        '地下站台的平面位置取自 OpenStreetMap；深度、天花高度和线路断面是推算的，并非实测。',
        '地下站台的柱子、墙面、灯具和导视牌参照该公司车站的照片，数量与间距是代表性的。',
      ],
      dataTitle: '地理数据',
      assetsTitle: '材质与模型',
      assets: [
        'Poly Haven 材质与天空（CC0）',
        '列车、站台与街道设施：SENKIRO 自制模型',
        'three.js 与 Draco 解码器（MIT / Apache-2.0）',
      ],
    },
  },
  ja: {
    title: '{route} · 実寸の街',
    demo: '実演運転・実際の時刻ではありません',
    loading: {
      materials: '素材と空を読み込んでいます',
      world: '線路・ホーム・列車を組み立てています',
      tiles: '街を並べています',
      ready: '準備完了',
    },
    exit: '地図へ戻る',
    sources: 'データ出典',
    close: '閉じる',
    hideHud: 'パネルを隠す',
    showHud: 'パネルを表示',
    groups: { view: '視点', car: '号車', hub: '駅', sun: '日照', run: '運転', quality: '画質' },
    views: {
      free_fly: '俯瞰',
      chase_360: '追走',
      cab_look: '運転台',
      interior_roam: '車内',
      door_window: '車窓',
      platform_walk: 'ホーム',
    },
    viewHints: {
      free_fly: 'ドラッグで回転、右ドラッグで移動、ホイールで拡大、WASD で移動',
      chase_360: 'ドラッグで列車のまわりを回転、ホイールで距離を変更',
      cab_look: 'ドラッグで見回す、ホイールで画角を変更',
      interior_roam: 'WASD で歩く、ドラッグで見回す',
      door_window: 'ドラッグで窓の外を見回す、ホイールで画角を変更',
      platform_walk: 'WASD で歩く、Shift で早歩き、階段に入るか E キーで構内 3D へ',
    },
    carLabel: '{n} 号車',
    sit: '座る',
    stand: '立つ',
    leftWindow: '左の窓',
    rightWindow: '右の窓',
    reset: '視点を戻す',
    presets: { noon: '正午', sunset: '夕日', blue: '薄明', night: '夜景' },
    time: '時刻',
    pause: '一時停止',
    loopDirections: ['内回り', '外回り'],
    resume: '再開',
    rate: '倍率',
    quality: { compat: '互換', default: '標準', high: '高画質' },
    motionBlur: 'モーションブラー',
    footprints: '自分の足跡',
    footprintsNone: 'この区間の乗車記録はこの端末にありません',
    footprintsUnavailable: '端末の記録を読み込めません',
    footprintsUnsupported: 'この路線は乗車記録に未対応です',
    footprintsCount: '{n} 区間を点灯',
    board: {
      track: '{n} 番線',
      next: '次は',
      arriving: 'まもなく到着',
      stopped: '停車中',
      distance: 'あと {n} m',
      departs: '発車まで {n} 秒',
      speed: '速度',
      doors: 'ドア',
      doorsOpen: '開',
      doorsClosed: '閉',
    },
    enterStation: '{station}駅の構内 3D へ',
    openGuide: '{platform}の構内案内を開く',
    noStation: '{station}駅の構内 3D はまだありません',
    noTrain: 'この路線の車両（{series}）は未制作です。現在は駅のみご覧いただけます。',
    cities: {
      open: '都市を切り替え',
      title: '都市を選ぶ',
      regions: { kansai: '関西', kanto: '関東' },
      everywhere: 'すべての都市',
      here: '表示中',
      platforms: { elevated: '高架ホーム', underground: '地下ホーム' },
      stationOnly: '車両は未制作',
      missing: 'この都市の 3D データがないため開けません',
    },
    stairPrompt: '{station}駅構内への階段付近 · 階段に入るか E キーで構内 3D へ',
    stairAction: '構内 3D へ',
    drawer: {
      title: 'データ出典と注記',
      honestyTitle: '実データと推定の区別',
      honesty: [
        '建物の形、地形、道路、航空写真は公開測量データを 1:1 で再現しています。',
        '線路の平面位置は OpenStreetMap によります。レール面の高さは地形から推定した値で、実測ではありません。',
        'ホームの位置は OpenStreetMap によります。設備、階段、上屋は代表的な形です。',
        '駅ビルを通る線路の上は模式的な空間で、実際の内部構造ではありません。',
        '外壁の素材、窓、室内の明かりは用途からの推定で、実在の住戸や店舗を示しません。',
        '夜の街灯は一部が OpenStreetMap の位置で、残りの路面の明かりは代表的な表現です。',
        '列車の運転と発車標は実演です。実際の時刻や運賃は表示しません。',
      ],
      underground: [
        '地下ホームの平面位置は OpenStreetMap によります。深さ、天井の高さ、トンネル断面は推定で、実測ではありません。',
        '地下ホームの柱、壁、照明、案内サインは各社の駅の写真をもとにしています。数と間隔は代表的なものです。',
      ],
      dataTitle: '地理データ',
      assetsTitle: '素材とモデル',
      assets: [
        'Poly Haven の素材と空（CC0）',
        '列車・ホーム・街路設備：SENKIRO 自作モデル',
        'three.js と Draco デコーダー（MIT / Apache-2.0）',
      ],
    },
  },
  en: {
    title: '{route} · full scale',
    demo: 'Demonstration run, not a real timetable',
    loading: {
      materials: 'Loading materials and sky',
      world: 'Assembling track, platforms and train',
      tiles: 'Laying out the city',
      ready: 'Ready',
    },
    exit: 'Back to map',
    sources: 'Sources',
    close: 'Close',
    hideHud: 'Hide panels',
    showHud: 'Show panels',
    groups: {
      view: 'View',
      car: 'Car',
      hub: 'Station',
      sun: 'Sun',
      run: 'Run',
      quality: 'Quality',
    },
    views: {
      free_fly: 'Fly',
      chase_360: 'Chase',
      cab_look: 'Cab',
      interior_roam: 'Saloon',
      door_window: 'Window',
      platform_walk: 'Platform',
    },
    viewHints: {
      free_fly: 'Drag to turn, right-drag to pan, wheel to zoom, WASD to move',
      chase_360: 'Drag to circle the train, wheel for distance',
      cab_look: 'Drag to look around, wheel for field of view',
      interior_roam: 'WASD to walk, drag to look around',
      door_window: 'Drag to look out, wheel for field of view',
      platform_walk:
        'WASD to walk, Shift to hurry, step into the stairs or press E for in-station 3D',
    },
    carLabel: 'Car {n}',
    sit: 'Sit',
    stand: 'Stand',
    leftWindow: 'Left window',
    rightWindow: 'Right window',
    reset: 'Reset',
    presets: { noon: 'Noon', sunset: 'Sunset', blue: 'Blue hour', night: 'Night' },
    time: 'Time',
    pause: 'Pause',
    loopDirections: ['Inner loop', 'Outer loop'],
    resume: 'Resume',
    rate: 'Rate',
    quality: { compat: 'Compatible', default: 'Default', high: 'High' },
    motionBlur: 'Motion blur',
    footprints: 'My footprint',
    footprintsNone: 'No rides on this stretch are saved on this device',
    footprintsUnavailable: 'Saved rides cannot be read',
    footprintsUnsupported: 'Rides on this line cannot be saved yet',
    footprintsCount: '{n} stretches lit',
    board: {
      track: 'Track {n}',
      next: 'Next',
      arriving: 'Arriving',
      stopped: 'Stopped',
      distance: '{n} m to go',
      departs: 'Departs in {n} s',
      speed: 'Speed',
      doors: 'Doors',
      doorsOpen: 'Open',
      doorsClosed: 'Closed',
    },
    enterStation: 'Enter {station} station in 3D',
    openGuide: 'Open the station guide at {platform}',
    noStation: '{station} has no in-station 3D yet',
    noTrain:
      'The trains of this line ({series}) are not modelled yet. Only the stations can be visited.',
    cities: {
      open: 'Change city',
      title: 'Choose a city',
      regions: { kansai: 'Kansai', kanto: 'Kanto' },
      everywhere: 'All cities',
      here: 'Shown now',
      platforms: { elevated: 'Elevated platforms', underground: 'Underground platforms' },
      stationOnly: 'trains not modelled yet',
      missing: 'The 3D data of this city is not installed, so it cannot be opened',
    },
    stairPrompt:
      'Near {station} concourse stairs · Step into the stairwell or press E for in-station 3D',
    stairAction: 'Enter 3D',
    drawer: {
      title: 'Sources and notes',
      honestyTitle: 'What is real and what is not',
      honesty: [
        'Building shapes, terrain, roads and aerial photos come from public survey data at 1:1 scale.',
        'Track positions come from OpenStreetMap. Rail heights are derived from the terrain, not surveyed.',
        'Platform positions come from OpenStreetMap. Fittings, stairs and canopies are representative.',
        'Where the line passes through station buildings, the space above it is schematic.',
        'Façade materials, windows and room lights are inferred from building use, not from real tenants.',
        'Some street lamps at night stand where OpenStreetMap maps them; the other light on the streets is representative.',
        'Train running and departure boards are a demonstration. No real times or fares are shown.',
      ],
      underground: [
        'Underground platforms are placed from OpenStreetMap. Their depth, ceiling height and tunnel section are derived, not surveyed.',
        'Columns, walls, lamps and signs below ground follow photographs of that operator’s stations. Their number and spacing are representative.',
      ],
      dataTitle: 'Geographic data',
      assetsTitle: 'Materials and models',
      assets: [
        'Poly Haven materials and skies (CC0)',
        'Train, platform and street models made by SENKIRO',
        'three.js and the Draco decoder (MIT / Apache-2.0)',
      ],
    },
  },
};

export const fill = (template: string, values: Readonly<Record<string, string | number>>): string =>
  template.replace(/\{(\w+)\}/g, (all, key: string) => String(values[key] ?? all));
