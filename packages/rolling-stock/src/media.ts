import { type LocalizedNames, makeLocalizedNames, type SkId } from '@senkiro/contracts';

/**
 * Licensed reference photos for the six featured series, taken row by row from the W0-S2
 * ledger `docs/mvp-revision-data/references/vehicles.md` (checked 2026-12-04, accepted by the
 * coordinator on 2026-12-05). Files are not copied into the repository: the catalogue shows the
 * Wikimedia Commons scaled rendition of the unmodified original (whole frame, no crop, no colour
 * change) and always links the file page, the author credit and the licence deed.
 *
 * A photo shows one car, number and livery at one moment. The caption states that scope; it is
 * never evidence of which train runs a service today.
 */
export type PhotoLicenseId = 'CC-BY-SA-4.0' | 'CC-BY-2.0';

export interface VehiclePhotoRecord {
  readonly assetId: string;
  readonly seriesId: SkId<'vehicle'>;
  readonly filePageUrl: string;
  readonly originalUrl: string;
  /** Commons-generated scaled copy (960 px wide) of the same unmodified original. */
  readonly displayUrl: string;
  readonly author: string;
  readonly license: PhotoLicenseId;
  readonly licenseName: string;
  readonly licenseUrl: string;
  /** Exact credit line from the ledger. */
  readonly attribution: string;
  readonly takenOn: string | null;
  readonly uploadedOn: string | null;
  readonly operatorName: LocalizedNames;
  /** Which sub-series / set / livery the photo actually shows. */
  readonly matchedVariant: LocalizedNames;
  readonly caption: LocalizedNames;
  readonly alt: LocalizedNames;
  readonly modification: LocalizedNames;
  readonly platform: 'Wikimedia Commons';
}

const COMMONS = 'https://commons.wikimedia.org/wiki/File:';
const UPLOAD = 'https://upload.wikimedia.org/wikipedia/commons/';

function commonsFile(
  hashPath: string,
  fileName: string,
): {
  filePageUrl: string;
  originalUrl: string;
  displayUrl: string;
} {
  const encoded = encodeURIComponent(fileName.replaceAll(' ', '_'))
    .replaceAll('%2F', '/')
    .replaceAll('%2C', ',');
  return {
    filePageUrl: `${COMMONS}${encoded}`,
    originalUrl: `${UPLOAD}${hashPath}/${encoded}`,
    displayUrl: `${UPLOAD}thumb/${hashPath}/${encoded}/960px-${encoded}`,
  };
}

const BY_SA_4 = {
  license: 'CC-BY-SA-4.0',
  licenseName: 'CC BY-SA 4.0',
  licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
} as const;

const BY_2 = {
  license: 'CC-BY-2.0',
  licenseName: 'CC BY 2.0',
  licenseUrl: 'https://creativecommons.org/licenses/by/2.0/',
} as const;

const UNMODIFIED = makeLocalizedNames({
  zh: '原图完整构图，未裁切、未调色；由 Commons 缩放显示',
  ja: '原画像の全体構図、トリミング・色調整なし（Commons の縮小版を表示）',
  en: 'Full original frame, not cropped or recoloured; shown via the Commons scaled copy',
});

const JR_WEST = makeLocalizedNames({ zh: 'JR西日本', ja: 'JR西日本', en: 'JR West' });

export const VEHICLE_PHOTOS: readonly VehiclePhotoRecord[] = [
  {
    assetId: 'VEH-223-01',
    seriesId: 'sk:vehicle:jp:jr-west-223',
    ...commonsFile('9/98', 'Series-223-1000-V4_50th.jpg'),
    author: 'MaedaAkihiko',
    ...BY_SA_4,
    attribution: 'MaedaAkihiko / Wikimedia Commons / CC BY-SA 4.0',
    takenOn: '2021-01-31',
    uploadedOn: '2021-01-31',
    operatorName: JR_WEST,
    matchedVariant: makeLocalizedNames({
      zh: '223 系 1000 番台 V4 编组（带新快速 50 周年头标的历史状态）',
      ja: '223系1000番台 V4編成（新快速50周年ヘッドマーク付きの当時の姿）',
      en: '223-1000 set V4, with the Special Rapid 50th anniversary headboard of the time',
    }),
    caption: makeLocalizedNames({
      zh: '实拍：223 系 1000 番台 V4，2021-01-31。纪念头标为当时状态，非常态涂装。',
      ja: '実写：223系1000番台 V4、2021-01-31。記念ヘッドマークは当時のもの。',
      en: 'Photo: 223-1000 set V4, 2021-01-31. The headboard is temporary, not the usual livery.',
    }),
    alt: makeLocalizedNames({
      zh: '斜前方拍摄的 223 系电车，浅灰平直前脸，窗下左右各一对圆灯',
      ja: '斜め前から撮影した223系。明るいグレーの平らな前面、窓下左右に丸灯が二つずつ',
      en: '223 series EMU from the front quarter: flat light-grey face, paired round lamps',
    }),
    modification: UNMODIFIED,
    platform: 'Wikimedia Commons',
  },
  {
    assetId: 'VEH-225-01',
    seriesId: 'sk:vehicle:jp:jr-west-225',
    ...commonsFile('a/a7', 'JR-Series225-0_U3.jpg'),
    author: 'MaedaAkihiko',
    ...BY_SA_4,
    attribution: 'MaedaAkihiko / Wikimedia Commons / CC BY-SA 4.0',
    takenOn: '2021-12-25',
    uploadedOn: '2022-01-06',
    operatorName: JR_WEST,
    matchedVariant: makeLocalizedNames({
      zh: '225 系 0 番台 U3 编组（普通列车运行中）',
      ja: '225系0番台 U3編成（普通列車として運転中）',
      en: '225-0 set U3, running as a local train',
    }),
    caption: makeLocalizedNames({
      zh: '实拍：225 系 0 番台 U3，2021-12-25，普通列车。不代表关空快速所用番台。',
      ja: '実写：225系0番台 U3、2021-12-25、普通列車。関空快速の番台を示すものではない。',
      en: 'Photo: 225-0 set U3, 2021-12-25, on a local. Not evidence of the Airport Rapid sub-series.',
    }),
    alt: makeLocalizedNames({
      zh: '斜前方拍摄的 225 系电车，深灰面罩向中部下收，两侧斜灯罩',
      ja: '斜め前から撮影した225系。濃いグレーのマスクが中央へ下がり、左右に斜めの灯具',
      en: '225 series EMU from the front quarter: dark mask dipping at the centre, slanted lamps',
    }),
    modification: UNMODIFIED,
    platform: 'Wikimedia Commons',
  },
  {
    assetId: 'VEH-281-01',
    seriesId: 'sk:vehicle:jp:jr-west-281',
    ...commonsFile('e/e4', 'Series281-Hanwa-Line.jpg'),
    author: 'MaedaAkihiko',
    ...BY_SA_4,
    attribution: 'MaedaAkihiko / Wikimedia Commons / CC BY-SA 4.0',
    takenOn: '2016-12-17',
    uploadedOn: '2020-11-04',
    operatorName: JR_WEST,
    matchedVariant: makeLocalizedNames({
      zh: '281 系 HARUKA，2016 年旧涂装；番台与车号未知',
      ja: '281系「はるか」、2016年の旧塗装。番台・車号は不明',
      en: '281 series HARUKA in the 2016 livery; sub-series and car number unknown',
    }),
    caption: makeLocalizedNames({
      zh: '实拍：281 系 HARUKA，天王寺—美章园间，2016-12-17。旧涂装。',
      ja: '実写：281系はるか、天王寺―美章園間、2016-12-17。旧塗装。',
      en: 'Photo: 281 series HARUKA between Tennoji and Bishoen, 2016-12-17. Earlier livery.',
    }),
    alt: makeLocalizedNames({
      zh: '弯道上的 281 系特急，白色圆弧车头与深蓝顶盖、中央白色贯通门',
      ja: 'カーブを走る281系。白い丸みのある先頭、紺の屋根、中央の白い貫通扉',
      en: '281 series express on a curve: white rounded nose, navy cap, white centre door',
    }),
    modification: UNMODIFIED,
    platform: 'Wikimedia Commons',
  },
  {
    assetId: 'VEH-KEIHAN-8000-01',
    seriesId: 'sk:vehicle:jp:keihan-8000',
    ...commonsFile('3/30', 'Keihan_8000_series_2017-01-01.jpg'),
    author: 'yagi-s',
    ...BY_2,
    attribution: 'yagi-s / Wikimedia Commons / CC BY 2.0',
    takenOn: '2017-01-01',
    uploadedOn: '2017-02-17',
    operatorName: makeLocalizedNames({ zh: '京阪电气铁道', ja: '京阪電気鉄道', en: 'Keihan' }),
    matchedVariant: makeLocalizedNames({
      zh: '8000 系 8054 号先头车，特急淀屋桥行（拍摄时编成）',
      ja: '8000系 8054号先頭、特急淀屋橋行き（撮影時の編成）',
      en: '8000 series lead car 8054, limited express for Yodoyabashi (formation at the time)',
    }),
    caption: makeLocalizedNames({
      zh: '实拍：京阪 8000 系 8054，2017-01-01。现行 Premium Car 外观另核。',
      ja: '実写：京阪8000系 8054、2017-01-01。現行プレミアムカーの外観は別途確認。',
      en: 'Photo: Keihan 8000 series 8054, 2017-01-01. Current Premium Car exterior not checked.',
    }),
    alt: makeLocalizedNames({
      zh: '斜前方拍摄的京阪 8000 系，红上黄下，黑色前窗面罩',
      ja: '斜め前から撮影した京阪8000系。上が赤・下が黄、黒い前面窓マスク',
      en: 'Keihan 8000 series from the front quarter: red over yellow, black window mask',
    }),
    modification: UNMODIFIED,
    platform: 'Wikimedia Commons',
  },
  {
    assetId: 'VEH-KINTETSU-80000-01',
    seriesId: 'sk:vehicle:jp:kintetsu-80000',
    ...commonsFile('6/6a', '近畿日本鉄道80000系電車.jpg'),
    author: 'RyomaTanaka',
    ...BY_SA_4,
    attribution: 'RyomaTanaka / Wikimedia Commons / CC BY-SA 4.0',
    takenOn: '2020-03-01',
    uploadedOn: '2020-03-01',
    operatorName: makeLocalizedNames({ zh: '近畿日本铁道', ja: '近畿日本鉄道', en: 'Kintetsu' }),
    matchedVariant: makeLocalizedNames({
      zh: '80000 系侧面动摄；编组与车号未知',
      ja: '80000系の側面流し撮り。編成・車号は不明',
      en: '80000 series side panning shot; set and car number unknown',
    }),
    caption: makeLocalizedNames({
      zh: '实拍：近铁 80000 系侧面，2020-03-01。部分车身被立柱遮挡。',
      ja: '実写：近鉄80000系の側面、2020-03-01。車体の一部が柱に隠れる。',
      en: 'Photo: Kintetsu 80000 series side, 2020-03-01. A mast hides part of the body.',
    }),
    alt: makeLocalizedNames({
      zh: '近铁 80000 系侧面，深金属红车身、黑色窗带与金色腰线',
      ja: '近鉄80000系の側面。濃いメタリックレッド、黒い窓帯、金の腰帯',
      en: 'Kintetsu 80000 series side: deep metallic red, black window band, gold waist line',
    }),
    modification: UNMODIFIED,
    platform: 'Wikimedia Commons',
  },
  {
    assetId: 'VEH-N700S-J1-01',
    seriesId: 'sk:vehicle:jp:shinkansen-n700s',
    ...commonsFile('3/33', 'N700S-J1.jpg'),
    author: 'MaedaAkihiko',
    ...BY_SA_4,
    attribution: 'MaedaAkihiko / Wikimedia Commons / CC BY-SA 4.0',
    takenOn: '2020-12-31',
    uploadedOn: '2020-12-31',
    operatorName: makeLocalizedNames({ zh: 'JR东海', ja: 'JR東海', en: 'JR Central' }),
    matchedVariant: makeLocalizedNames({
      zh: '东海道新干线 N700S J1 编组（JR 东海）；JR 西 H 编组不能代替',
      ja: '東海道新幹線 N700S J1編成（JR東海）。JR西日本H編成の代用不可',
      en: 'Tokaido Shinkansen N700S set J1 (JR Central); not a stand-in for JR West H sets',
    }),
    caption: makeLocalizedNames({
      zh: '实拍：N700S J1 编组，小田原站，2020-12-31。',
      ja: '実写：N700S J1編成、小田原駅、2020-12-31。',
      en: 'Photo: N700S set J1 at Odawara, 2020-12-31.',
    }),
    alt: makeLocalizedNames({
      zh: '斜前方拍摄的 N700S，白色长鼻锥，蓝线沿车鼻收尖',
      ja: '斜め前から撮影したN700S。白く長いノーズ、青帯がノーズで細くなる',
      en: 'N700S from the front quarter: long white nose, blue line tapering along it',
    }),
    modification: UNMODIFIED,
    platform: 'Wikimedia Commons',
  },
];

export function getVehiclePhotos(seriesId: string): readonly VehiclePhotoRecord[] {
  return VEHICLE_PHOTOS.filter((photo) => photo.seriesId === seriesId);
}
