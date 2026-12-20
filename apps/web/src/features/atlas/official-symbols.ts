/**
 * Source table for line symbols (P3.5-W4-S2 stage 2). One row per SENKIRO line, in three
 * kinds, in this order of preference:
 *
 * 1. `official` — the operator's own file (Morii's D1 ruling of 2026-12-12);
 * 2. `commons` — a faithful redrawing of the operator's design on Wikimedia Commons, used where
 *    no official file exists (Morii, 2026-12-13). Only public domain, CC0, CC BY and CC BY-SA
 *    files; the CC BY / BY-SA ones are credited in the Atlas sources panel;
 * 3. fallback — listed with the reason in {@link LINE_SYMBOL_FALLBACKS}; the line keeps the
 *    SENKIRO strip and code. A line in neither table also falls back.
 *
 * Files live under `apps/web/public/official-symbols/` with a `.source.json` beside each and a
 * line in `SOURCES.md`. Adding a source means adding rows here and the file; the components
 * and the map never change. Crops from route-map PDFs and self-drawn marks are never used.
 */
import type { OfficialSymbol } from '@senkiro/ui-kit';

interface SymbolFile {
  /** Path under `public/official-symbols/`. */
  file: string;
  operatorId: string;
}

export interface OfficialSymbolSource extends SymbolFile {
  kind: 'official';
  /** Where the operator publishes the file (recorded in the file's `.source.json`). */
  sourceUrl: string;
}

export interface CommonsSymbolSource extends SymbolFile {
  kind: 'commons';
  commonsPage: string;
  author: string;
  license: string;
  licenseUrl: string | null;
  /** CC BY / CC BY-SA: the author and licence are shown in the Atlas sources panel. */
  attributionRequired: boolean;
}

export type LineSymbolSource = OfficialSymbolSource | CommonsSymbolSource;

const KINTETSU_ICON_BASE = 'https://www.kintetsu.co.jp/common/rn/image/icon/';

function kintetsu(letter: string): OfficialSymbolSource {
  const name = `icon_line_${letter}.svg`;
  return {
    kind: 'official',
    file: `kintetsu/${name}`,
    operatorId: 'sk:operator:jp:kintetsu',
    sourceUrl: `${KINTETSU_ICON_BASE}${name}`,
  };
}

function commons(
  row: Omit<CommonsSymbolSource, 'kind' | 'attributionRequired'>,
): CommonsSymbolSource {
  return {
    kind: 'commons',
    ...row,
    attributionRequired: row.license !== 'Public domain' && row.license !== 'CC0',
  };
}

const C_HANKYU_NUMBER_PREFIX_HANKYU_KOBE_LINE = commons({
  file: 'commons/hankyu/number-prefix-hankyu-kobe-line.svg',
  operatorId: 'sk:operator:jp:hankyu',
  commonsPage: 'https://commons.wikimedia.org/wiki/File:Number_prefix_Hankyu_K%C5%8Dbe_line.svg',
  author: 'Nkdt77-7',
  license: 'CC0',
  licenseUrl: 'http://creativecommons.org/publicdomain/zero/1.0/deed.en',
});
const C_HANKYU_NUMBER_PREFIX_HANKYU_KYOTO_LINE = commons({
  file: 'commons/hankyu/number-prefix-hankyu-kyoto-line.svg',
  operatorId: 'sk:operator:jp:hankyu',
  commonsPage: 'https://commons.wikimedia.org/wiki/File:Number_prefix_Hankyu_Ky%C5%8Dto_line.svg',
  author: 'Nkdt77-7',
  license: 'CC0',
  licenseUrl: 'http://creativecommons.org/publicdomain/zero/1.0/deed.en',
});
const C_HANKYU_NUMBER_PREFIX_HANKYU_TAKARAZUKA_LINE = commons({
  file: 'commons/hankyu/number-prefix-hankyu-takarazuka-line.svg',
  operatorId: 'sk:operator:jp:hankyu',
  commonsPage: 'https://commons.wikimedia.org/wiki/File:Number_prefix_Hankyu_Takarazuka_line.svg',
  author: 'Nkdt77-7',
  license: 'CC0',
  licenseUrl: 'http://creativecommons.org/publicdomain/zero/1.0/deed.en',
});
const C_HANSHIN_NUMBER_PREFIX_HANSHIN_LINE = commons({
  file: 'commons/hanshin/number-prefix-hanshin-line.svg',
  operatorId: 'sk:operator:jp:hanshin',
  commonsPage: 'https://commons.wikimedia.org/wiki/File:Number_prefix_Hanshin_line.svg',
  author: 'Nkdt77-7',
  license: 'CC0',
  licenseUrl: 'http://creativecommons.org/publicdomain/zero/1.0/deed.en',
});
const C_JR_CENTRAL_JR_CENTRAL_TOKAIDO_LINE = commons({
  file: 'commons/jr-central/jr-central-tokaido-line.svg',
  operatorId: 'sk:operator:jp:jr-central',
  commonsPage: 'https://commons.wikimedia.org/wiki/File:JR_Central_Tokaido_Line.svg',
  author: '東海旅客鉄道',
  license: 'Public domain',
  licenseUrl: null,
});
const C_JR_EAST_JR_JA_LINE_SYMBOL = commons({
  file: 'commons/jr-east/jr-ja-line-symbol.svg',
  operatorId: 'sk:operator:jp:jr-east',
  commonsPage: 'https://commons.wikimedia.org/wiki/File:JR_JA_line_symbol.svg',
  author: 'East Japan Railway Company',
  license: 'Public domain',
  licenseUrl: null,
});
const C_JR_EAST_JR_JB_LINE_SYMBOL = commons({
  file: 'commons/jr-east/jr-jb-line-symbol.svg',
  operatorId: 'sk:operator:jp:jr-east',
  commonsPage: 'https://commons.wikimedia.org/wiki/File:JR_JB_line_symbol.svg',
  author: 'East Japan Railway Company',
  license: 'Public domain',
  licenseUrl: null,
});
const C_JR_EAST_JR_JC_LINE_SYMBOL = commons({
  file: 'commons/jr-east/jr-jc-line-symbol.svg',
  operatorId: 'sk:operator:jp:jr-east',
  commonsPage: 'https://commons.wikimedia.org/wiki/File:JR_JC_line_symbol.svg',
  author: 'East Japan Railway Company',
  license: 'Public domain',
  licenseUrl: null,
});
const C_JR_EAST_JR_JJ_LINE_SYMBOL = commons({
  file: 'commons/jr-east/jr-jj-line-symbol.svg',
  operatorId: 'sk:operator:jp:jr-east',
  commonsPage: 'https://commons.wikimedia.org/wiki/File:JR_JJ_line_symbol.svg',
  author: 'East Japan Railway Company',
  license: 'Public domain',
  licenseUrl: null,
});
const C_JR_EAST_JR_JK_LINE_SYMBOL = commons({
  file: 'commons/jr-east/jr-jk-line-symbol.svg',
  operatorId: 'sk:operator:jp:jr-east',
  commonsPage: 'https://commons.wikimedia.org/wiki/File:JR_JK_line_symbol.svg',
  author: 'East Japan Railway Company',
  license: 'Public domain',
  licenseUrl: null,
});
const C_JR_EAST_JR_JO_LINE_SYMBOL = commons({
  file: 'commons/jr-east/jr-jo-line-symbol.svg',
  operatorId: 'sk:operator:jp:jr-east',
  commonsPage: 'https://commons.wikimedia.org/wiki/File:JR_JO_line_symbol.svg',
  author: 'East Japan Railway Company',
  license: 'Public domain',
  licenseUrl: null,
});
const C_JR_EAST_JR_JT_LINE_SYMBOL = commons({
  file: 'commons/jr-east/jr-jt-line-symbol.svg',
  operatorId: 'sk:operator:jp:jr-east',
  commonsPage: 'https://commons.wikimedia.org/wiki/File:JR_JT_line_symbol.svg',
  author: 'East Japan Railway Company',
  license: 'Public domain',
  licenseUrl: null,
});
const C_JR_EAST_JR_JU_LINE_SYMBOL = commons({
  file: 'commons/jr-east/jr-ju-line-symbol.svg',
  operatorId: 'sk:operator:jp:jr-east',
  commonsPage: 'https://commons.wikimedia.org/wiki/File:JR_JU_line_symbol.svg',
  author: 'East Japan Railway Company',
  license: 'Public domain',
  licenseUrl: null,
});
const C_JR_EAST_JR_JY_LINE_SYMBOL = commons({
  file: 'commons/jr-east/jr-jy-line-symbol.svg',
  operatorId: 'sk:operator:jp:jr-east',
  commonsPage: 'https://commons.wikimedia.org/wiki/File:JR_JY_line_symbol.svg',
  author: 'East Japan Railway Company',
  license: 'Public domain',
  licenseUrl: null,
});
const C_JR_WEST_JRW_KINKI_A = commons({
  file: 'commons/jr-west/jrw-kinki-a.svg',
  operatorId: 'sk:operator:jp:jr-west',
  commonsPage: 'https://commons.wikimedia.org/wiki/File:JRW_kinki-A.svg',
  author: 'SEASONposter',
  license: 'Public domain',
  licenseUrl: null,
});
const C_JR_WEST_JRW_KINKI_B = commons({
  file: 'commons/jr-west/jrw-kinki-b.svg',
  operatorId: 'sk:operator:jp:jr-west',
  commonsPage: 'https://commons.wikimedia.org/wiki/File:JRW_kinki-B.svg',
  author: 'SEASONposter',
  license: 'Public domain',
  licenseUrl: null,
});
const C_JR_WEST_JRW_KINKI_D = commons({
  file: 'commons/jr-west/jrw-kinki-d.svg',
  operatorId: 'sk:operator:jp:jr-west',
  commonsPage: 'https://commons.wikimedia.org/wiki/File:JRW_kinki-D.svg',
  author: 'SEASONposter',
  license: 'Public domain',
  licenseUrl: null,
});
const C_JR_WEST_JRW_KINKI_E = commons({
  file: 'commons/jr-west/jrw-kinki-e.svg',
  operatorId: 'sk:operator:jp:jr-west',
  commonsPage: 'https://commons.wikimedia.org/wiki/File:JRW_kinki-E.svg',
  author: 'SEASONposter',
  license: 'Public domain',
  licenseUrl: null,
});
const C_JR_WEST_JRW_KINKI_F = commons({
  file: 'commons/jr-west/jrw-kinki-f.svg',
  operatorId: 'sk:operator:jp:jr-west',
  commonsPage: 'https://commons.wikimedia.org/wiki/File:JRW_kinki-F.svg',
  author: 'SEASONposter',
  license: 'Public domain',
  licenseUrl: null,
});
const C_JR_WEST_JRW_KINKI_G = commons({
  file: 'commons/jr-west/jrw-kinki-g.svg',
  operatorId: 'sk:operator:jp:jr-west',
  commonsPage: 'https://commons.wikimedia.org/wiki/File:JRW_kinki-G.svg',
  author: 'SEASONposter',
  license: 'Public domain',
  licenseUrl: null,
});
const C_JR_WEST_JRW_KINKI_H = commons({
  file: 'commons/jr-west/jrw-kinki-h.svg',
  operatorId: 'sk:operator:jp:jr-west',
  commonsPage: 'https://commons.wikimedia.org/wiki/File:JRW_kinki-H.svg',
  author: 'SEASONposter',
  license: 'Public domain',
  licenseUrl: null,
});
const C_JR_WEST_JRW_KINKI_J = commons({
  file: 'commons/jr-west/jrw-kinki-j.svg',
  operatorId: 'sk:operator:jp:jr-west',
  commonsPage: 'https://commons.wikimedia.org/wiki/File:JRW_kinki-J.svg',
  author: 'SEASONposter',
  license: 'Public domain',
  licenseUrl: null,
});
const C_JR_WEST_JRW_KINKI_O = commons({
  file: 'commons/jr-west/jrw-kinki-o.svg',
  operatorId: 'sk:operator:jp:jr-west',
  commonsPage: 'https://commons.wikimedia.org/wiki/File:JRW_kinki-O.svg',
  author: 'SEASONposter',
  license: 'Public domain',
  licenseUrl: null,
});
const C_JR_WEST_JRW_KINKI_P = commons({
  file: 'commons/jr-west/jrw-kinki-p.svg',
  operatorId: 'sk:operator:jp:jr-west',
  commonsPage: 'https://commons.wikimedia.org/wiki/File:JRW_kinki-P.svg',
  author: 'SEASONposter',
  license: 'Public domain',
  licenseUrl: null,
});
const C_JR_WEST_JRW_KINKI_Q = commons({
  file: 'commons/jr-west/jrw-kinki-q.svg',
  operatorId: 'sk:operator:jp:jr-west',
  commonsPage: 'https://commons.wikimedia.org/wiki/File:JRW_kinki-Q.svg',
  author: 'SEASONposter',
  license: 'Public domain',
  licenseUrl: null,
});
const C_JR_WEST_JRW_KINKI_R = commons({
  file: 'commons/jr-west/jrw-kinki-r.svg',
  operatorId: 'sk:operator:jp:jr-west',
  commonsPage: 'https://commons.wikimedia.org/wiki/File:JRW_kinki-R.svg',
  author: 'SEASONposter',
  license: 'Public domain',
  licenseUrl: null,
});
const C_JR_WEST_JRW_KINKI_S = commons({
  file: 'commons/jr-west/jrw-kinki-s.svg',
  operatorId: 'sk:operator:jp:jr-west',
  commonsPage: 'https://commons.wikimedia.org/wiki/File:JRW_kinki-S.svg',
  author: 'SEASONposter',
  license: 'Public domain',
  licenseUrl: null,
});
const C_JR_WEST_JRW_KINKI_T = commons({
  file: 'commons/jr-west/jrw-kinki-t.svg',
  operatorId: 'sk:operator:jp:jr-west',
  commonsPage: 'https://commons.wikimedia.org/wiki/File:JRW_kinki-T.svg',
  author: 'SEASONposter',
  license: 'Public domain',
  licenseUrl: null,
});
const C_JR_WEST_JRW_KINKI_U = commons({
  file: 'commons/jr-west/jrw-kinki-u.svg',
  operatorId: 'sk:operator:jp:jr-west',
  commonsPage: 'https://commons.wikimedia.org/wiki/File:JRW_kinki-U.svg',
  author: 'SEASONposter',
  license: 'Public domain',
  licenseUrl: null,
});
const C_KEIHAN_KEIHAN_ISHIYAMA_SAKAMOTO_LINE_SYMBOL = commons({
  file: 'commons/keihan/keihan-ishiyama-sakamoto-line-symbol.svg',
  operatorId: 'sk:operator:jp:keihan',
  commonsPage: 'https://commons.wikimedia.org/wiki/File:Keihan_Ishiyama-Sakamoto_line_symbol.svg',
  author: '京阪電気鉄道',
  license: 'Public domain',
  licenseUrl: null,
});
const C_KEIHAN_KEIHAN_KEISHIN_LINE_SYMBOL = commons({
  file: 'commons/keihan/keihan-keishin-line-symbol.svg',
  operatorId: 'sk:operator:jp:keihan',
  commonsPage: 'https://commons.wikimedia.org/wiki/File:Keihan_Keishin_line_symbol.svg',
  author: '京阪電気鉄道',
  license: 'Public domain',
  licenseUrl: null,
});
const C_KEIHAN_NUMBER_PREFIX_KEIHAN_LINES = commons({
  file: 'commons/keihan/number-prefix-keihan-lines.svg',
  operatorId: 'sk:operator:jp:keihan',
  commonsPage: 'https://commons.wikimedia.org/wiki/File:Number_prefix_Keihan_lines.svg',
  author: 'Nkdt77-7 (original), ReneeWrites (vectorised)',
  license: 'CC BY 4.0',
  licenseUrl: 'https://creativecommons.org/licenses/by/4.0',
});
const C_KEIKYU_NUMBER_PREFIX_KEIKYU = commons({
  file: 'commons/keikyu/number-prefix-keikyu.svg',
  operatorId: 'sk:operator:jp:keikyu',
  commonsPage: 'https://commons.wikimedia.org/wiki/File:Number_prefix_Keiky%C5%AB.svg',
  author: 'Keikyu Corporation',
  license: 'Public domain',
  licenseUrl: null,
});
const C_KEIO_NUMBER_PREFIX_KEIO_INOKASHIRA_LINE = commons({
  file: 'commons/keio/number-prefix-keio-inokashira-line.svg',
  operatorId: 'sk:operator:jp:keio',
  commonsPage: 'https://commons.wikimedia.org/wiki/File:Number_prefix_Keio-Inokashira-line.svg',
  author: 'Syohei Arai',
  license: 'Public domain',
  licenseUrl: null,
});
const C_KEIO_NUMBER_PREFIX_KEIO_LINE = commons({
  file: 'commons/keio/number-prefix-keio-line.svg',
  operatorId: 'sk:operator:jp:keio',
  commonsPage: 'https://commons.wikimedia.org/wiki/File:Number_prefix_Keio-line.svg',
  author: 'Syohei Arai',
  license: 'Public domain',
  licenseUrl: null,
});
const C_KEISEI_NUMBER_PREFIX_KEISEI = commons({
  file: 'commons/keisei/number-prefix-keisei.svg',
  operatorId: 'sk:operator:jp:keisei',
  commonsPage: 'https://commons.wikimedia.org/wiki/File:Number_prefix_Keisei.svg',
  author: 'Keisei Electric Railway Co.,Ltd.',
  license: 'Public domain',
  licenseUrl: null,
});
const C_KYOTO_SUBWAY_SUBWAY_KYOTOKARASUMA = commons({
  file: 'commons/kyoto-subway/subway-kyotokarasuma.svg',
  operatorId: 'sk:operator:jp:kyoto-subway',
  commonsPage: 'https://commons.wikimedia.org/wiki/File:Subway_KyotoKarasuma.svg',
  author: 'RailRider',
  license: 'Public domain',
  licenseUrl: null,
});
const C_KYOTO_SUBWAY_SUBWAY_KYOTOTOZAI = commons({
  file: 'commons/kyoto-subway/subway-kyototozai.svg',
  operatorId: 'sk:operator:jp:kyoto-subway',
  commonsPage: 'https://commons.wikimedia.org/wiki/File:Subway_KyotoTozai.svg',
  author: 'RailRider',
  license: 'CC0',
  licenseUrl: 'http://creativecommons.org/publicdomain/zero/1.0/deed.en',
});
const C_ODAKYU_ODAKYU_ODAWARA = commons({
  file: 'commons/odakyu/odakyu-odawara.svg',
  operatorId: 'sk:operator:jp:odakyu',
  commonsPage: 'https://commons.wikimedia.org/wiki/File:Odakyu_odawara.svg',
  author: 'Hide1228',
  license: 'CC BY-SA 4.0',
  licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
});
const C_OSAKA_METRO_OSAKA_METRO_CHUO_LINE_SYMBOL = commons({
  file: 'commons/osaka-metro/osaka-metro-chuo-line-symbol.svg',
  operatorId: 'sk:operator:jp:osaka-metro',
  commonsPage: 'https://commons.wikimedia.org/wiki/File:Osaka_Metro_Chuo_line_symbol.svg',
  author: 'TilmannR',
  license: 'Public domain',
  licenseUrl: null,
});
const C_OSAKA_METRO_OSAKA_METRO_IMAZATOSUJI_LINE_SYMBOL = commons({
  file: 'commons/osaka-metro/osaka-metro-imazatosuji-line-symbol.svg',
  operatorId: 'sk:operator:jp:osaka-metro',
  commonsPage: 'https://commons.wikimedia.org/wiki/File:Osaka_Metro_Imazatosuji_line_symbol.svg',
  author: 'TilmannR',
  license: 'Public domain',
  licenseUrl: null,
});
const C_OSAKA_METRO_OSAKA_METRO_MIDOSUJI_LINE_SYMBOL = commons({
  file: 'commons/osaka-metro/osaka-metro-midosuji-line-symbol.svg',
  operatorId: 'sk:operator:jp:osaka-metro',
  commonsPage: 'https://commons.wikimedia.org/wiki/File:Osaka_Metro_Midosuji_line_symbol.svg',
  author: 'TilmannR',
  license: 'Public domain',
  licenseUrl: null,
});
const C_OSAKA_METRO_OSAKA_METRO_NAGAHORI_TSURUMI_RYOKUCHI_LINE_SYMBOL = commons({
  file: 'commons/osaka-metro/osaka-metro-nagahori-tsurumi-ryokuchi-line-symbol.svg',
  operatorId: 'sk:operator:jp:osaka-metro',
  commonsPage:
    'https://commons.wikimedia.org/wiki/File:Osaka_Metro_Nagahori_Tsurumi-ryokuchi_line_symbol.svg',
  author: 'TilmannR',
  license: 'Public domain',
  licenseUrl: null,
});
const C_OSAKA_METRO_OSAKA_METRO_NANKO_PORT_TOWN_LINE_SYMBOL = commons({
  file: 'commons/osaka-metro/osaka-metro-nanko-port-town-line-symbol.svg',
  operatorId: 'sk:operator:jp:osaka-metro',
  commonsPage:
    'https://commons.wikimedia.org/wiki/File:Osaka_Metro_Nanko_Port_Town_line_symbol.svg',
  author: 'TilmannR',
  license: 'Public domain',
  licenseUrl: null,
});
const C_OSAKA_METRO_OSAKA_METRO_SAKAISUJI_LINE_SYMBOL = commons({
  file: 'commons/osaka-metro/osaka-metro-sakaisuji-line-symbol.svg',
  operatorId: 'sk:operator:jp:osaka-metro',
  commonsPage: 'https://commons.wikimedia.org/wiki/File:Osaka_Metro_Sakaisuji_line_symbol.svg',
  author: 'TilmannR',
  license: 'Public domain',
  licenseUrl: null,
});
const C_OSAKA_METRO_OSAKA_METRO_SENNICHIMAE_LINE_SYMBOL = commons({
  file: 'commons/osaka-metro/osaka-metro-sennichimae-line-symbol.svg',
  operatorId: 'sk:operator:jp:osaka-metro',
  commonsPage: 'https://commons.wikimedia.org/wiki/File:Osaka_Metro_Sennichimae_line_symbol.svg',
  author: 'TilmannR',
  license: 'Public domain',
  licenseUrl: null,
});
const C_OSAKA_METRO_OSAKA_METRO_TANIMACHI_LINE_SYMBOL = commons({
  file: 'commons/osaka-metro/osaka-metro-tanimachi-line-symbol.svg',
  operatorId: 'sk:operator:jp:osaka-metro',
  commonsPage: 'https://commons.wikimedia.org/wiki/File:Osaka_Metro_Tanimachi_line_symbol.svg',
  author: 'TilmannR',
  license: 'Public domain',
  licenseUrl: null,
});
const C_OSAKA_METRO_OSAKA_METRO_YOTSUBASHI_LINE_SYMBOL = commons({
  file: 'commons/osaka-metro/osaka-metro-yotsubashi-line-symbol.svg',
  operatorId: 'sk:operator:jp:osaka-metro',
  commonsPage: 'https://commons.wikimedia.org/wiki/File:Osaka_Metro_Yotsubashi_line_symbol.svg',
  author: 'TilmannR',
  license: 'Public domain',
  licenseUrl: null,
});
const C_SEIBU_SEIBUIKEBUKURO = commons({
  file: 'commons/seibu/seibuikebukuro.svg',
  operatorId: 'sk:operator:jp:seibu',
  commonsPage: 'https://commons.wikimedia.org/wiki/File:SeibuIkebukuro.svg',
  author: 'Hide1228, Syohei Arai',
  license: 'CC BY-SA 4.0',
  licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
});
const C_SEIBU_SEIBUSHINJUKU = commons({
  file: 'commons/seibu/seibushinjuku.svg',
  operatorId: 'sk:operator:jp:seibu',
  commonsPage: 'https://commons.wikimedia.org/wiki/File:SeibuShinjuku.svg',
  author: 'Hide1228, Syohei Arai',
  license: 'CC BY-SA 4.0',
  licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
});
const C_TOBU_TOBU_SKYTREE_LINE_TS_SYMBOL = commons({
  file: 'commons/tobu/tobu-skytree-line-ts-symbol.svg',
  operatorId: 'sk:operator:jp:tobu',
  commonsPage: 'https://commons.wikimedia.org/wiki/File:Tobu_Skytree_Line_(TS)_symbol.svg',
  author: '東武鉄道 TOBU RAILWAY CO., LTD',
  license: 'Public domain',
  licenseUrl: null,
});
const C_TOBU_TOBU_TOJO_LINE_TJ_SYMBOL = commons({
  file: 'commons/tobu/tobu-tojo-line-tj-symbol.svg',
  operatorId: 'sk:operator:jp:tobu',
  commonsPage: 'https://commons.wikimedia.org/wiki/File:Tobu_Tojo_Line_(TJ)_symbol.svg',
  author: '東武鉄道 TOBU RAILWAY CO., LTD',
  license: 'Public domain',
  licenseUrl: null,
});
const C_TOEI_TOEI_ASAKUSA_LINE_SYMBOL = commons({
  file: 'commons/toei/toei-asakusa-line-symbol.svg',
  operatorId: 'sk:operator:jp:toei',
  commonsPage: 'https://commons.wikimedia.org/wiki/File:Toei_Asakusa_line_symbol.svg',
  author: 'TilmannR',
  license: 'Public domain',
  licenseUrl: null,
});
const C_TOEI_TOEI_MITA_LINE_SYMBOL = commons({
  file: 'commons/toei/toei-mita-line-symbol.svg',
  operatorId: 'sk:operator:jp:toei',
  commonsPage: 'https://commons.wikimedia.org/wiki/File:Toei_Mita_line_symbol.svg',
  author: 'TilmannR',
  license: 'Public domain',
  licenseUrl: null,
});
const C_TOEI_TOEI_OEDO_LINE_SYMBOL = commons({
  file: 'commons/toei/toei-oedo-line-symbol.svg',
  operatorId: 'sk:operator:jp:toei',
  commonsPage: 'https://commons.wikimedia.org/wiki/File:Toei_Oedo_line_symbol.svg',
  author: 'TilmannR',
  license: 'Public domain',
  licenseUrl: null,
});
const C_TOEI_TOEI_SHINJUKU_LINE_SYMBOL = commons({
  file: 'commons/toei/toei-shinjuku-line-symbol.svg',
  operatorId: 'sk:operator:jp:toei',
  commonsPage: 'https://commons.wikimedia.org/wiki/File:Toei_Shinjuku_line_symbol.svg',
  author: 'TilmannR',
  license: 'Public domain',
  licenseUrl: null,
});
const C_TOKYO_METRO_LOGO_OF_TOKYO_METRO_CHIYODA_LINE = commons({
  file: 'commons/tokyo-metro/logo-of-tokyo-metro-chiyoda-line.svg',
  operatorId: 'sk:operator:jp:tokyo-metro',
  commonsPage: 'https://commons.wikimedia.org/wiki/File:Logo_of_Tokyo_Metro_Chiyoda_Line.svg',
  author: 'Tokyo Metro Co., Ltd.',
  license: 'Public domain',
  licenseUrl: null,
});
const C_TOKYO_METRO_LOGO_OF_TOKYO_METRO_FUKUTOSHIN_LINE = commons({
  file: 'commons/tokyo-metro/logo-of-tokyo-metro-fukutoshin-line.svg',
  operatorId: 'sk:operator:jp:tokyo-metro',
  commonsPage: 'https://commons.wikimedia.org/wiki/File:Logo_of_Tokyo_Metro_Fukutoshin_Line.svg',
  author: 'Tokyo Metro Co., Ltd.',
  license: 'Public domain',
  licenseUrl: null,
});
const C_TOKYO_METRO_LOGO_OF_TOKYO_METRO_GINZA_LINE = commons({
  file: 'commons/tokyo-metro/logo-of-tokyo-metro-ginza-line.svg',
  operatorId: 'sk:operator:jp:tokyo-metro',
  commonsPage: 'https://commons.wikimedia.org/wiki/File:Logo_of_Tokyo_Metro_Ginza_Line.svg',
  author: 'Tokyo Metro Co., Ltd.',
  license: 'Public domain',
  licenseUrl: null,
});
const C_TOKYO_METRO_LOGO_OF_TOKYO_METRO_HANZOMON_LINE = commons({
  file: 'commons/tokyo-metro/logo-of-tokyo-metro-hanzomon-line.svg',
  operatorId: 'sk:operator:jp:tokyo-metro',
  commonsPage: 'https://commons.wikimedia.org/wiki/File:Logo_of_Tokyo_Metro_Hanz%C5%8Dmon_Line.svg',
  author: 'Tokyo Metro Co., Ltd.',
  license: 'Public domain',
  licenseUrl: null,
});
const C_TOKYO_METRO_LOGO_OF_TOKYO_METRO_HIBIYA_LINE = commons({
  file: 'commons/tokyo-metro/logo-of-tokyo-metro-hibiya-line.svg',
  operatorId: 'sk:operator:jp:tokyo-metro',
  commonsPage: 'https://commons.wikimedia.org/wiki/File:Logo_of_Tokyo_Metro_Hibiya_Line.svg',
  author: 'Tokyo Metro Co., Ltd.',
  license: 'Public domain',
  licenseUrl: null,
});
const C_TOKYO_METRO_LOGO_OF_TOKYO_METRO_MARUNOUCHI_LINE = commons({
  file: 'commons/tokyo-metro/logo-of-tokyo-metro-marunouchi-line.svg',
  operatorId: 'sk:operator:jp:tokyo-metro',
  commonsPage: 'https://commons.wikimedia.org/wiki/File:Logo_of_Tokyo_Metro_Marunouchi_Line.svg',
  author: 'Tokyo Metro Co., Ltd.',
  license: 'Public domain',
  licenseUrl: null,
});
const C_TOKYO_METRO_LOGO_OF_TOKYO_METRO_NAMBOKU_LINE = commons({
  file: 'commons/tokyo-metro/logo-of-tokyo-metro-namboku-line.svg',
  operatorId: 'sk:operator:jp:tokyo-metro',
  commonsPage: 'https://commons.wikimedia.org/wiki/File:Logo_of_Tokyo_Metro_Namboku_Line.svg',
  author: 'Tokyo Metro Co., Ltd.',
  license: 'Public domain',
  licenseUrl: null,
});
const C_TOKYO_METRO_LOGO_OF_TOKYO_METRO_TOZAI_LINE = commons({
  file: 'commons/tokyo-metro/logo-of-tokyo-metro-tozai-line.svg',
  operatorId: 'sk:operator:jp:tokyo-metro',
  commonsPage: 'https://commons.wikimedia.org/wiki/File:Logo_of_Tokyo_Metro_T%C5%8Dzai_Line.svg',
  author: 'Tokyo Metro Co., Ltd.',
  license: 'Public domain',
  licenseUrl: null,
});
const C_TOKYO_METRO_LOGO_OF_TOKYO_METRO_YURAKUCHO_LINE = commons({
  file: 'commons/tokyo-metro/logo-of-tokyo-metro-yurakucho-line.svg',
  operatorId: 'sk:operator:jp:tokyo-metro',
  commonsPage:
    'https://commons.wikimedia.org/wiki/File:Logo_of_Tokyo_Metro_Y%C5%ABrakuch%C5%8D_Line.svg',
  author: 'Tokyo Metro Co., Ltd.',
  license: 'Public domain',
  licenseUrl: null,
});
const C_TOKYU_TOKYU_DT_LINE_SYMBOL = commons({
  file: 'commons/tokyu/tokyu-dt-line-symbol.svg',
  operatorId: 'sk:operator:jp:tokyu',
  commonsPage: 'https://commons.wikimedia.org/wiki/File:Tokyu_DT_line_symbol.svg',
  author: 'TOKYU CORPORATION',
  license: 'Public domain',
  licenseUrl: null,
});
const C_TOKYU_TOKYU_TY_LINE_SYMBOL = commons({
  file: 'commons/tokyu/tokyu-ty-line-symbol.svg',
  operatorId: 'sk:operator:jp:tokyu',
  commonsPage: 'https://commons.wikimedia.org/wiki/File:Tokyu_TY_line_symbol.svg',
  author: 'TOKYU CORPORATION',
  license: 'Public domain',
  licenseUrl: null,
});

/** Line → symbol source. Kintetsu letters per the official station list (`?route=a`). */
export const LINE_SYMBOL_SOURCES: Readonly<Record<string, LineSymbolSource>> = {
  'sk:line:kansai:kintetsu-namba': kintetsu('a'),
  'sk:line:kansai:kintetsu-nara': kintetsu('a'),
  'sk:line:kansai:kintetsu-kyoto': kintetsu('b'),
  'sk:line:kansai:kintetsu-kashihara': kintetsu('b'),
  'sk:line:kansai:kintetsu-keihanna': kintetsu('c'),
  'sk:line:kansai:kintetsu-osaka': kintetsu('d'),
  'sk:line:kansai:kintetsu-minamiosaka': kintetsu('f'),
  'sk:line:kansai:kintetsu-ikoma': kintetsu('g'),
  'sk:line:kansai:kintetsu-tenri': kintetsu('h'),
  'sk:line:kansai:kintetsu-shigi': kintetsu('j'),
  'sk:line:kansai:hankyu-kobe': C_HANKYU_NUMBER_PREFIX_HANKYU_KOBE_LINE,
  'sk:line:kansai:hankyu-kyoto': C_HANKYU_NUMBER_PREFIX_HANKYU_KYOTO_LINE,
  'sk:line:kansai:hankyu-takarazuka': C_HANKYU_NUMBER_PREFIX_HANKYU_TAKARAZUKA_LINE,
  'sk:line:kansai:hanshin-kobe-kosoku': C_HANSHIN_NUMBER_PREFIX_HANSHIN_LINE,
  'sk:line:kansai:hanshin-main': C_HANSHIN_NUMBER_PREFIX_HANSHIN_LINE,
  'sk:line:kansai:hanshin-mukogawa': C_HANSHIN_NUMBER_PREFIX_HANSHIN_LINE,
  'sk:line:kansai:hanshin-namba': C_HANSHIN_NUMBER_PREFIX_HANSHIN_LINE,
  'sk:line:kansai:jr-west-bantan': C_JR_WEST_JRW_KINKI_J,
  'sk:line:kansai:jr-west-biwako': C_JR_WEST_JRW_KINKI_A,
  'sk:line:kansai:jr-west-east': C_JR_WEST_JRW_KINKI_F,
  'sk:line:kansai:jr-west-hanwa': C_JR_WEST_JRW_KINKI_R,
  'sk:line:kansai:jr-west-kansai-airport': C_JR_WEST_JRW_KINKI_S,
  'sk:line:kansai:jr-west-katamachi': C_JR_WEST_JRW_KINKI_H,
  'sk:line:kansai:jr-west-kobe': C_JR_WEST_JRW_KINKI_A,
  'sk:line:kansai:jr-west-kosei': C_JR_WEST_JRW_KINKI_B,
  'sk:line:kansai:jr-west-kyoto': C_JR_WEST_JRW_KINKI_A,
  'sk:line:kansai:jr-west-loop': C_JR_WEST_JRW_KINKI_O,
  'sk:line:kansai:jr-west-nara': C_JR_WEST_JRW_KINKI_D,
  'sk:line:kansai:jr-west-sagano': C_JR_WEST_JRW_KINKI_E,
  'sk:line:kansai:jr-west-sakurai': C_JR_WEST_JRW_KINKI_U,
  'sk:line:kansai:jr-west-takarazuka': C_JR_WEST_JRW_KINKI_G,
  'sk:line:kansai:jr-west-tozai': C_JR_WEST_JRW_KINKI_H,
  'sk:line:kansai:jr-west-wakayama': C_JR_WEST_JRW_KINKI_T,
  'sk:line:kansai:jr-west-yamatoji': C_JR_WEST_JRW_KINKI_Q,
  'sk:line:kansai:jr-west-yumesaki': C_JR_WEST_JRW_KINKI_P,
  'sk:line:kansai:keihan-ishiyama-sakamoto': C_KEIHAN_KEIHAN_ISHIYAMA_SAKAMOTO_LINE_SYMBOL,
  'sk:line:kansai:keihan-katano': C_KEIHAN_NUMBER_PREFIX_KEIHAN_LINES,
  'sk:line:kansai:keihan-keishin': C_KEIHAN_KEIHAN_KEISHIN_LINE_SYMBOL,
  'sk:line:kansai:keihan-main': C_KEIHAN_NUMBER_PREFIX_KEIHAN_LINES,
  'sk:line:kansai:keihan-nakanoshima': C_KEIHAN_NUMBER_PREFIX_KEIHAN_LINES,
  'sk:line:kansai:keihan-oto': C_KEIHAN_NUMBER_PREFIX_KEIHAN_LINES,
  'sk:line:kansai:keihan-uji': C_KEIHAN_NUMBER_PREFIX_KEIHAN_LINES,
  'sk:line:kansai:kyoto-subway-karasuma': C_KYOTO_SUBWAY_SUBWAY_KYOTOKARASUMA,
  'sk:line:kansai:kyoto-subway-tozai': C_KYOTO_SUBWAY_SUBWAY_KYOTOTOZAI,
  'sk:line:kansai:osaka-metro-chuo': C_OSAKA_METRO_OSAKA_METRO_CHUO_LINE_SYMBOL,
  'sk:line:kansai:osaka-metro-imazatosuji': C_OSAKA_METRO_OSAKA_METRO_IMAZATOSUJI_LINE_SYMBOL,
  'sk:line:kansai:osaka-metro-midosuji': C_OSAKA_METRO_OSAKA_METRO_MIDOSUJI_LINE_SYMBOL,
  'sk:line:kansai:osaka-metro-nagahori-tsurumiryokuchi':
    C_OSAKA_METRO_OSAKA_METRO_NAGAHORI_TSURUMI_RYOKUCHI_LINE_SYMBOL,
  'sk:line:kansai:osaka-metro-nanko-port-town':
    C_OSAKA_METRO_OSAKA_METRO_NANKO_PORT_TOWN_LINE_SYMBOL,
  'sk:line:kansai:osaka-metro-sakaisuji': C_OSAKA_METRO_OSAKA_METRO_SAKAISUJI_LINE_SYMBOL,
  'sk:line:kansai:osaka-metro-sennichimae': C_OSAKA_METRO_OSAKA_METRO_SENNICHIMAE_LINE_SYMBOL,
  'sk:line:kansai:osaka-metro-tanimachi': C_OSAKA_METRO_OSAKA_METRO_TANIMACHI_LINE_SYMBOL,
  'sk:line:kansai:osaka-metro-yotsubashi': C_OSAKA_METRO_OSAKA_METRO_YOTSUBASHI_LINE_SYMBOL,
  'sk:line:kanto:jr-central-tokaido': C_JR_CENTRAL_JR_CENTRAL_TOKAIDO_LINE,
  'sk:line:kanto:jr-east-akabane': C_JR_EAST_JR_JA_LINE_SYMBOL,
  'sk:line:kanto:jr-east-chuo': C_JR_EAST_JR_JC_LINE_SYMBOL,
  'sk:line:kanto:jr-east-joban': C_JR_EAST_JR_JJ_LINE_SYMBOL,
  'sk:line:kanto:jr-east-sobu': C_JR_EAST_JR_JB_LINE_SYMBOL,
  'sk:line:kanto:jr-east-tohoku': C_JR_EAST_JR_JK_LINE_SYMBOL,
  'sk:line:kanto:jr-east-tohoku-oku': C_JR_EAST_JR_JU_LINE_SYMBOL,
  'sk:line:kanto:jr-east-tohoku-saikyo': C_JR_EAST_JR_JA_LINE_SYMBOL,
  'sk:line:kanto:jr-east-tokaido': C_JR_EAST_JR_JT_LINE_SYMBOL,
  'sk:line:kanto:jr-east-tokaido-hinkaku': C_JR_EAST_JR_JO_LINE_SYMBOL,
  'sk:line:kanto:jr-east-yamanote': C_JR_EAST_JR_JY_LINE_SYMBOL,
  'sk:line:kanto:keikyu-airport': C_KEIKYU_NUMBER_PREFIX_KEIKYU,
  'sk:line:kanto:keikyu-main': C_KEIKYU_NUMBER_PREFIX_KEIKYU,
  'sk:line:kanto:keio-inokashira': C_KEIO_NUMBER_PREFIX_KEIO_INOKASHIRA_LINE,
  'sk:line:kanto:keio-keio': C_KEIO_NUMBER_PREFIX_KEIO_LINE,
  'sk:line:kanto:keisei-main': C_KEISEI_NUMBER_PREFIX_KEISEI,
  'sk:line:kanto:keisei-oshiage': C_KEISEI_NUMBER_PREFIX_KEISEI,
  'sk:line:kanto:odakyu-odawara': C_ODAKYU_ODAKYU_ODAWARA,
  'sk:line:kanto:seibu-ikebukuro': C_SEIBU_SEIBUIKEBUKURO,
  'sk:line:kanto:seibu-shinjuku': C_SEIBU_SEIBUSHINJUKU,
  'sk:line:kanto:tobu-skytree': C_TOBU_TOBU_SKYTREE_LINE_TS_SYMBOL,
  'sk:line:kanto:tobu-tojo': C_TOBU_TOBU_TOJO_LINE_TJ_SYMBOL,
  'sk:line:kanto:toei-asakusa': C_TOEI_TOEI_ASAKUSA_LINE_SYMBOL,
  'sk:line:kanto:toei-mita': C_TOEI_TOEI_MITA_LINE_SYMBOL,
  'sk:line:kanto:toei-oedo': C_TOEI_TOEI_OEDO_LINE_SYMBOL,
  'sk:line:kanto:toei-shinjuku': C_TOEI_TOEI_SHINJUKU_LINE_SYMBOL,
  'sk:line:kanto:tokyo-metro-chiyoda': C_TOKYO_METRO_LOGO_OF_TOKYO_METRO_CHIYODA_LINE,
  'sk:line:kanto:tokyo-metro-fukutoshin': C_TOKYO_METRO_LOGO_OF_TOKYO_METRO_FUKUTOSHIN_LINE,
  'sk:line:kanto:tokyo-metro-ginza': C_TOKYO_METRO_LOGO_OF_TOKYO_METRO_GINZA_LINE,
  'sk:line:kanto:tokyo-metro-hanzomon': C_TOKYO_METRO_LOGO_OF_TOKYO_METRO_HANZOMON_LINE,
  'sk:line:kanto:tokyo-metro-hibiya': C_TOKYO_METRO_LOGO_OF_TOKYO_METRO_HIBIYA_LINE,
  'sk:line:kanto:tokyo-metro-marunouchi': C_TOKYO_METRO_LOGO_OF_TOKYO_METRO_MARUNOUCHI_LINE,
  'sk:line:kanto:tokyo-metro-namboku': C_TOKYO_METRO_LOGO_OF_TOKYO_METRO_NAMBOKU_LINE,
  'sk:line:kanto:tokyo-metro-tozai': C_TOKYO_METRO_LOGO_OF_TOKYO_METRO_TOZAI_LINE,
  'sk:line:kanto:tokyo-metro-yurakucho': C_TOKYO_METRO_LOGO_OF_TOKYO_METRO_YURAKUCHO_LINE,
  'sk:line:kanto:tokyu-denentoshi': C_TOKYU_TOKYU_DT_LINE_SYMBOL,
  'sk:line:kanto:tokyu-toyoko': C_TOKYU_TOKYU_TY_LINE_SYMBOL,
};

const SHINKANSEN = 'Shinkansen lines have no line-symbol file.';
const HANKYU_BRANCH =
  'Commons has HK marks for the Kyoto, Kobe and Takarazuka main lines only; the colour of a ' +
  'branch line cannot be confirmed from a file, so no main-line file is reused.';

/** Lines registered as fallback, with the reason (for the report; not shown in the UI). */
export const LINE_SYMBOL_FALLBACKS: Readonly<Record<string, string>> = {
  'sk:line:kansai:hankyu-arashiyama': HANKYU_BRANCH,
  'sk:line:kansai:hankyu-imazu': HANKYU_BRANCH,
  'sk:line:kansai:hankyu-itami': HANKYU_BRANCH,
  'sk:line:kansai:hankyu-kobe-kosoku': HANKYU_BRANCH,
  'sk:line:kansai:hankyu-koyo': HANKYU_BRANCH,
  'sk:line:kansai:hankyu-mino': HANKYU_BRANCH,
  'sk:line:kansai:hankyu-senri': HANKYU_BRANCH,
  'sk:line:kansai:jr-central-tokaido-shinkansen': SHINKANSEN,
  'sk:line:kansai:jr-west-sanyo-shinkansen': SHINKANSEN,
  'sk:line:kansai:jr-west-tokaido-express':
    'Virtual limited-express corridor, not a line: it has no line symbol.',
  'sk:line:kanto:jr-central-tokaido-shinkansen': SHINKANSEN,
  'sk:line:kanto:jr-east-hachiko':
    'No station-number prefix in the data and no Hachiko Line symbol on Commons.',
  'sk:line:kanto:jr-east-tohoku-shinkansen': SHINKANSEN,
};

function baseUrl(): string {
  const base = import.meta.env.BASE_URL ?? '/';
  return base.endsWith('/') ? base : `${base}/`;
}

/** Served URL of a symbol file. */
export function symbolUrl(source: LineSymbolSource): string {
  return `${baseUrl()}official-symbols/${source.file}`;
}

/** The symbol for a line (official first, then Commons), or `null` to fall back. */
export function lineSymbolFor(lineId: string): OfficialSymbol | null {
  const source = LINE_SYMBOL_SOURCES[lineId];
  return source === undefined ? null : { src: symbolUrl(source) };
}

/** MapLibre image ID for a symbol file (one image per file, shared by lines). */
export function symbolImageId(source: LineSymbolSource): string {
  return `sk-sym:${source.file}`;
}

/** Every distinct symbol file with its map image ID. */
export function officialSymbolImages(): { id: string; url: string }[] {
  const seen = new Map<string, string>();
  for (const source of Object.values(LINE_SYMBOL_SOURCES)) {
    seen.set(symbolImageId(source), symbolUrl(source));
  }
  return [...seen].map(([id, url]) => ({ id, url }));
}

/** `[lineId, imageId]` pairs for the map style's `match` on `primary_line_id`. */
export function lineSymbolImagePairs(): [string, string][] {
  return Object.entries(LINE_SYMBOL_SOURCES).map(([lineId, source]) => [
    lineId,
    symbolImageId(source),
  ]);
}

/** Commons files whose licence requires credit, one entry per file. */
export function symbolAttributions(): CommonsSymbolSource[] {
  const seen = new Map<string, CommonsSymbolSource>();
  for (const source of Object.values(LINE_SYMBOL_SOURCES)) {
    if (source.kind === 'commons' && source.attributionRequired) {
      seen.set(source.file, source);
    }
  }
  return [...seen.values()];
}

/** Credit-requiring Commons sources among the given lines (one per file, table order). */
export function symbolCreditsFor(lineIds: readonly string[]): CommonsSymbolSource[] {
  const wanted = new Set(lineIds);
  const seen = new Map<string, CommonsSymbolSource>();
  for (const [lineId, source] of Object.entries(LINE_SYMBOL_SOURCES)) {
    if (wanted.has(lineId) && source.kind === 'commons' && source.attributionRequired) {
      seen.set(source.file, source);
    }
  }
  return [...seen.values()];
}

/** Map attribution line for the credit-requiring line symbols (plain text). */
export function symbolAttributionText(): string {
  const credits = symbolAttributions().map((source) => `${source.author} (${source.license})`);
  return credits.length === 0 ? '' : `Line symbols: Wikimedia Commons — ${credits.join('; ')}`;
}
