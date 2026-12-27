import type { Locale } from '@senkiro/contracts';
import { p4Fleet } from '@senkiro/rail-3d-assets/p4-fleet';

/** `measured`: read on photographs or elevations. `assumed`: nothing shows it directly. */
type Basis = 'measured' | 'assumed' | 'omitted';

/** The manifests state their estimates in English; these are the same statements to read. */
const STATEMENTS: Readonly<Record<string, readonly [Basis, zh: string, ja: string]>> = {
  // E235-1000
  'Upper and lower deck floor heights (2.17 m and 0.30 m, seat platforms 0.40 m): scaled from the side elevations and the known 1.13 m end floor; no published value found.':
    [
      'measured',
      '绿色车厢二层与一层的地板高（2.17 米、0.30 米，座席台 0.40 米）：以车端地板高 1.13 米为基准，在侧面图上量出，没有找到公开数值。',
      'グリーン車2階・1階の床高さ（2.17 m・0.30 m、座席台0.40 m）：車端部の床高さ1.13 mを基準に側面図から算出。公表値は見つかっていません。',
    ],
  'Roof height of the Green cars (4.07 m): scaled from the side elevation, corrected for perspective.':
    [
      'measured',
      '绿色车厢的车顶高（4.07 米）：在侧面图上量出，已修正透视。',
      'グリーン車の屋根高さ（4.07 m）：側面図から算出し、遠近を補正。',
    ],
  'Bogie centres of the Green cars (14.15 m): measured on the side elevation, +/- 0.05 m.': [
    'measured',
    '绿色车厢的转向架中心距（14.15 米）：在侧面图上量出，误差约 0.05 米。',
    'グリーン車の台車中心間距離（14.15 m）：側面図から測定、誤差約0.05 m。',
  ],
  'Bogie centres 13.8 m, wheelbase 2.1 m and wheel 0.86 m: carried over from E235-000, not confirmed for the 1000 subseries.':
    [
      'assumed',
      '转向架中心距 13.8 米、轴距 2.1 米、车轮直径 0.86 米：沿用 E235 系 0 番台，没有确认 1000 番台是否相同。',
      '台車中心間距離13.8 m、軸距2.1 m、車輪径0.86 m：E235系0番台の値を流用。1000番台で同じかは未確認です。',
    ],
  'Door height and all window, stripe, roof and underfloor positions: side elevations at 60 px/m, 10 to 20 mm per reading.':
    [
      'measured',
      '车门高度，以及车窗、色带、车顶与车底设备的位置：在侧面图上量出，每次读数误差 10 至 20 毫米。',
      'ドアの高さと、窓・帯・屋根上・床下機器の位置：側面図から測定、読み取り誤差は10〜20 mm。',
    ],
  'Profiled side frames, suspended equipment, fittings and finishes estimated from F-01 sea-side elevations, 2020-08-19. Hidden faces, traction link, bolt counts and depths are illustrative.':
    [
      'measured',
      '转向架侧架、吊挂设备、零件与表面：参照 F-01 编成 2020 年 8 月 19 日的海侧侧面图。看不到的面、牵引拉杆、螺栓数量与进深只是示意。',
      '台車の側枠、床下機器、部品と表面：F-01編成の海側側面図（2020年8月19日）を参照。見えない面、牽引リンク、ボルトの数と奥行きは目安です。',
    ],
  // E233-0
  'Front profile, glass outline, lamp, wiper and skirt positions: scaled on front and three-quarter photographs with the 2.95 m body width and the side elevation, about 20 mm per reading.':
    [
      'measured',
      '车头轮廓、前窗、车灯、雨刷与排障器的位置：以车宽 2.95 米为基准，在正面、斜前照片与侧面图上量出，误差约 20 毫米。',
      '前面の輪郭、窓、灯具、ワイパー、スカートの位置：車体幅2.95 mを基準に正面・斜め前の写真と側面図から算出、誤差約20 mm。',
    ],
  'Inward lean of the lower body side (78 mm at the sill): read on the front photographs.': [
    'measured',
    '车身下部内收（底边 78 毫米）：从正面照片量出。',
    '車体下部の絞り（裾で78 mm）：正面写真から測定。',
  ],
  'Wheelbase 2.1 m and wheel 0.86 m: carried over from E235, agree with the side elevation.': [
    'assumed',
    '轴距 2.1 米、车轮直径 0.86 米：沿用 E235 系，与侧面图相符。',
    '軸距2.1 m、車輪径0.86 m：E235系の値を流用。側面図とは一致します。',
  ],
  'Saloon fittings: scaled on straight-on photographs with the 1.30 m door opening.': [
    'measured',
    '客室设备：以车门开口 1.30 米为基准，在正对拍摄的照片上量出。',
    '客室の設備：ドア開口1.30 mを基準に、正対した写真から算出。',
  ],
  'Car 2 (mid-pantograph-spare, モハE233-24) folded spare PS33D: folded height 3.945 m from Wikipedia (ja), base/pad/arrester placed symmetrically on the front end facing the same direction as the main pantograph; roof ventBox omitted.':
    [
      'assumed',
      '2 号车收起的备用受电弓：折叠高 3.945 米取自日文维基百科；底座与避雷器的位置按主受电弓对称摆放，车顶通风箱没有画。',
      '2号車の予備パンタグラフ：折りたたみ高さ3.945 mはウィキペディア日本語版による。台座と避雷器は主パンタグラフに合わせて対称に配置し、屋根上の通風器は省略。',
    ],
  'Car 12 (lead-rear, クハE232-24) underfloor: line-symmetric (L/R swapped, tank and cable-tray Z negated) relative to car 1 (クハE233-24) to preserve compass-side CP/tank placement when turned 180 degrees; individual orthographic box positions for クハE232-24 were not separately measured.':
    [
      'assumed',
      '12 号车的车底设备：由 1 号车左右对调得出，没有逐个量过。',
      '12号車の床下機器：1号車の配置を左右入れ替えたもので、個別には測っていません。',
    ],
  // Hankyu 9300
  'Front outline between the published width, height and sweep-back; glass, lamp, wiper and skirt positions: scaled on photographs, about 20 mm per reading.':
    [
      'measured',
      '车头轮廓以公开的宽、高与后掠量为界；前窗、车灯、雨刷与排障器的位置在照片上量出，误差约 20 毫米。',
      '前面の輪郭は公表された幅・高さ・後退量の範囲内。窓、灯具、ワイパー、スカートの位置は写真から算出、誤差約20 mm。',
    ],
  'Hull maroon, cream and the metal of the front surround: derived from photographs, see provenance.':
    [
      'measured',
      '车身的褐红色、米白色与车头金属边框的颜色：从照片取色。',
      '車体のマルーン、アイボリー、前面の金属枠の色：写真から採取。',
    ],
  'Wheelbase 2.1 m and wheel 0.86 m: read on the side elevations; no published value found.': [
    'measured',
    '轴距 2.1 米、车轮直径 0.86 米：在侧面图上量出，没有找到公开数值。',
    '軸距2.1 m、車輪径0.86 m：側面図から測定。公表値は見つかっていません。',
  ],
  'Contact height 5.10 m: read on the side elevations.': [
    'measured',
    '受电弓升起高度 5.10 米：在侧面图上量出。',
    'パンタグラフの作用高さ5.10 m：側面図から測定。',
  ],
  'Driving desk: size from the free width between side wall and gangway post, height from a front photograph; depth of the desk about 50 mm uncertain.':
    [
      'measured',
      '驾驶台：宽度由侧墙到贯通门立柱的净宽得出，高度从正面照片量出；进深有约 50 毫米的不确定。',
      '運転台：幅は側壁と貫通路の柱の間隔、高さは正面写真から算出。奥行きは約50 mmの不確かさがあります。',
    ],
  'Saloon fittings other than seat width, pitch and floor height: scaled on photographs with the 1.30 m door opening.':
    [
      'measured',
      '座席宽度、间距与地板高之外的客室设备：以车门开口 1.30 米为基准，在照片上量出。',
      '座席の幅・間隔と床高さ以外の客室設備：ドア開口1.30 mを基準に写真から算出。',
    ],
  // JR West 225-100
  'Front profile, mask, lamp units, fall-protection wings and skirt: scaled on photographs, +/- 20 mm.':
    [
      'measured',
      '车头轮廓、黑色前脸、车灯、防跌落挡板与排障器：在照片上量出，误差约 20 毫米。',
      '前面の輪郭、黒い前面部、灯具、転落防止幌、スカート：写真から算出、誤差約20 mm。',
    ],
  'Inward lean of the lower body side (90 mm at the sill): read on front photographs.': [
    'measured',
    '车身下部内收（底边 90 毫米）：从正面照片量出。',
    '車体下部の絞り（裾で90 mm）：正面写真から測定。',
  ],
  'Roof top layout: no overhead photograph was found; units, pantographs and cables follow oblique photographs taken from footbridges and platforms.':
    [
      'assumed',
      '车顶布置：没有找到俯拍照片，空调、受电弓与线缆按天桥和站台上的斜拍照片摆放。',
      '屋根上の配置：真上からの写真が見つからず、空調装置・パンタグラフ・配線は跨線橋やホームからの斜め写真に合わせました。',
    ],
  'Raised pantograph contact height 4.80 m; the folded spare stays below the published 4.085 m.': [
    'assumed',
    '受电弓升起高度 4.80 米；收起的一台低于公开的 4.085 米。',
    'パンタグラフの作用高さ4.80 m。たたんだ1基は公表値4.085 m以下に収めました。',
  ],
  'Driving cab: from a 225-0 photograph; panel sizes estimated.': [
    'assumed',
    '驾驶室：参照 0 番台的照片，面板尺寸是估计的。',
    '運転台：0番台の写真を参考にし、パネルの寸法は推定。',
  ],
  'Number and positions of the hanging screens in the saloon (five pairs per car): scaled on two saloon photographs.':
    [
      'measured',
      '客室吊挂显示屏的数量与位置（每节五对）：从两张客室照片量出。',
      '客室の吊り下げ画面の数と位置（1両5組）：客室の写真2枚から算出。',
    ],
  'Side number plates of the L side: mirrored from the photographed R side.': [
    'assumed',
    '一侧的车号牌：由拍到的另一侧镜像得出。',
    '片側の車番表示：写真のある反対側を反転したもの。',
  ],
  // E259
  'Front surface, cab windows, lamp units and skirt: solved from photographs, +/- 30 mm; depth beyond x = 9 m scaled to the published length.':
    [
      'measured',
      '车头曲面、驾驶室车窗、车灯与排障器：由照片解算，误差约 30 毫米；车头最前段的进深按公开车长调整。',
      '前頭部の曲面、運転台の窓、灯具、スカート：写真から解析、誤差約30 mm。先端部の奥行きは公表された車体長に合わせました。',
    ],
  'Driving cab: no photograph found; twin displays and a left-hand master controller follow the published description of the cab layout.':
    [
      'assumed',
      '驾驶室：没有找到照片，只按公开的文字说明画了两块显示屏和左手主控制器。',
      '運転台：写真が見つからず、公表された説明文に沿って2画面と左手操作の主幹制御器を配置。',
    ],
  'Side of kuha: window band of ten rows and two doors from the published seat count and door count.':
    [
      'assumed',
      '1 号车侧面：十排座席的窗带与两扇车门由公开的定员与门数推出。',
      '1号車の側面：10列分の窓と2か所のドアは、公表された定員とドア数から割り出しました。',
    ],
  'Deck furniture, toilets and rooms: positions from the published equipment list and the deck photograph, insides not modelled.':
    [
      'assumed',
      '车端通过台、厕所与各小间：位置按公开的设备表和通过台照片，厕所与小间内部没有画。',
      'デッキ、トイレ、各室：位置は公表された設備一覧とデッキの写真による。トイレと各室の内部は作っていません。',
    ],
  'Underfloor boxes on the L side repeat the photographed side.': [
    'assumed',
    '一侧的车底设备：照拍到的另一侧重复。',
    '片側の床下機器：写真のある反対側と同じ配置を繰り返したもの。',
  ],
  'The words SERIES E259 and all emblems are left out on purpose.': [
    'omitted',
    '车身上的「SERIES E259」字样与各种标志没有画。',
    '車体の「SERIES E259」の文字とロゴ類は描いていません。',
  ],
};

export type FleetEstimates = Readonly<Record<Basis, readonly string[]>>;

/** What the manifest of a model says about its own sizes. New statements stay in English. */
export function fleetEstimates(pack: string, lang: Locale): FleetEstimates {
  const lists: Record<Basis, string[]> = { measured: [], assumed: [], omitted: [] };
  for (const statement of p4Fleet[pack]?.estimated ?? []) {
    const known = STATEMENTS[statement];
    const text = known && lang !== 'en' ? known[lang === 'ja' ? 2 : 1] : statement;
    lists[known?.[0] ?? 'assumed'].push(text);
  }
  return lists;
}
