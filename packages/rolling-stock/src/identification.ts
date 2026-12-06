import { type LocalizedNames, makeLocalizedNames, type SkId } from '@senkiro/contracts';

/**
 * P3.5-W1-S5 identification table for the six featured series.
 *
 * Every row records what a passenger can see on the licensed reference photo (W0-S2
 * `docs/mvp-revision-data/references/vehicles.md`, asset IDs `VEH-*-01`) and how far the
 * procedural model follows it. `model` is honest about coverage: `modeled` means the builder
 * draws the cue, `approximate` means it is drawn but simplified or not dimensioned, and
 * `not-modeled` means the cue is left out on purpose (for example operator emblems, which are
 * trademarks and are never reproduced).
 */
export type IdentificationFeatureKey =
  | 'nose'
  | 'cabWindows'
  | 'lamps'
  | 'bands'
  | 'doorsWindows'
  | 'proportion';

export const IDENTIFICATION_FEATURE_KEYS: readonly IdentificationFeatureKey[] = [
  'nose',
  'cabWindows',
  'lamps',
  'bands',
  'doorsWindows',
  'proportion',
];

export type IdentificationCoverage = 'modeled' | 'approximate' | 'not-modeled';

/** Side-profile family used by the static (no-WebGL) silhouette. */
export type SilhouetteProfile = 'flat' | 'stepped' | 'rounded' | 'wedge' | 'beak';

export interface IdentificationFeature {
  readonly key: IdentificationFeatureKey;
  readonly observed: LocalizedNames;
  readonly model: IdentificationCoverage;
  /** Photo asset ID or source record ID that shows the cue. */
  readonly basis: string;
}

export interface SeriesIdentification {
  readonly seriesId: SkId<'vehicle'>;
  readonly referencePhotoId: string;
  readonly silhouette: SilhouetteProfile;
  readonly features: readonly IdentificationFeature[];
  /** Cues a passenger should check first; short, shown on the catalogue card. */
  readonly quickCue: LocalizedNames;
}

const n = (zh: string, ja: string, en: string): LocalizedNames =>
  makeLocalizedNames({ zh, ja, en });

export const SERIES_IDENTIFICATION: readonly SeriesIdentification[] = [
  {
    seriesId: 'sk:vehicle:jp:jr-west-223',
    referencePhotoId: 'VEH-223-01',
    silhouette: 'flat',
    quickCue: n(
      '浅灰平直前脸，窗下两侧各一对横排圆灯',
      '明るいグレーの平らな前面、窓下左右に丸灯が横二つずつ',
      'Flat light-grey face, a horizontal pair of round lamps on each side',
    ),
    features: [
      {
        key: 'nose',
        observed: n(
          '近乎垂直的平前脸，浅灰涂装，下部银色排障器',
          'ほぼ垂直の平らな前面、明るいグレー、下部に銀色スカート',
          'Near-vertical flat face in light grey with a silver skirt',
        ),
        model: 'modeled',
        basis: 'VEH-223-01',
      },
      {
        key: 'cabWindows',
        observed: n(
          '三片近平直前窗：左右风挡＋中央贯通门窗，上方有行先显示',
          'ほぼ平らな三枚窓：左右の前面窓と中央の貫通扉窓、上部に行先表示',
          'Three near-flat panes: two windscreens plus the centre gangway door, destination display above',
        ),
        model: 'modeled',
        basis: 'VEH-223-01',
      },
      {
        key: 'lamps',
        observed: n(
          '窗下左右各一对水平排列的圆形灯',
          '窓下の左右に丸形灯が水平に二つずつ',
          'A horizontal pair of round lamps on each side below the windows',
        ),
        model: 'modeled',
        basis: 'VEH-223-01',
      },
      {
        key: 'bands',
        observed: n(
          '前脸与车侧横贯细蓝、褐色线，不锈钢银色车身',
          '前面と側面に細い青・茶の帯、ステンレス車体',
          'Thin blue and brown lines across face and sides on a stainless body',
        ),
        model: 'modeled',
        basis: 'VEH-223-01',
      },
      {
        key: 'doorsWindows',
        observed: n(
          '每侧 3 门，门间为分格侧窗',
          '片側3扉、扉間に区切られた側窓',
          'Three doors per side with divided windows between them',
        ),
        model: 'modeled',
        basis: 'sk:source:jp:jr-west-223-lineup',
      },
      {
        key: 'proportion',
        observed: n(
          '车体长 20,000 mm、宽 2,950 mm（目录记录值）',
          '車体長 20,000 mm・幅 2,950 mm（カタログ記録値）',
          'Body 20,000 mm long, 2,950 mm wide (catalogue values)',
        ),
        model: 'approximate',
        basis: 'sk:source:jp:jr-west-223-lineup',
      },
    ],
  },
  {
    seriesId: 'sk:vehicle:jp:jr-west-225',
    referencePhotoId: 'VEH-225-01',
    silhouette: 'stepped',
    quickCue: n(
      '深灰面罩向中部下收，外侧斜灯罩与银色立柱',
      '濃いグレーの前面マスクが中央へ下がり、外側に斜めの灯具と銀色の柱',
      'Dark mask dipping at the centre, slanted lamp housings beside silver corner posts',
    ),
    features: [
      {
        key: 'nose',
        observed: n(
          '上部深灰面罩，下部前凸的吸能结构，两外角有银色立柱',
          '上部は濃いグレーのマスク、下部が前へ張り出し、両外角に銀色の柱',
          'Dark upper mask, a lower crash zone that juts forward, silver posts at both corners',
        ),
        model: 'modeled',
        basis: 'VEH-225-01',
      },
      {
        key: 'cabWindows',
        observed: n(
          '风挡下方深色轮廓向中部贯通门下收',
          '前面窓下の黒い輪郭が中央の貫通扉へ向かって下がる',
          'The dark outline under the windscreens drops toward the centre gangway door',
        ),
        model: 'modeled',
        basis: 'VEH-225-01',
      },
      {
        key: 'lamps',
        observed: n(
          '两侧各一组斜三角灯罩，位于面罩下缘外侧',
          '左右に斜めの三角形の灯具、マスク下端の外側',
          'One slanted triangular lamp housing per side at the outer lower edge of the mask',
        ),
        model: 'modeled',
        basis: 'VEH-225-01',
      },
      {
        key: 'bands',
        observed: n(
          '车侧银身细蓝、褐线；前脸色线只在下部前凸部位',
          '側面は銀色に細い青・茶帯、前面の帯は下部の張り出しだけ',
          'Thin blue and brown lines on the silver sides; on the face only across the lower bulge',
        ),
        model: 'modeled',
        basis: 'VEH-225-01',
      },
      {
        key: 'doorsWindows',
        observed: n(
          '每侧 3 门（与 223 同为近郊三门布局）',
          '片側3扉（223系と同じ近郊形3扉）',
          'Three doors per side, the same suburban layout as the 223',
        ),
        model: 'modeled',
        basis: 'sk:source:jp:jr-west-225-spec',
      },
      {
        key: 'proportion',
        observed: n(
          '与 223 同为 20 m 级车体；前凸量未实测，模型取近似值',
          '223系と同じ20m級。張り出し量は未計測で模型は近似',
          '20 m class body like the 223; the bulge depth is not measured and is approximated',
        ),
        model: 'approximate',
        basis: 'sk:source:jp:jr-west-225-spec',
      },
    ],
  },
  {
    seriesId: 'sk:vehicle:jp:jr-west-281',
    referencePhotoId: 'VEH-281-01',
    silhouette: 'rounded',
    quickCue: n(
      '白色圆弧车头，深蓝顶盖与大面积深色前窗，中央白色贯通门',
      '白い丸みのある先頭、紺の屋根と大きな黒い前面窓、中央に白い貫通扉',
      'White rounded nose, navy cap and wide dark glass split by a white centre door',
    ),
    features: [
      {
        key: 'nose',
        observed: n(
          '白色圆弧车头，顶部深蓝顶盖，下部深蓝分体裙板',
          '白い丸みのある先頭、上部は紺、下部に紺の分割スカート',
          'Rounded white nose, navy top cap and a split navy skirt',
        ),
        model: 'modeled',
        basis: 'VEH-281-01',
      },
      {
        key: 'cabWindows',
        observed: n(
          '圆弧深色宽前窗，被中央白色贯通门分成左右两块',
          '曲面の大きな黒い前面窓が中央の白い貫通扉で左右に分かれる',
          'Wide curved dark windscreen split by the white centre gangway door',
        ),
        model: 'modeled',
        basis: 'VEH-281-01',
      },
      {
        key: 'lamps',
        observed: n(
          '低位横长圆角灯，位于前窗下方两侧',
          '前面窓の下、左右に低い位置の横長の丸角灯',
          'Low, wide rounded lamps on each side below the windscreen',
        ),
        model: 'modeled',
        basis: 'VEH-281-01',
      },
      {
        key: 'bands',
        observed: n(
          '照片为 2016 年旧涂装：白车身、深蓝下缘；未见金色细线',
          '写真は2016年の旧塗装：白い車体と紺の裾、金帯は見えない',
          '2016 livery in the photo: white body, navy lower edge; no gold line visible',
        ),
        model: 'modeled',
        basis: 'VEH-281-01',
      },
      {
        key: 'doorsWindows',
        observed: n(
          '侧窗为连续深色带；先头车门数未核实，模型取每侧 2 门',
          '側窓は連続した黒帯。先頭車の扉数は未確認で模型は片側2扉',
          'Continuous dark side glazing; lead-car door count is unverified, the model uses two',
        ),
        model: 'approximate',
        basis: 'VEH-281-01',
      },
      {
        key: 'proportion',
        observed: n(
          '车体尺寸目录为 null；按特急车比例近似',
          '車体寸法はカタログで null。特急車の比率で近似',
          'Body dimensions are null in the catalogue; approximated with express proportions',
        ),
        model: 'approximate',
        basis: 'sk:source:jp:jr-west-haruka-281',
      },
    ],
  },
  {
    seriesId: 'sk:vehicle:jp:keihan-8000',
    referencePhotoId: 'VEH-KEIHAN-8000-01',
    silhouette: 'flat',
    quickCue: n(
      '红上黄下，黑色前窗面罩，前下角方形灯',
      '上が赤・下が黄、黒い前面窓マスク、前面下の角に角形灯',
      'Red upper and yellow lower body, black window mask, square lamps at the lower corners',
    ),
    features: [
      {
        key: 'nose',
        observed: n(
          '近平直前脸：上半红、下半黄，下部灰色排障器',
          'ほぼ平らな前面：上は赤、下は黄、下部に灰色スカート',
          'Almost flat face: red top, yellow bottom, grey skirt',
        ),
        model: 'modeled',
        basis: 'VEH-KEIHAN-8000-01',
      },
      {
        key: 'cabWindows',
        observed: n(
          '黑色面罩内三窗（左右风挡＋中央贯通门窗），上缘为红色',
          '黒いマスクの中に三枚窓（左右の前面窓と中央の貫通扉窓）、上縁は赤',
          'Three panes inside a black mask, red along the top edge',
        ),
        model: 'modeled',
        basis: 'VEH-KEIHAN-8000-01',
      },
      {
        key: 'lamps',
        observed: n(
          '前脸下部两角各一盏方形灯',
          '前面下部の両角に角形灯',
          'One square lamp at each lower corner of the face',
        ),
        model: 'modeled',
        basis: 'VEH-KEIHAN-8000-01',
      },
      {
        key: 'bands',
        observed: n(
          '车侧上部红、下部黄；中央鸽形标为商标，不复制',
          '側面は上が赤・下が黄。中央の鳩マークは商標のため再現しない',
          'Red upper and yellow lower sides; the dove emblem is a trademark and is not reproduced',
        ),
        model: 'modeled',
        basis: 'VEH-KEIHAN-8000-01',
      },
      {
        key: 'doorsWindows',
        observed: n(
          '每侧 2 门，大面积侧窗',
          '片側2扉、大きな側窓',
          'Two doors per side with large side windows',
        ),
        model: 'approximate',
        basis: 'sk:source:jp:keihan-8000-official',
      },
      {
        key: 'proportion',
        observed: n(
          '车体尺寸目录为 null；按 18.7 m 级近似',
          '車体寸法はカタログで null。18.7m級で近似',
          'Body dimensions are null in the catalogue; approximated as an 18.7 m class car',
        ),
        model: 'approximate',
        basis: 'sk:source:jp:keihan-8000-official',
      },
    ],
  },
  {
    seriesId: 'sk:vehicle:jp:kintetsu-80000',
    referencePhotoId: 'VEH-KINTETSU-80000-01',
    silhouette: 'wedge',
    quickCue: n(
      '深金属红全身，黑色窗带与金色腰线，高地板楔形车头',
      '濃いメタリックレッド、黒い窓帯と金の腰帯、ハイデッカーのくさび形先頭',
      'Deep metallic red, black window band and gold waist line, raised wedge nose',
    ),
    features: [
      {
        key: 'nose',
        observed: n(
          '高地板楔形车头；参考照片只有侧面，前脸依官方资料近似',
          'ハイデッカーのくさび形先頭。参照写真は側面のみで前面は公式資料から近似',
          'Raised wedge nose; the reference photo is side-on, so the face is approximated from official material',
        ),
        model: 'approximate',
        basis: 'sk:source:jp:kintetsu-80000-hinotori',
      },
      {
        key: 'cabWindows',
        observed: n(
          '大面积全景前窗（照片未见，依官方说明）',
          '大きな展望前面窓（写真には写らず、公式説明による）',
          'Large panoramic windscreen (not in the photo; from the official description)',
        ),
        model: 'approximate',
        basis: 'sk:source:jp:kintetsu-80000-hinotori',
      },
      {
        key: 'lamps',
        observed: n(
          '照片未见前灯；模型以细长灯条示意',
          '写真に前照灯は写らない。模型では細い灯帯で示す',
          'Lamps are not visible in the photo; the model uses slim lamp strips',
        ),
        model: 'approximate',
        basis: 'VEH-KINTETSU-80000-01',
      },
      {
        key: 'bands',
        observed: n(
          '深金属红车身、黑色窗带、金色腰线；鸟形标为商标，不复制',
          '濃いメタリックレッド、黒い窓帯、金の腰帯。鳥マークは商標のため再現しない',
          'Deep metallic red, black window band, gold waist line; the bird emblem is not reproduced',
        ),
        model: 'modeled',
        basis: 'VEH-KINTETSU-80000-01',
      },
      {
        key: 'doorsWindows',
        observed: n(
          '照片可见一扇侧门位于车端；全列车门分布未知',
          '写真では車端に側扉が一つ。編成全体の扉配置は不明',
          'One side door near the car end is visible; the train-wide door layout is unknown',
        ),
        model: 'approximate',
        basis: 'VEH-KINTETSU-80000-01',
      },
      {
        key: 'proportion',
        observed: n(
          '车体尺寸目录为 null；先头车车顶在驾驶室处升高',
          '車体寸法はカタログで null。先頭車は運転室部分で屋根が高い',
          'Body dimensions are null in the catalogue; the lead car roof rises over the cab',
        ),
        model: 'approximate',
        basis: 'sk:source:jp:kintetsu-80000-hinotori',
      },
    ],
  },
  {
    seriesId: 'sk:vehicle:jp:shinkansen-n700s',
    referencePhotoId: 'VEH-N700S-J1-01',
    silhouette: 'beak',
    quickCue: n(
      '白色长鸭嘴车头，两侧肩部前收，蓝线沿车鼻收尖',
      '白く長いカモノハシ形先頭、肩が前へすぼまり、青帯が鼻先へ細くなる',
      'Long white duck-bill nose, shoulders narrowing forward, blue line tapering on the nose',
    ),
    features: [
      {
        key: 'nose',
        observed: n(
          '长鼻锥，两侧肩部向前收束（Dual Supreme Wing）',
          '長いノーズ、両肩が前へすぼまる（デュアル・スプリーム・ウイング）',
          'Long nose whose shoulders narrow forward (Dual Supreme Wing)',
        ),
        model: 'modeled',
        basis: 'VEH-N700S-J1-01',
      },
      {
        key: 'cabWindows',
        observed: n(
          '小型驾驶舱窗位于鼻锥后上方',
          '小さな運転席窓がノーズ後方上部にある',
          'Small cockpit window high on the rear of the nose',
        ),
        model: 'modeled',
        basis: 'VEH-N700S-J1-01',
      },
      {
        key: 'lamps',
        observed: n(
          '灯位低，分列鼻锥两侧肩部',
          '灯位置は低く、ノーズ両肩に分かれる',
          'Low lamps set apart on the nose shoulders',
        ),
        model: 'modeled',
        basis: 'VEH-N700S-J1-01',
      },
      {
        key: 'bands',
        observed: n(
          '白车身，窗下蓝线，蓝线在车鼻侧面收尖',
          '白い車体、窓下の青帯がノーズ側面で細くなる',
          'White body with a blue line below the windows that tapers on the nose sides',
        ),
        model: 'modeled',
        basis: 'VEH-N700S-J1-01',
      },
      {
        key: 'doorsWindows',
        observed: n(
          '小侧窗连续排列；先头车门数未逐门核对，模型取近似',
          '小さな側窓が連続。先頭車の扉数は未確認で模型は近似',
          'Small, evenly spaced side windows; lead-car door count not checked, approximated',
        ),
        model: 'approximate',
        basis: 'VEH-N700S-J1-01',
      },
      {
        key: 'proportion',
        observed: n(
          '车体长 27,350 mm、宽 3,360 mm（目录记录值）',
          '車体長 27,350 mm・幅 3,360 mm（カタログ記録値）',
          'Body 27,350 mm long, 3,360 mm wide (catalogue values)',
        ),
        model: 'approximate',
        basis: 'sk:source:jp:jr-central-n700s',
      },
    ],
  },
];

/** The required 223 / 225 contrast pair, one entry per cue a passenger can compare. */
export const JR_223_225_CONTRAST: readonly {
  readonly key: IdentificationFeatureKey;
  readonly jr223: LocalizedNames;
  readonly jr225: LocalizedNames;
}[] = [
  {
    key: 'nose',
    jr223: n('浅灰平直前脸', '明るいグレーの平らな前面', 'Flat light-grey face'),
    jr225: n(
      '深灰面罩＋下部前凸',
      '濃いグレーのマスクと下部の張り出し',
      'Dark mask over a jutting lower front',
    ),
  },
  {
    key: 'lamps',
    jr223: n('两侧各一对横排圆灯', '左右に丸灯が横二つずつ', 'A pair of round lamps per side'),
    jr225: n(
      '两侧各一组斜三角灯罩',
      '左右に斜めの三角灯具',
      'One slanted triangular housing per side',
    ),
  },
  {
    key: 'bands',
    jr223: n(
      '色线横贯前脸窗下',
      '帯が前面窓下を横切る',
      'Lines run across the face under the windows',
    ),
    jr225: n('色线只在下部前凸处', '帯は下部の張り出しのみ', 'Lines only on the lower bulge'),
  },
];

export function getSeriesIdentification(id: string): SeriesIdentification | null {
  return SERIES_IDENTIFICATION.find((entry) => entry.seriesId === id) ?? null;
}
