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
  'Car 2 (mid-pantograph-spare, モハE233-24) folded spare PS33D: folded height 3.945 m from Wikipedia (ja), base/pad/arrester placed symmetrically on the front end facing the same direction as the main pantograph; roof ventBox omitted.':
    [
      'assumed',
      '2 号车收起的备用受电弓：折叠高 3.945 米取自日文维基百科；底座与避雷器的位置按主受电弓对称摆放，车顶通风箱没有画。',
      '2号車の予備パンタグラフ：折りたたみ高さ3.945 mはウィキペディア日本語版による。台座と避雷器は主パンタグラフに合わせて対称に配置し、屋根上の通風器は省略。',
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
  // E233-3000
  'Front profile, glass outline, wiper and skirt positions: carried over from the E233-0 of the same moulding and checked on photographs of sets U224, E-06 and E-56.':
    [
      'assumed',
      '车头轮廓、前窗、雨刷与排障器的位置：沿用同一造型的 E233 系 0 番台，并对照 U224、E-06、E-56 编成的照片。',
      '前面の輪郭、窓、ワイパー、スカートの位置：同じ造形のE233系0番台の値を流用し、U224・E-06・E-56編成の写真で確認。',
    ],
  'Tail lamp block: 16 rows counted, 12 columns from its proportions.': [
    'assumed',
    '尾灯：从照片数出 16 行，12 列由长宽比推出。',
    '尾灯：16行は写真で数え、12列は縦横比から推定。',
  ],
  'Head lamp: six outer cups counted on set U222, the line of small beads between them follows from the same photograph.':
    [
      'measured',
      '前照灯：外圈 6 颗在 U222 编成的照片上数出，中间一列小灯珠参照同一张照片。',
      '前照灯：外側の6灯はU222編成の写真で数え、間の小さな灯の列も同じ写真による。',
    ],
  'Single door of the Green cars, 0.78 m between the outer frames: measured, no published width.': [
    'measured',
    '绿色车厢的单扇车门（外框间 0.78 米）：量出，没有找到公开数值。',
    'グリーン車の片開きドア（外枠間0.78 m）：測定値。公表値は見つかっていません。',
  ],
  'Long seats in the cars with four-seat bays use a pitch of 0.45 m so that bay, benches and screens fit between the doors.':
    [
      'assumed',
      '有四人对坐席的车厢：长座每席按 0.45 米排，才能与隔板一起放进车门之间。',
      'ボックス席のある車両：ロングシートは1席0.45 mとし、仕切りとともにドア間に収めました。',
    ],
  'Inward lean of the lower body side, wheelbase and wheel diameter: as E233-0.': [
    'assumed',
    '车身下部内收、轴距与车轮直径：与 E233 系 0 番台相同。',
    '車体下部の絞り、軸距、車輪径：E233系0番台と同じ値。',
  ],
  // Hankyu 2300
  'Door width 1.30 m, floor height 1.15 m, bogie centres +-6.35 m, wheelbase 2.10 m and wheel diameter 0.86 m: no published 2300 value; verified on RailFile 60.00 px/m line-scan elevations and matches Hankyu standard module.':
    [
      'measured',
      '车门宽 1.30 米、地板高 1.15 米、转向架中心 ±6.35 米、轴距 2.10 米、车轮直径 0.86 米：没有找到 2300 系的公开数值，在每米 60 像素的侧面图上核对过，与阪急标准车相同。',
      'ドア幅1.30 m、床高さ1.15 m、台車中心±6.35 m、軸距2.10 m、車輪径0.86 m：2300系の公表値は見つからず、1 m＝60画素の側面図で確認。阪急の標準車と同じ値です。',
    ],
  'Contact height 5.10 m and exposed HVAC vault crest 3.845 m: measured on RailFile 2300F line-scan elevations.':
    [
      'measured',
      '受电弓接触高 5.10 米、空调顶高 3.845 米：在 2300 编成的侧面图上量出。',
      'パンタグラフの接触高さ5.10 m、冷房装置の高さ3.845 m：2300編成の側面図から測定。',
    ],
  'Driving cab desk depth and screen sizes: scaled from cab_2302.jpg and cab_partition_2302.jpg (~30 mm uncertainty).':
    [
      'measured',
      '驾驶台进深与屏幕大小：从 2302 的驾驶室照片量出，误差约 30 毫米。',
      '運転台の奥行きと画面の大きさ：2302の運転台の写真から算出、誤差約30 mm。',
    ],
  'General car side LED bezel (0.88 x 0.19 m at y=3.12 m): placed flush unlit per RailFile; no legible lit photo found.':
    [
      'assumed',
      '普通车侧面显示屏（0.88 × 0.19 米）：位置按侧面图，没有找到清楚的点亮照片。',
      '一般車の側面表示器（0.88 × 0.19 m）：位置は側面図による。点灯時の鮮明な写真は見つかっていません。',
    ],
  // JR West 323
  'Door centres (-7.06, 0.00, +7.06 m): 4-point planar homographies on Moha 322-5 (D1 -7.08, D2 0.00, D3 +7.18 m) and opposite-side Moha 323-4 (spacing 6.99/6.99/13.97 m); mean = 7.060 m, matching the JR West unified 3-door pitch with 221/223/225 series.':
    [
      'measured',
      '车门中心（−7.06、0、+7.06 米）：在两节车的照片上修正透视后量出，与 221、223、225 系的三门间距相同。',
      'ドア中心（−7.06、0、+7.06 m）：2両の写真の遠近を補正して測定。221・223・225系の3ドア間隔と同じ値です。',
    ],
  'Window openings (end 1.04 m, between-door 0.86 / 2.10 / 0.86 m with 0.12 m stainless mullions, Y = 1.94..2.99 m, corner R = 0.095 m): homography-rectified upper wall of Moha 322-5 at 100 px/m, +/- 0.03 m.':
    [
      'measured',
      '车窗大小与高度：在モハ322-5 的照片上修正透视后量出，误差约 30 毫米。',
      '窓の大きさと高さ：モハ322-5の写真の遠近を補正して測定、誤差約30 mm。',
    ],
  'Side waist stripes (orange pinstripe 1.67..1.73 m, dark espresso band 1.73..1.80 m, door-flanking orange or women-only magenta blocks 1.93..2.95 m): Moha 322-5 & Moha 322-7 homography, +/- 0.03 m.':
    [
      'measured',
      '侧面腰线与车门两旁的色块：在モハ322-5、322-7 的照片上修正透视后量出，误差约 30 毫米。',
      '側面の帯とドア脇の色：モハ322-5・322-7の写真の遠近を補正して測定、誤差約30 mm。',
    ],
  'Side LED sign (160x32 square pitch measured by FFT on side_led_1.jpg: p_x=7.65-7.73 px, p_y=7.66-7.82 px; cutout 1284x260 px W/H=4.94, bezel 1299x276 px W/H=4.71): modelled at 0.96x0.192 m (5.00:1) inside 1.01x0.218 m bezel above Bay 2 large pane (X=+3.55 m, Y=3.255 m).':
    [
      'measured',
      '侧面显示屏：点阵 160 × 32 与长宽比在照片上量出，车模按 0.96 × 0.192 米做。',
      '側面表示器：160×32ドットと縦横比は写真から測定し、モデルは0.96 × 0.192 m。',
    ],
  'Front signs (front_ls01.jpg W/H ~1.53): type sign above gangway door (0.66x0.44 m) and destination sign inside right windscreen (-Z driver side, 0.56x0.37 m), modelled as 96x64 LED (1.50:1) to keep kanji/macron strokes crisp; exact dot count unconfirmed.':
    [
      'assumed',
      '前面显示屏：大小从照片量出，车模用 96 × 64 点，真实点数没有确认。',
      '前面表示器：大きさは写真から算出。モデルは96×64ドットで、実際のドット数は未確認です。',
    ],
  'Roof layout (oblique LS08/LS13/LS20 + side Moha 323-503/323-4): 2x WAU708B HVAC units per car centered at +/-3.1 m (4.10 m long); raised WPS28E pantographs at lower-car-number end with knee outward towards car 1; contact height 5.15 m estimated, folded spare <= 4.085 m.':
    [
      'assumed',
      '车顶：每车两台空调、受电弓的位置与朝向参照斜拍照片；接触高 5.15 米是推定。',
      '屋根上：1両2台の冷房装置とパンタグラフの位置・向きは斜めの写真による。接触高さ5.15 mは推定です。',
    ],
  'Underfloor boxes (side Moha 322-5/323-4 homography): representative cabinet layout; no underside photograph found. Bogies (WDT63C/WTR246H-I): 0.5M (front motored, rear trailer), yaw dampers omitted per Wikipedia/JR West journal.':
    [
      'assumed',
      '车底设备箱：按侧面照片放了有代表性的几个，没有找到车底照片。',
      '床下機器箱：側面写真をもとに代表的なものを配置。床下の写真は見つかっていません。',
    ],
  'Saloon floor height set to 1.13 m (template saloon_moulded.py constant; 10 mm above official 1,120 mm). Circular orange handstraps, angled white dividers, car 4 warm lighting, car 8 4+4 layout with green lumbar cushions match photos.':
    [
      'assumed',
      '客室地板高 1.13 米：比公开的 1.12 米高 10 毫米，是沿用了客室底模。吊环、隔板与 8 号车座席照照片。',
      '客室の床高さ1.13 m：公表値1.12 mより10 mm高く、客室のひな型の値です。つり手、仕切り、8号車の座席は写真による。',
    ],
  'Commercial exclusions: no JR logos on windscreen or side black band; Osaka Loop Line trademark ring-dot emblem omitted from gangway window and side band.':
    [
      'omitted',
      '前窗与侧面没有画 JR 标志，也没有画大阪环状线的标志。',
      '前面窓と側面のJRマーク、大阪環状線のロゴは描いていません。',
    ],
  // E233-0, from pack 2026.12.27-2
  'Car 9 (サハE233-24) uses the model of car 3; its own underfloor boxes differ.': [
    'assumed',
    '9 号车借用 3 号车的车模，实车的车底设备箱不同。',
    '9号車は3号車のモデルを使っています。実車の床下機器箱は異なります。',
  ],
  'Saloon fittings: scaled on straight-on photographs with the 1.30 m door opening; end screens, strap rails and crossbars on the priority-seat photograph (525 px/m), about 20 mm per reading.':
    [
      'measured',
      '客室设备：以门洞宽 1.30 米为基准，在正对拍摄的照片上量出；座席端屏风、吊环杆与横杆取自优先席照片，误差约 20 毫米。',
      '客室の設備：ドア開口幅1.30 mを基準に正面からの写真で算出。袖仕切り、つり手棒、横棒は優先席の写真により、誤差約20 mm。',
    ],
  'Crossbar at the middle of each seven-seat section: about 0.3 m off the middle on the photograph, direction not readable, set at the middle.':
    [
      'assumed',
      '七人座中段的吊环横杆：照片上偏离正中约 0.3 米，看不出偏向哪一侧，车模放在正中。',
      '7人掛け中央のつり手横棒：写真では中央から約0.3 mずれていますが、向きが読み取れないため中央に置いています。',
    ],
  'Head lamps: round lens with 19 beads as on sets T34 and T4; no front photograph of set T24 was found.':
    [
      'assumed',
      '前照灯：按 T34、T4 编成做成 19 粒的圆形灯，没有找到 T24 编成的正面照片。',
      '前照灯：T34・T4編成と同じ19粒の丸形。T24編成の正面写真は見つかっていません。',
    ],
  'Bumper corner boxes, skirt, coupler and hose notches: read on photographs of sets T1, T31 and T71 and on the side scans of T24.':
    [
      'measured',
      '车头下部的角箱、下裙、车钩与软管缺口：照 T1、T31、T71 编成的照片和 T24 的侧面图量出。',
      '前面下部の箱、スカート、連結器、ホース用の切り欠き：T1・T31・T71編成の写真とT24の側面図による。',
    ],
  'Heights of the underfloor boxes: side scans of both sides, corrected for the camera height with bodies of known height, about 20 mm.':
    [
      'measured',
      '车底设备箱的高度：在两侧的侧面图上量出，已修正相机高度，误差约 20 毫米。',
      '床下機器箱の高さ：両側の側面図から測定し、カメラの高さを補正。誤差約20 mm。',
    ],
  'Car 12 (lead-rear, クハE232-24) underfloor: mirrored from car 1; only the skirt, its hose notch and the end markings were read on its own scan.':
    [
      'assumed',
      '12 号车的车底由 1 号车镜像得到，只有下裙、软管缺口和车端标记照它自己的侧面图。',
      '12号車の床下は1号車を反転したもので、スカート、ホース用の切り欠き、車端の標記だけを自車の側面図で確認しています。',
    ],
  // E353
  'Wheelbase (2.10 m) and wheel diameter (0.86 m): no published value found for DT81/TR265; scaled on RailFile S102 side elevations (+/- 0.03 m) and consistent with standard JR East narrow-gauge bogies.':
    [
      'measured',
      '轴距 2.10 米、车轮直径 0.86 米：没有找到 DT81、TR265 的公开数值，在 S102 编成的侧面图上量出，误差约 0.03 米。',
      '軸距2.10 m、車輪径0.86 m：DT81・TR265の公表値は見つからず、S102編成の側面図から算出。誤差約0.03 m。',
    ],
  'Passenger single-leaf door width (0.96 m opening / 0.96 m leaf) and height (1.88 m, y=1.10-2.98 m): scaled on RailFile S102 elevations (measured seam span 0.95-0.98 m).':
    [
      'measured',
      '客门宽 0.96 米、高 1.88 米：在 S102 编成的侧面图上量出。',
      '客用扉の幅0.96 m、高さ1.88 m：S102編成の側面図から算出。',
    ],
  'Window band bounds (y=1.69-2.56 m), Azusa Violet eave stripe (y=3.17-3.46 m), lower skirt edge (y=0.80 m) and lower tumblehome (0.068 m inset at y=0.80 m): measured on RailFile S102 elevations at 55.71 px/m.':
    [
      'measured',
      '车窗带、紫色顶带、下裙下缘的高度和车身下部的内收：在 S102 编成的侧面图上量出。',
      '窓帯、紫の帯、裾の下端の高さと車体下部の絞り：S102編成の側面図から測定。',
    ],
  'Lead car bogie centres (-7.85 m, +6.30 m; spacing 14.15 m exact): scaled on RailFile tc_e352-2/tc_e353-2 elevations.':
    [
      'measured',
      '头车的转向架中心位置（相距 14.15 米）：在 S102 编成的侧面图上量出。',
      '先頭車の台車中心の位置（間隔14.15 m）：S102編成の側面図から算出。',
    ],
  'High-cab nose contour, diagonal Azusa Violet chevron sweep, dark gunmetal mask, 5-unit vertical headlamp channel and 3-panel tail-lamp brow: scaled from front_s107.jpg, front_s116.jpg, tail_azusa33.jpg and RailFile tc_e352-2.':
    [
      'measured',
      '车头轮廓、紫色斜带、深灰面罩、前照灯与尾灯：按正面照片和侧面图的比例算出。',
      '前頭部の輪郭、紫の斜めの帯、濃い灰色のマスク、前照灯と尾灯：正面写真と側面図の比率から算出。',
    ],
  'Side LED bezel 0.574 x 0.162 m (ratio 3.54, matches measured 3.532-3.591) enclosing square-dot 128 x 32 active matrix 0.520 x 0.130 m (ratio 4.000).':
    [
      'measured',
      '侧面显示器外框 0.574 × 0.162 米，点阵 128 × 32：按照片比例算出。',
      '側面表示器の枠0.574×0.162 m、128×32ドット：写真の比率から算出。',
    ],
  'Raised pantograph contact height 5.10 m (standard JR East DC overhead wire height); folded spare height 3.950 m is published.':
    [
      'assumed',
      '升起的受电弓接触高 5.10 米：按 JR 东日本直流区间接触网的通常高度；折叠时的 3.950 米是公开数值。',
      '上昇時のパンタグラフの接触高さ5.10 m：JR東日本の直流区間で一般的な架線高さによる。折りたたみ時の3.950 mは公表値です。',
    ],
  'High-floor driving cab desk (floor y=2.48 m, published +1.35 m over saloon) built from Response 2015-08-02 textual preview (no Commons cab photo).':
    [
      'assumed',
      '高位驾驶室的操纵台：按 2015 年的文字报道做成，没有找到驾驶室照片。',
      '高運転台の運転席：2015年の記事の文章をもとに作成。運転台の写真は見つかっていません。',
    ],
  // Keihan 8000
  'Bogie centres ±6.25 m (12.50 m span): measured from RailFile 8001F wheel dark bands (±6.20..±6.29 m, no published direct figure).':
    [
      'measured',
      '转向架中心距 12.50 米：在 8001 编成的侧面图上量出，没有找到公开数值。',
      '台車中心間距離12.50 m：8001編成の側面図から測定。公表値は見つかっていません。',
    ],
  'Floor height 1.15 m, ordinary roof crown 3.70 m, HVAC cowling height 4.05 m, double-decker floor heights 0.59 m (1F) / 2.15 m (2F) and crescent lower edge curve: measured on RailFile 8001F at 60.04 px/m (~20 mm uncertainty).':
    [
      'measured',
      '地板高、车顶高、空调高度，双层车一层与二层的地板高和车身下缘弧线：在 8001 编成的侧面图上量出，误差约 20 毫米。',
      '床・屋根・冷房装置の高さ、2階建て車両の1階・2階の床高さと裾の曲線：8001編成の側面図から測定。誤差約20 mm。',
    ],
  'Pantograph contact height 5.10 m and centres ±6.10 m on cars 1 and 7: measured from RailFile 8001F dark base frames; folded height 4.205 m is published.':
    [
      'assumed',
      '1、7 号车受电弓的位置在侧面图上量出，接触高 5.10 米是推定；折叠高 4.205 米是公开数值。',
      '1・7号車のパンタグラフの位置は側面図から測定。接触高さ5.10 mは推定、折りたたみ高さ4.205 mは公表値です。',
    ],
  'Front curved plan outline, black mask crescent sweep, headlight/taillight pod sizes, skirt pocket and brown analog driving desk depth: scaled from front_8051.jpg, quarter_8057.jpg and cab_8059.jpg (~20-30 mm uncertainty).':
    [
      'measured',
      '车头弧面、黑色面罩、灯具、下裙与操纵台的尺寸：按照片比例算出，误差约 20 至 30 毫米。',
      '前面の曲面、黒いマスク、灯具、スカート、運転台の寸法：写真の比率から算出。誤差約20〜30 mm。',
    ],
  'Ordinary car regular 特急 side LED and Premium Car reserved 1205号 side LED frames: synthesized on the measured 4.000:1 dot-matrix housing (128x32 and 160x40 square dots) because no straight-on ordinary 特急 side LED photo exists on Commons.':
    [
      'assumed',
      '侧面显示器的内容是按点阵重画的：没有找到正对普通车特急显示的照片。',
      '側面表示器の表示はドットから描き起こしたものです。一般車の「特急」表示を正面から写した写真は見つかっていません。',
    ],
  'Underfloor cabinet layouts approximated from RailFile 8001F silhouette (no close-up individual box photos available). Corporate logos, dove/pigeon emblem and Premium Car commercial trademarks are strictly omitted.':
    [
      'assumed',
      '车底设备箱：按侧面图的轮廓近似，没有近照。公司标志、鸽子标志与 Premium Car 商标没有画。',
      '床下機器箱：側面図の輪郭からの近似で、近接写真はありません。社章、鳩のマーク、プレミアムカーのロゴは描いていません。',
    ],
  // jr-central-n700s
  'Bogie spacing 17.50 m per production 0 series technical account. Lead rear bogie centre estimated 3.75 m from the coupling plane. Absolute offsets unverified.':
    [
      'assumed',
      '转向架中心距 17.50 米取自 0 番台量产车的技术说明；头车后转向架离连结面 3.75 米是推定，绝对位置没有核实。',
      '台車中心間距離17.50 mは0番台量産車の技術解説による。先頭車の後部台車は連結面から3.75 mと推定し、絶対位置は未確認です。',
    ],
  'Nominal floor 1.30 m, stripe heights estimated from Nagoya 008. Door widths from production account, both Car 11 leaves 1.01 m due to shared leaf width limit (only rear confirmed wide). LED case approx. 0.81 x 0.24 m.':
    [
      'assumed',
      '地板高取 1.30 米，色带高度按照片推定；门宽取自量产车说明，11 号车只确认了后门较宽；侧面显示器约 0.81 × 0.24 米。',
      '床高さは1.30 m、帯の高さは写真から推定。扉幅は量産車の解説により、11号車は後位の扉だけ広いことを確認。側面表示器は約0.81×0.24 m。',
    ],
  'Cubic section loft X=5.40..13.675 m. J35 at 1280px: 1149px from nose to bellows / 27.35 m, cab glazing starts about 4 m behind the nose, lamps about 1.6 m. Shoulder shape and colour matched by eye to J27. No factory surface data.':
    [
      'assumed',
      '车头曲面按 J35 编成的侧面照片算出比例，肩部形状与颜色照 J27 目视调整，没有厂家的曲面数据。',
      '先頭形状の比率はJ35編成の側面写真から算出し、肩の形と色はJ27を見て調整。メーカーの曲面データはありません。',
    ],
  'Pantograph contact height 5.00 m and acoustic noise barrier dimensions (5.80 m x 0.56 m): scaled from Wikimedia N700S pantograph photo and J2/J48 overhead views.':
    [
      'assumed',
      '受电弓接触高 5.00 米与隔音板尺寸（5.80 × 0.56 米）：按照片比例推定。',
      'パンタグラフの接触高さ5.00 mと防音板の寸法（5.80×0.56 m）：写真の比率から推定。',
    ],
  'Driving cab console layout: modelled from Mynavi 2018-03-10 photos (014-018) of the 9000-series confirmation test train; production J-formation differences unverified.':
    [
      'assumed',
      '操纵台照 2018 年确认试验车的照片做成，与量产的 J 编成有没有差别没有核实。',
      '運転台は2018年の確認試験車の写真をもとに作成。量産のJ編成との違いは未確認です。',
    ],
  '27.35/25.00 m nominal lengths used as coupling pitches, including 0.25 m per coupled end outside 27.10/24.50 m shells. Exterior fittings and compartment positions estimated from photographs and seat maps.':
    [
      'assumed',
      '公称长度 27.35、25.00 米当作连结面间距使用；外部设备和车内隔间的位置按照片与座席图推定。',
      '公称の長さ27.35 m・25.00 mを連結面間の距離として使用。外部機器と車内の仕切りの位置は写真と座席図から推定。',
    ],
  // jr-west-323
  'Front geometry (reworked with common/section_loft.py from upright front_ls01.jpg & quarter_ls21.jpg): C2 compound-curved metallic silver shell with tangent-flat center z=0 (max X=9.8200 m -> 19.5700 m), wide rounded slate-grey mask (z<=1.345 m), single cosine-blend orange perimeter arc & lower brown+orange waist pinstripes, ~11.5-deg tilted flush almond 3-unit teardrop lamps with full crimson tail lens, uncoated brushed stainless wrap-around skirt (0.16..0.96 m, notchHalfW 0.59 m).':
    [
      'measured',
      '车头：弧面银色外壳、圆角深灰面罩、橙色弧线与下部色带，照 LS01、LS21 编成的照片按比例算出。',
      '前頭部：曲面の銀色の外板、角の丸い濃い灰色のマスク、オレンジの弧と下部の帯。LS01・LS21編成の写真の比率から算出。',
    ],
  'Lamp cluster (zoomed crops of LS01/LS02/LS20/LS21): ~11.5-deg tilted flush almond black housing with thin silver rim on the curved silver cheek (z=0.62..1.16 m, y=1.57..1.68 m), full rounded crimson prismatic tail lens, middle 7-LED cool-white pod (dia 0.088 m), inner lower 7-LED warm-amber pod (dia 0.084 m).':
    [
      'measured',
      '灯组：斜置约 11.5 度的黑色灯座与内部 LED，照 LS01、LS02、LS20、LS21 编成的照片放大量出。',
      '灯具：約11.5度傾いた黒い灯具と内部のLED。LS01・LS02・LS20・LS21編成の写真を拡大して測定。',
    ],
  // yokohama-y500
  'Side elevation scale (Y504-side-tsunashima.jpg, 1970x630 px): rear body end x=1812, nose tip x=101 (1711 px / 19.70 m = 86.85 px/m); door widths 112/113/115 px (mean 113.3 px / 1.30 m = 87.15 px/m); bogie centers 354.5 & 1546.5 (1192 px / 13.80 m = 86.38 px/m); vertical door height 164 px (1.88 m = 87.2 px/m), rail top y=540 px.':
    [
      'measured',
      '侧面比例：车长、门宽、转向架中心距与门高互相核对，在 Y504 编成的侧面照片上量出。',
      '側面の比率：車体長、扉幅、台車中心間距離、扉の高さを照らし合わせ、Y504編成の側面写真から測定。',
    ],
  'Door centres (4.85 m pitch, 1.30 m width): mid cars [-7.275, -2.425, +2.425, +7.275] m (from Y504 spacing 4.88/4.86/4.82 m); lead cars shifted +0.15 m to [-7.125, -2.275, +2.575, +7.425] m inside 19.70 m body.':
    [
      'measured',
      '车门中心间距 4.85 米、门宽 1.30 米：在 Y504 编成的侧面照片上量出，头车整体前移 0.15 米。',
      '扉の中心間隔4.85 m、幅1.30 m：Y504編成の側面写真から測定。先頭車は前へ0.15 mずれています。',
    ],
  'Windows: main bays w=1.93 m (mid centered at -4.85/0.00/+4.85; lead -4.70/+0.15/+5.00), end window w=0.90 m, y=1.93..2.91 m (center 2.42, h=0.98, R=0.085 m). Waist crease y=1.83 m; ice-blue cantrail 3.07..3.33 m; dark indigo shoulder 3.33..3.55 m.':
    [
      'measured',
      '车窗、腰部折线、上部浅蓝与深靛色带的位置：在侧面照片上量出。',
      '窓、腰の折れ線、上部の水色と濃い藍色の帯の位置：側面写真から測定。',
    ],
  "Side dual LED signs (Y500_full_color_LED.jpg + Y504 pixels y=256..270 -> Y=3.21 m): square dot pitch 4.8 mm; side_type 64x32 (0.3072x0.1536 m, 2.000:1) on viewer's left, side_dest 96x32 (0.4608x0.1536 m, 3.000:1) on viewer's right, gap 0.19 m between bezels.":
    [
      'measured',
      '侧面两块显示器：车种 64 × 32 点、目的地 96 × 32 点，按照片比例算出。',
      '側面の表示器2面：種別64×32ドット、行先96×32ドット。写真の比率から算出。',
    ],
  'Diagonal blue-to-yellow wave livery: abstract geometric diagonal gradient panels in decals.png (2048x2048 alphaClip), punched cleanly around doors, windows, crew door, and side LEDs; omitted between cars 4 and 5 per Wikipedia.':
    [
      'assumed',
      '侧面波浪彩带用抽象的斜向渐变表现，4、5 号车之间按维基百科不画。',
      '側面の波模様は斜めのグラデーションで抽象的に表現。4・5号車の間はウィキペディアに従い描いていません。',
    ],
  'Front geometry (Y511/Y507/Y502, body width 2.778 m via inset=0.086 m): metallic sky-blue FRP curved mask (x=9.48..9.95 m), glossy black 3-pane upper fascia, offset-left tall gangway door (2019+ large window), asymmetric navy + yellow curved waist band, 2 wipers, royal blue V-skirt.':
    [
      'measured',
      '车头：天蓝色弧面、黑色上部、偏左的贯通门、藏青与黄色腰带、蓝色下裙，照 Y502、Y507、Y511 编成的照片算出。',
      '前面：空色の曲面、黒い上部、左寄りの貫通扉、紺と黄色の帯、青いスカート。Y502・Y507・Y511編成の写真から算出。',
    ],
  'Lamp clusters: upper outer-corner rounded-pill headlamps (4x2 cool-white LED array, mat_v3_head with unlit smoked color); lower outer-corner slim horizontal multi-cell red tail slits (mat_v3_tail, ~5.8:1 W:H) recessed in lower blue FRP apron.':
    [
      'measured',
      '灯具：上部外角的前照灯与下部细长的红色尾灯，照正面照片。',
      '灯具：上部外側の前照灯と、下部の細長い赤い尾灯。正面写真による。',
    ],
  'Front LED signs: sign_type_front (96x32, blank unverified run-number cell + 48x32 royal-blue 各停/Local) at z=+0.44, y=3.19 m; sign_dest_front (96x32 元町・中華街) at z=-0.46, y=3.19 m.':
    [
      'assumed',
      '前面显示器：车种与目的地照照片，运行编号没有查到，留空。',
      '前面表示器：種別と行先は写真による。運行番号は未確認のため空欄です。',
    ],
  'Bogies (TS-1019A motor / TS-1020A trailer, 13.80 m centers, 2.10 m wheelbase, 0.86 m wheel diameter, 1.067 m gauge): yaw dampers omitted (preparation boss only). Underfloor boxes on lead cars scaled from Y504 side elevation; no underside photo found.':
    [
      'assumed',
      '转向架按公开数值，没有画抗蛇行减振器；头车车底设备按侧面照片，没有找到车底照片。',
      '台車は公表値による。ヨーダンパは描いていません。先頭車の床下機器は側面写真により、床下の写真は見つかっていません。',
    ],
  'Roof: single centered 5.04 m brushed-silver HVAC unit (y=3.58..4.02 m, side_y504.jpg); cobalt-blue ribbed roof; single-arm pantographs on cars 3 & 7 on blue plinths with knee outward toward nearest gangway end, white arrester, and twin junction boxes.':
    [
      'measured',
      '车顶：居中一台空调、蓝色车顶，3、7 号车的单臂受电弓，照侧面照片。',
      '屋根上：中央の冷房装置1台、青い屋根、3・7号車のシングルアーム式パンタグラフ。側面写真による。',
    ],
  'Driving cab desk reconstructed from observation video noted in fleet-east.md §4.sup (no still Commons cab photograph); exact panel dimensions estimated.':
    [
      'assumed',
      '操纵台按视频重建，没有找到驾驶室照片，面板尺寸是推定。',
      '運転台は動画をもとに再現。写真は見つからず、寸法は推定です。',
    ],
  'Commercial exclusions: circular M corporate logo omitted from front gangway door and side wall; Tokyu Railways / TOQ Vision marks and BayStars headmark excluded; 2024 mascot overlay on side destination LED omitted.':
    [
      'omitted',
      '没有画公司标志、合作广告、球队头标和侧面显示器里的吉祥物。',
      '社章、広告類、球団のヘッドマーク、側面表示器のマスコットは描いていません。',
    ],
  // hankyu-2300
  'Front sweep-back plan curve, inward-sloping windscreen lower edge, enlarged top twin-pocket 2x4 LED headlight bezel, wider lower tapered marker/tail strips, continuous U-shaped pale-grey lower skirt, wide stainless step treads, car number and cream brow: scaled from front_2400.jpg and quarter_2303.jpg (~20 mm per reading).':
    [
      'measured',
      '车头弧面、前窗斜下缘、灯具、连续的浅灰下裙、踏板、车号与奶白前额：照 2300、2400 号车的照片算出，误差约 20 毫米。',
      '前面の曲面、窓の斜めの下辺、灯具、ひと続きの薄い灰色のスカート、踏み段、車番、アイボリーの額：写真から算出、誤差約20 mm。',
    ],
  'Deep glossy maroon #3e141f (clearcoat 1.0 / clearcoatRoughness 0.05), ivory cream #e8e0cc and PRiVACE gold pinstripe #b59c6b: sampled from sunlit photographs (no official colour code). PRiVACE interior uses pale ash-wood #b39e88, off-white #ebe7dd, olive-moss velour #3f4f22 and matte warm-walnut shells #6e5745.':
    [
      'assumed',
      '栗色、奶白、金线与 PRiVACE 车内的颜色从照片取色，没有公开色号。',
      'マルーン、アイボリー、金の線と PRiVACE 車内の色は写真から採色。公表された色番号はありません。',
    ],
  // hanshin-1000
  'Door centres (-5.57, 0.00, +5.57 m) and heights (door 1.13..2.98 m, windows 1.93..2.92 m, header 3.04..3.485 m, roof 3.67 m, HVAC top 4.06 m): calibrated on RailFile 1211F/1261F line-scan elevations at 59.9841 px/m, yRail=333.0 px (+/- 4 mm door pitch, +/- 15 mm heights).':
    [
      'measured',
      '车门中心、门窗高度、车顶与空调高度：在 1211、1261 编成的侧面图上量出，高度误差约 15 毫米。',
      '扉の中心、扉と窓の高さ、屋根と冷房装置の高さ：1211・1261編成の側面図から測定。高さの誤差は約15 mm。',
    ],
  'Centre bay 2-pane windows (+/-2.785 m, w=2.70 m), non-cab end 2-pane windows (+/-7.835 m, w=1.67 m), cab-end narrow window (+7.25 m, w=0.44 m), crew door (+8.30 m, w=0.56 m), and cab collar seam (+7.68 m): measured from RailFile 1211F/1261F elevations.':
    [
      'measured',
      '各扇车窗、乘务员门与车头接缝的位置：在 1211、1261 编成的侧面图上量出。',
      '各窓、乗務員扉、前頭部の継ぎ目の位置：1211・1261編成の側面図から測定。',
    ],
  'Re Vermilion #c8332c sampled from re_1202f_orig.jpg (#d5453e) and re_1205.jpg (#be242d); Vivace Orange #de6e24 sampled from or_1608_front.jpg (#d68a3a), or_1212_front.jpg (#b4702a), or_1256_red_re.jpg (#b36626) and RailFile 1211F (#e38546). Switchable via art.ps1 -Livery orange and env HANSHIN_LIVERY=orange.':
    [
      'assumed',
      '朱红与橙色从照片取色，没有公开色号；这里展示朱红。',
      '朱色とオレンジは写真から採色。公表された色番号はなく、ここでは朱色を表示しています。',
    ],
  'Front profile, curved brow (3.73 m), black mask (|z|<=1.18 m), forehead twin LED pill headlight, lower 7-cell dual-function amber/red pill bars, bare-metallic gangway surround, 3 wipers, split skirt and stacked electrical coupler boxes: scaled from front/quarter photos (~20 mm uncertainty).':
    [
      'measured',
      '车头轮廓、黑色面罩、灯具、贯通门边框、雨刷与下裙：照正面和斜前方照片算出，误差约 20 毫米。',
      '前頭部の輪郭、黒いマスク、灯具、貫通路の枠、ワイパー、スカート：正面と斜め前の写真から算出。誤差約20 mm。',
    ],
  'Side LED panel (0.81 x 0.18 m at y=3.16 m, 144x32 square dots, 0.00% aspect error) placed rear bay (-2.785 m) on lead cars 1202/1252 and front bay (+2.785 m) on cars 1002/1102/1302/1052 per RailFile. Exact dot counts unconfirmed.':
    [
      'assumed',
      '侧面显示器 0.81 × 0.18 米，位置照侧面图，点数没有确认。',
      '側面表示器0.81×0.18 m。位置は側面図により、ドット数は未確認です。',
    ],
  'Raised pantograph contact height 5.10 m (single-arm on cars 2/3/5: 1002 & 1102 knees toward +X/1202, 1052 knee toward -X/1252); roof-top details have no overhead photo and follow oblique/side references.':
    [
      'assumed',
      '受电弓接触高 5.10 米是推定；车顶细部没有俯拍照片，照斜拍和侧面照片。',
      'パンタグラフの接触高さ5.10 mは推定。屋根上の細部は真上からの写真がなく、斜めと側面の写真によります。',
    ],
  'Underfloor boxes and SS171M/SS171T bogie details: representative layout; no close-up underside or bogie photograph obtained.':
    [
      'assumed',
      '车底设备箱与转向架细部是有代表性的布置，没有近照。',
      '床下機器箱と台車の細部は代表的な配置です。近接写真はありません。',
    ],
  'Interior ceiling/lamps, unlit 1-line door LED box, rear cab partition layout, and non-cab exterior end wall: representative commuter finishes matching available saloon/cab photos.':
    [
      'assumed',
      '天花板、灯、门上显示、驾驶室隔墙与车端外墙：按同类通勤车做成，与现有照片相符。',
      '天井、灯具、扉上の表示、乗務員室の仕切り、連結面の外壁：一般的な通勤車の仕様で、手元の写真とは一致します。',
    ],
  'Commercial exclusions: no Hanshin corporate emblem, no HANSHIN wordmark, no Kobe-Nara heart/ribbon badge, no Tigers plaques, no SDGs wrap.':
    [
      'omitted',
      '没有画公司标志、公司名字标、球队牌和各种贴膜广告。',
      '社章、社名ロゴ、球団のプレート、ラッピング広告は描いていません。',
    ],
  // jr-east-e353
  'Alpin White (#e4e7eb) and Azusa Violet (#443cb0, derived from 10-photo sampling median #5d6bba / 6-photo Commons median #665dc4); narrow metallic-grey nose mask (#5e6670) read from front_s107.jpg; no official Munsell/sRGB paint code published.':
    [
      'assumed',
      '白色与紫色从十张照片取色，车头灰色照 S107 编成的正面照片；没有公开的涂料色号。',
      '白と紫は10枚の写真から採色。前面の灰色はS107編成の正面写真による。塗料の色番号は公表されていません。',
    ],
  // osaka-metro-400
  'Door opening width 1.30 m (161 px / 124.34 px/m = 1.295 m) and full-height colour band width 1.43 m (177-180 px): measured on official PDF al_20_02.pdf p.18 406-01 orthographic elevation.':
    [
      'measured',
      '门宽 1.30 米、色带宽 1.43 米：在官方文件的 406-01 侧面图上量出。',
      '扉幅1.30 m、色帯の幅1.43 m：公式資料の406-01の側面図から測定。',
    ],
  'Door centres (lead [-6.715, -2.305, +2.105, +6.515], mid +-6.615 and +-2.205, uniform 4.41 m pitch) and side window openings (1.40 x 0.76 m, y=2.12-2.88 m): measured on al_20_02.pdf p.18 (tolerance +-0.02 m).':
    [
      'measured',
      '车门中心（间距 4.41 米）与侧窗：在官方文件的侧面图上量出，误差约 0.02 米。',
      '扉の中心（間隔4.41 m）と側窓：公式資料の側面図から測定。誤差約0.02 m。',
    ],
  'Bogie centres (lead [-6.23, +6.13], spacing 12.36 m; mid +-6.15 m, spacing 12.30 m), wheelbase 2.10 m (measured 1.99-2.05 m) and wheel diameter 0.86 m (measured ~0.85 m): no published value found; scaled from al_20_02.pdf p.18.':
    [
      'measured',
      '转向架中心距、轴距与车轮直径：没有找到公开数值，在官方文件的侧面图上量出。',
      '台車中心間距離、軸距、車輪径：公表値は見つからず、公式資料の側面図から測定。',
    ],
  'Third-rail insulated collector beam and TOSHIBA shoe box dimensions: scaled visually from naniwa-subway bogie_shoe.jpg and front_406-18f.jpg (+-0.03 m).':
    [
      'measured',
      '第三轨集电靴的尺寸：按照片目测，误差约 0.03 米。',
      '第三軌条用の集電靴の寸法：写真から目測。誤差約0.03 m。',
    ],
  'Octagonal front chamfer proportions, 4-corner diamond headlamp pods (7 white LEDs outer + 4 red tail optics inner), split windscreen and glowing emerald green rim: scaled from front_406-18f.jpg and al_20_02.pdf p.17.':
    [
      'measured',
      '八角形车头、四角灯组、分开的前窗与绿色发光边框：照正面照片和官方文件算出。',
      '八角形の前面、四隅の灯具、分割された前面窓、緑に光る枠：正面写真と公式資料から算出。',
    ],
  'Side LED bezel 0.84 x 0.20 m enclosing 0.80 x 0.16 m (160x32 square-dot matrix, 0.0% error) and front LED 0.48 x 0.16 m (96x32): FFT dot pitch 9.33 x 9.32 px on led_side_402-07.jpg.':
    [
      'measured',
      '侧面显示器 160 × 32 点、前面 96 × 32 点：按照片上的点距算出。',
      '側面表示器160×32ドット、前面96×32ドット：写真のドット間隔から算出。',
    ],
  'Paint sRGB values (silver_body #b8bdc4, door_green #009358, door_blue #1a46b8, door_grey #6e7378): no official Munsell/sRGB published; sampled from side_406-04.jpg and al_20_02.pdf img_89_81kb.jpg.':
    [
      'assumed',
      '银色车身与绿、蓝、灰门色从照片取色，没有公开色号。',
      '銀色の車体と緑・青・灰色の扉の色は写真から採色。公表された色番号はありません。',
    ],
  'Car 4 (408) fixed 1+1 seat dimensions, spacing and louvered pedestal boxes: scaled visually from inside_cross_408-07.jpg and official layout diagram al_20_02.pdf p.25 (L side faces -X, R side faces +X).':
    [
      'measured',
      '4 号车单人座席的尺寸与间距：照同型车照片和官方布置图目测。',
      '4号車の1人掛け座席の寸法と間隔：同形車の写真と公式の配置図から目測。',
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
