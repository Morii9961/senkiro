/**
 * Stations of lines that a pass covers in part. A section lies inside when both of its ends do.
 * Generated from the national catalogue; the boundaries come from the official area maps.
 */

export const SECTION_TABLES = {
  sanyoShinkansenToOkayama: `
姫路=kansai:jr-west-himeji 相生=jp:ksj-006552 新大阪=kansai:jr-west-shinosaka
新神戸=kansai:jr-west-ksj-007054 西明石=kansai:jr-west-ksj-007307 岡山=jp:ksj-007310
`,
  sanyoToKurashiki: `
倉敷=jp:ksj-007598 中庄=jp:ksj-007527 庭瀬=jp:ksj-007461 北長瀬=jp:ksj-007413 岡山=jp:ksj-007310
西川原=jp:ksj-007228 高島=jp:ksj-007186 東岡山=jp:ksj-007173 上道=jp:ksj-007082 瀬戸=jp:ksj-006903
万富=jp:ksj-006805 熊山=jp:ksj-006703 和気=jp:ksj-006647 吉永=jp:ksj-006578 三石=jp:ksj-006607
上郡=jp:ksj-006397 有年=jp:ksj-006494 相生=jp:ksj-006552 竜野=jp:ksj-006519 網干=jp:ksj-006571
はりま勝原=jp:ksj-006588 英賀保=jp:ksj-006573 姫路=kansai:jr-west-himeji 東姫路=kansai:jr-west-ksj-006523
御着=kansai:jr-west-ksj-006558 ひめじ別所=kansai:jr-west-ksj-006605 曽根=kansai:jr-west-ksj-006665
宝殿=kansai:jr-west-ksj-006698 加古川=kansai:jr-west-ksj-006754 東加古川=kansai:jr-west-ksj-006854
土山=kansai:jr-west-ksj-006969 魚住=kansai:jr-west-ksj-007096 大久保=kansai:jr-west-ksj-007196
西明石=kansai:jr-west-ksj-007307 明石=kansai:jr-west-ksj-007428 朝霧=kansai:jr-west-ksj-007453
舞子=kansai:jr-west-ksj-007497 垂水=kansai:jr-west-ksj-007516 塩屋=kansai:jr-west-ksj-007495
須磨=kansai:jr-west-ksj-007466 須磨海浜公園=kansai:jr-west-ksj-007441 鷹取=kansai:jr-west-ksj-007417
新長田=kansai:jr-west-ksj-007386 兵庫=kansai:jr-west-ksj-007298 和田岬=jp:ksj-007389
神戸=kansai:jr-west-kobe
`,
  saninToYura: `
由良=jp:ksj-004550 下北条=jp:ksj-004576 倉吉=jp:ksj-004665 松崎=jp:ksj-004620 泊=jp:ksj-004494
青谷=jp:ksj-004467 浜村=jp:ksj-004491 宝木=jp:ksj-004476 末恒=jp:ksj-004446 鳥取大学前=jp:ksj-004463
湖山=jp:ksj-004478 鳥取=jp:ksj-004541 福部=jp:ksj-004378 大岩=jp:ksj-004318 岩美=jp:ksj-004303
東浜=jp:ksj-004240 居組=jp:ksj-004204 諸寄=jp:ksj-004138 浜坂=jp:ksj-004132 久谷=jp:ksj-004102
餘部=jp:ksj-003982 鎧=jp:ksj-003968 香住=jp:ksj-004059 柴山=jp:ksj-003993 佐津=jp:ksj-003963
竹野=jp:ksj-003976 江原=jp:ksj-004619 八鹿=jp:ksj-004776 玄武洞=jp:ksj-004266 国府=jp:ksj-004534
養父=jp:ksj-004912 城崎温泉=jp:ksj-004122 豊岡=jp:ksj-004386 和田山=kansai:jr-west-ksj-004991
梁瀬=kansai:jr-west-ksj-005044 上夜久野=kansai:jr-west-ksj-004990 下夜久野=kansai:jr-west-ksj-005052
上川口=kansai:jr-west-ksj-005028 福知山=kansai:jr-west-ksj-005124 石原=kansai:jr-west-ksj-005114
高津=kansai:jr-west-ksj-005102 綾部=kansai:jr-west-ksj-005106 山家=kansai:jr-west-ksj-005132
立木=kansai:jr-west-ksj-005174 安栖里=kansai:jr-west-ksj-005188 和知=kansai:jr-west-ksj-005203
下山=kansai:jr-west-ksj-005322 胡麻=kansai:jr-west-ksj-005373 園部=kansai:jr-west-ksj-005695
鍼灸大学前=kansai:jr-west-ksj-005416 船岡=kansai:jr-west-ksj-005576 吉富=kansai:jr-west-ksj-005719
日吉=kansai:jr-west-ksj-005489 八木=kansai:jr-west-ksj-005771 千代川=kansai:jr-west-ksj-005839
並河=kansai:jr-west-ksj-005873 亀岡=kansai:jr-west-ksj-005925 馬堀=kansai:jr-west-ksj-005963
保津峡=kansai:jr-west-ksj-005900 嵯峨嵐山=kansai:jr-west-ksj-005914 太秦=kansai:jr-west-ksj-005924
花園=kansai:jr-west-ksj-005916 円町=kansai:jr-west-ksj-005919 二条=kansai:jr-west-ksj-005949
丹波口=kansai:jr-west-ksj-006023 梅小路京都西=kansai:jr-west-ksj-006061 京都=kansai:jr-west-kyoto
`,
  kishinToTsuyama: `
津山=jp:ksj-005819 東津山=jp:ksj-005806 美作大崎=jp:ksj-005844 西勝間田=jp:ksj-005851 勝間田=jp:ksj-005866
林野=jp:ksj-005937 楢原=jp:ksj-005913 美作江見=jp:ksj-005940 美作土居=jp:ksj-006030 上月=jp:ksj-006087
佐用=jp:ksj-005993 播磨徳久=jp:ksj-006055 三日月=jp:ksj-006080 西栗栖=jp:ksj-006184 千本=jp:ksj-006206
播磨新宮=jp:ksj-006262 本竜野=jp:ksj-006404 東觜崎=jp:ksj-006343 太市=jp:ksj-006402 余部=jp:ksj-006420
播磨高岡=jp:ksj-006462 姫路=kansai:jr-west-himeji
`,
  inbiToChizu: `
智頭=jp:ksj-005190 因幡社=jp:ksj-005082 用瀬=jp:ksj-004987 鷹狩=jp:ksj-004958 国英=jp:ksj-004908
河原=jp:ksj-004837 郡家=jp:ksj-004779 東郡家=jp:ksj-004747 津ノ井=jp:ksj-004650 鳥取=jp:ksj-004541
`,
  yosanTakamatsuToUtazu: `
宇多津=jp:ksj-008252 坂出=jp:ksj-008240 八十場=jp:ksj-008241 鴨川=jp:ksj-008251 讃岐府中=jp:ksj-008273
国分=jp:ksj-008263 端岡=jp:ksj-008255 鬼無=jp:ksj-008218 香西=jp:ksj-008178 高松=jp:ksj-008163
`,
  kansaiMainFromTsuge: `
JR難波=kansai:jr-west-jr-namba 新今宮=kansai:jr-west-ksj-007423 天王寺=kansai:jr-west-tennoji
東部市場前=kansai:jr-west-ksj-007479 平野=kansai:jr-west-ksj-007505 加美=kansai:jr-west-ksj-007524
久宝寺=kansai:jr-west-ksj-007535 八尾=kansai:jr-west-ksj-007560 志紀=kansai:jr-west-ksj-007606
柏原=kansai:jr-west-ksj-007636 高井田=kansai:jr-west-ksj-007680 河内堅上=kansai:jr-west-ksj-007670
三郷=kansai:jr-west-ksj-007632 王寺=kansai:jr-west-ksj-007616 法隆寺=kansai:jr-west-ksj-007600
大和小泉=kansai:jr-west-ksj-007537 郡山=kansai:jr-west-ksj-007433 平城山=kansai:jr-west-ksj-007023
奈良=kansai:jr-west-ksj-007210 木津=kansai:jr-west-ksj-006896 加茂=kansai:jr-west-ksj-006822
笠置=kansai:jr-west-ksj-006799 大河原=kansai:jr-west-ksj-006737 月ヶ瀬口=kansai:jr-west-ksj-006785
島ヶ原=kansai:jr-west-ksj-006752 伊賀上野=kansai:jr-west-ksj-006684 佐那具=kansai:jr-west-ksj-006609
新堂=kansai:jr-west-ksj-006536 柘植=kansai:jr-west-ksj-006448
`,
  kansaiMainKameyamaToTsuge: `
柘植=kansai:jr-west-ksj-006448 加太=kansai:jr-west-ksj-006459 関=jp:ksj-006442 亀山=jp:ksj-006437
`,
  hakubiKurashikiToSoja: `
総社=jp:ksj-007263 清音=jp:ksj-007455 倉敷=jp:ksj-007598
`,
  kiseiInWakayama: `
紀和=jp:ksj-008351 和歌山市=jp:ksj-008355 和歌山=kansai:jr-west-ksj-008365
`,
  osakaToMaiko: `
大阪=kansai:jr-west-osaka 舞子=kansai:jr-west-ksj-007497 垂水=kansai:jr-west-ksj-007516
塩屋=kansai:jr-west-ksj-007495 須磨=kansai:jr-west-ksj-007466 須磨海浜公園=kansai:jr-west-ksj-007441
鷹取=kansai:jr-west-ksj-007417 新長田=kansai:jr-west-ksj-007386 兵庫=kansai:jr-west-ksj-007298
和田岬=jp:ksj-007389 神戸=kansai:jr-west-kobe 元町=kansai:jr-west-ksj-007160 三ノ宮=kansai:jr-west-sannomiya
灘=kansai:jr-west-ksj-007046 摩耶=kansai:jr-west-ksj-007033 六甲道=kansai:jr-west-ksj-007004
住吉=kansai:jr-west-ksj-006974 摂津本山=kansai:jr-west-ksj-006941 甲南山手=kansai:jr-west-ksj-006926
芦屋=kansai:jr-west-ksj-006908 さくら夙川=kansai:jr-west-ksj-006880 西宮=kansai:jr-west-ksj-006881
甲子園口=kansai:jr-west-ksj-006879 立花=kansai:jr-west-ksj-006886 尼崎=kansai:jr-west-ksj-006918
塚本=kansai:jr-west-ksj-007009
`,
  fukuchiyamaToSanda: `
尼崎=kansai:jr-west-ksj-006918 塚口=kansai:jr-west-ksj-006830 猪名寺=kansai:jr-west-ksj-006775
伊丹=kansai:jr-west-ksj-006709 北伊丹=kansai:jr-west-ksj-006624 宝塚=kansai:jr-west-ksj-006585
中山寺=kansai:jr-west-ksj-006561 生瀬=kansai:jr-west-ksj-006545 川西池田=kansai:jr-west-ksj-006522
西宮名塩=kansai:jr-west-ksj-006507 武田尾=kansai:jr-west-ksj-006424 道場=kansai:jr-west-ksj-006394
三田=kansai:jr-west-ksj-006340
`,
  saninToAyabe: `
綾部=kansai:jr-west-ksj-005106 山家=kansai:jr-west-ksj-005132 立木=kansai:jr-west-ksj-005174
安栖里=kansai:jr-west-ksj-005188 和知=kansai:jr-west-ksj-005203 下山=kansai:jr-west-ksj-005322
胡麻=kansai:jr-west-ksj-005373 園部=kansai:jr-west-ksj-005695 鍼灸大学前=kansai:jr-west-ksj-005416
船岡=kansai:jr-west-ksj-005576 吉富=kansai:jr-west-ksj-005719 日吉=kansai:jr-west-ksj-005489
八木=kansai:jr-west-ksj-005771 千代川=kansai:jr-west-ksj-005839 並河=kansai:jr-west-ksj-005873
亀岡=kansai:jr-west-ksj-005925 馬堀=kansai:jr-west-ksj-005963 保津峡=kansai:jr-west-ksj-005900
嵯峨嵐山=kansai:jr-west-ksj-005914 太秦=kansai:jr-west-ksj-005924 花園=kansai:jr-west-ksj-005916
円町=kansai:jr-west-ksj-005919 二条=kansai:jr-west-ksj-005949 丹波口=kansai:jr-west-ksj-006023
梅小路京都西=kansai:jr-west-ksj-006061 京都=kansai:jr-west-kyoto
`,
  hanwaToHineno: `
日根野=kansai:jr-west-ksj-008072 熊取=kansai:jr-west-ksj-008008 東佐野=kansai:jr-west-ksj-007989
和泉橋本=kansai:jr-west-ksj-007973 東貝塚=kansai:jr-west-ksj-007950 東岸和田=kansai:jr-west-ksj-007939
下松=kansai:jr-west-ksj-007928 久米田=kansai:jr-west-ksj-007913 和泉府中=kansai:jr-west-ksj-007871
信太山=kansai:jr-west-ksj-007841 北信太=kansai:jr-west-ksj-007821 富木=kansai:jr-west-ksj-007791
鳳=kansai:jr-west-ksj-007773 東羽衣=kansai:jr-west-ksj-007762 津久野=kansai:jr-west-ksj-007746
上野芝=kansai:jr-west-ksj-007735 百舌鳥=kansai:jr-west-ksj-007709 三国ヶ丘=kansai:jr-west-ksj-007693
堺市=kansai:jr-west-ksj-007660 浅香=kansai:jr-west-ksj-007641 杉本町=kansai:jr-west-ksj-007623
我孫子町=kansai:jr-west-ksj-007595 長居=kansai:jr-west-ksj-007576 鶴ヶ丘=kansai:jr-west-ksj-007556
南田辺=kansai:jr-west-ksj-007531 美章園=kansai:jr-west-ksj-007475 天王寺=kansai:jr-west-tennoji
`,
  tohokuToOmiya: `
東京=kanto:jr-east-tokyo 神田=kanto:jr-east-kanda 秋葉原=kanto:jr-east-akihabara 御徒町=jp:ksj-003555
上野=kanto:jr-east-ueno 鶯谷=jp:ksj-003460 日暮里=kanto:jr-east-nippori 西日暮里=jp:ksj-003373
田端=kanto:jr-east-tabata 尾久=kanto:jr-east-oku 上中里=jp:ksj-003277 王子=kanto:jr-east-oji
東十条=jp:ksj-003210 赤羽=kanto:jr-east-akabane 北赤羽=jp:ksj-003130 浮間舟渡=jp:ksj-003107
川口=kanto:jr-east-kawaguchi 戸田公園=kanto:jr-east-toda-koen 西川口=jp:ksj-003055 戸田=jp:ksj-003052
北戸田=jp:ksj-003044 蕨=jp:ksj-003041 武蔵浦和=kanto:jr-east-musashi-urawa 南浦和=jp:ksj-003004
中浦和=jp:ksj-002995 浦和=kanto:jr-east-urawa 南与野=jp:ksj-002975 北浦和=jp:ksj-002968
与野本町=kanto:jr-east-yono-honmachi 与野=jp:ksj-002947 北与野=jp:ksj-002938 さいたま新都心=jp:ksj-002934
大宮=kanto:jr-east-omiya
`,
  tohokuShinkansenToOmiya: `
大宮=kanto:jr-east-omiya 上野=kanto:jr-east-ueno 東京=kanto:jr-east-tokyo
`,
  joetsuShinkansenToTakasaki: `
高崎=jp:ksj-002386 本庄早稲田=jp:ksj-002525 熊谷=jp:ksj-002588 大宮=kanto:jr-east-omiya
`,
  tokaidoToOfuna: `
大船=kanto:jr-east-ofuna 戸塚=kanto:jr-east-totsuka 東戸塚=jp:ksj-004741 保土ヶ谷=jp:ksj-004685
横浜=kanto:jr-east-yokohama 東神奈川=jp:ksj-004596 羽沢横浜国大=jp:ksj-004581 新子安=jp:ksj-004562
鶴見=kanto:jr-east-tsurumi 川崎=kanto:jr-east-kawasaki 新川崎=kanto:jr-east-shin-kawasaki
蒲田=jp:ksj-004328 武蔵小杉=kanto:jr-east-musashi-kosugi 大森=jp:ksj-004264 西大井=kanto:jr-east-nishi-oi
大井町=jp:ksj-004207 品川=kanto:jr-east-shinagawa 高輪ゲートウェイ=jp:ksj-004061 田町=jp:ksj-004000
浜松町=jp:ksj-003949 新橋=kanto:jr-east-shimbashi 有楽町=jp:ksj-003798 東京=kanto:jr-east-tokyo
`,
  chuoByMidoriko: `
塩尻=jp:ksj-002616 みどり湖=jp:ksj-002636 岡谷=jp:ksj-002696 下諏訪=jp:ksj-002676 上諏訪=jp:ksj-002706
茅野=jp:ksj-002764 青柳=jp:ksj-002843 すずらんの里=jp:ksj-002863 富士見=jp:ksj-002897 信濃境=jp:ksj-002946
小淵沢=jp:ksj-002981 長坂=jp:ksj-003042 日野春=jp:ksj-003108 穴山=jp:ksj-003247 新府=jp:ksj-003344
韮崎=jp:ksj-003533 塩崎=jp:ksj-003714 竜王=jp:ksj-003852 甲府=jp:ksj-003867 酒折=jp:ksj-003918
石和温泉=jp:ksj-003935 春日居町=jp:ksj-003808 山梨市=jp:ksj-003734 東山梨=jp:ksj-003663 塩山=jp:ksj-003572
勝沼ぶどう郷=jp:ksj-003816 甲斐大和=jp:ksj-004040 笹子=jp:ksj-004224 初狩=jp:ksj-004255 大月=jp:ksj-004166
猿橋=jp:ksj-004170 鳥沢=jp:ksj-004192 梁川=jp:ksj-004213 四方津=jp:ksj-004162 上野原=jp:ksj-004140
藤野=jp:ksj-004156 相模湖=jp:ksj-004148 高尾=jp:ksj-004029 西八王子=jp:ksj-003942 八王子=kanto:jr-east-hachioji
豊田=jp:ksj-003921 日野=jp:ksj-003779 立川=kanto:jr-east-tachikawa 国立=jp:ksj-003622 西国分寺=jp:ksj-003611
国分寺=jp:ksj-003606 武蔵小金井=jp:ksj-003600 東小金井=jp:ksj-003594 武蔵境=jp:ksj-003590 三鷹=jp:ksj-003587
吉祥寺=jp:ksj-003584 西荻窪=jp:ksj-003579 荻窪=jp:ksj-003575 阿佐ヶ谷=jp:ksj-003574 高円寺=jp:ksj-003573
中野=kanto:jr-east-nakano 東中野=jp:ksj-003563 大久保=jp:ksj-003604 新宿=kanto:jr-east-shinjuku
代々木=kanto:jr-east-yoyogi 千駄ヶ谷=jp:ksj-003767 信濃町=jp:ksj-003774 四ツ谷=kanto:jr-east-yotsuya
市ヶ谷=jp:ksj-003685 飯田橋=jp:ksj-003608 水道橋=jp:ksj-003591 御茶ノ水=kanto:jr-east-ochanomizu
東京=kanto:jr-east-tokyo
`,
  chuoTatsunoBranch: `
塩尻=jp:ksj-002616 岡谷=jp:ksj-002696 小野=jp:ksj-002705 川岸=jp:ksj-002719 信濃川島=jp:ksj-002744
辰野=jp:ksj-002776
`,
  sobuToSakura: `
御茶ノ水=kanto:jr-east-ochanomizu 東京=kanto:jr-east-tokyo 秋葉原=kanto:jr-east-akihabara
新日本橋=jp:ksj-003703 馬喰町=jp:ksj-003668 浅草橋=kanto:jr-east-asakusabashi 両国=kanto:jr-east-ryogoku
錦糸町=kanto:jr-east-kinshicho 亀戸=jp:ksj-003641 平井=jp:ksj-003561 新小岩=jp:ksj-003486 小岩=jp:ksj-003360
市川=jp:ksj-003403 本八幡=jp:ksj-003467 下総中山=jp:ksj-003498 西船橋=jp:ksj-003547 船橋=jp:ksj-003593
東船橋=jp:ksj-003613 津田沼=jp:ksj-003681 幕張本郷=jp:ksj-003815 幕張=jp:ksj-003919 新検見川=jp:ksj-003965
稲毛=jp:ksj-004047 西千葉=jp:ksj-004124 千葉=jp:ksj-004165 東千葉=jp:ksj-004151 都賀=jp:ksj-004057
四街道=jp:ksj-003898 物井=jp:ksj-003727 佐倉=jp:ksj-003531
`,
  naritaToAirport: `
成田=jp:ksj-003161 空港第2ビル=jp:ksj-003173 成田空港=jp:ksj-003203 酒々井=jp:ksj-003374 佐倉=jp:ksj-003531
`,
  jobanToToride: `
日暮里=kanto:jr-east-nippori 三河島=kanto:jr-east-mikawashima 南千住=kanto:jr-east-minami-senju
北千住=kanto:jr-east-kita-senju 綾瀬=kanto:jr-east-ayase 亀有=kanto:jr-east-kameari
金町=kanto:jr-east-kanamachi 松戸=jp:ksj-003136 北松戸=jp:ksj-003089 馬橋=jp:ksj-003066 新松戸=jp:ksj-003045
北小金=jp:ksj-003032 南柏=jp:ksj-003012 柏=jp:ksj-002984 北柏=jp:ksj-002959 我孫子=jp:ksj-002965
天王台=jp:ksj-002967 取手=jp:ksj-002930
`,
  shinetsuInNagano: `
篠ノ井=jp:ksj-002096 今井=jp:ksj-002074 川中島=jp:ksj-002060 安茂里=jp:ksj-002049 長野=jp:ksj-002031
`,
  sotoboSogaToChiba: `
千葉=jp:ksj-004165 本千葉=jp:ksj-004236 蘇我=jp:ksj-004281
`,
  osakaChuoToCosmosquare: `
コスモスクエア=kansai:osaka-metro-ksj-007464 大阪港=kansai:osaka-metro-ksj-007409
朝潮橋=kansai:osaka-metro-ksj-007370 弁天町=kansai:osaka-metro-ksj-007285
九条=kansai:osaka-metro-ksj-007253 阿波座=kansai:osaka-metro-ksj-007198
本町=kansai:osaka-metro-ksj-007195 堺筋本町=kansai:osaka-metro-ksj-007190
谷町四丁目=kansai:osaka-metro-ksj-007194 森ノ宮=kansai:osaka-metro-ksj-007202
緑橋=kansai:osaka-metro-ksj-007201 深江橋=kansai:osaka-metro-ksj-007226
高井田=kansai:osaka-metro-ksj-007235 長田=kansai:osaka-metro-ksj-007232
`,
  kintetsuOsakaToAoyamacho: `
大阪上本町=kansai:kintetsu-ksj-007323 鶴橋=kansai:kintetsu-ksj-007330 今里=kansai:kintetsu-ksj-007342
布施=kansai:kintetsu-ksj-007347 俊徳道=kansai:kintetsu-ksj-007378 長瀬=kansai:kintetsu-ksj-007425
弥刀=kansai:kintetsu-ksj-007468 久宝寺口=kansai:kintetsu-ksj-007491 近鉄八尾=kansai:kintetsu-ksj-007510
河内山本=kansai:kintetsu-ksj-007520 高安=kansai:kintetsu-ksj-007551 恩智=kansai:kintetsu-ksj-007578
法善寺=kansai:kintetsu-ksj-007621 堅下=kansai:kintetsu-ksj-007633 安堂=kansai:kintetsu-ksj-007653
河内国分=kansai:kintetsu-ksj-007692 大阪教育大前=kansai:kintetsu-ksj-007713 関屋=kansai:kintetsu-ksj-007723
二上=kansai:kintetsu-ksj-007738 近鉄下田=kansai:kintetsu-ksj-007750 五位堂=kansai:kintetsu-ksj-007763
築山=kansai:kintetsu-ksj-007786 大和高田=kansai:kintetsu-ksj-007796 松塚=kansai:kintetsu-ksj-007795
真菅=kansai:kintetsu-ksj-007797 大和八木=kansai:kintetsu-ksj-007811 耳成=kansai:kintetsu-ksj-007816
大福=kansai:kintetsu-ksj-007815 桜井=kansai:kintetsu-ksj-007810 大和朝倉=kansai:kintetsu-ksj-007805
長谷寺=kansai:kintetsu-ksj-007785 榛原=kansai:kintetsu-ksj-007777 室生口大野=kansai:kintetsu-ksj-007694
三本松=kansai:kintetsu-ksj-007656 赤目口=kansai:kintetsu-ksj-007610 名張=kansai:kintetsu-ksj-007542
桔梗が丘=kansai:kintetsu-ksj-007469 美旗=kansai:kintetsu-ksj-007355 伊賀神戸=kansai:kintetsu-ksj-007266
青山町=kansai:kintetsu-ksj-007277
`,
  sekishoShinToku: `
新夕張=jp:ksj-000324 占冠=jp:ksj-000312 トマム=jp:ksj-000249 新得=jp:ksj-000213
`,
  muroranBranch: `
東室蘭=jp:ksj-000406 輪西=jp:ksj-000407 御崎=jp:ksj-000408 室蘭=jp:ksj-000409 母恋=jp:ksj-000410
`,
  shinAomoriToAomori: `
青森=jp:ksj-000527 新青森=jp:ksj-000531
`,
  miyazakiAirport: `
宮崎=jp:ksj-009957 南宮崎=jp:ksj-009960 田吉=jp:ksj-009964 宮崎空港=jp:ksj-009968
`,
  haikiToSasebo: `
佐世保=jp:ksj-009556 日宇=jp:ksj-009560 大塔=jp:ksj-009564 早岐=jp:ksj-009568
`,
  notoSharedTrack: `
和倉温泉=jp:ksj-001650 七尾=jp:ksj-001670
`,
  through: `
野辺地=jp:ksj-000524,jp:ksj-000523 青森=jp:ksj-000529,jp:ksj-000527 八戸=jp:ksj-000627,jp:ksj-000625
倶利伽羅=jp:ksj-001986,jp:ksj-001987 津幡=jp:ksj-002011,jp:ksj-002010 金沢=jp:ksj-002093,jp:ksj-002094
高岡=jp:ksj-001871,jp:ksj-001873 富山=jp:ksj-001926,jp:ksj-001925 福井=jp:ksj-002689,jp:ksj-010179
越前花堂=jp:ksj-002715,jp:ksj-002714 敦賀=jp:ksj-010186,jp:ksj-004003 五稜郭=jp:ksj-000440,jp:ksj-000439
木古内=jp:ksj-000478,jp:ksj-000476 新青森=jp:ksj-000531,jp:ksj-000532
`,
  nozomiStops: `
東京=kanto:jr-central-tokyo 品川=kanto:jr-central-shinagawa 新横浜=kanto:jr-central-shin-yokohama
名古屋=jp:ksj-005447 京都=kansai:jr-central-kyoto
新大阪=kansai:jr-central-shinosaka,kansai:jr-west-shinosaka 姫路=kansai:jr-west-himeji
新神戸=kansai:jr-west-ksj-007054 西明石=kansai:jr-west-ksj-007307 岡山=jp:ksj-007310 福山=jp:ksj-007862
広島=jp:ksj-008025 新山口=jp:ksj-008476 徳山=jp:ksj-008529 小倉=jp:ksj-008682
博多=jp:ksj-009034,jp:ksj-009030 久留米=jp:ksj-009383 熊本=jp:ksj-009779 川内=jp:ksj-009984
鹿児島中央=jp:ksj-010047
`,
} as const;
