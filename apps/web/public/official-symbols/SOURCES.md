# 线路记号素材 · 出处汇总

P3.5-W4-S2 第二段。依据：Morii 2026-12-12 对 D1 的裁定（直接使用官方线路记号与站号图标）与 2026-12-13 的补充（官方文件缺位时，用 Wikimedia Commons 上忠实重画官方样式的线路记号），以及 P3.5-W3-S1 清单 `docs/mvp-revision-data/round-2/official-assets-manifest.json`。

优先级：**官方文件 > Commons 忠实重画 > SENKIRO 现有样式回退**。来源表在 `apps/web/src/features/atlas/official-symbols.ts`，按“官方 / Commons / 回退”三类登记。

规则：
- 文件原样入库、不改动；每个文件旁的 `<文件名>.source.json` 记录来源地址、作者、许可、下载时间、字节数与 SHA-256（Commons 文件另与 Commons 记录的 SHA-1 逐一核对一致）。
- Commons 只收公有领域、CC0、CC BY、CC BY-SA 的 SVG；CC BY / CC BY-SA 的作者与许可同时显示在 Atlas 面板的出处区。
- 每个文件都打开核看过：没有脚本，没有外部引用；外观与官方现场标识一致。
- 不从路线图 PDF 裁切，不自绘。

## 官方
| 文件 | 运营方 | 官方线路名 | SENKIRO 线路 | 官方地址 | 字节 | SHA-256 |
|---|---|---|---|---|---|---|
| `kintetsu/icon_line_a.svg` | 近鉄 | 難波線・奈良線 | `kintetsu-namba`、`kintetsu-nara` | https://www.kintetsu.co.jp/common/rn/image/icon/icon_line_a.svg | 886 | `1c8b0c9e1654a14dde271470019090cf634477eb361a50be3f87101f89e15057` |
| `kintetsu/icon_line_b.svg` | 近鉄 | 京都線・橿原線 | `kintetsu-kyoto`、`kintetsu-kashihara` | https://www.kintetsu.co.jp/common/rn/image/icon/icon_line_b.svg | 1692 | `6e6d692f9f1d2804d0f4fe1576ff544112c30507475830bb5a20d96be81e13b0` |
| `kintetsu/icon_line_c.svg` | 近鉄 | けいはんな線 | `kintetsu-keihanna` | https://www.kintetsu.co.jp/common/rn/image/icon/icon_line_c.svg | 2174 | `3fbf1b3a7b61e18d289bb3fffb630d9573f6eb831e5d27a307c35d76d8c1c2c7` |
| `kintetsu/icon_line_d.svg` | 近鉄 | 大阪線 | `kintetsu-osaka` | https://www.kintetsu.co.jp/common/rn/image/icon/icon_line_d.svg | 1490 | `73554d179cb585efea90838447f9e922729a40dce952bf2016f79081f2e4d03b` |
| `kintetsu/icon_line_f.svg` | 近鉄 | 南大阪線・吉野線 | `kintetsu-minamiosaka` | https://www.kintetsu.co.jp/common/rn/image/icon/icon_line_f.svg | 801 | `2f3b7a1cc3f09864d05049e5802dc73a836e9abf4de024803b477d24dd85787d` |
| `kintetsu/icon_line_g.svg` | 近鉄 | 生駒線 | `kintetsu-ikoma` | https://www.kintetsu.co.jp/common/rn/image/icon/icon_line_g.svg | 2116 | `db9e3f44523a574295964433d7df5dc9782cf9af17b3b1c93c677954db069057` |
| `kintetsu/icon_line_h.svg` | 近鉄 | 天理線 | `kintetsu-tenri` | https://www.kintetsu.co.jp/common/rn/image/icon/icon_line_h.svg | 820 | `3373cf41654d6c26a0d2e5120ce097254bb71d0e06e9965e16a3fe6638e30219` |
| `kintetsu/icon_line_j.svg` | 近鉄 | 信貴線 | `kintetsu-shigi` | https://www.kintetsu.co.jp/common/rn/image/icon/icon_line_j.svg | 1430 | `b3f00d39ac7e5da9a83004906ed80509141b16f6a1dd1db500d7c5122daac589` |

- 发现位置：近铁驿站一览 https://www.kintetsu.co.jp/station/index.html?route=a （页面里各线路区段标题旁的图标；字母与线路名的对应取自该页区段标题）。
- 下载时间：2026-12-13T02:56Z；服务器 Last-Modified：2026-07-22 08:46:30 GMT。共 8 个文件、11,409 字节。
- 内容核查：均为 Adobe Illustrator 导出的 20×20 圆角方块字母图标，没有脚本，也没有外部引用。

## Commons 重画

共 67 个文件、134,899 字节，覆盖 80 条线路；下载与核对时间 2026-12-13。文件名改为 ASCII（原 Commons 标题见下表和各自的 `.source.json`），内容不变。部分文件在 Commons 上标注 “trademarked”：许可只覆盖著作权，商标权仍归各运营方，本项目只在线路标识用途内使用。

| 文件 | 运营方 | SENKIRO 线路 | Commons 文件页 | 作者 | 许可 | 字节 | SHA-256 |
|---|---|---|---|---|---|---|---|
| `commons/hankyu/number-prefix-hankyu-kobe-line.svg` | 阪急 | `hankyu-kobe` | [Number prefix Hankyu Kōbe line.svg](https://commons.wikimedia.org/wiki/File:Number_prefix_Hankyu_K%C5%8Dbe_line.svg) | Nkdt77-7 | CC0 | 755 | `7d262de08b4c24601182c9b95123b659bd84124c2f6cd73cc38f9fafc1e643d5` |
| `commons/hankyu/number-prefix-hankyu-kyoto-line.svg` | 阪急 | `hankyu-kyoto` | [Number prefix Hankyu Kyōto line.svg](https://commons.wikimedia.org/wiki/File:Number_prefix_Hankyu_Ky%C5%8Dto_line.svg) | Nkdt77-7 | CC0 | 755 | `97be5eee606e7add3a0462cf7b52abd2672d029d44525989dce18f722b8ba273` |
| `commons/hankyu/number-prefix-hankyu-takarazuka-line.svg` | 阪急 | `hankyu-takarazuka` | [Number prefix Hankyu Takarazuka line.svg](https://commons.wikimedia.org/wiki/File:Number_prefix_Hankyu_Takarazuka_line.svg) | Nkdt77-7 | CC0 | 755 | `ea3c2a34bc2c57ba63a27eb4d3ee93ef46ae04096c3fe641c90f93e2b4f3ec97` |
| `commons/hanshin/number-prefix-hanshin-line.svg` | 阪神 | `hanshin-kobe-kosoku`、`hanshin-main`、`hanshin-mukogawa`、`hanshin-namba` | [Number prefix Hanshin line.svg](https://commons.wikimedia.org/wiki/File:Number_prefix_Hanshin_line.svg) | Nkdt77-7 | CC0 | 2611 | `d1db431d3e419905d4be497eb28e8ddf69e15ddda377fb54cc67001a9111a41a` |
| `commons/jr-central/jr-central-tokaido-line.svg` | JR東海 | `jr-central-tokaido` | [JR Central Tokaido Line.svg](https://commons.wikimedia.org/wiki/File:JR_Central_Tokaido_Line.svg) | 東海旅客鉄道 | Public domain | 1059 | `78370a3a7293bfc84aa673e1c127fe3ea5eabfe73fee048234611fa1ad134075` |
| `commons/jr-east/jr-ja-line-symbol.svg` | JR東日本 | `jr-east-akabane`、`jr-east-tohoku-saikyo` | [JR JA line symbol.svg](https://commons.wikimedia.org/wiki/File:JR_JA_line_symbol.svg) | East Japan Railway Company | Public domain | 901 | `318786f68df054ef29d76919887354675294dd6116207d04d94a8e8a9e7255eb` |
| `commons/jr-east/jr-jb-line-symbol.svg` | JR東日本 | `jr-east-sobu` | [JR JB line symbol.svg](https://commons.wikimedia.org/wiki/File:JR_JB_line_symbol.svg) | East Japan Railway Company | Public domain | 1604 | `05e78f92f96cca1a040fa2b30e0dbb85aebc65c43fc73ff9738103177befad1e` |
| `commons/jr-east/jr-jc-line-symbol.svg` | JR東日本 | `jr-east-chuo` | [JR JC line symbol.svg](https://commons.wikimedia.org/wiki/File:JR_JC_line_symbol.svg) | East Japan Railway Company | Public domain | 1569 | `628259eb9dbfb75a294a3cf4f5c0cd739ff47c632785b29645f0c74f262e0807` |
| `commons/jr-east/jr-jj-line-symbol.svg` | JR東日本 | `jr-east-joban` | [JR JJ line symbol.svg](https://commons.wikimedia.org/wiki/File:JR_JJ_line_symbol.svg) | East Japan Railway Company | Public domain | 878 | `4bb5c5571952b2b14901296d4a417ea30e6ec214fb178ff66a67e9042c5771c7` |
| `commons/jr-east/jr-jk-line-symbol.svg` | JR東日本 | `jr-east-tohoku` | [JR JK line symbol.svg](https://commons.wikimedia.org/wiki/File:JR_JK_line_symbol.svg) | East Japan Railway Company | Public domain | 857 | `9887b763e13b58b48ad98feaa803e41f6074d8b245290e76e686bf263fc47c4d` |
| `commons/jr-east/jr-jo-line-symbol.svg` | JR東日本 | `jr-east-tokaido-hinkaku` | [JR JO line symbol.svg](https://commons.wikimedia.org/wiki/File:JR_JO_line_symbol.svg) | East Japan Railway Company | Public domain | 1458 | `de23952e45c3410eda48b826579a3c69189398f4060ec9d68f56adb5e5e70b8a` |
| `commons/jr-east/jr-jt-line-symbol.svg` | JR東日本 | `jr-east-tokaido` | [JR JT line symbol.svg](https://commons.wikimedia.org/wiki/File:JR_JT_line_symbol.svg) | East Japan Railway Company | Public domain | 804 | `5bccef9143aa96b4eeacbb6814bd4d2f52e2a61ff603c6d3805eb94b7d8cc716` |
| `commons/jr-east/jr-ju-line-symbol.svg` | JR東日本 | `jr-east-tohoku-oku` | [JR JU line symbol.svg](https://commons.wikimedia.org/wiki/File:JR_JU_line_symbol.svg) | East Japan Railway Company | Public domain | 1188 | `08a9a95d306ec088770b855595b5fe1212adbad9a4b16e0745adc80433ed4f65` |
| `commons/jr-east/jr-jy-line-symbol.svg` | JR東日本 | `jr-east-yamanote` | [JR JY line symbol.svg](https://commons.wikimedia.org/wiki/File:JR_JY_line_symbol.svg) | East Japan Railway Company | Public domain | 863 | `7749c936d7d52f50031491c36374c46a2b2fbf9afe340f057ef870c9595979a4` |
| `commons/jr-west/jrw-kinki-a.svg` | JR西日本 | `jr-west-biwako`、`jr-west-kobe`、`jr-west-kyoto` | [JRW kinki-A.svg](https://commons.wikimedia.org/wiki/File:JRW_kinki-A.svg) | SEASONposter | Public domain | 465 | `59a0bacc8d2dcd36b7c23d631df31483b0775736a8612eb039813524863efbb2` |
| `commons/jr-west/jrw-kinki-b.svg` | JR西日本 | `jr-west-kosei` | [JRW kinki-B.svg](https://commons.wikimedia.org/wiki/File:JRW_kinki-B.svg) | SEASONposter | Public domain | 608 | `672e64dec66d67228e8f8c300a6793c30b343f63a9ea7207e3343ab64dfb975e` |
| `commons/jr-west/jrw-kinki-d.svg` | JR西日本 | `jr-west-nara` | [JRW kinki-D.svg](https://commons.wikimedia.org/wiki/File:JRW_kinki-D.svg) | SEASONposter | Public domain | 463 | `b52b031bf7726a2fa64fed297230fa2d91d0e618884f8465fb982f5b63a6761d` |
| `commons/jr-west/jrw-kinki-e.svg` | JR西日本 | `jr-west-sagano` | [JRW kinki-E.svg](https://commons.wikimedia.org/wiki/File:JRW_kinki-E.svg) | SEASONposter | Public domain | 473 | `d83dfdab9bcacec92007d440e234280c6862328af6cc466d59361743ebdc1c42` |
| `commons/jr-west/jrw-kinki-f.svg` | JR西日本 | `jr-west-east` | [JRW kinki-F.svg](https://commons.wikimedia.org/wiki/File:JRW_kinki-F.svg) | SEASONposter | Public domain | 445 | `6e074f8b76da00332509f17ef011cb15c1e269eb52f2f083cdc1c5ac5eb80997` |
| `commons/jr-west/jrw-kinki-g.svg` | JR西日本 | `jr-west-takarazuka` | [JRW kinki-G.svg](https://commons.wikimedia.org/wiki/File:JRW_kinki-G.svg) | SEASONposter | Public domain | 595 | `6f80dc99ec4389eea9fec18eb2a3b1eed1243cbd312ff90fd9d1bb78dd489faf` |
| `commons/jr-west/jrw-kinki-h.svg` | JR西日本 | `jr-west-katamachi`、`jr-west-tozai` | [JRW kinki-H.svg](https://commons.wikimedia.org/wiki/File:JRW_kinki-H.svg) | SEASONposter | Public domain | 473 | `5b0e06a654b04f5825d6dddd9ef5156d800c04b4b93ee6bcd7f4eea91a632eb6` |
| `commons/jr-west/jrw-kinki-j.svg` | JR西日本 | `jr-west-bantan` | [JRW kinki-J.svg](https://commons.wikimedia.org/wiki/File:JRW_kinki-J.svg) | SEASONposter | Public domain | 435 | `6afd0dfcbab60649f184d3ea81548b51638c2e803c57e7c2f910507446a0bdd8` |
| `commons/jr-west/jrw-kinki-o.svg` | JR西日本 | `jr-west-loop` | [JRW kinki-O.svg](https://commons.wikimedia.org/wiki/File:JRW_kinki-O.svg) | SEASONposter | Public domain | 578 | `2955f5aed884039634130d0c4e6c1605a3c8239622dcc844c25fafe259cf996d` |
| `commons/jr-west/jrw-kinki-p.svg` | JR西日本 | `jr-west-yumesaki` | [JRW kinki-P.svg](https://commons.wikimedia.org/wiki/File:JRW_kinki-P.svg) | SEASONposter | Public domain | 473 | `a2bbe26956bd65be3841e6c9ed0bf21ea0ff936784f6369b2978215745808ac1` |
| `commons/jr-west/jrw-kinki-q.svg` | JR西日本 | `jr-west-yamatoji` | [JRW kinki-Q.svg](https://commons.wikimedia.org/wiki/File:JRW_kinki-Q.svg) | SEASONposter | Public domain | 910 | `2342dc2acfad030ad1743540bf0b4f7e343dd403ad62ccebdc36e64568995b97` |
| `commons/jr-west/jrw-kinki-r.svg` | JR西日本 | `jr-west-hanwa` | [JRW kinki-R.svg](https://commons.wikimedia.org/wiki/File:JRW_kinki-R.svg) | SEASONposter | Public domain | 900 | `b56a31208cd02554ff3ffc4eec1a81c91806fa6b2753c02b51fdae0b9626defe` |
| `commons/jr-west/jrw-kinki-s.svg` | JR西日本 | `jr-west-kansai-airport` | [JRW kinki-S.svg](https://commons.wikimedia.org/wiki/File:JRW_kinki-S.svg) | SEASONposter | Public domain | 698 | `1f1c3033de98a908f3e38ec1a0f4f1e3904c81a652e3c5488a9c469f41cdb9c9` |
| `commons/jr-west/jrw-kinki-t.svg` | JR西日本 | `jr-west-wakayama` | [JRW kinki-T.svg](https://commons.wikimedia.org/wiki/File:JRW_kinki-T.svg) | SEASONposter | Public domain | 420 | `198de39fd67d292c23326d06e203cd9eadcda38fc8f1ea2bb91445e97129986c` |
| `commons/jr-west/jrw-kinki-u.svg` | JR西日本 | `jr-west-sakurai` | [JRW kinki-U.svg](https://commons.wikimedia.org/wiki/File:JRW_kinki-U.svg) | SEASONposter | Public domain | 458 | `714fcfae3740d9bd4570cd11a0705ea9e763c9517bed6f67428c4e5a3bd1f56e` |
| `commons/keihan/keihan-ishiyama-sakamoto-line-symbol.svg` | 京阪 | `keihan-ishiyama-sakamoto` | [Keihan Ishiyama-Sakamoto line symbol.svg](https://commons.wikimedia.org/wiki/File:Keihan_Ishiyama-Sakamoto_line_symbol.svg) | 京阪電気鉄道 | Public domain | 45924 | `3f929d621a5c22e4953609a4a9139723fe8a218447daec4b2a280f8befbc825c` |
| `commons/keihan/keihan-keishin-line-symbol.svg` | 京阪 | `keihan-keishin` | [Keihan Keishin line symbol.svg](https://commons.wikimedia.org/wiki/File:Keihan_Keishin_line_symbol.svg) | 京阪電気鉄道 | Public domain | 34217 | `5a05bc84382d2833a2123e3c2058193998f795beb4ba5d36bdf720cf97c9b75f` |
| `commons/keihan/number-prefix-keihan-lines.svg` | 京阪 | `keihan-katano`、`keihan-main`、`keihan-nakanoshima`、`keihan-oto`、`keihan-uji` | [Number prefix Keihan lines.svg](https://commons.wikimedia.org/wiki/File:Number_prefix_Keihan_lines.svg) | Nkdt77-7 (original), ReneeWrites (vectorised) | CC BY 4.0 | 337 | `c8160e8cfe62df4e0b3173b2f952cb42cf08ba7e36ed194d2c70f703acad7723` |
| `commons/keikyu/number-prefix-keikyu.svg` | 京急 | `keikyu-airport`、`keikyu-main` | [Number prefix Keikyū.svg](https://commons.wikimedia.org/wiki/File:Number_prefix_Keiky%C5%AB.svg) | Keikyu Corporation | Public domain | 1099 | `c774b8749d614dee24b4d29ac3eded8067efb647abb5a13c05886f015a22f13d` |
| `commons/keio/number-prefix-keio-inokashira-line.svg` | 京王 | `keio-inokashira` | [Number prefix Keio-Inokashira-line.svg](https://commons.wikimedia.org/wiki/File:Number_prefix_Keio-Inokashira-line.svg) | Syohei Arai | Public domain | 422 | `5bfda051483f404144e972216e0f9453f6ae6597bdc3eac3a2cb742333974797` |
| `commons/keio/number-prefix-keio-line.svg` | 京王 | `keio-keio` | [Number prefix Keio-line.svg](https://commons.wikimedia.org/wiki/File:Number_prefix_Keio-line.svg) | Syohei Arai | Public domain | 742 | `408bd07afc6fc250ce9d5ad0d1b8ea6358492d6d950ba819aa2757edfb25857b` |
| `commons/keisei/number-prefix-keisei.svg` | 京成 | `keisei-main`、`keisei-oshiage` | [Number prefix Keisei.svg](https://commons.wikimedia.org/wiki/File:Number_prefix_Keisei.svg) | Keisei Electric Railway Co.,Ltd. | Public domain | 1951 | `6daa53480c5913d5befdad41ee9cda0caaa94f606016298870353bf0b04f219a` |
| `commons/kyoto-subway/subway-kyotokarasuma.svg` | 京都市営地下鉄 | `kyoto-subway-karasuma` | [Subway KyotoKarasuma.svg](https://commons.wikimedia.org/wiki/File:Subway_KyotoKarasuma.svg) | RailRider | Public domain | 801 | `80f257d52cae92668c0842fec9f0b52b6d86952df30b41a0170dd7e97fd96395` |
| `commons/kyoto-subway/subway-kyototozai.svg` | 京都市営地下鉄 | `kyoto-subway-tozai` | [Subway KyotoTozai.svg](https://commons.wikimedia.org/wiki/File:Subway_KyotoTozai.svg) | RailRider | CC0 | 209 | `12af619c52edf3f32367592cfed83db7fc27e8809daa762c9223444a5d30ff3c` |
| `commons/odakyu/odakyu-odawara.svg` | 小田急 | `odakyu-odawara` | [Odakyu odawara.svg](https://commons.wikimedia.org/wiki/File:Odakyu_odawara.svg) | Hide1228 | CC BY-SA 4.0 | 1732 | `7e26acbdc792d2e9ec03034b671120eb2e5b7be71f7221571af612ec4d812f9e` |
| `commons/osaka-metro/osaka-metro-chuo-line-symbol.svg` | Osaka Metro | `osaka-metro-chuo` | [Osaka Metro Chuo line symbol.svg](https://commons.wikimedia.org/wiki/File:Osaka_Metro_Chuo_line_symbol.svg) | TilmannR | Public domain | 281 | `e3e967f3ddd86f83c87a8a88c51510d395dcdb4d23c75404ad9b811cd7b41daa` |
| `commons/osaka-metro/osaka-metro-imazatosuji-line-symbol.svg` | Osaka Metro | `osaka-metro-imazatosuji` | [Osaka Metro Imazatosuji line symbol.svg](https://commons.wikimedia.org/wiki/File:Osaka_Metro_Imazatosuji_line_symbol.svg) | TilmannR | Public domain | 229 | `2c3ef95e3b845d5536542ee5a2baa7cd75fb2bf246dd6874106e79a29096b1ca` |
| `commons/osaka-metro/osaka-metro-midosuji-line-symbol.svg` | Osaka Metro | `osaka-metro-midosuji` | [Osaka Metro Midosuji line symbol.svg](https://commons.wikimedia.org/wiki/File:Osaka_Metro_Midosuji_line_symbol.svg) | TilmannR | Public domain | 268 | `002deaed25586519fd2aa007ba19c882936a499bcb38a63a9b48058da2f849ff` |
| `commons/osaka-metro/osaka-metro-nagahori-tsurumi-ryokuchi-line-symbol.svg` | Osaka Metro | `osaka-metro-nagahori-tsurumiryokuchi` | [Osaka Metro Nagahori Tsurumi-ryokuchi line symbol.svg](https://commons.wikimedia.org/wiki/File:Osaka_Metro_Nagahori_Tsurumi-ryokuchi_line_symbol.svg) | TilmannR | Public domain | 229 | `9e92cafe0a79a3728efdc58e92eb1acbb8d5b3530ac4d919fa1e13099ade9877` |
| `commons/osaka-metro/osaka-metro-nanko-port-town-line-symbol.svg` | Osaka Metro | `osaka-metro-nanko-port-town` | [Osaka Metro Nanko Port Town line symbol.svg](https://commons.wikimedia.org/wiki/File:Osaka_Metro_Nanko_Port_Town_line_symbol.svg) | TilmannR | Public domain | 292 | `4878449952fae874614539414b221cb8bb9d19743228cbd3177c3a793a348975` |
| `commons/osaka-metro/osaka-metro-sakaisuji-line-symbol.svg` | Osaka Metro | `osaka-metro-sakaisuji` | [Osaka Metro Sakaisuji line symbol.svg](https://commons.wikimedia.org/wiki/File:Osaka_Metro_Sakaisuji_line_symbol.svg) | TilmannR | Public domain | 249 | `d76527cfdff32ad41c2f917f8445aa6f5d1ed1e61fed2175a4e599700dc288b6` |
| `commons/osaka-metro/osaka-metro-sennichimae-line-symbol.svg` | Osaka Metro | `osaka-metro-sennichimae` | [Osaka Metro Sennichimae line symbol.svg](https://commons.wikimedia.org/wiki/File:Osaka_Metro_Sennichimae_line_symbol.svg) | TilmannR | Public domain | 315 | `b485167713aafa0a8c46ac3afc858f4d1e81c25bc5b40a3532134aa2b93674d0` |
| `commons/osaka-metro/osaka-metro-tanimachi-line-symbol.svg` | Osaka Metro | `osaka-metro-tanimachi` | [Osaka Metro Tanimachi line symbol.svg](https://commons.wikimedia.org/wiki/File:Osaka_Metro_Tanimachi_line_symbol.svg) | TilmannR | Public domain | 226 | `d7cc32bf3428d8f10897d7f040eba5b7610b4fc7477f0be0c5aa099036a27687` |
| `commons/osaka-metro/osaka-metro-yotsubashi-line-symbol.svg` | Osaka Metro | `osaka-metro-yotsubashi` | [Osaka Metro Yotsubashi line symbol.svg](https://commons.wikimedia.org/wiki/File:Osaka_Metro_Yotsubashi_line_symbol.svg) | TilmannR | Public domain | 240 | `82973fc048a69a75697352e5731830019694f8bb4888e702ce3b0de130e1ee03` |
| `commons/seibu/seibuikebukuro.svg` | 西武 | `seibu-ikebukuro` | [SeibuIkebukuro.svg](https://commons.wikimedia.org/wiki/File:SeibuIkebukuro.svg) | Hide1228, Syohei Arai | CC BY-SA 4.0 | 2926 | `53fe6f49fe707acee465e4cf92726752d3f2816690235a1a23db1233f473cd22` |
| `commons/seibu/seibushinjuku.svg` | 西武 | `seibu-shinjuku` | [SeibuShinjuku.svg](https://commons.wikimedia.org/wiki/File:SeibuShinjuku.svg) | Hide1228, Syohei Arai | CC BY-SA 4.0 | 4377 | `59fbac5fccce3fc851f78953aea53b0f6d109696ee56dc97e63632176ceb7b43` |
| `commons/tobu/tobu-skytree-line-ts-symbol.svg` | 東武 | `tobu-skytree` | [Tobu Skytree Line (TS) symbol.svg](https://commons.wikimedia.org/wiki/File:Tobu_Skytree_Line_(TS)_symbol.svg) | 東武鉄道 TOBU RAILWAY CO., LTD | Public domain | 816 | `82dc567cb84de24cb8c63b76e30812437797074e25d5fda420af8468962573e5` |
| `commons/tobu/tobu-tojo-line-tj-symbol.svg` | 東武 | `tobu-tojo` | [Tobu Tojo Line (TJ) symbol.svg](https://commons.wikimedia.org/wiki/File:Tobu_Tojo_Line_(TJ)_symbol.svg) | 東武鉄道 TOBU RAILWAY CO., LTD | Public domain | 663 | `b6d05c30ba994e58cc53230964e5aed45817e926cbba94674c6dd6cbbc01b7bd` |
| `commons/toei/toei-asakusa-line-symbol.svg` | 都営地下鉄 | `toei-asakusa` | [Toei Asakusa line symbol.svg](https://commons.wikimedia.org/wiki/File:Toei_Asakusa_line_symbol.svg) | TilmannR | Public domain | 270 | `7aeb36d6b7a44edb2154ff932405695ab81cf8f438b550d7b60efe112092544d` |
| `commons/toei/toei-mita-line-symbol.svg` | 都営地下鉄 | `toei-mita` | [Toei Mita line symbol.svg](https://commons.wikimedia.org/wiki/File:Toei_Mita_line_symbol.svg) | TilmannR | Public domain | 259 | `f05dcbcb5054caf7a15b5bf24029b8d60265346f87628ec032dc24bed4da16e0` |
| `commons/toei/toei-oedo-line-symbol.svg` | 都営地下鉄 | `toei-oedo` | [Toei Oedo line symbol.svg](https://commons.wikimedia.org/wiki/File:Toei_Oedo_line_symbol.svg) | TilmannR | Public domain | 260 | `01fa16b8159aee7c2218b96a2e2c241a0f4ccfe710b5d6485cd354b4395b3190` |
| `commons/toei/toei-shinjuku-line-symbol.svg` | 都営地下鉄 | `toei-shinjuku` | [Toei Shinjuku line symbol.svg](https://commons.wikimedia.org/wiki/File:Toei_Shinjuku_line_symbol.svg) | TilmannR | Public domain | 328 | `7ae634bdd1fcb4f5885f8f3dd0f121e74d6d35ea409095f793f23f15c71485fa` |
| `commons/tokyo-metro/logo-of-tokyo-metro-chiyoda-line.svg` | 東京メトロ | `tokyo-metro-chiyoda` | [Logo of Tokyo Metro Chiyoda Line.svg](https://commons.wikimedia.org/wiki/File:Logo_of_Tokyo_Metro_Chiyoda_Line.svg) | Tokyo Metro Co., Ltd. | Public domain | 1295 | `7e5968cc91a464bf2b3329d991d5745f1c1474b8024316706ca0ac05005769fb` |
| `commons/tokyo-metro/logo-of-tokyo-metro-fukutoshin-line.svg` | 東京メトロ | `tokyo-metro-fukutoshin` | [Logo of Tokyo Metro Fukutoshin Line.svg](https://commons.wikimedia.org/wiki/File:Logo_of_Tokyo_Metro_Fukutoshin_Line.svg) | Tokyo Metro Co., Ltd. | Public domain | 879 | `6e63eefdaae9a209a12267b6b2295e43621e55fccab62b1304f89fc976f4dc2d` |
| `commons/tokyo-metro/logo-of-tokyo-metro-ginza-line.svg` | 東京メトロ | `tokyo-metro-ginza` | [Logo of Tokyo Metro Ginza Line.svg](https://commons.wikimedia.org/wiki/File:Logo_of_Tokyo_Metro_Ginza_Line.svg) | Tokyo Metro Co., Ltd. | Public domain | 1320 | `9410f31ce752e61f33782f9f0a2a8674c7a5855f141482f9f124cf0dc700671d` |
| `commons/tokyo-metro/logo-of-tokyo-metro-hanzomon-line.svg` | 東京メトロ | `tokyo-metro-hanzomon` | [Logo of Tokyo Metro Hanzōmon Line.svg](https://commons.wikimedia.org/wiki/File:Logo_of_Tokyo_Metro_Hanz%C5%8Dmon_Line.svg) | Tokyo Metro Co., Ltd. | Public domain | 937 | `6483137042936050f13842aa11d93540540d67ab0d4a48d17efce35f0b8d23ba` |
| `commons/tokyo-metro/logo-of-tokyo-metro-hibiya-line.svg` | 東京メトロ | `tokyo-metro-hibiya` | [Logo of Tokyo Metro Hibiya Line.svg](https://commons.wikimedia.org/wiki/File:Logo_of_Tokyo_Metro_Hibiya_Line.svg) | Tokyo Metro Co., Ltd. | Public domain | 902 | `f8e108927ee0ce8b39e693ad3c10ae52859ca65d4978b026e7bb326cc5a00bcf` |
| `commons/tokyo-metro/logo-of-tokyo-metro-marunouchi-line.svg` | 東京メトロ | `tokyo-metro-marunouchi` | [Logo of Tokyo Metro Marunouchi Line.svg](https://commons.wikimedia.org/wiki/File:Logo_of_Tokyo_Metro_Marunouchi_Line.svg) | Tokyo Metro Co., Ltd. | Public domain | 989 | `56b7274767dc96ba98c70888963b14b103fe01533a4a097dcc37012a9638a7ba` |
| `commons/tokyo-metro/logo-of-tokyo-metro-namboku-line.svg` | 東京メトロ | `tokyo-metro-namboku` | [Logo of Tokyo Metro Namboku Line.svg](https://commons.wikimedia.org/wiki/File:Logo_of_Tokyo_Metro_Namboku_Line.svg) | Tokyo Metro Co., Ltd. | Public domain | 977 | `f39c0da82128bb58f26c0571943c8520420a832148b6cdb57d95fca88fb6961c` |
| `commons/tokyo-metro/logo-of-tokyo-metro-tozai-line.svg` | 東京メトロ | `tokyo-metro-tozai` | [Logo of Tokyo Metro Tōzai Line.svg](https://commons.wikimedia.org/wiki/File:Logo_of_Tokyo_Metro_T%C5%8Dzai_Line.svg) | Tokyo Metro Co., Ltd. | Public domain | 854 | `a25ba68c2be6c717c7515921d255cefda29e9a28fa0d8e7b3e7e723254d806c3` |
| `commons/tokyo-metro/logo-of-tokyo-metro-yurakucho-line.svg` | 東京メトロ | `tokyo-metro-yurakucho` | [Logo of Tokyo Metro Yūrakuchō Line.svg](https://commons.wikimedia.org/wiki/File:Logo_of_Tokyo_Metro_Y%C5%ABrakuch%C5%8D_Line.svg) | Tokyo Metro Co., Ltd. | Public domain | 944 | `4f0502c16be64718a62fb04fdb2844e895d529b33363312e1d754dfef17fba83` |
| `commons/tokyu/tokyu-dt-line-symbol.svg` | 東急 | `tokyu-denentoshi` | [Tokyu DT line symbol.svg](https://commons.wikimedia.org/wiki/File:Tokyu_DT_line_symbol.svg) | TOKYU CORPORATION | Public domain | 967 | `7aee44c0763007087e67f234260c89131f2871a16452c2d70b39e805a29c58c8` |
| `commons/tokyu/tokyu-ty-line-symbol.svg` | 東急 | `tokyu-toyoko` | [Tokyu TY line symbol.svg](https://commons.wikimedia.org/wiki/File:Tokyu_TY_line_symbol.svg) | TOKYU CORPORATION | Public domain | 722 | `88f6a6ac5453b3c0bc6d178999146195de289c2a0b601beaa4b7b1539e598bf8` |

需要署名（界面出处区同样显示）：
- `commons/keihan/number-prefix-keihan-lines.svg`：Nkdt77-7 (original), ReneeWrites (vectorised)，CC BY 4.0（https://creativecommons.org/licenses/by/4.0），https://commons.wikimedia.org/wiki/File:Number_prefix_Keihan_lines.svg
- `commons/odakyu/odakyu-odawara.svg`：Hide1228，CC BY-SA 4.0（https://creativecommons.org/licenses/by-sa/4.0），https://commons.wikimedia.org/wiki/File:Odakyu_odawara.svg
- `commons/seibu/seibuikebukuro.svg`：Hide1228, Syohei Arai，CC BY-SA 4.0（https://creativecommons.org/licenses/by-sa/4.0），https://commons.wikimedia.org/wiki/File:SeibuIkebukuro.svg
- `commons/seibu/seibushinjuku.svg`：Hide1228, Syohei Arai，CC BY-SA 4.0（https://creativecommons.org/licenses/by-sa/4.0），https://commons.wikimedia.org/wiki/File:SeibuShinjuku.svg

## 回退（保留 SENKIRO 现有样式）

| SENKIRO 线路 | 原因 |
|---|---|
| `jr-west-tokaido-express` | 虚拟的特急直通系统，不是独立线路，没有线路记号 |
| `jr-west-sanyo-shinkansen`、`jr-central-tokaido-shinkansen`（关西、关东）、`jr-east-tohoku-shinkansen` | 新干线没有线路记号文件 |
| `jr-east-hachiko` | 数据里没有站号前缀，Commons 也没有八高线记号 |
| `hankyu-senri`、`hankyu-arashiyama`、`hankyu-itami`、`hankyu-imazu`、`hankyu-mino`、`hankyu-koyo`、`hankyu-kobe-kosoku` | Commons 只有阪急京都、神户、宝冢三条干线的 HK 记号；支线用哪种颜色无法从文件确认，不套用干线文件 |

站号徽标：所有运营方都没有单独的官方站号徽标文件。界面用“线路记号 + 编号”组合显示（官方叠加版式未找到文字规定）；没有线路记号的线路退回 SENKIRO 现有站号文字样式；没有站号的站不显示徽标。

## 清单里核查过但不用的来源

| 来源 | 原因 |
|---|---|
| JR 西日本近畿路线图 PDF、JR 东海站号路线图 PDF、京都市营路线图 | 只有整张图，不裁切；已由 Commons 记号补上 |
| 东京 Metro 站号图 PDF（403）、商标规约（403） | 读不到；线路记号由 Commons 上的东京 Metro 文件补上 |
| 都营交通指南 PDF | 需申请，不作素材；线路记号由 Commons 补上 |
