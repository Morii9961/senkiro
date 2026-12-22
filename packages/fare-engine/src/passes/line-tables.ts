/**
 * Lines by railway, from the national catalogue (`ksj-…`) and the regional ones. Generated from
 * their IDs; `tests/pass-products.test.ts` checks that every ID exists.
 */

export const LINE_TABLES = {
  jrHokkaido: `
函館線=jp:ksj-61f6dd00ac 北海道新幹線=jp:ksj-75a67c83d2 千歳線=jp:ksj-c22ed90761 宗谷線=jp:ksj-ab3b43d579
室蘭線=jp:ksj-c121c6b95f 富良野線=jp:ksj-75f55397c3 日高線=jp:ksj-876ba2c2aa 札沼線=jp:ksj-85151c7a48
根室線=jp:ksj-be16ae2c15 海峡線=jp:ksj-083239405f 留萌線=jp:ksj-6a725a9706 石勝線=jp:ksj-cb8409518f
石北線=jp:ksj-12f9c83e45 釧網線=jp:ksj-deffd75e23
`,
  jrEast: `
上越新幹線=jp:ksj-e0968efaa6 上越線=jp:ksj-5cbb334dfc 両毛線=jp:ksj-aa1f39d6c9 中央線=jp:ksj-9e719168b8
久留里線=jp:ksj-b308c75b78 五日市線=jp:ksj-2b3a2810d6 五能線=jp:ksj-f678a97510 京葉線=jp:ksj-8db5731852
仙山線=jp:ksj-5dc8ec9218 仙石線=jp:ksj-c5dfa5e178 伊東線=jp:ksj-0a55ec4ed3 信越線=jp:ksj-ad434625e5
八戸線=jp:ksj-11171ee663 八高線=jp:ksj-5de7f4aeba 内房線=jp:ksj-4b0f3e9606 北上線=jp:ksj-bc87e6a182
北陸新幹線=jp:ksj-3f95cfcebc 南武線=jp:ksj-1e428add00 只見線=jp:ksj-0d806ce541 吾妻線=jp:ksj-dc1526ba1e
外房線=jp:ksj-648f5a216a 大湊線=jp:ksj-d243a1a62b 大糸線=jp:ksj-fa26f01dd4 大船渡線=jp:ksj-4fa0f59d26
奥羽線=jp:ksj-ce48780cca 小海線=jp:ksj-813bf172cb 山手線=jp:ksj-614c27e21c 山田線=jp:ksj-0abb224ac1
川越線=jp:ksj-5a1750ce68 左沢線=jp:ksj-ad5f8d3cdb 常磐線=jp:ksj-0c737561be 弥彦線=jp:ksj-d88e353ece
成田線=jp:ksj-debb7ec92d 日光線=jp:ksj-2a7b3278f2 東北新幹線=jp:ksj-e49bd03004 東北線=jp:ksj-aeab350c0a
東海道線=jp:ksj-b2804eb5d6 東金線=jp:ksj-05c6201aee 根岸線=jp:ksj-079d86d338 横浜線=jp:ksj-e70efd0950
横須賀線=jp:ksj-0b9eaa3d15 武蔵野線=jp:ksj-63e1d581b7 気仙沼線=jp:ksj-8f2a47f68c 水戸線=jp:ksj-945b7e3841
水郡線=jp:ksj-f81ed1c456 津軽線=jp:ksj-5977cedb49 烏山線=jp:ksj-2e568df41e 田沢湖線=jp:ksj-876ca88002
男鹿線=jp:ksj-1afea28019 白新線=jp:ksj-b3932f381d 相模線=jp:ksj-30ee8d1b12 石巻線=jp:ksj-3d8c77d12b
磐越東線=jp:ksj-a06a4aeb1b 磐越西線=jp:ksj-9a8d6e011d 篠ノ井線=jp:ksj-4ef179195a 米坂線=jp:ksj-1da88532eb
総武線=jp:ksj-b0a42f0271 羽越線=jp:ksj-1d14468574 花輪線=jp:ksj-7ad691b2b9 赤羽線=jp:ksj-c62daeda21
越後線=jp:ksj-e67277bf04 釜石線=jp:ksj-59af5144bd 陸羽東線=jp:ksj-cdaa168197 陸羽西線=jp:ksj-da950da948
青梅線=jp:ksj-8c2aafc0b9 飯山線=jp:ksj-e985659816 高崎線=jp:ksj-4a601e9fba 鶴見線=jp:ksj-1e1ca561f2
鹿島線=jp:ksj-d6f0a95fa8 jr-east-yamanote=kanto:jr-east-yamanote jr-east-chuo=kanto:jr-east-chuo
jr-east-tokaido=kanto:jr-east-tokaido jr-east-tokaido-hinkaku=kanto:jr-east-tokaido-hinkaku
jr-east-tohoku=kanto:jr-east-tohoku jr-east-tohoku-oku=kanto:jr-east-tohoku-oku
jr-east-tohoku-saikyo=kanto:jr-east-tohoku-saikyo jr-east-akabane=kanto:jr-east-akabane
jr-east-sobu=kanto:jr-east-sobu jr-east-hachiko=kanto:jr-east-hachiko
jr-east-joban=kanto:jr-east-joban jr-east-tohoku-shinkansen=kanto:jr-east-tohoku-shinkansen
`,
  jrCentral: `
中央線=jp:ksj-a04bcb2480 参宮線=jp:ksj-80c95766d5 名松線=jp:ksj-0620dc454d 太多線=jp:ksj-93cc1c43ae
御殿場線=jp:ksj-562b8e7727 東海道新幹線=jp:ksj-dbc890ec6e 東海道線=jp:ksj-837903ea23 武豊線=jp:ksj-29a6a4b232
紀勢線=jp:ksj-8b1b99a751 身延線=jp:ksj-a74c4f2e1f 関西線=jp:ksj-f27eb3eecc 飯田線=jp:ksj-50c847d633
高山線=jp:ksj-d09a0cd766 jr-central-tokaido-shinkansen=kansai:jr-central-tokaido-shinkansen
jr-central-tokaido-shinkansen=kanto:jr-central-tokaido-shinkansen
jr-central-tokaido=kanto:jr-central-tokaido
`,
  jrWest: `
JR東西線=jp:ksj-43eefd64d3 おおさか東線=jp:ksj-fb1df1cd11 七尾線=jp:ksj-e1c3a345fb 伯備線=jp:ksj-ed56770bbd
加古川線=jp:ksj-db7d526182 北陸新幹線=jp:ksj-4a0fe538e5 北陸線=jp:ksj-8188f9d233 博多南線=jp:ksj-29da5e3286
可部線=jp:ksj-36f8be16be 吉備線=jp:ksj-1d09c143bb 呉線=jp:ksj-45d5355bb5 和歌山線=jp:ksj-8624151ff8
因美線=jp:ksj-8bac20d89b 城端線=jp:ksj-897278166a 境線=jp:ksj-f66ec2bf55 大糸線=jp:ksj-6b86a5b71b
大阪環状線=jp:ksj-efc3f252c8 奈良線=jp:ksj-46baa1078a 姫新線=jp:ksj-fb4df66280 宇部線=jp:ksj-6fc31ce7a0
宇野線=jp:ksj-cca67b6485 小浜線=jp:ksj-fff698c339 小野田線=jp:ksj-58623d1754 山口線=jp:ksj-007fd4242f
山陰線=jp:ksj-a6337bfed1 山陽新幹線=jp:ksj-44bb97171d 山陽線=jp:ksj-0ac45b37b9 岩徳線=jp:ksj-eb1eef97da
播但線=jp:ksj-70075cca59 木次線=jp:ksj-6dbd564008 本四備讃線=jp:ksj-3145d026c1 東海道線=jp:ksj-541b899dc6
桜井線=jp:ksj-bdf0968a55 桜島線=jp:ksj-d2182d5bf5 氷見線=jp:ksj-6812d9a0ba 津山線=jp:ksj-a701a11ea2
湖西線=jp:ksj-f575b54cea 片町線=jp:ksj-9c68cd0a0a 福塩線=jp:ksj-71f4dcf0d3 福知山線=jp:ksj-2e6a8e2d72
紀勢線=jp:ksj-a128592f53 美祢線=jp:ksj-8913e0e70b 舞鶴線=jp:ksj-4f6f44ec4c 芸備線=jp:ksj-09c6a11fd7
草津線=jp:ksj-721ecd0e78 赤穂線=jp:ksj-e56e6d2892 越美北線=jp:ksj-5f786ec36a 関西空港線=jp:ksj-08888bc7a8
関西線=jp:ksj-7b32dba357 阪和線=jp:ksj-291bbab5c6 高山線=jp:ksj-514dc1cd1f
jr-west-bantan=kansai:jr-west-bantan jr-west-biwako=kansai:jr-west-biwako
jr-west-east=kansai:jr-west-east jr-west-hanwa=kansai:jr-west-hanwa
jr-west-kansai-airport=kansai:jr-west-kansai-airport jr-west-katamachi=kansai:jr-west-katamachi
jr-west-kobe=kansai:jr-west-kobe jr-west-kosei=kansai:jr-west-kosei
jr-west-kyoto=kansai:jr-west-kyoto jr-west-loop=kansai:jr-west-loop
jr-west-nara=kansai:jr-west-nara jr-west-sagano=kansai:jr-west-sagano
jr-west-sakurai=kansai:jr-west-sakurai jr-west-sanyo-shinkansen=kansai:jr-west-sanyo-shinkansen
jr-west-takarazuka=kansai:jr-west-takarazuka jr-west-tozai=kansai:jr-west-tozai
jr-west-wakayama=kansai:jr-west-wakayama jr-west-yamatoji=kansai:jr-west-yamatoji
jr-west-yumesaki=kansai:jr-west-yumesaki
`,
  jrShikoku: `
予土線=jp:ksj-108658913a 予讃線=jp:ksj-cbfb365fc0 内子線=jp:ksj-55c86c0759 土讃線=jp:ksj-b37f2eb18d
徳島線=jp:ksj-403e5be212 本四備讃線=jp:ksj-c0bbc02e96 牟岐線=jp:ksj-0877770ed8 高徳線=jp:ksj-af44f088c4
鳴門線=jp:ksj-b18d4a61a1
`,
  jrKyushu: `
三角線=jp:ksj-9a9d97cb31 久大線=jp:ksj-b89268c4ed 九州新幹線=jp:ksj-e551bdb3d8 佐世保線=jp:ksj-feaf8b7868
吉都線=jp:ksj-67c1746d80 唐津線=jp:ksj-fb2aaad36b 大村線=jp:ksj-eafe30c849 宮崎空港線=jp:ksj-079b5eea0d
山陽線=jp:ksj-7d3715d604 後藤寺線=jp:ksj-14d771aef7 指宿枕崎線=jp:ksj-81d31a13b6 日南線=jp:ksj-2434c9b7b3
日田彦山線=jp:ksj-4813cd45ac 日豊線=jp:ksj-5a80ecfcb6 筑肥線=jp:ksj-3d5c30c25c 筑豊線=jp:ksj-5b1eac93ac
篠栗線=jp:ksj-a22d49894a 肥薩線=jp:ksj-05295d1ec4 西九州新幹線=jp:ksj-14657e1a8c 豊肥線=jp:ksj-b1d7b5f312
長崎線=jp:ksj-22b4a59755 香椎線=jp:ksj-611aef82fc 鹿児島線=jp:ksj-8c212861a5
`,
  tokyoMetro: `
半蔵門線=jp:ksj-f395e7bf29 副都心線=jp:ksj-0df7d7d834 日比谷線=jp:ksj-dc8d84f0db 銀座線=jp:ksj-3fe8811cd1
丸ノ内線=jp:ksj-af43e04bca 丸ノ内線分岐線=jp:ksj-b0a8abb86e 東西線=jp:ksj-9b25b097af 南北線=jp:ksj-a5eaae7568
有楽町線=jp:ksj-d3e700bbaa 千代田線=jp:ksj-4ee4619078 tokyo-metro-ginza=kanto:tokyo-metro-ginza
tokyo-metro-hanzomon=kanto:tokyo-metro-hanzomon
tokyo-metro-marunouchi=kanto:tokyo-metro-marunouchi tokyo-metro-chiyoda=kanto:tokyo-metro-chiyoda
tokyo-metro-hibiya=kanto:tokyo-metro-hibiya tokyo-metro-tozai=kanto:tokyo-metro-tozai
tokyo-metro-yurakucho=kanto:tokyo-metro-yurakucho
tokyo-metro-fukutoshin=kanto:tokyo-metro-fukutoshin tokyo-metro-namboku=kanto:tokyo-metro-namboku
`,
  toei: `
新宿線=jp:ksj-bab3a8c081 大江戸線=jp:ksj-9a4ee91be2 浅草線=jp:ksj-472b710bed 三田線=jp:ksj-776394564e
日暮里・舎人ライナー=jp:ksj-617f2f8020 荒川線=jp:ksj-e969ee18ba toei-asakusa=kanto:toei-asakusa
toei-mita=kanto:toei-mita toei-shinjuku=kanto:toei-shinjuku toei-oedo=kanto:toei-oedo
`,
  osakaMetro: `
御堂筋線=jp:ksj-89a94d00b9 谷町線=jp:ksj-8f1ea9f7d8 四つ橋線=jp:ksj-d7b29d00f1 中央線=jp:ksj-7b9430d9b8
千日前線=jp:ksj-ea1b8a8bfa 堺筋線=jp:ksj-c176ac3089 長堀鶴見緑地線=jp:ksj-5962116134 今里筋線=jp:ksj-fb9e3c5568
南港ポートタウン線=jp:ksj-7be922e7de osaka-metro-chuo=kansai:osaka-metro-chuo
osaka-metro-imazatosuji=kansai:osaka-metro-imazatosuji
osaka-metro-midosuji=kansai:osaka-metro-midosuji
osaka-metro-nagahori-tsurumiryokuchi=kansai:osaka-metro-nagahori-tsurumiryokuchi
osaka-metro-nanko-port-town=kansai:osaka-metro-nanko-port-town
osaka-metro-sakaisuji=kansai:osaka-metro-sakaisuji
osaka-metro-sennichimae=kansai:osaka-metro-sennichimae
osaka-metro-tanimachi=kansai:osaka-metro-tanimachi
osaka-metro-yotsubashi=kansai:osaka-metro-yotsubashi
`,
  hankyu: `
京都線=jp:ksj-d459770dbe 今津線=jp:ksj-df8cb6771a 伊丹線=jp:ksj-deb9d9ca28 千里線=jp:ksj-224b148b66
宝塚線=jp:ksj-187e8ed73f 嵐山線=jp:ksj-a0aee68039 甲陽線=jp:ksj-6c509ec4b1 神戸線=jp:ksj-10df30f9aa
神戸高速線=jp:ksj-f7da67eded 箕面線=jp:ksj-e776e34dc2 hankyu-arashiyama=kansai:hankyu-arashiyama
hankyu-imazu=kansai:hankyu-imazu hankyu-itami=kansai:hankyu-itami hankyu-kobe=kansai:hankyu-kobe
hankyu-kobe-kosoku=kansai:hankyu-kobe-kosoku hankyu-koyo=kansai:hankyu-koyo
hankyu-kyoto=kansai:hankyu-kyoto hankyu-mino=kansai:hankyu-mino hankyu-senri=kansai:hankyu-senri
hankyu-takarazuka=kansai:hankyu-takarazuka
`,
  hanshin: `
本線=jp:ksj-277b9f9a8e 武庫川線=jp:ksj-c0b88fa611 神戸高速線=jp:ksj-ab98da6d01 阪神なんば線=jp:ksj-fb68c13181
hanshin-kobe-kosoku=kansai:hanshin-kobe-kosoku hanshin-main=kansai:hanshin-main
hanshin-mukogawa=kansai:hanshin-mukogawa hanshin-namba=kansai:hanshin-namba
`,
  keihan: `
中之島線=jp:ksj-239cde5567 交野線=jp:ksj-cdf57fe889 京津線=jp:ksj-6322422e8b 京阪本線=jp:ksj-e76ab59899
宇治線=jp:ksj-f101d9f21a 石山坂本線=jp:ksj-81bdf57cf1 鋼索線=jp:ksj-39e4663ca5 鴨東線=jp:ksj-6ebdb8dcb1
keihan-ishiyama-sakamoto=kansai:keihan-ishiyama-sakamoto keihan-katano=kansai:keihan-katano
keihan-keishin=kansai:keihan-keishin keihan-main=kansai:keihan-main
keihan-nakanoshima=kansai:keihan-nakanoshima keihan-oto=kansai:keihan-oto
keihan-uji=kansai:keihan-uji
`,
  kintetsu: `
けいはんな線=jp:ksj-a8d5106eb8 京都線=jp:ksj-6249392c38 信貴線=jp:ksj-caaa2e71b3 南大阪線=jp:ksj-facbdcf930
吉野線=jp:ksj-30a46a2152 名古屋線=jp:ksj-4ae9653777 大阪線=jp:ksj-4268ca29cf 天理線=jp:ksj-e4cbc56c8f
奈良線=jp:ksj-94391682ae 山田線=jp:ksj-92babeb7fb 御所線=jp:ksj-57a8649457 志摩線=jp:ksj-f92a58937b
橿原線=jp:ksj-084f42a6a9 湯の山線=jp:ksj-2757e49a0f 生駒線=jp:ksj-f8fd777121 生駒鋼索線=jp:ksj-e618feaf7e
田原本線=jp:ksj-b6ef9b0f6c 西信貴鋼索線=jp:ksj-13a7915992 道明寺線=jp:ksj-02181b7476 鈴鹿線=jp:ksj-3d404de4ac
長野線=jp:ksj-052dd324c2 難波線=jp:ksj-1ed3d22269 鳥羽線=jp:ksj-8a5a45187e
kintetsu-ikoma=kansai:kintetsu-ikoma kintetsu-kashihara=kansai:kintetsu-kashihara
kintetsu-keihanna=kansai:kintetsu-keihanna kintetsu-kyoto=kansai:kintetsu-kyoto
kintetsu-minamiosaka=kansai:kintetsu-minamiosaka kintetsu-namba=kansai:kintetsu-namba
kintetsu-nara=kansai:kintetsu-nara kintetsu-osaka=kansai:kintetsu-osaka
kintetsu-shigi=kansai:kintetsu-shigi kintetsu-tenri=kansai:kintetsu-tenri
`,
  nankai: `
加太線=jp:ksj-7967d18eb9 南海本線=jp:ksj-fbd393afc0 和歌山港線=jp:ksj-d5351c0012 多奈川線=jp:ksj-79477c66a4
泉北線=jp:ksj-7218c085ac 空港線=jp:ksj-ab14f6ce36 鋼索線=jp:ksj-e3a21d12ce 高師浜線=jp:ksj-36f91770e7
高野線=jp:ksj-c22da2867a
`,
  kansaiOthers: `
南北線=jp:ksj-2afcddc523 叡山本線=jp:ksj-afbe15990c 鞍馬線=jp:ksj-141ca25819
国際文化公園都市モノレール線=jp:ksj-3daa84ed6c 大阪モノレール線=jp:ksj-ff8fc3a471 本線=jp:ksj-59455dd8e4
網干線=jp:ksj-13d55c01d5 水間線=jp:ksj-50df32a1ce 北神線=jp:ksj-4dda2df574 山手線=jp:ksj-9b7979b8db
海岸線=jp:ksj-6a3e0a4224 西神延伸線=jp:ksj-1abe499f03 西神線=jp:ksj-528f732f1a ポートアイランド線=jp:ksj-382a76fa53
六甲アイランド線=jp:ksj-074c2d89fe 三田線=jp:ksj-0401eb8106 公園都市線=jp:ksj-4b2651ff35 有馬線=jp:ksj-884e31d339
神戸高速線=jp:ksj-7b736eafdc 粟生線=jp:ksj-bdddbb62b5 妙見線=jp:ksj-7525c44870 日生線=jp:ksj-25aaf194b4
上町線=jp:ksj-0b629187d8 阪堺線=jp:ksj-cb7cb24eac
`,
  tango: `
宮津線=jp:ksj-f05f0ec3a7 宮福線=jp:ksj-9ff828a18d
`,
  chizu: `
智頭線=jp:ksj-5455fa520e
`,
  wakayamaElectric: `
貴志川線=jp:ksj-5032d6f801
`,
  tokyoMonorail: `
東京モノレール羽田空港線=jp:ksj-6785370184
`,
  aoimori: `
青い森鉄道線=jp:ksj-63cf1f9691
`,
  irIshikawa: `
IRいしかわ鉄道線=jp:ksj-13dd457268
`,
  ainokaze: `
あいの風とやま鉄道線=jp:ksj-769a52332f
`,
  hapiline: `
ハピラインふくい線=jp:ksj-2d066e5f0e
`,
  isaribi: `
道南いさりび鉄道線=jp:ksj-460fac7458
`,
  noto: `
七尾線=jp:ksj-d797a47601
`,
  kyotoSubway: `
東西線=jp:ksj-a306283f6a 烏丸線=jp:ksj-ec7513de7c kyoto-subway-karasuma=kansai:kyoto-subway-karasuma
kyoto-subway-tozai=kansai:kyoto-subway-tozai
`,
  keifuku: `
北野線=jp:ksj-52d6a67722 嵐山本線=jp:ksj-5a6d9a95be 鋼索線=jp:ksj-c47f7d6246
`,
  otherRegional: `
odakyu-odawara=kanto:odakyu-odawara keio-keio=kanto:keio-keio
keio-inokashira=kanto:keio-inokashira seibu-shinjuku=kanto:seibu-shinjuku
seibu-ikebukuro=kanto:seibu-ikebukuro tokyu-toyoko=kanto:tokyu-toyoko
tokyu-denentoshi=kanto:tokyu-denentoshi keikyu-main=kanto:keikyu-main
keikyu-airport=kanto:keikyu-airport tobu-skytree=kanto:tobu-skytree tobu-tojo=kanto:tobu-tojo
keisei-main=kanto:keisei-main keisei-oshiage=kanto:keisei-oshiage
`,
} as const;
