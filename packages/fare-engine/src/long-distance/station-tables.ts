/**
 * Station tables of the JR fare rules. Each entry is `name=id[,id]`, IDs without `sk:station:`;
 * a name has several IDs when two JR companies share the station. Names and IDs are checked
 * against the national catalogue in `tests/long-distance-stations.test.ts`.
 */

/** Article 86, figures (1)-(11), read from the official drawings on 2026-12-22. */
export const CITY_ZONE_STATIONS = {
  'city-zone:tokyo': `
東京=kanto:jr-east-tokyo,kanto:jr-central-tokyo 神田=kanto:jr-east-kanda 秋葉原=kanto:jr-east-akihabara
御徒町=jp:ksj-003555 上野=kanto:jr-east-ueno 鶯谷=jp:ksj-003460 日暮里=kanto:jr-east-nippori
西日暮里=jp:ksj-003373 田端=kanto:jr-east-tabata 駒込=kanto:jr-east-komagome 巣鴨=kanto:jr-east-sugamo
大塚=kanto:jr-east-otsuka 池袋=kanto:jr-east-ikebukuro 目白=kanto:jr-east-mejiro
高田馬場=kanto:jr-east-takadanobaba 新大久保=kanto:jr-east-shin-okubo 新宿=kanto:jr-east-shinjuku
代々木=kanto:jr-east-yoyogi 原宿=kanto:jr-east-harajuku 渋谷=kanto:jr-east-shibuya
恵比寿=kanto:jr-east-ebisu 目黒=kanto:jr-east-meguro 五反田=kanto:jr-east-gotanda 大崎=kanto:jr-east-osaki
品川=kanto:jr-central-shinagawa,kanto:jr-east-shinagawa 高輪ゲートウェイ=jp:ksj-004061 田町=jp:ksj-004000
浜松町=jp:ksj-003949 新橋=kanto:jr-east-shimbashi 有楽町=jp:ksj-003798
千駄ヶ谷=jp:ksj-003767 信濃町=jp:ksj-003774 四ツ谷=kanto:jr-east-yotsuya 市ヶ谷=jp:ksj-003685
飯田橋=jp:ksj-003608 水道橋=jp:ksj-003591 御茶ノ水=kanto:jr-east-ochanomizu
大久保=jp:ksj-003604 東中野=jp:ksj-003563 中野=kanto:jr-east-nakano 高円寺=jp:ksj-003573 阿佐ヶ谷=jp:ksj-003574
荻窪=jp:ksj-003575 西荻窪=jp:ksj-003579
板橋=kanto:jr-east-itabashi 十条=kanto:jr-east-jujo 赤羽=kanto:jr-east-akabane 北赤羽=jp:ksj-003130
浮間舟渡=jp:ksj-003107 上中里=jp:ksj-003277 王子=kanto:jr-east-oji 東十条=jp:ksj-003210 尾久=kanto:jr-east-oku
三河島=kanto:jr-east-mikawashima 南千住=kanto:jr-east-minami-senju 北千住=kanto:jr-east-kita-senju
綾瀬=kanto:jr-east-ayase 亀有=kanto:jr-east-kameari 金町=kanto:jr-east-kanamachi
浅草橋=kanto:jr-east-asakusabashi 両国=kanto:jr-east-ryogoku 錦糸町=kanto:jr-east-kinshicho
亀戸=jp:ksj-003641 平井=jp:ksj-003561 新小岩=jp:ksj-003486 小岩=jp:ksj-003360 新日本橋=jp:ksj-003703
馬喰町=jp:ksj-003668
八丁堀=jp:ksj-003800 越中島=jp:ksj-003859 潮見=jp:ksj-003928 新木場=jp:ksj-003995 葛西臨海公園=jp:ksj-004012
大井町=jp:ksj-004207 大森=jp:ksj-004264 蒲田=jp:ksj-004328 西大井=kanto:jr-east-nishi-oi
`,
  'city-zone:yokohama': `
横浜=kanto:jr-east-yokohama 保土ヶ谷=jp:ksj-004685 東戸塚=jp:ksj-004741 戸塚=kanto:jr-east-totsuka
東神奈川=jp:ksj-004596 新子安=jp:ksj-004562 鶴見=kanto:jr-east-tsurumi 川崎=kanto:jr-east-kawasaki
大口=jp:ksj-004546 菊名=jp:ksj-004490 新横浜=kanto:jr-central-shin-yokohama,jp:ksj-004504
小机=jp:ksj-004495 鴨居=jp:ksj-004485 中山=jp:ksj-004473 十日市場=jp:ksj-004443 長津田=jp:ksj-004431
羽沢横浜国大=jp:ksj-004581
桜木町=jp:ksj-004675 関内=jp:ksj-004699 石川町=jp:ksj-004716 山手=jp:ksj-004752 根岸=jp:ksj-004772
磯子=jp:ksj-004821 新杉田=jp:ksj-004872 洋光台=jp:ksj-004894 港南台=jp:ksj-004900 本郷台=jp:ksj-004919
国道=jp:ksj-004519 鶴見小野=jp:ksj-004532 弁天橋=jp:ksj-004536 浅野=jp:ksj-004531 安善=jp:ksj-004522
武蔵白石=jp:ksj-004517 浜川崎=jp:ksj-004488 昭和=jp:ksj-004503 扇町=jp:ksj-004518 新芝浦=jp:ksj-004547
海芝浦=jp:ksj-004564 大川=jp:ksj-004540
矢向=jp:ksj-004403 尻手=jp:ksj-004435 八丁畷=jp:ksj-004448 川崎新町=jp:ksj-004461 小田栄=jp:ksj-004475
`,
  'city-zone:nagoya': `
名古屋=jp:ksj-005447 尾頭橋=jp:ksj-005539 金山=jp:ksj-005549 鶴舞=jp:ksj-005509 千種=jp:ksj-005450
大曽根=jp:ksj-005395 新守山=jp:ksj-005332 熱田=jp:ksj-005587 笠寺=jp:ksj-005712 大高=jp:ksj-005770
南大高=jp:ksj-005822 八田=jp:ksj-005533 春田=jp:ksj-005550
`,
  'city-zone:kyoto': `
京都=kansai:jr-west-kyoto,kansai:jr-central-kyoto 山科=kansai:jr-west-yamashina
西大路=kansai:jr-west-ksj-006096 桂川=kansai:jr-west-ksj-006152 梅小路京都西=kansai:jr-west-ksj-006061
丹波口=kansai:jr-west-ksj-006023 二条=kansai:jr-west-ksj-005949 円町=kansai:jr-west-ksj-005919
花園=kansai:jr-west-ksj-005916 太秦=kansai:jr-west-ksj-005924 嵯峨嵐山=kansai:jr-west-ksj-005914
保津峡=kansai:jr-west-ksj-005900
東福寺=kansai:jr-west-tofukuji 稲荷=kansai:jr-west-ksj-006145 JR藤森=kansai:jr-west-ksj-006199
桃山=kansai:jr-west-ksj-006229
`,
  'city-zone:osaka': `
大阪=kansai:jr-west-osaka 塚本=kansai:jr-west-ksj-007009
新大阪=kansai:jr-west-shinosaka,kansai:jr-central-shinosaka 東淀川=kansai:jr-west-ksj-006878
南吹田=kansai:jr-west-ksj-006836 JR淡路=kansai:jr-west-ksj-006872 城北公園通=kansai:jr-west-ksj-006956
JR野江=kansai:jr-west-ksj-007041 鴫野=kansai:jr-west-ksj-007128 放出=kansai:jr-west-ksj-007162
高井田中央=kansai:jr-west-ksj-007229 JR河内永和=kansai:jr-west-ksj-007344 JR俊徳道=kansai:jr-west-ksj-007376
JR長瀬=kansai:jr-west-ksj-007422 衣摺加美北=kansai:jr-west-ksj-007477 新加美=kansai:jr-west-ksj-007523
福島=kansai:jr-west-ksj-007091 野田=kansai:jr-west-ksj-007159 西九条=kansai:jr-west-ksj-007187
弁天町=kansai:jr-west-ksj-007285 大正=kansai:jr-west-ksj-007327 芦原橋=kansai:jr-west-ksj-007379
今宮=kansai:jr-west-ksj-007407 新今宮=kansai:jr-west-ksj-007423 天王寺=kansai:jr-west-tennoji
寺田町=kansai:jr-west-ksj-007434 桃谷=kansai:jr-west-ksj-007380 鶴橋=kansai:jr-west-ksj-007330
玉造=kansai:jr-west-ksj-007260 森ノ宮=kansai:jr-west-ksj-007202 大阪城公園=kansai:jr-west-ksj-007164
京橋=kansai:jr-west-kyobashi 桜ノ宮=kansai:jr-west-ksj-007050 天満=kansai:jr-west-ksj-007051
JR難波=kansai:jr-west-jr-namba 安治川口=kansai:jr-west-ksj-007275 ユニバーサルシティ=kansai:jr-west-ksj-007300
桜島=kansai:jr-west-ksj-007364 加島=kansai:jr-west-ksj-006935 御幣島=kansai:jr-west-ksj-007011
海老江=kansai:jr-west-ksj-007102 新福島=kansai:jr-west-ksj-007104 北新地=kansai:jr-west-kitashinchi
大阪天満宮=kansai:jr-west-ksj-007090 大阪城北詰=kansai:jr-west-ksj-007107
美章園=kansai:jr-west-ksj-007475 南田辺=kansai:jr-west-ksj-007531 鶴ヶ丘=kansai:jr-west-ksj-007556
長居=kansai:jr-west-ksj-007576 我孫子町=kansai:jr-west-ksj-007595 杉本町=kansai:jr-west-ksj-007623
東部市場前=kansai:jr-west-ksj-007479 平野=kansai:jr-west-ksj-007505 加美=kansai:jr-west-ksj-007524
`,
  'city-zone:kobe': `
神戸=kansai:jr-west-kobe 甲南山手=kansai:jr-west-ksj-006926 摂津本山=kansai:jr-west-ksj-006941
住吉=kansai:jr-west-ksj-006974 六甲道=kansai:jr-west-ksj-007004 摩耶=kansai:jr-west-ksj-007033
灘=kansai:jr-west-ksj-007046 三ノ宮=kansai:jr-west-sannomiya 元町=kansai:jr-west-ksj-007160
兵庫=kansai:jr-west-ksj-007298 和田岬=jp:ksj-007389 新長田=kansai:jr-west-ksj-007386
鷹取=kansai:jr-west-ksj-007417 須磨海浜公園=kansai:jr-west-ksj-007441 須磨=kansai:jr-west-ksj-007466
塩屋=kansai:jr-west-ksj-007495 垂水=kansai:jr-west-ksj-007516 舞子=kansai:jr-west-ksj-007497
新神戸=kansai:jr-west-ksj-007054
`,
  'city-zone:hiroshima': `
広島=jp:ksj-008025 五日市=jp:ksj-008131 新井口=jp:ksj-008114 西広島=jp:ksj-008027 横川=jp:ksj-007998
新白島=jp:ksj-008002 天神川=jp:ksj-008077 向洋=jp:ksj-008109 海田市=jp:ksj-008122 安芸中野=jp:ksj-008071
中野東=jp:ksj-008015 瀬野=jp:ksj-007979 矢野=jp:ksj-008160
三滝=jp:ksj-007987 安芸長束=jp:ksj-007971 下祗園=jp:ksj-007953 古市橋=jp:ksj-007937 大町=jp:ksj-007923
緑井=jp:ksj-007911 七軒茶屋=jp:ksj-007901 梅林=jp:ksj-007885 上八木=jp:ksj-007860 中島=jp:ksj-007839
可部=jp:ksj-007818 河戸帆待川=jp:ksj-007799 あき亀山=jp:ksj-007798
矢賀=jp:ksj-008024 戸坂=jp:ksj-007955 安芸矢口=jp:ksj-007917 玖村=jp:ksj-007881 下深川=jp:ksj-007866
中深川=jp:ksj-007883 上深川=jp:ksj-007894 狩留家=jp:ksj-007875 白木山=jp:ksj-007838 中三田=jp:ksj-007809
上三田=jp:ksj-007755 志和口=jp:ksj-007716 井原市=jp:ksj-007644
`,
  'city-zone:kitakyushu': `
小倉=jp:ksj-008682,jp:ksj-008683 門司港=jp:ksj-008637 小森江=jp:ksj-008652 門司=jp:ksj-008660
西小倉=jp:ksj-008679 九州工大前=jp:ksj-008664 戸畑=jp:ksj-008667 枝光=jp:ksj-008690 スペースワールド=jp:ksj-008697
八幡=jp:ksj-008700 黒崎=jp:ksj-008702 陣原=jp:ksj-008701 折尾=jp:ksj-008707 本城=jp:ksj-008693
二島=jp:ksj-008677 奥洞海=jp:ksj-008678 藤ノ木=jp:ksj-008673 若松=jp:ksj-008665
南小倉=jp:ksj-008698 城野=jp:ksj-008713 安部山公園=jp:ksj-008750 下曽根=jp:ksj-008779 朽網=jp:ksj-008809
石田=jp:ksj-008778 志井公園=jp:ksj-008798 志井=jp:ksj-008811 石原町=jp:ksj-008831 呼野=jp:ksj-008856
`,
  'city-zone:fukuoka': `
博多=jp:ksj-009030,jp:ksj-009034 吉塚=jp:ksj-009002 箱崎=jp:ksj-008985 千早=jp:ksj-008948
香椎=jp:ksj-008931 九産大前=jp:ksj-008916 福工大前=jp:ksj-008894 香椎神宮=jp:ksj-008945 舞松原=jp:ksj-008954
土井=jp:ksj-008966 和白=jp:ksj-008902 奈多=jp:ksj-008906 雁ノ巣=jp:ksj-008907 海ノ中道=jp:ksj-008926
西戸崎=jp:ksj-008943 竹下=jp:ksj-009090 笹原=jp:ksj-009156 南福岡=jp:ksj-009198
`,
  'city-zone:sendai': `
仙台=jp:ksj-001177 あおば通=jp:ksj-001175 東照宮=jp:ksj-001156 北仙台=jp:ksj-001152 北山=jp:ksj-001150
東北福祉大前=jp:ksj-001154 国見=jp:ksj-001160 葛岡=jp:ksj-001167 陸前落合=jp:ksj-001162 愛子=jp:ksj-001165
陸前白沢=jp:ksj-001155 熊ヶ根=jp:ksj-001143 作並=jp:ksj-001126 奥新川=jp:ksj-001122 東仙台=jp:ksj-001158
岩切=jp:ksj-001141 長町=jp:ksj-001201 太子堂=jp:ksj-001204 南仙台=jp:ksj-001207
榴ヶ岡=jp:ksj-001186 宮城野原=jp:ksj-001176 陸前原ノ町=jp:ksj-001170 苦竹=jp:ksj-001168 小鶴新田=jp:ksj-001163
福田町=jp:ksj-001159 陸前高砂=jp:ksj-001161 中野栄=jp:ksj-001153
`,
  'city-zone:sapporo': `
札幌=jp:ksj-000227 苗穂=jp:ksj-000226 白石=jp:ksj-000255 厚別=jp:ksj-000269 森林公園=jp:ksj-000245
平和=jp:ksj-000266 新札幌=jp:ksj-000278 上野幌=jp:ksj-000302 桑園=jp:ksj-000223 琴似=jp:ksj-000217
発寒中央=jp:ksj-000209 発寒=jp:ksj-000201 稲積公園=jp:ksj-000195 手稲=jp:ksj-000192 稲穂=jp:ksj-000187
星置=jp:ksj-000184 ほしみ=jp:ksj-000183
八軒=jp:ksj-000210 新川=jp:ksj-000204 新琴似=jp:ksj-000193 太平=jp:ksj-000190 百合が原=jp:ksj-000185
篠路=jp:ksj-000179 拓北=jp:ksj-000174 あいの里教育大=jp:ksj-000175 あいの里公園=jp:ksj-000171
`,
} as const;

/** Article 156 (2): suburban areas, conventional lines only. */
export const SUBURBAN_AREA_STATIONS = {
  'suburban:tokyo': `
# 東海道本線 東京–熱海、品川–新川崎–鶴見–羽沢横浜国大
東京=kanto:jr-east-tokyo 有楽町=jp:ksj-003798 新橋=kanto:jr-east-shimbashi 浜松町=jp:ksj-003949
田町=jp:ksj-004000 高輪ゲートウェイ=jp:ksj-004061 品川=kanto:jr-east-shinagawa 大井町=jp:ksj-004207
西大井=kanto:jr-east-nishi-oi 大森=jp:ksj-004264 武蔵小杉=kanto:jr-east-musashi-kosugi 蒲田=jp:ksj-004328
新川崎=kanto:jr-east-shin-kawasaki 川崎=kanto:jr-east-kawasaki 鶴見=kanto:jr-east-tsurumi
新子安=jp:ksj-004562 羽沢横浜国大=jp:ksj-004581 東神奈川=jp:ksj-004596 横浜=kanto:jr-east-yokohama
保土ヶ谷=jp:ksj-004685 東戸塚=jp:ksj-004741 戸塚=kanto:jr-east-totsuka 大船=kanto:jr-east-ofuna
藤沢=kanto:jr-east-fujisawa 辻堂=jp:ksj-005004 茅ヶ崎=kanto:jr-east-chigasaki
平塚=kanto:jr-east-hiratsuka 大磯=jp:ksj-005085 二宮=jp:ksj-005120 国府津=kanto:jr-east-kozu
鴨宮=jp:ksj-005170 小田原=kanto:jr-east-odawara 早川=jp:ksj-005261 根府川=jp:ksj-005342 真鶴=jp:ksj-005510
湯河原=jp:ksj-005541 熱海=kanto:jr-east-atami
# 山手線、赤羽線、南武線、鶴見線、武蔵野線
田端=kanto:jr-east-tabata 駒込=kanto:jr-east-komagome 巣鴨=kanto:jr-east-sugamo
大塚=kanto:jr-east-otsuka 池袋=kanto:jr-east-ikebukuro 目白=kanto:jr-east-mejiro
高田馬場=kanto:jr-east-takadanobaba 新大久保=kanto:jr-east-shin-okubo 新宿=kanto:jr-east-shinjuku
代々木=kanto:jr-east-yoyogi 原宿=kanto:jr-east-harajuku 渋谷=kanto:jr-east-shibuya
恵比寿=kanto:jr-east-ebisu 目黒=kanto:jr-east-meguro 五反田=kanto:jr-east-gotanda 大崎=kanto:jr-east-osaki
赤羽=kanto:jr-east-akabane 十条=kanto:jr-east-jujo 板橋=kanto:jr-east-itabashi
立川=kanto:jr-east-tachikawa 西国立=jp:ksj-003665 矢川=jp:ksj-003733 谷保=jp:ksj-003765 西府=jp:ksj-003831
分倍河原=jp:ksj-003853 府中本町=jp:ksj-003876 南多摩=jp:ksj-003980 稲城長沼=jp:ksj-004011 矢野口=jp:ksj-004032
稲田堤=jp:ksj-004067 中野島=jp:ksj-004089 登戸=jp:ksj-004131 宿河原=jp:ksj-004158 久地=jp:ksj-004179
津田山=jp:ksj-004229 武蔵溝ノ口=jp:ksj-004242 武蔵新城=jp:ksj-004269 武蔵中原=jp:ksj-004286 武蔵小杉=jp:ksj-004297
向河原=jp:ksj-004308 平間=jp:ksj-004336 鹿島田=jp:ksj-004359 矢向=jp:ksj-004403 尻手=jp:ksj-004435
八丁畷=jp:ksj-004448 川崎新町=jp:ksj-004461 小田栄=jp:ksj-004475 浜川崎=jp:ksj-004488 昭和=jp:ksj-004503
武蔵白石=jp:ksj-004517 扇町=jp:ksj-004518 国道=jp:ksj-004519 安善=jp:ksj-004522 浅野=jp:ksj-004531
鶴見小野=jp:ksj-004532 弁天橋=jp:ksj-004536 大川=jp:ksj-004540 新芝浦=jp:ksj-004547 海芝浦=jp:ksj-004564
与野=jp:ksj-002947 吉川=jp:ksj-002955 越谷レイクタウン=jp:ksj-002957 南越谷=jp:ksj-002958 東川口=jp:ksj-002961
吉川美南=jp:ksj-002974 東浦和=jp:ksj-002980 新三郷=jp:ksj-002990 南浦和=jp:ksj-003004
武蔵浦和=kanto:jr-east-musashi-urawa 三郷=jp:ksj-003010 西浦和=jp:ksj-003014 南流山=jp:ksj-003027
新松戸=jp:ksj-003045 北朝霞=jp:ksj-003056 新座=jp:ksj-003081 東所沢=jp:ksj-003100 新八柱=jp:ksj-003106
新秋津=jp:ksj-003152 東松戸=jp:ksj-003183 市川大野=jp:ksj-003234 新小平=jp:ksj-003385 船橋法典=jp:ksj-003387
西船橋=jp:ksj-003547 西国分寺=jp:ksj-003611 北府中=jp:ksj-003771
# 横浜線、根岸線、横須賀線、相模線、伊東線
八王子=kanto:jr-east-hachioji 片倉=jp:ksj-004038 八王子みなみ野=jp:ksj-004082 相原=jp:ksj-004206
橋本=jp:ksj-004253 相模原=jp:ksj-004284 矢部=jp:ksj-004304 淵野辺=jp:ksj-004315 古淵=jp:ksj-004345
町田=jp:ksj-004396 成瀬=jp:ksj-004414 長津田=jp:ksj-004431 十日市場=jp:ksj-004443 中山=jp:ksj-004473
鴨居=jp:ksj-004485 菊名=jp:ksj-004490 小机=jp:ksj-004495 新横浜=jp:ksj-004504 大口=jp:ksj-004546
桜木町=jp:ksj-004675 関内=jp:ksj-004699 石川町=jp:ksj-004716 山手=jp:ksj-004752 根岸=jp:ksj-004772
磯子=jp:ksj-004821 新杉田=jp:ksj-004872 洋光台=jp:ksj-004894 港南台=jp:ksj-004900 本郷台=jp:ksj-004919
北鎌倉=jp:ksj-004998 鎌倉=jp:ksj-005055 東逗子=jp:ksj-005118 逗子=jp:ksj-005121 田浦=jp:ksj-005133
横須賀=jp:ksj-005149 衣笠=jp:ksj-005210 久里浜=jp:ksj-005273 南橋本=jp:ksj-004288 上溝=jp:ksj-004342
番田=jp:ksj-004379 原当麻=jp:ksj-004437 下溝=jp:ksj-004462 相武台下=jp:ksj-004544 入谷=jp:ksj-004593
海老名=jp:ksj-004666 厚木=jp:ksj-004701 社家=jp:ksj-004765 門沢橋=jp:ksj-004795 倉見=jp:ksj-004850
宮山=jp:ksj-004880 寒川=jp:ksj-004920 香川=jp:ksj-004953 北茅ヶ崎=jp:ksj-004995 来宮=jp:ksj-005702
伊豆多賀=jp:ksj-005803 網代=jp:ksj-005850 宇佐美=jp:ksj-005986 伊東=jp:ksj-006117
# 中央本線 東京–塩尻、岡谷–辰野–塩尻
塩尻=jp:ksj-002616 みどり湖=jp:ksj-002636 下諏訪=jp:ksj-002676 岡谷=jp:ksj-002696 小野=jp:ksj-002705
上諏訪=jp:ksj-002706 川岸=jp:ksj-002719 信濃川島=jp:ksj-002744 茅野=jp:ksj-002764 辰野=jp:ksj-002776
青柳=jp:ksj-002843 すずらんの里=jp:ksj-002863 富士見=jp:ksj-002897 信濃境=jp:ksj-002946 小淵沢=jp:ksj-002981
長坂=jp:ksj-003042 日野春=jp:ksj-003108 穴山=jp:ksj-003247 新府=jp:ksj-003344 韮崎=jp:ksj-003533
東中野=jp:ksj-003563 中野=kanto:jr-east-nakano 塩山=jp:ksj-003572 高円寺=jp:ksj-003573 阿佐ヶ谷=jp:ksj-003574
荻窪=jp:ksj-003575 西荻窪=jp:ksj-003579 吉祥寺=jp:ksj-003584 三鷹=jp:ksj-003587 武蔵境=jp:ksj-003590
水道橋=jp:ksj-003591 東小金井=jp:ksj-003594 武蔵小金井=jp:ksj-003600 大久保=jp:ksj-003604 国分寺=jp:ksj-003606
飯田橋=jp:ksj-003608 御茶ノ水=kanto:jr-east-ochanomizu 国立=jp:ksj-003622 東山梨=jp:ksj-003663
神田=kanto:jr-east-kanda 市ヶ谷=jp:ksj-003685 塩崎=jp:ksj-003714 四ツ谷=kanto:jr-east-yotsuya
山梨市=jp:ksj-003734 千駄ヶ谷=jp:ksj-003767 信濃町=jp:ksj-003774 日野=jp:ksj-003779 春日居町=jp:ksj-003808
勝沼ぶどう郷=jp:ksj-003816 竜王=jp:ksj-003852 甲府=jp:ksj-003867 酒折=jp:ksj-003918 豊田=jp:ksj-003921
石和温泉=jp:ksj-003935 西八王子=jp:ksj-003942 高尾=jp:ksj-004029 甲斐大和=jp:ksj-004040 上野原=jp:ksj-004140
相模湖=jp:ksj-004148 藤野=jp:ksj-004156 四方津=jp:ksj-004162 大月=jp:ksj-004166 猿橋=jp:ksj-004170
鳥沢=jp:ksj-004192 梁川=jp:ksj-004213 笹子=jp:ksj-004224 初狩=jp:ksj-004255
# 青梅線、五日市線、八高線、小海線 小淵沢–野辺山
古里=jp:ksj-003053 鳩ノ巣=jp:ksj-003058 川井=jp:ksj-003062 白丸=jp:ksj-003065 奥多摩=jp:ksj-003069
軍畑=jp:ksj-003074 沢井=jp:ksj-003076 二俣尾=jp:ksj-003080 御嶽=jp:ksj-003087 石神前=jp:ksj-003096
青梅=jp:ksj-003110 東青梅=jp:ksj-003113 日向和田=jp:ksj-003121 宮ノ平=jp:ksj-003127 河辺=jp:ksj-003134
小作=jp:ksj-003168 羽村=jp:ksj-003226 福生=jp:ksj-003300 牛浜=jp:ksj-003353 拝島=kanto:jr-east-haijima
昭島=jp:ksj-003507 中神=jp:ksj-003536 東中神=jp:ksj-003562 西立川=jp:ksj-003581 武蔵五日市=jp:ksj-003372
武蔵増戸=jp:ksj-003383 武蔵引田=jp:ksj-003395 熊川=jp:ksj-003411 秋川=jp:ksj-003413 東秋留=jp:ksj-003433
倉賀野=jp:ksj-002426 北藤岡=jp:ksj-002447 群馬藤岡=jp:ksj-002486 丹荘=jp:ksj-002527 児玉=jp:ksj-002549
松久=jp:ksj-002563 用土=jp:ksj-002573 寄居=jp:ksj-002610 折原=jp:ksj-002633 竹沢=jp:ksj-002665
小川町=jp:ksj-002692 明覚=jp:ksj-002752 越生=jp:ksj-002814 毛呂=jp:ksj-002846 高麗川=jp:ksj-002927
東飯能=jp:ksj-002997 金子=jp:ksj-003067 箱根ヶ崎=jp:ksj-003180 東福生=jp:ksj-003282 小宮=kanto:jr-east-komiya
北八王子=kanto:jr-east-kita-hachioji 野辺山=jp:ksj-002825 清里=jp:ksj-002884 甲斐大泉=jp:ksj-002929
甲斐小泉=jp:ksj-002952
# 篠ノ井線、大糸線 松本–白馬
篠ノ井=jp:ksj-002096 稲荷山=jp:ksj-002127 姨捨=jp:ksj-002178 冠着=jp:ksj-002212 聖高原=jp:ksj-002215
坂北=jp:ksj-002228 西条=jp:ksj-002269 明科=jp:ksj-002345 田沢=jp:ksj-002423 松本=jp:ksj-002506
南松本=jp:ksj-002535 平田=jp:ksj-002551 村井=jp:ksj-002562 広丘=jp:ksj-002578 白馬=jp:ksj-001946
飯森=jp:ksj-001992 神城=jp:ksj-002009 南神城=jp:ksj-002038 簗場=jp:ksj-002075 海ノ口=jp:ksj-002109
稲尾=jp:ksj-002120 信濃木崎=jp:ksj-002148 北大町=jp:ksj-002167 信濃大町=jp:ksj-002179 南大町=jp:ksj-002187
信濃常盤=jp:ksj-002204 安曇沓掛=jp:ksj-002221 信濃松川=jp:ksj-002234 北細野=jp:ksj-002264 細野=jp:ksj-002272
安曇追分=jp:ksj-002314 有明=jp:ksj-002332 穂高=jp:ksj-002366 柏矢町=jp:ksj-002388 豊科=jp:ksj-002428
南豊科=jp:ksj-002442 中萱=jp:ksj-002456 一日市場=jp:ksj-002470 梓橋=jp:ksj-002487 島内=jp:ksj-002492
島高松=jp:ksj-002496 北松本=jp:ksj-002501
# 東北本線 東京–黒磯、日暮里–尾久–赤羽、赤羽–武蔵浦和–大宮
黒磯=jp:ksj-001705 那須塩原=jp:ksj-001720 西那須野=jp:ksj-001737 野崎=jp:ksj-001771 矢板=jp:ksj-001789
片岡=jp:ksj-001847 蒲須坂=jp:ksj-001895 氏家=jp:ksj-001974 宝積寺=jp:ksj-002046 岡本=jp:ksj-002072
宇都宮=jp:ksj-002113 雀宮=jp:ksj-002183 石橋=jp:ksj-002225 自治医大=jp:ksj-002277 小金井=jp:ksj-002309
小山=jp:ksj-002406 間々田=jp:ksj-002476 野木=jp:ksj-002509 古河=jp:ksj-002547 栗橋=jp:ksj-002595
東鷲宮=jp:ksj-002643 久喜=jp:ksj-002683 新白岡=jp:ksj-002716 白岡=jp:ksj-002737 蓮田=jp:ksj-002781
東大宮=jp:ksj-002838 土呂=jp:ksj-002859 大宮=kanto:jr-east-omiya さいたま新都心=jp:ksj-002934
北与野=jp:ksj-002938 与野本町=kanto:jr-east-yono-honmachi 北浦和=jp:ksj-002968 南与野=jp:ksj-002975
浦和=kanto:jr-east-urawa 中浦和=jp:ksj-002995 蕨=jp:ksj-003041 北戸田=jp:ksj-003044 戸田=jp:ksj-003052
西川口=jp:ksj-003055 戸田公園=kanto:jr-east-toda-koen 川口=kanto:jr-east-kawaguchi 浮間舟渡=jp:ksj-003107
北赤羽=jp:ksj-003130 東十条=jp:ksj-003210 王子=kanto:jr-east-oji 上中里=jp:ksj-003277 尾久=kanto:jr-east-oku
西日暮里=jp:ksj-003373 日暮里=kanto:jr-east-nippori 鶯谷=jp:ksj-003460 上野=kanto:jr-east-ueno
御徒町=jp:ksj-003555 秋葉原=kanto:jr-east-akihabara
# 常磐線 日暮里–浪江
浪江=jp:ksj-001464 双葉=jp:ksj-001485 大野=jp:ksj-001502 夜ノ森=jp:ksj-001522 富岡=jp:ksj-001542
竜田=jp:ksj-001553 木戸=jp:ksj-001562 Jヴィレッジ=jp:ksj-001571 広野=jp:ksj-001582 末続=jp:ksj-001599
久ノ浜=jp:ksj-001617 四ツ倉=jp:ksj-001635 草野=jp:ksj-001653 いわき=jp:ksj-001657 内郷=jp:ksj-001672
湯本=jp:ksj-001684 泉=jp:ksj-001710 植田=jp:ksj-001726 勿来=jp:ksj-001738 大津港=jp:ksj-001768
磯原=jp:ksj-001800 南中郷=jp:ksj-001849 高萩=jp:ksj-001903 十王=jp:ksj-001990 小木津=jp:ksj-002040
日立=jp:ksj-002079 常陸多賀=jp:ksj-002129 大甕=jp:ksj-002171 東海=jp:ksj-002207 佐和=jp:ksj-002229
勝田=jp:ksj-002280 赤塚=jp:ksj-002300 偕楽園=jp:ksj-002311 水戸=jp:ksj-002317 内原=jp:ksj-002321
友部=jp:ksj-002350 岩間=jp:ksj-002435 羽鳥=jp:ksj-002490 石岡=jp:ksj-002552 高浜=jp:ksj-002569
神立=jp:ksj-002608 土浦=jp:ksj-002660 荒川沖=jp:ksj-002723 ひたち野うしく=jp:ksj-002746 牛久=jp:ksj-002794
龍ケ崎市=jp:ksj-002866 藤代=jp:ksj-002879 取手=jp:ksj-002930 北柏=jp:ksj-002959 我孫子=jp:ksj-002965
天王台=jp:ksj-002967 柏=jp:ksj-002984 南柏=jp:ksj-003012 北小金=jp:ksj-003032 馬橋=jp:ksj-003066
北松戸=jp:ksj-003089 松戸=jp:ksj-003136 金町=kanto:jr-east-kanamachi 亀有=kanto:jr-east-kameari
綾瀬=kanto:jr-east-ayase 北千住=kanto:jr-east-kita-senju 南千住=kanto:jr-east-minami-senju
三河島=kanto:jr-east-mikawashima
# 川越線、高崎線、上越線 高崎–水上、吾妻線
日進=jp:ksj-002862 西大宮=jp:ksj-002877 西川越=jp:ksj-002885 的場=jp:ksj-002889 指扇=jp:ksj-002891
笠幡=jp:ksj-002908 川越=jp:ksj-002910 南古谷=jp:ksj-002919 武蔵高萩=jp:ksj-002921 高崎=jp:ksj-002386
新町=jp:ksj-002458 神保原=jp:ksj-002484 本庄=jp:ksj-002503 岡部=jp:ksj-002541 深谷=jp:ksj-002553
籠原=jp:ksj-002561 熊谷=jp:ksj-002588 行田=jp:ksj-002619 吹上=jp:ksj-002627 北鴻巣=jp:ksj-002652
鴻巣=jp:ksj-002691 北本=jp:ksj-002720 桶川=jp:ksj-002761 北上尾=jp:ksj-002775 上尾=jp:ksj-002796
宮原=jp:ksj-002847 水上=jp:ksj-001813 上牧=jp:ksj-001877 後閑=jp:ksj-001977 沼田=jp:ksj-002035
岩本=jp:ksj-002071 津久田=jp:ksj-002112 敷島=jp:ksj-002144 渋川=jp:ksj-002188 八木原=jp:ksj-002209
群馬総社=jp:ksj-002247 新前橋=jp:ksj-002301 井野=jp:ksj-002340 高崎問屋町=jp:ksj-002355 中之条=jp:ksj-002082
群馬原町=jp:ksj-002103 市城=jp:ksj-002105 岩島=jp:ksj-002110 小野上温泉=jp:ksj-002119 群馬大津=jp:ksj-002121
矢倉=jp:ksj-002126 小野上=jp:ksj-002128 羽根尾=jp:ksj-002130 郷原=jp:ksj-002131 長野原草津口=jp:ksj-002134
川原湯温泉=jp:ksj-002135 袋倉=jp:ksj-002136 祖母島=jp:ksj-002140 万座・鹿沢口=jp:ksj-002153 金島=jp:ksj-002157
大前=jp:ksj-002170
# 両毛線、水戸線、日光線、烏山線
桐生=jp:ksj-002255 岩宿=jp:ksj-002274 前橋=jp:ksj-002297 小俣=jp:ksj-002308 栃木=jp:ksj-002313
前橋大島=jp:ksj-002318 国定=jp:ksj-002335 駒形=jp:ksj-002344 思川=jp:ksj-002349 山前=jp:ksj-002354
大平下=jp:ksj-002360 足利=jp:ksj-002373 伊勢崎=jp:ksj-002380 岩舟=jp:ksj-002381 佐野=jp:ksj-002399
富田=jp:ksj-002401 あしかがフラワーパーク=jp:ksj-002405 笠間=jp:ksj-002310 稲田=jp:ksj-002323 岩瀬=jp:ksj-002334
羽黒=jp:ksj-002342 福原=jp:ksj-002348 大和=jp:ksj-002357 宍戸=jp:ksj-002359 新治=jp:ksj-002378
下館=jp:ksj-002419 小田林=jp:ksj-002424 玉戸=jp:ksj-002430 結城=jp:ksj-002432 東結城=jp:ksj-002433
川島=jp:ksj-002434 日光=jp:ksj-001862 今市=jp:ksj-001897 下野大沢=jp:ksj-001970 文挟=jp:ksj-002037
鹿沼=jp:ksj-002104 鶴田=jp:ksj-002142 鴻野山=jp:ksj-001997 仁井田=jp:ksj-002013 大金=jp:ksj-002015
烏山=jp:ksj-002022 下野花岡=jp:ksj-002023 滝=jp:ksj-002025 小塙=jp:ksj-002033
# 水郡線 水戸–常陸大子、上菅谷–常陸太田
常陸大子=jp:ksj-001825 袋田=jp:ksj-001846 上小川=jp:ksj-001899 西金=jp:ksj-001949 下小川=jp:ksj-001995
中舟生=jp:ksj-002028 山方宿=jp:ksj-002052 野上原=jp:ksj-002069 玉川村=jp:ksj-002090 常陸大宮=jp:ksj-002133
常陸太田=jp:ksj-002154 谷河原=jp:ksj-002165 河合=jp:ksj-002174 静=jp:ksj-002176 瓜連=jp:ksj-002182
額田=jp:ksj-002192 南酒出=jp:ksj-002196 常陸鴻巣=jp:ksj-002199 上菅谷=jp:ksj-002213 中菅谷=jp:ksj-002222
下菅谷=jp:ksj-002226 後台=jp:ksj-002235 常陸津田=jp:ksj-002266 常陸青柳=jp:ksj-002296
# 信越本線 高崎–横川、篠ノ井–長野
長野=jp:ksj-002031 安茂里=jp:ksj-002049 川中島=jp:ksj-002060 今井=jp:ksj-002074 北高崎=jp:ksj-002368
群馬八幡=jp:ksj-002369 横川=jp:ksj-002370 安中=jp:ksj-002374 西松井田=jp:ksj-002402 松井田=jp:ksj-002413
磯部=jp:ksj-002431
# 総武本線、京葉線、外房線、内房線
猿田=jp:ksj-003275 松岸=jp:ksj-003317 倉橋=jp:ksj-003332 小岩=jp:ksj-003360 飯岡=jp:ksj-003396
銚子=jp:ksj-003397 市川=jp:ksj-003403 旭=jp:ksj-003457 本八幡=jp:ksj-003467 干潟=jp:ksj-003478
新小岩=jp:ksj-003486 下総中山=jp:ksj-003498 佐倉=jp:ksj-003531 平井=jp:ksj-003561 南酒々井=jp:ksj-003576
船橋=jp:ksj-003593 東船橋=jp:ksj-003613 八日市場=jp:ksj-003621 浅草橋=kanto:jr-east-asakusabashi
亀戸=jp:ksj-003641 錦糸町=kanto:jr-east-kinshicho 両国=kanto:jr-east-ryogoku 馬喰町=jp:ksj-003668
津田沼=jp:ksj-003681 新日本橋=jp:ksj-003703 物井=jp:ksj-003727 飯倉=jp:ksj-003732 榎戸=jp:ksj-003741
幕張本郷=jp:ksj-003815 八街=jp:ksj-003895 四街道=jp:ksj-003898 横芝=jp:ksj-003907 幕張=jp:ksj-003919
新検見川=jp:ksj-003965 稲毛=jp:ksj-004047 松尾=jp:ksj-004054 都賀=jp:ksj-004057 日向=jp:ksj-004096
西千葉=jp:ksj-004124 東千葉=jp:ksj-004151 千葉=jp:ksj-004165 成東=jp:ksj-004189 二俣新町=jp:ksj-003682
南船橋=jp:ksj-003761 八丁堀=jp:ksj-003800 越中島=jp:ksj-003859 新習志野=jp:ksj-003863 市川塩浜=jp:ksj-003870
潮見=jp:ksj-003928 新浦安=jp:ksj-003978 海浜幕張=jp:ksj-003984 新木場=jp:ksj-003995 葛西臨海公園=jp:ksj-004012
検見川浜=jp:ksj-004049 舞浜=jp:ksj-004055 稲毛海岸=jp:ksj-004093 千葉みなと=jp:ksj-004209 蘇我=jp:ksj-004281
幕張豊砂=jp:ksj-010168 本千葉=jp:ksj-004236 鎌取=jp:ksj-004327 誉田=jp:ksj-004375 土気=jp:ksj-004436
大網=jp:ksj-004450 永田=jp:ksj-004513 本納=jp:ksj-004575 新茂原=jp:ksj-004683 茂原=jp:ksj-004751
八積=jp:ksj-004803 上総一ノ宮=jp:ksj-004901 東浪見=jp:ksj-004976 太東=jp:ksj-005051 長者町=jp:ksj-005126
三門=jp:ksj-005153 大原=jp:ksj-005229 浪花=jp:ksj-005300 御宿=jp:ksj-005404 勝浦=jp:ksj-005520
鵜原=jp:ksj-005559 上総興津=jp:ksj-005566 安房小湊=jp:ksj-005590 安房天津=jp:ksj-005604 行川アイランド=jp:ksj-005634
安房鴨川=jp:ksj-005673 浜野=jp:ksj-004357 八幡宿=jp:ksj-004411 五井=jp:ksj-004479 姉ヶ崎=jp:ksj-004591
長浦=jp:ksj-004677 袖ヶ浦=jp:ksj-004730 巌根=jp:ksj-004774 木更津=jp:ksj-004882 君津=jp:ksj-005014
青堀=jp:ksj-005026 大貫=jp:ksj-005137 佐貫町=jp:ksj-005205 上総湊=jp:ksj-005302 竹岡=jp:ksj-005359
浜金谷=jp:ksj-005471 保田=jp:ksj-005558 安房勝山=jp:ksj-005656 岩井=jp:ksj-005717 太海=jp:ksj-005739
江見=jp:ksj-005792 富浦=jp:ksj-005843 和田浦=jp:ksj-005853 那古船形=jp:ksj-005880 南三原=jp:ksj-005909
九重=jp:ksj-006018 館山=jp:ksj-006028 千歳=jp:ksj-006049 千倉=jp:ksj-006115
# 成田線、鹿島線、久留里線、東金線
香取=jp:ksj-002923 佐原=jp:ksj-002931 下総神崎=jp:ksj-002932 大戸=jp:ksj-002939 水郷=jp:ksj-002943
滑河=jp:ksj-002954 東我孫子=jp:ksj-002972 湖北=jp:ksj-002976 新木=jp:ksj-002983 小見川=jp:ksj-003001
布佐=jp:ksj-003002 笹川=jp:ksj-003021 木下=jp:ksj-003022 安食=jp:ksj-003030 久住=jp:ksj-003034
小林=jp:ksj-003037 下総橘=jp:ksj-003051 下総松崎=jp:ksj-003071 下総豊里=jp:ksj-003103 成田=jp:ksj-003161
空港第2ビル=jp:ksj-003173 成田空港=jp:ksj-003203 椎柴=jp:ksj-003208 酒々井=jp:ksj-003374
鹿島サッカースタジアム=jp:ksj-002766 鹿島神宮=jp:ksj-002804 延方=jp:ksj-002821 潮来=jp:ksj-002851 十二橋=jp:ksj-002890
祇園=jp:ksj-004856 上総清川=jp:ksj-004857 東清川=jp:ksj-004860 横田=jp:ksj-004874 東横田=jp:ksj-004875
馬来田=jp:ksj-004926 下郡=jp:ksj-004957 小櫃=jp:ksj-005030 俵田=jp:ksj-005074 久留里=jp:ksj-005127
平山=jp:ksj-005173 上総松丘=jp:ksj-005209 上総亀山=jp:ksj-005274 求名=jp:ksj-004289 東金=jp:ksj-004339
福俵=jp:ksj-004376
`,
  'suburban:osaka': `
# 東海道本線 米原–神戸
米原=kansai:jr-west-maibara 彦根=kansai:jr-west-ksj-005176 南彦根=kansai:jr-west-ksj-005249
河瀬=kansai:jr-west-ksj-005292 稲枝=kansai:jr-west-ksj-005341 能登川=kansai:jr-west-ksj-005415
安土=kansai:jr-west-ksj-005553 近江八幡=kansai:jr-west-ksj-005619 篠原=kansai:jr-west-ksj-005700
野洲=kansai:jr-west-ksj-005772 守山=kansai:jr-west-ksj-005831 栗東=kansai:jr-west-ksj-005862
草津=kansai:jr-west-ksj-005901 南草津=kansai:jr-west-ksj-005991 大津=kansai:jr-west-ksj-006000
膳所=kansai:jr-west-ksj-006012 山科=kansai:jr-west-yamashina 瀬田=kansai:jr-west-ksj-006069
京都=kansai:jr-west-kyoto 西大路=kansai:jr-west-ksj-006096 石山=kansai:jr-west-ksj-006098
桂川=kansai:jr-west-ksj-006152 向日町=kansai:jr-west-ksj-006178 長岡京=kansai:jr-west-ksj-006258
山崎=kansai:jr-west-ksj-006329 島本=kansai:jr-west-ksj-006359 高槻=kansai:jr-west-ksj-006432
摂津富田=kansai:jr-west-ksj-006467 JR総持寺=kansai:jr-west-ksj-006498 茨木=kansai:jr-west-ksj-006567
千里丘=kansai:jr-west-ksj-006672 岸辺=kansai:jr-west-ksj-006721 吹田=kansai:jr-west-ksj-006779
東淀川=kansai:jr-west-ksj-006878 甲子園口=kansai:jr-west-ksj-006879 さくら夙川=kansai:jr-west-ksj-006880
西宮=kansai:jr-west-ksj-006881 立花=kansai:jr-west-ksj-006886 芦屋=kansai:jr-west-ksj-006908
新大阪=kansai:jr-west-shinosaka 尼崎=kansai:jr-west-ksj-006918 甲南山手=kansai:jr-west-ksj-006926
摂津本山=kansai:jr-west-ksj-006941 住吉=kansai:jr-west-ksj-006974 六甲道=kansai:jr-west-ksj-007004
塚本=kansai:jr-west-ksj-007009 摩耶=kansai:jr-west-ksj-007033 灘=kansai:jr-west-ksj-007046
大阪=kansai:jr-west-osaka 福島=kansai:jr-west-ksj-007091 三ノ宮=kansai:jr-west-sannomiya
元町=kansai:jr-west-ksj-007160 神戸=kansai:jr-west-kobe
# 山陽本線 神戸–相生、兵庫–和田岬
姫路=kansai:jr-west-himeji 竜野=jp:ksj-006519 東姫路=kansai:jr-west-ksj-006523 相生=jp:ksj-006552
御着=kansai:jr-west-ksj-006558 網干=jp:ksj-006571 英賀保=jp:ksj-006573 はりま勝原=jp:ksj-006588
ひめじ別所=kansai:jr-west-ksj-006605 曽根=kansai:jr-west-ksj-006665 宝殿=kansai:jr-west-ksj-006698
加古川=kansai:jr-west-ksj-006754 東加古川=kansai:jr-west-ksj-006854 土山=kansai:jr-west-ksj-006969
魚住=kansai:jr-west-ksj-007096 大久保=kansai:jr-west-ksj-007196 兵庫=kansai:jr-west-ksj-007298
西明石=kansai:jr-west-ksj-007307 新長田=kansai:jr-west-ksj-007386 和田岬=jp:ksj-007389
鷹取=kansai:jr-west-ksj-007417 明石=kansai:jr-west-ksj-007428 須磨海浜公園=kansai:jr-west-ksj-007441
朝霧=kansai:jr-west-ksj-007453 須磨=kansai:jr-west-ksj-007466 塩屋=kansai:jr-west-ksj-007495
舞子=kansai:jr-west-ksj-007497 垂水=kansai:jr-west-ksj-007516
# 湖西線、おおさか東線、大阪環状線、桜島線、JR東西線
近江塩津=jp:ksj-004400 永原=jp:ksj-004527 マキノ=jp:ksj-004649 近江中庄=jp:ksj-004709 近江今津=jp:ksj-004835
新旭=jp:ksj-004955 安曇川=kansai:jr-west-ksj-005032 近江高島=kansai:jr-west-ksj-005134
北小松=kansai:jr-west-ksj-005225 近江舞子=kansai:jr-west-ksj-005264 比良=kansai:jr-west-ksj-005305
志賀=kansai:jr-west-ksj-005345 蓬莱=kansai:jr-west-ksj-005411 和邇=kansai:jr-west-ksj-005492
小野=kansai:jr-west-ksj-005565 堅田=kansai:jr-west-ksj-005626 おごと温泉=kansai:jr-west-ksj-005708
比叡山坂本=kansai:jr-west-ksj-005764 唐崎=kansai:jr-west-ksj-005835 大津京=kansai:jr-west-ksj-005894
南吹田=kansai:jr-west-ksj-006836 JR淡路=kansai:jr-west-ksj-006872 城北公園通=kansai:jr-west-ksj-006956
JR野江=kansai:jr-west-ksj-007041 鴫野=kansai:jr-west-ksj-007128 放出=kansai:jr-west-ksj-007162
高井田中央=kansai:jr-west-ksj-007229 JR河内永和=kansai:jr-west-ksj-007344 JR俊徳道=kansai:jr-west-ksj-007376
JR長瀬=kansai:jr-west-ksj-007422 衣摺加美北=kansai:jr-west-ksj-007477 新加美=kansai:jr-west-ksj-007523
久宝寺=kansai:jr-west-ksj-007535 桜ノ宮=kansai:jr-west-ksj-007050 天満=kansai:jr-west-ksj-007051
京橋=kansai:jr-west-kyobashi 野田=kansai:jr-west-ksj-007159 大阪城公園=kansai:jr-west-ksj-007164
西九条=kansai:jr-west-ksj-007187 森ノ宮=kansai:jr-west-ksj-007202 玉造=kansai:jr-west-ksj-007260
弁天町=kansai:jr-west-ksj-007285 鶴橋=kansai:jr-west-ksj-007330 大正=kansai:jr-west-ksj-007327
芦原橋=kansai:jr-west-ksj-007379 桃谷=kansai:jr-west-ksj-007380 今宮=kansai:jr-west-ksj-007407
新今宮=kansai:jr-west-ksj-007423 寺田町=kansai:jr-west-ksj-007434 天王寺=kansai:jr-west-tennoji
安治川口=kansai:jr-west-ksj-007275 ユニバーサルシティ=kansai:jr-west-ksj-007300 桜島=kansai:jr-west-ksj-007364
加島=kansai:jr-west-ksj-006935 御幣島=kansai:jr-west-ksj-007011 北新地=kansai:jr-west-kitashinchi
大阪天満宮=kansai:jr-west-ksj-007090 海老江=kansai:jr-west-ksj-007102 新福島=kansai:jr-west-ksj-007104
大阪城北詰=kansai:jr-west-ksj-007107
# 福知山線 尼崎–谷川、北陸本線 米原–近江塩津
谷川=kansai:jr-west-ksj-005735 丹波大山=kansai:jr-west-ksj-005759 篠山口=kansai:jr-west-ksj-005815
南矢代=kansai:jr-west-ksj-005861 古市=kansai:jr-west-ksj-005908 草野=kansai:jr-west-ksj-006020
藍本=kansai:jr-west-ksj-006114 相野=kansai:jr-west-ksj-006200 広野=kansai:jr-west-ksj-006240
新三田=kansai:jr-west-ksj-006289 三田=kansai:jr-west-ksj-006340 道場=kansai:jr-west-ksj-006394
武田尾=kansai:jr-west-ksj-006424 西宮名塩=kansai:jr-west-ksj-006507 川西池田=kansai:jr-west-ksj-006522
生瀬=kansai:jr-west-ksj-006545 中山寺=kansai:jr-west-ksj-006561 宝塚=kansai:jr-west-ksj-006585
北伊丹=kansai:jr-west-ksj-006624 伊丹=kansai:jr-west-ksj-006709 猪名寺=kansai:jr-west-ksj-006775
塚口=kansai:jr-west-ksj-006830 余呉=jp:ksj-004421 木ノ本=jp:ksj-004509 高月=jp:ksj-004613
河毛=jp:ksj-004684 虎姫=jp:ksj-004755 長浜=jp:ksj-004895 田村=jp:ksj-004954 坂田=jp:ksj-005006
# 加古川線、赤穂線 相生–播州赤穂
久下村=jp:ksj-005751 船町口=jp:ksj-005790 本黒田=jp:ksj-005824 黒田庄=jp:ksj-005902 日本へそ公園=jp:ksj-006003
比延=jp:ksj-006063 新西脇=jp:ksj-006108 西脇市=jp:ksj-006130 滝=jp:ksj-006197 滝野=jp:ksj-006209
社町=jp:ksj-006265 青野ヶ原=jp:ksj-006313 河合西=jp:ksj-006365 粟生=jp:ksj-006417 小野町=jp:ksj-006483
市場=jp:ksj-006546 厄神=jp:ksj-006657 神野=jp:ksj-006675 日岡=jp:ksj-006718 西相生=jp:ksj-006622
坂越=jp:ksj-006749 播州赤穂=jp:ksj-006811
# 山陰本線 京都–園部
園部=kansai:jr-west-ksj-005695 吉富=kansai:jr-west-ksj-005719 八木=kansai:jr-west-ksj-005771
千代川=kansai:jr-west-ksj-005839 並河=kansai:jr-west-ksj-005873 保津峡=kansai:jr-west-ksj-005900
嵯峨嵐山=kansai:jr-west-ksj-005914 花園=kansai:jr-west-ksj-005916 円町=kansai:jr-west-ksj-005919
太秦=kansai:jr-west-ksj-005924 亀岡=kansai:jr-west-ksj-005925 二条=kansai:jr-west-ksj-005949
馬堀=kansai:jr-west-ksj-005963 丹波口=kansai:jr-west-ksj-006023 梅小路京都西=kansai:jr-west-ksj-006061
# 関西本線 柘植–JR難波、草津線、奈良線
柘植=kansai:jr-west-ksj-006448 新堂=kansai:jr-west-ksj-006536 佐那具=kansai:jr-west-ksj-006609
伊賀上野=kansai:jr-west-ksj-006684 大河原=kansai:jr-west-ksj-006737 島ヶ原=kansai:jr-west-ksj-006752
月ヶ瀬口=kansai:jr-west-ksj-006785 笠置=kansai:jr-west-ksj-006799 加茂=kansai:jr-west-ksj-006822
木津=kansai:jr-west-ksj-006896 平城山=kansai:jr-west-ksj-007023 奈良=kansai:jr-west-ksj-007210
JR難波=kansai:jr-west-jr-namba 郡山=kansai:jr-west-ksj-007433 東部市場前=kansai:jr-west-ksj-007479
平野=kansai:jr-west-ksj-007505 加美=kansai:jr-west-ksj-007524 大和小泉=kansai:jr-west-ksj-007537
八尾=kansai:jr-west-ksj-007560 法隆寺=kansai:jr-west-ksj-007600 志紀=kansai:jr-west-ksj-007606
王寺=kansai:jr-west-ksj-007616 三郷=kansai:jr-west-ksj-007632 柏原=kansai:jr-west-ksj-007636
河内堅上=kansai:jr-west-ksj-007670 高井田=kansai:jr-west-ksj-007680 手原=jp:ksj-005887 石部=jp:ksj-005920
甲西=jp:ksj-006008 三雲=jp:ksj-006089 貴生川=jp:ksj-006188 甲南=jp:ksj-006232 寺庄=jp:ksj-006266
甲賀=jp:ksj-006307 油日=jp:ksj-006337 東福寺=kansai:jr-west-tofukuji 稲荷=kansai:jr-west-ksj-006145
JR藤森=kansai:jr-west-ksj-006199 六地蔵=kansai:jr-west-ksj-006224 桃山=kansai:jr-west-ksj-006229
木幡=kansai:jr-west-ksj-006254 黄檗=kansai:jr-west-ksj-006276 宇治=kansai:jr-west-ksj-006334
JR小倉=kansai:jr-west-ksj-006339 新田=kansai:jr-west-ksj-006379 城陽=kansai:jr-west-ksj-006423
長池=kansai:jr-west-ksj-006460 山城青谷=kansai:jr-west-ksj-006500 山城多賀=kansai:jr-west-ksj-006556
玉水=kansai:jr-west-ksj-006625 棚倉=kansai:jr-west-ksj-006729 上狛=kansai:jr-west-ksj-006831
# 桜井線、片町線、和歌山線、阪和線、関西空港線
京終=kansai:jr-west-ksj-007286 帯解=kansai:jr-west-ksj-007458 櫟本=kansai:jr-west-ksj-007545
天理=kansai:jr-west-ksj-007601 長柄=kansai:jr-west-ksj-007671 柳本=kansai:jr-west-ksj-007708
巻向=kansai:jr-west-ksj-007742 三輪=kansai:jr-west-ksj-007783 高田=kansai:jr-west-ksj-007802
桜井=kansai:jr-west-ksj-007810 香久山=kansai:jr-west-ksj-007820 金橋=kansai:jr-west-ksj-007823
畝傍=kansai:jr-west-ksj-007827 松井山手=kansai:jr-west-ksj-006484 大住=kansai:jr-west-ksj-006487
長尾=kansai:jr-west-ksj-006516 京田辺=kansai:jr-west-ksj-006534 藤阪=kansai:jr-west-ksj-006569
同志社前=kansai:jr-west-ksj-006606 津田=kansai:jr-west-ksj-006623 JR三山木=kansai:jr-west-ksj-006636
下狛=kansai:jr-west-ksj-006710 河内磐船=kansai:jr-west-ksj-006723 星田=kansai:jr-west-ksj-006756
祝園=kansai:jr-west-ksj-006796 寝屋川公園=kansai:jr-west-ksj-006813 忍ヶ丘=kansai:jr-west-ksj-006855
西木津=kansai:jr-west-ksj-006884 四条畷=kansai:jr-west-ksj-006928 野崎=kansai:jr-west-ksj-006983
住道=kansai:jr-west-ksj-007043 鴻池新田=kansai:jr-west-ksj-007084 徳庵=kansai:jr-west-ksj-007131
畠田=kansai:jr-west-ksj-007659 志都美=kansai:jr-west-ksj-007702 香芝=kansai:jr-west-ksj-007745
JR五位堂=kansai:jr-west-ksj-007782 大和新庄=kansai:jr-west-ksj-007865 御所=kansai:jr-west-ksj-007914
玉手=kansai:jr-west-ksj-007926 掖上=kansai:jr-west-ksj-007932 吉野口=kansai:jr-west-ksj-007982
北宇智=kansai:jr-west-ksj-008096 五条=kansai:jr-west-ksj-008151 大和二見=kansai:jr-west-ksj-008167
隅田=kansai:jr-west-ksj-008214 下兵庫=kansai:jr-west-ksj-008224 橋本=kansai:jr-west-ksj-008232
紀伊山田=kansai:jr-west-ksj-008242 高野口=kansai:jr-west-ksj-008249 中飯降=kansai:jr-west-ksj-008257
大谷=kansai:jr-west-ksj-008266 妙寺=kansai:jr-west-ksj-008267 笠田=kansai:jr-west-ksj-008270
西笠田=kansai:jr-west-ksj-008289 名手=kansai:jr-west-ksj-008297 粉河=kansai:jr-west-ksj-008302
紀伊長田=kansai:jr-west-ksj-008306 打田=kansai:jr-west-ksj-008312 下井阪=kansai:jr-west-ksj-008316
岩出=kansai:jr-west-ksj-008327 船戸=kansai:jr-west-ksj-008340 紀伊小倉=kansai:jr-west-ksj-008344
布施屋=kansai:jr-west-ksj-008346 田井ノ瀬=kansai:jr-west-ksj-008350 千旦=kansai:jr-west-ksj-008352
和歌山=kansai:jr-west-ksj-008365 美章園=kansai:jr-west-ksj-007475 南田辺=kansai:jr-west-ksj-007531
鶴ヶ丘=kansai:jr-west-ksj-007556 長居=kansai:jr-west-ksj-007576 我孫子町=kansai:jr-west-ksj-007595
杉本町=kansai:jr-west-ksj-007623 浅香=kansai:jr-west-ksj-007641 堺市=kansai:jr-west-ksj-007660
三国ヶ丘=kansai:jr-west-ksj-007693 百舌鳥=kansai:jr-west-ksj-007709 上野芝=kansai:jr-west-ksj-007735
津久野=kansai:jr-west-ksj-007746 東羽衣=kansai:jr-west-ksj-007762 鳳=kansai:jr-west-ksj-007773
富木=kansai:jr-west-ksj-007791 北信太=kansai:jr-west-ksj-007821 信太山=kansai:jr-west-ksj-007841
和泉府中=kansai:jr-west-ksj-007871 久米田=kansai:jr-west-ksj-007913 下松=kansai:jr-west-ksj-007928
東岸和田=kansai:jr-west-ksj-007939 東貝塚=kansai:jr-west-ksj-007950 和泉橋本=kansai:jr-west-ksj-007973
東佐野=kansai:jr-west-ksj-007989 熊取=kansai:jr-west-ksj-008008 日根野=kansai:jr-west-ksj-008072
長滝=kansai:jr-west-ksj-008097 新家=kansai:jr-west-ksj-008120 和泉砂川=kansai:jr-west-ksj-008142
和泉鳥取=kansai:jr-west-ksj-008173 山中渓=kansai:jr-west-ksj-008217 紀伊=kansai:jr-west-ksj-008305
六十谷=kansai:jr-west-ksj-008315 紀伊中ノ島=kansai:jr-west-ksj-008348 関西空港=kansai:jr-west-ksj-007958
りんくうタウン=kansai:jr-west-ksj-007996
`,
  'suburban:fukuoka': `
# 鹿児島本線 門司港–鳥栖
門司港=jp:ksj-008637 小森江=jp:ksj-008652 門司=jp:ksj-008660 九州工大前=jp:ksj-008664 戸畑=jp:ksj-008667
西小倉=jp:ksj-008679 小倉=jp:ksj-008683 枝光=jp:ksj-008690 スペースワールド=jp:ksj-008697 八幡=jp:ksj-008700
陣原=jp:ksj-008701 黒崎=jp:ksj-008702 折尾=jp:ksj-008707 水巻=jp:ksj-008723 遠賀川=jp:ksj-008745
海老津=jp:ksj-008763 赤間=jp:ksj-008807 教育大前=jp:ksj-008808 東郷=jp:ksj-008822 東福間=jp:ksj-008840
福間=jp:ksj-008847 千鳥=jp:ksj-008859 古賀=jp:ksj-008868 ししぶ=jp:ksj-008879 新宮中央=jp:ksj-008886
福工大前=jp:ksj-008894 九産大前=jp:ksj-008916 香椎=jp:ksj-008931 千早=jp:ksj-008948 箱崎=jp:ksj-008985
吉塚=jp:ksj-009002 博多=jp:ksj-009030 竹下=jp:ksj-009090 笹原=jp:ksj-009156 南福岡=jp:ksj-009198
春日=jp:ksj-009210 大野城=jp:ksj-009220 水城=jp:ksj-009228 都府楼南=jp:ksj-009243 二日市=jp:ksj-009254
天拝山=jp:ksj-009263 原田=jp:ksj-009273 けやき台=jp:ksj-009286 基山=jp:ksj-009293 弥生が丘=jp:ksj-009309
田代=jp:ksj-009322 鳥栖=jp:ksj-009327
# 香椎線、篠栗線、日豊本線 小倉–行橋
和白=jp:ksj-008902 奈多=jp:ksj-008906 雁ノ巣=jp:ksj-008907 海ノ中道=jp:ksj-008926 西戸崎=jp:ksj-008943
香椎神宮=jp:ksj-008945 舞松原=jp:ksj-008954 土井=jp:ksj-008966 伊賀=jp:ksj-008982 長者原=jp:ksj-008993
酒殿=jp:ksj-009010 須恵=jp:ksj-009016 須恵中央=jp:ksj-009040 新原=jp:ksj-009056 宇美=jp:ksj-009089
篠栗=jp:ksj-008976 筑前山手=jp:ksj-008979 門松=jp:ksj-008983 城戸南蔵院前=jp:ksj-008986 柚須=jp:ksj-008994
原町=jp:ksj-008998 九郎原=jp:ksj-009023 筑前大分=jp:ksj-009027 桂川=jp:ksj-009042 南小倉=jp:ksj-008698
城野=jp:ksj-008713 安部山公園=jp:ksj-008750 下曽根=jp:ksj-008779 朽網=jp:ksj-008809 苅田=jp:ksj-008830
小波瀬西工大前=jp:ksj-008858 行橋=jp:ksj-008870
# 日田彦山線 城野–添田、筑豊本線、後藤寺線、博多南線
石田=jp:ksj-008778 志井公園=jp:ksj-008798 志井=jp:ksj-008811 石原町=jp:ksj-008831 呼野=jp:ksj-008856
採銅所=jp:ksj-008889 香春=jp:ksj-008924 一本松=jp:ksj-008934 田川伊田=jp:ksj-008959 田川後藤寺=jp:ksj-008969
池尻=jp:ksj-008995 豊前川崎=jp:ksj-009017 西添田=jp:ksj-009083 添田=jp:ksj-009091 若松=jp:ksj-008665
藤ノ木=jp:ksj-008673 二島=jp:ksj-008677 奥洞海=jp:ksj-008678 本城=jp:ksj-008693 東水巻=jp:ksj-008759
中間=jp:ksj-008785 筑前垣生=jp:ksj-008797 鞍手=jp:ksj-008817 筑前植木=jp:ksj-008838 新入=jp:ksj-008849
直方=jp:ksj-008860 勝野=jp:ksj-008872 小竹=jp:ksj-008895 鯰田=jp:ksj-008922 浦田=jp:ksj-008935
新飯塚=jp:ksj-008955 飯塚=jp:ksj-008973 天道=jp:ksj-009007 上穂波=jp:ksj-009096 筑前内野=jp:ksj-009202
筑前山家=jp:ksj-009264 船尾=jp:ksj-008972 上三緒=jp:ksj-008978 筑前庄内=jp:ksj-008987 下鴨生=jp:ksj-008991
博多=jp:ksj-009034 博多南=jp:ksj-009226
`,
  'suburban:niigata': `
# 上越線 小千谷–宮内、磐越西線 五泉–新津、羽越本線 新津–村上
宮内=jp:ksj-001496 越後滝谷=jp:ksj-001520 小千谷=jp:ksj-001548 新津=jp:ksj-001349 東新津=jp:ksj-001357
新関=jp:ksj-001364 北五泉=jp:ksj-001376 五泉=jp:ksj-001380 村上=jp:ksj-001203 岩船町=jp:ksj-001210
平林=jp:ksj-001219 坂町=jp:ksj-001225 平木田=jp:ksj-001233 中条=jp:ksj-001254 金塚=jp:ksj-001265
加治=jp:ksj-001275 新発田=jp:ksj-001281 中浦=jp:ksj-001299 月岡=jp:ksj-001312 神山=jp:ksj-001320
水原=jp:ksj-001329 京ヶ瀬=jp:ksj-001336
# 白新線、信越本線 直江津–新潟、越後線、弥彦線
佐々木=jp:ksj-001280 西新発田=jp:ksj-001285 黒山=jp:ksj-001286 新崎=jp:ksj-001290 早通=jp:ksj-001291
豊栄=jp:ksj-001292 大形=jp:ksj-001294 新潟=jp:ksj-001296 東新潟=jp:ksj-001304 越後石山=jp:ksj-001308
亀田=jp:ksj-001316 荻川=jp:ksj-001330 さつき野=jp:ksj-001340 古津=jp:ksj-001362 矢代田=jp:ksj-001375
田上=jp:ksj-001384 羽生田=jp:ksj-001392 加茂=jp:ksj-001403 保内=jp:ksj-001409 東三条=jp:ksj-001415
三条=jp:ksj-001418 東光寺=jp:ksj-001427 帯織=jp:ksj-001432 見附=jp:ksj-001445 押切=jp:ksj-001458
北長岡=jp:ksj-001479 長岡=jp:ksj-001489 前川=jp:ksj-001504 来迎寺=jp:ksj-001510 越後岩塚=jp:ksj-001517
長鳥=jp:ksj-001521 柏崎=jp:ksj-001523 越後広田=jp:ksj-001526 茨目=jp:ksj-001527 鯨波=jp:ksj-001530
塚山=jp:ksj-001531 青海川=jp:ksj-001536 安田=jp:ksj-001538 北条=jp:ksj-001539 笠島=jp:ksj-001540
米山=jp:ksj-001546 柿崎=jp:ksj-001554 上下浜=jp:ksj-001567 潟町=jp:ksj-001574 土底浜=jp:ksj-001579
犀潟=jp:ksj-001583 黒井=jp:ksj-001594 直江津=jp:ksj-001600 白山=jp:ksj-001301 関屋=jp:ksj-001306
青山=jp:ksj-001307 小針=jp:ksj-001311 寺尾=jp:ksj-001314 新潟大学前=jp:ksj-001318 内野=jp:ksj-001321
内野西が丘=jp:ksj-001324 越後赤塚=jp:ksj-001338 越後曽根=jp:ksj-001356 巻=jp:ksj-001368 岩室=jp:ksj-001383
北吉田=jp:ksj-001389 吉田=jp:ksj-001395 南吉田=jp:ksj-001400 粟生津=jp:ksj-001404 分水=jp:ksj-001414
寺泊=jp:ksj-001419 桐原=jp:ksj-001425 小島谷=jp:ksj-001431 妙法寺=jp:ksj-001435 出雲崎=jp:ksj-001449
小木ノ城=jp:ksj-001454 石地=jp:ksj-001469 礼拝=jp:ksj-001482 西山=jp:ksj-001488 刈羽=jp:ksj-001495
荒浜=jp:ksj-001503 西中通=jp:ksj-001514 東柏崎=jp:ksj-001519 上所=jp:ksj-010187 弥彦=jp:ksj-001390
矢作=jp:ksj-001393 西燕=jp:ksj-001399 燕=jp:ksj-001401 燕三条=jp:ksj-001406 北三条=jp:ksj-001413
`,
  'suburban:sendai': `
# 東北本線 矢吹–平泉、岩切–利府、松島–高城町
平泉=jp:ksj-000964 山ノ目=jp:ksj-000969 一ノ関=jp:ksj-000975 有壁=jp:ksj-000987 清水原=jp:ksj-000989
花泉=jp:ksj-000993 油島=jp:ksj-000997 石越=jp:ksj-001000 新田=jp:ksj-001027 梅ヶ沢=jp:ksj-001033
瀬峰=jp:ksj-001037 田尻=jp:ksj-001046 小牛田=jp:ksj-001060 松山町=jp:ksj-001066 鹿島台=jp:ksj-001073
品井沼=jp:ksj-001087 愛宕=jp:ksj-001096 高城町=jp:ksj-001102 松島=jp:ksj-001107 利府=jp:ksj-001121
新利府=jp:ksj-001128 塩釜=jp:ksj-001133 国府多賀城=jp:ksj-001140 岩切=jp:ksj-001141 陸前山王=jp:ksj-001142
東仙台=jp:ksj-001158 仙台=jp:ksj-001177 長町=jp:ksj-001201 太子堂=jp:ksj-001204 南仙台=jp:ksj-001207
名取=jp:ksj-001212 館腰=jp:ksj-001221 岩沼=jp:ksj-001228 槻木=jp:ksj-001236 船岡=jp:ksj-001246
大河原=jp:ksj-001255 東白石=jp:ksj-001261 北白川=jp:ksj-001262 白石=jp:ksj-001269 越河=jp:ksj-001287
貝田=jp:ksj-001305 藤田=jp:ksj-001315 桑折=jp:ksj-001323 伊達=jp:ksj-001334 東福島=jp:ksj-001352
福島=jp:ksj-001370 南福島=jp:ksj-001382 金谷川=jp:ksj-001397 松川=jp:ksj-001405 安達=jp:ksj-001422
二本松=jp:ksj-001429 杉田=jp:ksj-001436 本宮=jp:ksj-001455 五百川=jp:ksj-001471 日和田=jp:ksj-001491
郡山=jp:ksj-001506 安積永盛=jp:ksj-001528 須賀川=jp:ksj-001550 鏡石=jp:ksj-001568 矢吹=jp:ksj-001586
# 常磐線 小高–岩沼、仙山線、仙石線、石巻線
逢隈=jp:ksj-001241 亘理=jp:ksj-001259 浜吉田=jp:ksj-001270 山下=jp:ksj-001277 坂元=jp:ksj-001289
新地=jp:ksj-001313 駒ヶ嶺=jp:ksj-001326 相馬=jp:ksj-001347 日立木=jp:ksj-001369 鹿島=jp:ksj-001388
原ノ町=jp:ksj-001411 磐城太田=jp:ksj-001424 小高=jp:ksj-001437 面白山高原=jp:ksj-001118 奥新川=jp:ksj-001122
作並=jp:ksj-001126 山寺=jp:ksj-001134 楯山=jp:ksj-001138 高瀬=jp:ksj-001139 熊ヶ根=jp:ksj-001143
羽前千歳=jp:ksj-001148 北山=jp:ksj-001150 北仙台=jp:ksj-001152 東北福祉大前=jp:ksj-001154 陸前白沢=jp:ksj-001155
東照宮=jp:ksj-001156 国見=jp:ksj-001160 陸前落合=jp:ksj-001162 愛子=jp:ksj-001165 葛岡=jp:ksj-001167
蛇田=jp:ksj-001079 陸前山下=jp:ksj-001080 石巻あゆみ野=jp:ksj-001082 石巻=jp:ksj-001083 陸前赤井=jp:ksj-001085
東矢本=jp:ksj-001090 矢本=jp:ksj-001091 鹿妻=jp:ksj-001095 陸前小野=jp:ksj-001098 手樽=jp:ksj-001099
陸前富山=jp:ksj-001101 陸前大塚=jp:ksj-001108 野蒜=jp:ksj-001109 東名=jp:ksj-001110 松島海岸=jp:ksj-001113
陸前浜田=jp:ksj-001116 東塩釜=jp:ksj-001123 本塩釜=jp:ksj-001127 西塩釜=jp:ksj-001132 下馬=jp:ksj-001135
多賀城=jp:ksj-001146 中野栄=jp:ksj-001153 福田町=jp:ksj-001159 陸前高砂=jp:ksj-001161 小鶴新田=jp:ksj-001163
苦竹=jp:ksj-001168 陸前原ノ町=jp:ksj-001170 あおば通=jp:ksj-001175 宮城野原=jp:ksj-001176 榴ヶ岡=jp:ksj-001186
上涌谷=jp:ksj-001058 涌谷=jp:ksj-001063 前谷地=jp:ksj-001067 佳景山=jp:ksj-001069 鹿又=jp:ksj-001071
曽波神=jp:ksj-001074 女川=jp:ksj-001077 陸前稲井=jp:ksj-001078 浦宿=jp:ksj-001081 沢田=jp:ksj-001086
万石浦=jp:ksj-001088 渡波=jp:ksj-001092
# 磐越東線 船引–郡山、磐越西線 郡山–喜多方
要田=jp:ksj-001484 三春=jp:ksj-001487 船引=jp:ksj-001493 舞木=jp:ksj-001501 喜多方=jp:ksj-001408
会津豊川=jp:ksj-001412 姥堂=jp:ksj-001421 塩川=jp:ksj-001426 笈川=jp:ksj-001430 東長原=jp:ksj-001434
磐梯町=jp:ksj-001438 堂島=jp:ksj-001440 翁島=jp:ksj-001442 広田=jp:ksj-001443 猪苗代=jp:ksj-001444
川桁=jp:ksj-001447 関都=jp:ksj-001453 会津若松=jp:ksj-001456 猪苗代湖畔=jp:ksj-001461 中山宿=jp:ksj-001462
上戸=jp:ksj-001466 磐梯熱海=jp:ksj-001473 安子ヶ島=jp:ksj-001475 喜久田=jp:ksj-001486 郡山富田=jp:ksj-001499
# 奥羽本線 福島–新庄、左沢線、陸羽東線
新庄=jp:ksj-001004 舟形=jp:ksj-001032 芦沢=jp:ksj-001038 北大石田=jp:ksj-001041 大石田=jp:ksj-001047
袖崎=jp:ksj-001059 村山=jp:ksj-001072 東根=jp:ksj-001075 さくらんぼ東根=jp:ksj-001089 神町=jp:ksj-001093
乱川=jp:ksj-001100 天童=jp:ksj-001114 天童南=jp:ksj-001117 高擶=jp:ksj-001120 漆山=jp:ksj-001130
南出羽=jp:ksj-001137 北山形=jp:ksj-001171 山形=jp:ksj-001194 蔵王=jp:ksj-001206 茂吉記念館前=jp:ksj-001214
かみのやま温泉=jp:ksj-001218 羽前中山=jp:ksj-001224 中川=jp:ksj-001234 赤湯=jp:ksj-001256 高畠=jp:ksj-001273
置賜=jp:ksj-001279 米沢=jp:ksj-001302 関根=jp:ksj-001319 大沢=jp:ksj-001328 峠=jp:ksj-001341
板谷=jp:ksj-001342 庭坂=jp:ksj-001363 笹木野=jp:ksj-001366 羽前高松=jp:ksj-001097 左沢=jp:ksj-001104
柴橋=jp:ksj-001105 西寒河江=jp:ksj-001106 寒河江=jp:ksj-001112 南寒河江=jp:ksj-001115 羽前長崎=jp:ksj-001119
羽前金沢=jp:ksj-001125 羽前山辺=jp:ksj-001145 東金井=jp:ksj-001157 大堀=jp:ksj-001002 鵜杉=jp:ksj-001003
最上=jp:ksj-001007 瀬見温泉=jp:ksj-001008 鳴子御殿湯=jp:ksj-001013 鳴子温泉=jp:ksj-001014 立小路=jp:ksj-001016
川渡温泉=jp:ksj-001020 堺田=jp:ksj-001021 赤倉温泉=jp:ksj-001022 中山平温泉=jp:ksj-001023 南新庄=jp:ksj-001024
東長沢=jp:ksj-001025 長沢=jp:ksj-001028 池月=jp:ksj-001029 上野目=jp:ksj-001034 有備館=jp:ksj-001036
岩出山=jp:ksj-001039 西大崎=jp:ksj-001040 東大崎=jp:ksj-001045 西古川=jp:ksj-001050 塚目=jp:ksj-001051
古川=jp:ksj-001052 陸前谷地=jp:ksj-001054 北浦=jp:ksj-001055
`,
} as const;

/** Article 78 (2) urban section of Osaka and Article 140 (1) (2) sections around Nagoya. */
export const SPECIAL_AREA_STATIONS = {
  'osaka-urban': `
# 東海道本線 野洲–神戸
野洲=kansai:jr-west-ksj-005772 守山=kansai:jr-west-ksj-005831 栗東=kansai:jr-west-ksj-005862
草津=kansai:jr-west-ksj-005901 南草津=kansai:jr-west-ksj-005991 大津=kansai:jr-west-ksj-006000
膳所=kansai:jr-west-ksj-006012 山科=kansai:jr-west-yamashina 瀬田=kansai:jr-west-ksj-006069
京都=kansai:jr-west-kyoto 西大路=kansai:jr-west-ksj-006096 石山=kansai:jr-west-ksj-006098
桂川=kansai:jr-west-ksj-006152 向日町=kansai:jr-west-ksj-006178 長岡京=kansai:jr-west-ksj-006258
山崎=kansai:jr-west-ksj-006329 島本=kansai:jr-west-ksj-006359 高槻=kansai:jr-west-ksj-006432
摂津富田=kansai:jr-west-ksj-006467 JR総持寺=kansai:jr-west-ksj-006498 茨木=kansai:jr-west-ksj-006567
千里丘=kansai:jr-west-ksj-006672 岸辺=kansai:jr-west-ksj-006721 吹田=kansai:jr-west-ksj-006779
東淀川=kansai:jr-west-ksj-006878 甲子園口=kansai:jr-west-ksj-006879 さくら夙川=kansai:jr-west-ksj-006880
西宮=kansai:jr-west-ksj-006881 立花=kansai:jr-west-ksj-006886 芦屋=kansai:jr-west-ksj-006908
新大阪=kansai:jr-west-shinosaka 尼崎=kansai:jr-west-ksj-006918 甲南山手=kansai:jr-west-ksj-006926
摂津本山=kansai:jr-west-ksj-006941 住吉=kansai:jr-west-ksj-006974 六甲道=kansai:jr-west-ksj-007004
塚本=kansai:jr-west-ksj-007009 摩耶=kansai:jr-west-ksj-007033 灘=kansai:jr-west-ksj-007046
大阪=kansai:jr-west-osaka 福島=kansai:jr-west-ksj-007091 三ノ宮=kansai:jr-west-sannomiya
元町=kansai:jr-west-ksj-007160 神戸=kansai:jr-west-kobe
# 湖西線 山科–堅田、おおさか東線、大阪環状線、桜島線、JR東西線
堅田=kansai:jr-west-ksj-005626 おごと温泉=kansai:jr-west-ksj-005708 比叡山坂本=kansai:jr-west-ksj-005764
唐崎=kansai:jr-west-ksj-005835 大津京=kansai:jr-west-ksj-005894 南吹田=kansai:jr-west-ksj-006836
JR淡路=kansai:jr-west-ksj-006872 城北公園通=kansai:jr-west-ksj-006956 JR野江=kansai:jr-west-ksj-007041
鴫野=kansai:jr-west-ksj-007128 放出=kansai:jr-west-ksj-007162 高井田中央=kansai:jr-west-ksj-007229
JR河内永和=kansai:jr-west-ksj-007344 JR俊徳道=kansai:jr-west-ksj-007376 JR長瀬=kansai:jr-west-ksj-007422
衣摺加美北=kansai:jr-west-ksj-007477 新加美=kansai:jr-west-ksj-007523 久宝寺=kansai:jr-west-ksj-007535
桜ノ宮=kansai:jr-west-ksj-007050 天満=kansai:jr-west-ksj-007051 京橋=kansai:jr-west-kyobashi
野田=kansai:jr-west-ksj-007159 大阪城公園=kansai:jr-west-ksj-007164 西九条=kansai:jr-west-ksj-007187
森ノ宮=kansai:jr-west-ksj-007202 玉造=kansai:jr-west-ksj-007260 弁天町=kansai:jr-west-ksj-007285
鶴橋=kansai:jr-west-ksj-007330 大正=kansai:jr-west-ksj-007327 芦原橋=kansai:jr-west-ksj-007379
桃谷=kansai:jr-west-ksj-007380 今宮=kansai:jr-west-ksj-007407 新今宮=kansai:jr-west-ksj-007423
寺田町=kansai:jr-west-ksj-007434 天王寺=kansai:jr-west-tennoji 安治川口=kansai:jr-west-ksj-007275
ユニバーサルシティ=kansai:jr-west-ksj-007300 桜島=kansai:jr-west-ksj-007364 加島=kansai:jr-west-ksj-006935
御幣島=kansai:jr-west-ksj-007011 北新地=kansai:jr-west-kitashinchi 大阪天満宮=kansai:jr-west-ksj-007090
海老江=kansai:jr-west-ksj-007102 新福島=kansai:jr-west-ksj-007104 大阪城北詰=kansai:jr-west-ksj-007107
# 福知山線 尼崎–新三田、山陽本線 神戸–網干
新三田=kansai:jr-west-ksj-006289 三田=kansai:jr-west-ksj-006340 道場=kansai:jr-west-ksj-006394
武田尾=kansai:jr-west-ksj-006424 西宮名塩=kansai:jr-west-ksj-006507 川西池田=kansai:jr-west-ksj-006522
生瀬=kansai:jr-west-ksj-006545 中山寺=kansai:jr-west-ksj-006561 宝塚=kansai:jr-west-ksj-006585
北伊丹=kansai:jr-west-ksj-006624 伊丹=kansai:jr-west-ksj-006709 猪名寺=kansai:jr-west-ksj-006775
塚口=kansai:jr-west-ksj-006830 姫路=kansai:jr-west-himeji 東姫路=kansai:jr-west-ksj-006523
御着=kansai:jr-west-ksj-006558 網干=jp:ksj-006571 英賀保=jp:ksj-006573 はりま勝原=jp:ksj-006588
ひめじ別所=kansai:jr-west-ksj-006605 曽根=kansai:jr-west-ksj-006665 宝殿=kansai:jr-west-ksj-006698
加古川=kansai:jr-west-ksj-006754 東加古川=kansai:jr-west-ksj-006854 土山=kansai:jr-west-ksj-006969
魚住=kansai:jr-west-ksj-007096 大久保=kansai:jr-west-ksj-007196 兵庫=kansai:jr-west-ksj-007298
西明石=kansai:jr-west-ksj-007307 新長田=kansai:jr-west-ksj-007386 鷹取=kansai:jr-west-ksj-007417
明石=kansai:jr-west-ksj-007428 須磨海浜公園=kansai:jr-west-ksj-007441 朝霧=kansai:jr-west-ksj-007453
須磨=kansai:jr-west-ksj-007466 塩屋=kansai:jr-west-ksj-007495 舞子=kansai:jr-west-ksj-007497
垂水=kansai:jr-west-ksj-007516
# 山陰本線 京都–亀岡、関西本線 奈良–JR難波、奈良線 城陽–京都
亀岡=kansai:jr-west-ksj-005925 二条=kansai:jr-west-ksj-005949 馬堀=kansai:jr-west-ksj-005963
丹波口=kansai:jr-west-ksj-006023 梅小路京都西=kansai:jr-west-ksj-006061 平城山=kansai:jr-west-ksj-007023
奈良=kansai:jr-west-ksj-007210 JR難波=kansai:jr-west-jr-namba 郡山=kansai:jr-west-ksj-007433
東部市場前=kansai:jr-west-ksj-007479 平野=kansai:jr-west-ksj-007505 加美=kansai:jr-west-ksj-007524
大和小泉=kansai:jr-west-ksj-007537 八尾=kansai:jr-west-ksj-007560 法隆寺=kansai:jr-west-ksj-007600
志紀=kansai:jr-west-ksj-007606 王寺=kansai:jr-west-ksj-007616 三郷=kansai:jr-west-ksj-007632
柏原=kansai:jr-west-ksj-007636 河内堅上=kansai:jr-west-ksj-007670 高井田=kansai:jr-west-ksj-007680
東福寺=kansai:jr-west-tofukuji 稲荷=kansai:jr-west-ksj-006145 JR藤森=kansai:jr-west-ksj-006199
六地蔵=kansai:jr-west-ksj-006224 桃山=kansai:jr-west-ksj-006229 木幡=kansai:jr-west-ksj-006254
黄檗=kansai:jr-west-ksj-006276 宇治=kansai:jr-west-ksj-006334 JR小倉=kansai:jr-west-ksj-006339
新田=kansai:jr-west-ksj-006379 城陽=kansai:jr-west-ksj-006423
# 片町線 松井山手–京橋、阪和線、関西空港線
松井山手=kansai:jr-west-ksj-006484 長尾=kansai:jr-west-ksj-006516 藤阪=kansai:jr-west-ksj-006569
津田=kansai:jr-west-ksj-006623 河内磐船=kansai:jr-west-ksj-006723 星田=kansai:jr-west-ksj-006756
寝屋川公園=kansai:jr-west-ksj-006813 忍ヶ丘=kansai:jr-west-ksj-006855 四条畷=kansai:jr-west-ksj-006928
野崎=kansai:jr-west-ksj-006983 住道=kansai:jr-west-ksj-007043 鴻池新田=kansai:jr-west-ksj-007084
徳庵=kansai:jr-west-ksj-007131 美章園=kansai:jr-west-ksj-007475 南田辺=kansai:jr-west-ksj-007531
鶴ヶ丘=kansai:jr-west-ksj-007556 長居=kansai:jr-west-ksj-007576 我孫子町=kansai:jr-west-ksj-007595
杉本町=kansai:jr-west-ksj-007623 浅香=kansai:jr-west-ksj-007641 堺市=kansai:jr-west-ksj-007660
三国ヶ丘=kansai:jr-west-ksj-007693 百舌鳥=kansai:jr-west-ksj-007709 上野芝=kansai:jr-west-ksj-007735
津久野=kansai:jr-west-ksj-007746 東羽衣=kansai:jr-west-ksj-007762 鳳=kansai:jr-west-ksj-007773
富木=kansai:jr-west-ksj-007791 北信太=kansai:jr-west-ksj-007821 信太山=kansai:jr-west-ksj-007841
和泉府中=kansai:jr-west-ksj-007871 久米田=kansai:jr-west-ksj-007913 下松=kansai:jr-west-ksj-007928
東岸和田=kansai:jr-west-ksj-007939 東貝塚=kansai:jr-west-ksj-007950 和泉橋本=kansai:jr-west-ksj-007973
東佐野=kansai:jr-west-ksj-007989 熊取=kansai:jr-west-ksj-008008 日根野=kansai:jr-west-ksj-008072
長滝=kansai:jr-west-ksj-008097 新家=kansai:jr-west-ksj-008120 和泉砂川=kansai:jr-west-ksj-008142
和泉鳥取=kansai:jr-west-ksj-008173 山中渓=kansai:jr-west-ksj-008217 紀伊=kansai:jr-west-ksj-008305
六十谷=kansai:jr-west-ksj-008315 紀伊中ノ島=kansai:jr-west-ksj-008348 和歌山=kansai:jr-west-ksj-008365
関西空港=kansai:jr-west-ksj-007958 りんくうタウン=kansai:jr-west-ksj-007996
`,
  'nagoya-accessibility': `
# 東海道本線 豊橋–大垣、武豊線
岐阜=jp:ksj-004788 西岐阜=jp:ksj-004801 穂積=jp:ksj-004841 大垣=jp:ksj-004923 木曽川=jp:ksj-004974
尾張一宮=jp:ksj-005111 稲沢=jp:ksj-005226 清洲=jp:ksj-005290 枇杷島=jp:ksj-005349 名古屋=jp:ksj-005447
尾頭橋=jp:ksj-005539 金山=jp:ksj-005549 熱田=jp:ksj-005587 笠寺=jp:ksj-005712 大高=jp:ksj-005770
南大高=jp:ksj-005822 共和=jp:ksj-005867 大府=jp:ksj-005974 逢妻=jp:ksj-006015 刈谷=jp:ksj-006052
野田新町=jp:ksj-006086 東刈谷=jp:ksj-006111 三河安城=jp:ksj-006133 安城=jp:ksj-006166 西岡崎=jp:ksj-006202
岡崎=jp:ksj-006251 相見=jp:ksj-006342 幸田=jp:ksj-006411 三ヶ根=jp:ksj-006472 三河塩津=jp:ksj-006521
蒲郡=jp:ksj-006529 三河三谷=jp:ksj-006549 三河大塚=jp:ksj-006566 愛知御津=jp:ksj-006576 西小坂井=jp:ksj-006649
豊橋=jp:ksj-006783 尾張森岡=jp:ksj-006039 緒川=jp:ksj-006094 石浜=jp:ksj-006141 東浦=jp:ksj-006195
亀崎=jp:ksj-006267 乙川=jp:ksj-006301 半田=jp:ksj-006320 東成岩=jp:ksj-006380 武豊=jp:ksj-006430
# 中央本線 多治見–名古屋、関西本線 名古屋–四日市
多治見=jp:ksj-005009 古虎渓=jp:ksj-005104 定光寺=jp:ksj-005164 高蔵寺=jp:ksj-005194 神領=jp:ksj-005212
春日井=jp:ksj-005253 勝川=jp:ksj-005280 新守山=jp:ksj-005332 大曽根=jp:ksj-005395 千種=jp:ksj-005450
鶴舞=jp:ksj-005509 八田=jp:ksj-005533 春田=jp:ksj-005550 蟹江=jp:ksj-005556 永和=jp:ksj-005578
弥富=jp:ksj-005655 長島=jp:ksj-005704 桑名=jp:ksj-005779 朝日=jp:ksj-005871 富田=jp:ksj-005977
富田浜=jp:ksj-006022 四日市=jp:ksj-006159
`,
} as const;

/**
 * Shinkansen stations and the conventional stations next to them, in geographical order along each
 * pair of lines that Article 16-2 treats as one. Used to notice a route that turns back.
 */
export const PARALLEL_CORRIDORS = {
  'tokaido-sanyo': `
東京=kanto:jr-east-tokyo,kanto:jr-central-tokyo
品川=kanto:jr-central-shinagawa,kanto:jr-east-shinagawa
新横浜=kanto:jr-central-shin-yokohama,jp:ksj-004504
小田原=kanto:jr-central-odawara,kanto:jr-east-odawara 熱海=kanto:jr-central-atami,kanto:jr-east-atami
函南=kanto:jr-central-kannami 三島=kanto:jr-central-mishima 沼津=jp:ksj-005689 新富士=jp:ksj-005554
東静岡=jp:ksj-006085 静岡=jp:ksj-006128 安倍川=jp:ksj-006211 掛川=jp:ksj-006746 浜松=jp:ksj-007059
高塚=jp:ksj-007147 西小坂井=jp:ksj-006649 豊橋=jp:ksj-006783 新所原=jp:ksj-006960 三河安城=jp:ksj-006133
金山=jp:ksj-005549 尾頭橋=jp:ksj-005539 名古屋=jp:ksj-005447 枇杷島=jp:ksj-005349 岐阜羽島=jp:ksj-005065
醒ヶ井=jp:ksj-005033 米原=kansai:jr-central-ksj-005075,kansai:jr-west-maibara
彦根=kansai:jr-west-ksj-005176 山科=kansai:jr-west-yamashina
京都=kansai:jr-west-kyoto,kansai:jr-central-kyoto 西大路=kansai:jr-west-ksj-006096
東淀川=kansai:jr-west-ksj-006878 新大阪=kansai:jr-west-shinosaka,kansai:jr-central-shinosaka
大阪=kansai:jr-west-osaka 新神戸=kansai:jr-west-ksj-007054 明石=kansai:jr-west-ksj-007428
西明石=kansai:jr-west-ksj-007307 大久保=kansai:jr-west-ksj-007196 東姫路=kansai:jr-west-ksj-006523
姫路=kansai:jr-west-himeji 英賀保=jp:ksj-006573 竜野=jp:ksj-006519 相生=jp:ksj-006552 有年=jp:ksj-006494
東岡山=jp:ksj-007173 高島=jp:ksj-007186 西川原=jp:ksj-007228 岡山=jp:ksj-007310 北長瀬=jp:ksj-007413
庭瀬=jp:ksj-007461 中庄=jp:ksj-007527 倉敷=jp:ksj-007598 新倉敷=jp:ksj-007697 東福山=jp:ksj-007850
福山=jp:ksj-007862 備後赤坂=jp:ksj-007903 新尾道=jp:ksj-007969 糸崎=jp:ksj-008068 三原=jp:ksj-008017
本郷=jp:ksj-008000 東広島=jp:ksj-008080 天神川=jp:ksj-008077 広島=jp:ksj-008025 新白島=jp:ksj-008002
横川=jp:ksj-007998 新岩国=jp:ksj-008430 櫛ヶ浜=jp:ksj-008557 徳山=jp:ksj-008529 新南陽=jp:ksj-008504
四辻=jp:ksj-008486 新山口=jp:ksj-008476 嘉川=jp:ksj-008508 厚狭=jp:ksj-008524 新下関=jp:ksj-008577
`,
  tohoku: `
東京=kanto:jr-east-tokyo,kanto:jr-central-tokyo 神田=kanto:jr-east-kanda 御徒町=jp:ksj-003555
上野=kanto:jr-east-ueno 鶯谷=jp:ksj-003460 さいたま新都心=jp:ksj-002934 大宮=kanto:jr-east-omiya
土呂=jp:ksj-002859 間々田=jp:ksj-002476 小山=jp:ksj-002406 小金井=jp:ksj-002309 雀宮=jp:ksj-002183
宇都宮=jp:ksj-002113 岡本=jp:ksj-002072 宝積寺=jp:ksj-002046 西那須野=jp:ksj-001737 那須塩原=jp:ksj-001720
黒磯=jp:ksj-001705 白坂=jp:ksj-001640 新白河=jp:ksj-001629 白河=jp:ksj-001625 安積永盛=jp:ksj-001528
郡山=jp:ksj-001506 日和田=jp:ksj-001491 南福島=jp:ksj-001382 福島=jp:ksj-001370 東福島=jp:ksj-001352
白石蔵王=jp:ksj-001272 長町=jp:ksj-001201 仙台=jp:ksj-001177 東仙台=jp:ksj-001158 古川=jp:ksj-001052
くりこま高原=jp:ksj-001011 有壁=jp:ksj-000987 一ノ関=jp:ksj-000975 山ノ目=jp:ksj-000969 水沢江刺=jp:ksj-000942
六原=jp:ksj-000933 北上=jp:ksj-000911 村崎野=jp:ksj-000886 新花巻=jp:ksj-000863 仙北町=jp:ksj-000800
盛岡=jp:ksj-000790
`,
  joetsu: `
東京=kanto:jr-east-tokyo,kanto:jr-central-tokyo 神田=kanto:jr-east-kanda 上野=kanto:jr-east-ueno
大宮=kanto:jr-east-omiya 宮原=jp:ksj-002847 行田=jp:ksj-002619 熊谷=jp:ksj-002588 籠原=jp:ksj-002561
本庄早稲田=jp:ksj-002525 倉賀野=jp:ksj-002426 高崎=jp:ksj-002386 高崎問屋町=jp:ksj-002355 井野=jp:ksj-002340
新前橋=jp:ksj-002301 上毛高原=jp:ksj-001952 岩原スキー場前=jp:ksj-001725 越後湯沢=jp:ksj-001717 石打=jp:ksj-001693
五日町=jp:ksj-001631 浦佐=jp:ksj-001603 八色=jp:ksj-001592 宮内=jp:ksj-001496 長岡=jp:ksj-001489
北長岡=jp:ksj-001479 燕三条=jp:ksj-001406 越後石山=jp:ksj-001308 新潟=jp:ksj-001296
`,
  kyushu: `
博多=jp:ksj-009030,jp:ksj-009034 竹下=jp:ksj-009090 新鳥栖=jp:ksj-009331 久留米=jp:ksj-009383
荒木=jp:ksj-009430 筑後船小屋=jp:ksj-009546 新大牟田=jp:ksj-009591 新玉名=jp:ksj-009638 上熊本=jp:ksj-009741
熊本=jp:ksj-009779 西熊本=jp:ksj-009815 千丁=jp:ksj-009867 新八代=jp:ksj-009869
`,
  'kyushu-south': `
川内=jp:ksj-009984 隈之城=jp:ksj-009991 木場茶屋=jp:ksj-009997 串木野=jp:ksj-010015 神村学園前=jp:ksj-010019
市来=jp:ksj-010021 湯之元=jp:ksj-010023 東市来=jp:ksj-010024 伊集院=jp:ksj-010027 薩摩松元=jp:ksj-010029
上伊集院=jp:ksj-010038 広木=jp:ksj-010058 鹿児島中央=jp:ksj-010047
`,
  nagasaki: `
諫早=jp:ksj-009694 西諫早=jp:ksj-009708 喜々津=jp:ksj-009717 市布=jp:ksj-009734 肥前古賀=jp:ksj-009762
現川=jp:ksj-009776 浦上=jp:ksj-009813 長崎=jp:ksj-009822
`,
} as const;

/**
 * Article 69: the two ends of each section, then every station of the line that is not counted.
 */
export const DESIGNATED_SECTION_STATIONS = {
  'onuma-mori': `
# 大沼–森：東森経由
大沼=jp:ksj-000427 森=jp:ksj-000420 渡島砂原=jp:ksj-000417 掛澗=jp:ksj-000418 尾白内=jp:ksj-000419
渡島沼尻=jp:ksj-000421 東森=jp:ksj-000422 鹿部=jp:ksj-000423
`,
  'nippori-akabane': `
# 日暮里–赤羽：尾久経由
日暮里=kanto:jr-east-nippori 赤羽=kanto:jr-east-akabane 尾久=kanto:jr-east-oku
`,
  'akabane-omiya': `
# 赤羽–大宮：戸田公園・与野本町経由
赤羽=kanto:jr-east-akabane 大宮=kanto:jr-east-omiya 北赤羽=jp:ksj-003130 浮間舟渡=jp:ksj-003107
戸田公園=kanto:jr-east-toda-koen 戸田=jp:ksj-003052 北戸田=jp:ksj-003044 武蔵浦和=kanto:jr-east-musashi-urawa
中浦和=jp:ksj-002995 南与野=jp:ksj-002975 与野本町=kanto:jr-east-yono-honmachi 北与野=jp:ksj-002938
`,
  'shinagawa-tsurumi': `
# 品川–鶴見：西大井経由
品川=kanto:jr-east-shinagawa 鶴見=kanto:jr-east-tsurumi 西大井=kanto:jr-east-nishi-oi
武蔵小杉=kanto:jr-east-musashi-kosugi 新川崎=kanto:jr-east-shin-kawasaki
`,
  'yamashina-omishiotsu': `
# 山科–近江塩津：東海道本線・北陸本線
山科=kansai:jr-west-yamashina 近江塩津=jp:ksj-004400 米原=kansai:jr-west-maibara
彦根=kansai:jr-west-ksj-005176 南彦根=kansai:jr-west-ksj-005249 河瀬=kansai:jr-west-ksj-005292
稲枝=kansai:jr-west-ksj-005341 能登川=kansai:jr-west-ksj-005415 安土=kansai:jr-west-ksj-005553
近江八幡=kansai:jr-west-ksj-005619 篠原=kansai:jr-west-ksj-005700 野洲=kansai:jr-west-ksj-005772
守山=kansai:jr-west-ksj-005831 栗東=kansai:jr-west-ksj-005862 草津=kansai:jr-west-ksj-005901
南草津=kansai:jr-west-ksj-005991 大津=kansai:jr-west-ksj-006000 膳所=kansai:jr-west-ksj-006012
瀬田=kansai:jr-west-ksj-006069 石山=kansai:jr-west-ksj-006098 余呉=jp:ksj-004421 木ノ本=jp:ksj-004509
高月=jp:ksj-004613 河毛=jp:ksj-004684 虎姫=jp:ksj-004755 長浜=jp:ksj-004895 田村=jp:ksj-004954
坂田=jp:ksj-005006
`,
  'osaka-tennoji': `
# 大阪–天王寺：福島経由
大阪=kansai:jr-west-osaka 天王寺=kansai:jr-west-tennoji 福島=kansai:jr-west-ksj-007091
野田=kansai:jr-west-ksj-007159 西九条=kansai:jr-west-ksj-007187 弁天町=kansai:jr-west-ksj-007285
大正=kansai:jr-west-ksj-007327 芦原橋=kansai:jr-west-ksj-007379 今宮=kansai:jr-west-ksj-007407
新今宮=kansai:jr-west-ksj-007423
`,
  'mihara-kaitaichi': `
# 三原–海田市：呉線
三原=jp:ksj-008017 海田市=jp:ksj-008122 須波=jp:ksj-008127 矢野=jp:ksj-008160 大乗=jp:ksj-008185
竹原=jp:ksj-008188 安芸幸崎=jp:ksj-008193 安芸長浜=jp:ksj-008195 忠海=jp:ksj-008199 吉名=jp:ksj-008228
安芸津=jp:ksj-008235 風早=jp:ksj-008258 安浦=jp:ksj-008280 吉浦=jp:ksj-008321 安登=jp:ksj-008331
川原石=jp:ksj-008338 呉=jp:ksj-008345 安芸阿賀=jp:ksj-008361 安芸川尻=jp:ksj-008369 新広=jp:ksj-008370
広=jp:ksj-008372 仁方=jp:ksj-008378
`,
  'iwakuni-kushigahama': `
# 岩国–櫛ヶ浜：山陽本線
岩国=jp:ksj-008419 櫛ヶ浜=jp:ksj-008557 南岩国=jp:ksj-008455 藤生=jp:ksj-008466 通津=jp:ksj-008505
由宇=jp:ksj-008538 下松=jp:ksj-008574 神代=jp:ksj-008586 島田=jp:ksj-008588 岩田=jp:ksj-008591
光=jp:ksj-008598 柳井=jp:ksj-008613 大畠=jp:ksj-008615 田布施=jp:ksj-008619 柳井港=jp:ksj-008621
`,
} as const;

/**
 * Article 160-4: a branch station that trains pass, then the station where one changes back. The
 * way between them is not counted.
 */
export const BRANCH_TURNBACKS = `
東釧路=jp:ksj-000309 釧路=jp:ksj-000315
新旭川=jp:ksj-000090 旭川=jp:ksj-000095
白石=jp:ksj-000255 札幌=jp:ksj-000227
桑園=jp:ksj-000223 札幌=jp:ksj-000227
沼ノ端=jp:ksj-000364 苫小牧=jp:ksj-000367
川部=jp:ksj-000575 弘前=jp:ksj-000586
追分=jp:ksj-000766 秋田=jp:ksj-000783
羽前千歳=jp:ksj-001148 山形=jp:ksj-001194
北山形=jp:ksj-001171 山形=jp:ksj-001194
安積永盛=jp:ksj-001528 郡山=jp:ksj-001506
余目=jp:ksj-000990 酒田=jp:ksj-000979
宮内=jp:ksj-001496 長岡=jp:ksj-001489
宝積寺=jp:ksj-002046 宇都宮=jp:ksj-002113
神田=kanto:jr-east-kanda 東京=kanto:jr-central-tokyo
代々木=kanto:jr-east-yoyogi 新宿=kanto:jr-east-shinjuku
新前橋=jp:ksj-002301 高崎=jp:ksj-002386
倉賀野=jp:ksj-002426 高崎=jp:ksj-002386
東神奈川=jp:ksj-004596 横浜=kanto:jr-east-yokohama
塩尻=jp:ksj-002616 松本=jp:ksj-002506
金山=jp:ksj-005549 名古屋=jp:ksj-005447
近江塩津=jp:ksj-004400 敦賀=jp:ksj-004003
山科=kansai:jr-west-yamashina 京都=kansai:jr-central-kyoto
新大阪=kansai:jr-central-shinosaka 大阪=kansai:jr-west-osaka
尼崎=kansai:jr-west-ksj-006918 大阪=kansai:jr-west-osaka
東岡山=jp:ksj-007173 岡山=jp:ksj-007310
倉敷=jp:ksj-007598 岡山=jp:ksj-007310
備中神代=jp:ksj-006033 新見=jp:ksj-006070
伯耆大山=jp:ksj-004738 米子=jp:ksj-004758
宇多津=jp:ksj-008252 丸亀=jp:ksj-008271
多度津=jp:ksj-008300 丸亀=jp:ksj-008271
`;

/**
 * Article 16-2 (2): sections where the Shinkansen and the parallel line count as different lines
 * for a ticket that starts, ends or connects between their ends. The ends come first, then every
 * station between them on either line.
 */
export const DIFFERENT_LINE_SECTIONS = {
  '三島–静岡': `
静岡=jp:ksj-006128 三島=kanto:jr-central-mishima
東静岡=jp:ksj-006085 草薙=jp:ksj-006002 清水=jp:ksj-005898 興津=jp:ksj-005825 由比=jp:ksj-005707
蒲原=jp:ksj-005654 新蒲原=jp:ksj-005630 富士川=jp:ksj-005560 富士=jp:ksj-005522 新富士=jp:ksj-005554
吉原=jp:ksj-005544 東田子の浦=jp:ksj-005570 原=jp:ksj-005609 片浜=jp:ksj-005635 沼津=jp:ksj-005689
`,
  '名古屋–米原': `
米原=kansai:jr-central-ksj-005075 名古屋=jp:ksj-005447
醒ヶ井=jp:ksj-005033 近江長岡=jp:ksj-004950 柏原=jp:ksj-004982 関ヶ原=jp:ksj-004934 垂井=jp:ksj-004914
大垣=jp:ksj-004923 岐阜羽島=jp:ksj-005065 穂積=jp:ksj-004841 西岐阜=jp:ksj-004801 岐阜=jp:ksj-004788
木曽川=jp:ksj-004974 尾張一宮=jp:ksj-005111 稲沢=jp:ksj-005226 清洲=jp:ksj-005290 枇杷島=jp:ksj-005349
`,
  '新大阪–西明石': `
西明石=kansai:jr-west-ksj-007307 新大阪=kansai:jr-west-shinosaka
明石=kansai:jr-west-ksj-007428 朝霧=kansai:jr-west-ksj-007453 舞子=kansai:jr-west-ksj-007497
垂水=kansai:jr-west-ksj-007516 塩屋=kansai:jr-west-ksj-007495 須磨=kansai:jr-west-ksj-007466
須磨海浜公園=kansai:jr-west-ksj-007441 鷹取=kansai:jr-west-ksj-007417 新長田=kansai:jr-west-ksj-007386
兵庫=kansai:jr-west-ksj-007298 神戸=kansai:jr-west-kobe 元町=kansai:jr-west-ksj-007160
三ノ宮=kansai:jr-west-sannomiya 新神戸=kansai:jr-west-ksj-007054 灘=kansai:jr-west-ksj-007046
摩耶=kansai:jr-west-ksj-007033 六甲道=kansai:jr-west-ksj-007004 住吉=kansai:jr-west-ksj-006974
摂津本山=kansai:jr-west-ksj-006941 甲南山手=kansai:jr-west-ksj-006926 芦屋=kansai:jr-west-ksj-006908
さくら夙川=kansai:jr-west-ksj-006880 西宮=kansai:jr-west-ksj-006881 甲子園口=kansai:jr-west-ksj-006879
立花=kansai:jr-west-ksj-006886 尼崎=kansai:jr-west-ksj-006918 塚本=kansai:jr-west-ksj-007009
大阪=kansai:jr-west-osaka
`,
  '福山–三原': `
三原=jp:ksj-008017 福山=jp:ksj-007862
糸崎=jp:ksj-008068 新尾道=jp:ksj-007969 尾道=jp:ksj-008011 東尾道=jp:ksj-007962 松永=jp:ksj-007936
備後赤坂=jp:ksj-007903
`,
  '三原–広島': `
広島=jp:ksj-008025 三原=jp:ksj-008017
天神川=jp:ksj-008077 向洋=jp:ksj-008109 海田市=jp:ksj-008122 安芸中野=jp:ksj-008071 中野東=jp:ksj-008015
瀬野=jp:ksj-007979 八本松=jp:ksj-007941 寺家=jp:ksj-007951 西条=jp:ksj-007965 東広島=jp:ksj-008080
西高屋=jp:ksj-007940 白市=jp:ksj-007947 入野=jp:ksj-007924 河内=jp:ksj-007907 本郷=jp:ksj-008000
`,
  '広島–徳山': `
徳山=jp:ksj-008529 広島=jp:ksj-008025
櫛ヶ浜=jp:ksj-008557 下松=jp:ksj-008574 光=jp:ksj-008598 島田=jp:ksj-008588 岩田=jp:ksj-008591
田布施=jp:ksj-008619 柳井=jp:ksj-008613 柳井港=jp:ksj-008621 新岩国=jp:ksj-008430 大畠=jp:ksj-008615
藤生=jp:ksj-008466 通津=jp:ksj-008505 南岩国=jp:ksj-008455 神代=jp:ksj-008586 由宇=jp:ksj-008538
大竹=jp:ksj-008381 岩国=jp:ksj-008419 和木=jp:ksj-008401 玖波=jp:ksj-008326 大野浦=jp:ksj-008283
前空=jp:ksj-008262 宮島口=jp:ksj-008243 阿品=jp:ksj-008221 宮内串戸=jp:ksj-008165 廿日市=jp:ksj-008148
五日市=jp:ksj-008131 新井口=jp:ksj-008114 西広島=jp:ksj-008027 横川=jp:ksj-007998 新白島=jp:ksj-008002
`,
  '福島–仙台': `
福島=jp:ksj-001370 仙台=jp:ksj-001177
東福島=jp:ksj-001352 伊達=jp:ksj-001334 桑折=jp:ksj-001323 藤田=jp:ksj-001315 貝田=jp:ksj-001305
越河=jp:ksj-001287 白石蔵王=jp:ksj-001272 白石=jp:ksj-001269 北白川=jp:ksj-001262 東白石=jp:ksj-001261
大河原=jp:ksj-001255 船岡=jp:ksj-001246 槻木=jp:ksj-001236 岩沼=jp:ksj-001228 館腰=jp:ksj-001221
名取=jp:ksj-001212 南仙台=jp:ksj-001207 太子堂=jp:ksj-001204 長町=jp:ksj-001201
`,
  '仙台–一ノ関': `
仙台=jp:ksj-001177 一ノ関=jp:ksj-000975
東仙台=jp:ksj-001158 陸前山王=jp:ksj-001142 岩切=jp:ksj-001141 国府多賀城=jp:ksj-001140 塩釜=jp:ksj-001133
松島=jp:ksj-001107 愛宕=jp:ksj-001096 品井沼=jp:ksj-001087 鹿島台=jp:ksj-001073 松山町=jp:ksj-001066
小牛田=jp:ksj-001060 古川=jp:ksj-001052 田尻=jp:ksj-001046 瀬峰=jp:ksj-001037 梅ヶ沢=jp:ksj-001033
新田=jp:ksj-001027 くりこま高原=jp:ksj-001011 石越=jp:ksj-001000 油島=jp:ksj-000997 花泉=jp:ksj-000993
清水原=jp:ksj-000989 有壁=jp:ksj-000987
`,
  '一ノ関–北上': `
一ノ関=jp:ksj-000975 北上=jp:ksj-000911
山ノ目=jp:ksj-000969 平泉=jp:ksj-000964 前沢=jp:ksj-000958 陸中折居=jp:ksj-000949 水沢=jp:ksj-000943
水沢江刺=jp:ksj-000942 金ヶ崎=jp:ksj-000937 六原=jp:ksj-000933
`,
  '北上–盛岡': `
北上=jp:ksj-000911 盛岡=jp:ksj-000790
村崎野=jp:ksj-000886 花巻=jp:ksj-000866 新花巻=jp:ksj-000863 花巻空港=jp:ksj-000858 石鳥谷=jp:ksj-000851
日詰=jp:ksj-000845 紫波中央=jp:ksj-000841 古館=jp:ksj-000836 矢幅=jp:ksj-000829 岩手飯岡=jp:ksj-000807
仙北町=jp:ksj-000800
`,
  '熊谷–高崎': `
熊谷=jp:ksj-002588 高崎=jp:ksj-002386
籠原=jp:ksj-002561 深谷=jp:ksj-002553 岡部=jp:ksj-002541 本庄早稲田=jp:ksj-002525 本庄=jp:ksj-002503
神保原=jp:ksj-002484 新町=jp:ksj-002458 倉賀野=jp:ksj-002426
`,
  '高崎–越後湯沢': `
高崎=jp:ksj-002386 越後湯沢=jp:ksj-001717
高崎問屋町=jp:ksj-002355 井野=jp:ksj-002340 新前橋=jp:ksj-002301 群馬総社=jp:ksj-002247 八木原=jp:ksj-002209
渋川=jp:ksj-002188 敷島=jp:ksj-002144 津久田=jp:ksj-002112 岩本=jp:ksj-002071 沼田=jp:ksj-002035
後閑=jp:ksj-001977 上毛高原=jp:ksj-001952 上牧=jp:ksj-001877 水上=jp:ksj-001813 湯檜曽=jp:ksj-001794
土合=jp:ksj-001775 土樽=jp:ksj-001739 越後中里=jp:ksj-001728 岩原スキー場前=jp:ksj-001725
`,
  '長岡–新潟': `
長岡=jp:ksj-001489 新潟=jp:ksj-001296
北長岡=jp:ksj-001479 押切=jp:ksj-001458 見附=jp:ksj-001445 帯織=jp:ksj-001432 東光寺=jp:ksj-001427
三条=jp:ksj-001418 東三条=jp:ksj-001415 保内=jp:ksj-001409 燕三条=jp:ksj-001406 加茂=jp:ksj-001403
羽生田=jp:ksj-001392 田上=jp:ksj-001384 矢代田=jp:ksj-001375 古津=jp:ksj-001362 新津=jp:ksj-001349
さつき野=jp:ksj-001340 荻川=jp:ksj-001330 亀田=jp:ksj-001316 越後石山=jp:ksj-001308
`,
  '博多–久留米': `
久留米=jp:ksj-009383 博多=jp:ksj-009030
肥前旭=jp:ksj-009353 新鳥栖=jp:ksj-009331 鳥栖=jp:ksj-009327 田代=jp:ksj-009322 弥生が丘=jp:ksj-009309
基山=jp:ksj-009293 けやき台=jp:ksj-009286 原田=jp:ksj-009273 天拝山=jp:ksj-009263 二日市=jp:ksj-009254
都府楼南=jp:ksj-009243 水城=jp:ksj-009228 大野城=jp:ksj-009220 春日=jp:ksj-009210 南福岡=jp:ksj-009198
笹原=jp:ksj-009156 竹下=jp:ksj-009090
`,
  '筑後船小屋–熊本': `
熊本=jp:ksj-009779 筑後船小屋=jp:ksj-009546
上熊本=jp:ksj-009741 崇城大学前=jp:ksj-009719 西里=jp:ksj-009690 植木=jp:ksj-009670 田原坂=jp:ksj-009664
肥後伊倉=jp:ksj-009660 木葉=jp:ksj-009658 大野下=jp:ksj-009657 玉名=jp:ksj-009654 長洲=jp:ksj-009645
新玉名=jp:ksj-009638 南荒尾=jp:ksj-009632 荒尾=jp:ksj-009619 大牟田=jp:ksj-009610 銀水=jp:ksj-009600
新大牟田=jp:ksj-009591 吉野=jp:ksj-009588 渡瀬=jp:ksj-009580 南瀬高=jp:ksj-009570 瀬高=jp:ksj-009561
`,
} as const;

/** JR lines that a through ticket over another railway has to start or end on. */
export const CONNECTING_LINE_STATIONS = {
  nanao: `
和倉温泉=jp:ksj-001649 七尾=jp:ksj-001669 徳田=jp:ksj-001683 能登二宮=jp:ksj-001696 良川=jp:ksj-001702
能登部=jp:ksj-001708 金丸=jp:ksj-001713 千路=jp:ksj-001724 羽咋=jp:ksj-001731 南羽咋=jp:ksj-001750
敷浪=jp:ksj-001766 宝達=jp:ksj-001780 免田=jp:ksj-001796 高松=jp:ksj-001830 横山=jp:ksj-001860
宇野気=jp:ksj-001892 能瀬=jp:ksj-001951 本津幡=jp:ksj-001982 中津幡=jp:ksj-001989 津幡=jp:ksj-002010
`,
  ominato: `
下北=jp:ksj-000479 大湊=jp:ksj-000480 赤川=jp:ksj-000481 金谷沢=jp:ksj-000484 近川=jp:ksj-000485
有畑=jp:ksj-000492 陸奥横浜=jp:ksj-000493 吹越=jp:ksj-000498 有戸=jp:ksj-000512 北野辺地=jp:ksj-000520
野辺地=jp:ksj-000523
`,
  hachinohe: `
鮫=jp:ksj-000613 陸奥湊=jp:ksj-000615 白銀=jp:ksj-000616 長苗代=jp:ksj-000619 小中野=jp:ksj-000620
陸奥白浜=jp:ksj-000621 本八戸=jp:ksj-000622 八戸=jp:ksj-000625 種差海岸=jp:ksj-000628 大久喜=jp:ksj-000629
金浜=jp:ksj-000632 大蛇=jp:ksj-000634 階上=jp:ksj-000636 角の浜=jp:ksj-000638 平内=jp:ksj-000640
種市=jp:ksj-000642 玉川=jp:ksj-000647 宿戸=jp:ksj-000650 陸中八木=jp:ksj-000653 有家=jp:ksj-000656
陸中中野=jp:ksj-000658 侍浜=jp:ksj-000667 陸中夏井=jp:ksj-000688 久慈=jp:ksj-000694
`,
  himiJohana: `
氷見=jp:ksj-001764 島尾=jp:ksj-001776 雨晴=jp:ksj-001781 越中国分=jp:ksj-001791 伏木=jp:ksj-001798
能町=jp:ksj-001831 越中中川=jp:ksj-001855 高岡=jp:ksj-001873 新高岡=jp:ksj-001886 二塚=jp:ksj-001904
林=jp:ksj-001913 戸出=jp:ksj-001972 油田=jp:ksj-002017 砺波=jp:ksj-002041 東野尻=jp:ksj-002057
高儀=jp:ksj-002067 福野=jp:ksj-002081 東石黒=jp:ksj-002099 福光=jp:ksj-002117 越中山田=jp:ksj-002141
城端=jp:ksj-002163
`,
  etsumiHoku: `
越前花堂=jp:ksj-002714 六条=jp:ksj-002726 越前高田=jp:ksj-002727 足羽=jp:ksj-002732 市波=jp:ksj-002733
越前東郷=jp:ksj-002735 小和清水=jp:ksj-002738 一乗谷=jp:ksj-002743 越前薬師=jp:ksj-002749 越前大宮=jp:ksj-002755
牛ヶ原=jp:ksj-002759 美山=jp:ksj-002760 北大野=jp:ksj-002762 計石=jp:ksj-002763 越前富田=jp:ksj-002769
越前田野=jp:ksj-002774 越前大野=jp:ksj-002779 下唯野=jp:ksj-002795 柿ヶ島=jp:ksj-002798 勝原=jp:ksj-002808
越前下山=jp:ksj-002880 九頭竜湖=jp:ksj-002917
`,
} as const;
