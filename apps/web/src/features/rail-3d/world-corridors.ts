/**
 * The stretches of line that can be visited in the 3D world, as plain data: this module is read by
 * the 2D pages too, so nothing here may import `three` or a 3D package. What a corridor consists
 * of (tracks, platforms, trains) is in its rail alignment; a test keeps the two in step.
 */
import type { AppRegion, Locale, SkId } from '@senkiro/contracts';
import { TOKYO_CORE_SANDBOX_CORRIDOR_ID } from './coverage-ids.ts';

/**
 * `region` of every link into the 3D world: the search contract drops `corridor` anywhere else
 * than on the Kanto map. Where a city really is says `WorldCorridor.region`.
 */
export const WORLD_LINK_REGION: AppRegion = 'kanto';

type Names = Readonly<Record<Locale, string>>;

export interface WorldCorridor {
  /** Value of the `corridor` parameter. */
  readonly corridor: string;
  readonly sceneVersion: string;
  /** City pack with the streets around the line. */
  readonly cityId: string;
  /** Regional map the city is on; `null` for a city outside both of them. */
  readonly region: AppRegion | null;
  readonly city: Names;
  readonly line: Names;
  readonly route: Names;
  readonly platforms: 'elevated' | 'underground';
  /** Whether the trains of this line are modelled; without them only the stations can be seen. */
  readonly train: boolean;
  readonly startAnchorId: string;
  /** Line whose saved rides light up, where the regional map has its segments. */
  readonly ridesOf: { readonly region: AppRegion; readonly lineId: SkId<'line'> } | null;
}

const names = (zh: string, ja: string, en: string): Names => ({ 'zh-CN': zh, ja, en });
const OSAKA = names('大阪', '大阪', 'Osaka');
const KYOTO = names('京都', '京都', 'Kyoto');

export const WORLD_CORRIDORS: readonly WorldCorridor[] = [
  {
    corridor: TOKYO_CORE_SANDBOX_CORRIDOR_ID,
    sceneVersion: '2.0.0',
    cityId: 'tokyo-yamanote-west',
    region: 'kanto',
    city: names('东京', '東京', 'Tokyo'),
    line: names('JR 山手线', 'JR 山手線', 'JR Yamanote Line'),
    route: names('新宿 ⇄ 涩谷', '新宿 ⇄ 渋谷', 'Shinjuku ⇄ Shibuya'),
    platforms: 'elevated',
    train: true,
    startAnchorId: 'shinjuku',
    ridesOf: { region: 'kanto', lineId: 'sk:line:kanto:jr-east-yamanote' },
  },
  {
    corridor: 'yokohama-minatomirai',
    sceneVersion: '1.0.0',
    cityId: 'yokohama-minatomirai',
    region: 'kanto',
    city: names('横滨', '横浜', 'Yokohama'),
    line: names('港未来线', 'みなとみらい線', 'Minatomirai Line'),
    route: names('横滨 ⇄ 港未来', '横浜 ⇄ みなとみらい', 'Yokohama ⇄ Minatomirai'),
    platforms: 'underground',
    train: false,
    startAnchorId: 'yokohama-minatomirai-line',
    ridesOf: null,
  },
  {
    corridor: 'osaka-umeda-loop',
    sceneVersion: '1.0.0',
    cityId: 'osaka-umeda-loop',
    region: 'kansai',
    city: OSAKA,
    line: names('JR 大阪环状线', 'JR 大阪環状線', 'JR Osaka Loop Line'),
    route: names('福岛 ⇄ 天满', '福島 ⇄ 天満', 'Fukushima ⇄ Temma'),
    platforms: 'elevated',
    train: true,
    startAnchorId: 'osaka',
    ridesOf: { region: 'kansai', lineId: 'sk:line:kansai:jr-west-loop' },
  },
  {
    corridor: 'osaka-loop-line',
    sceneVersion: '1.0.0',
    cityId: 'osaka-loop-line',
    region: 'kansai',
    city: OSAKA,
    line: names('JR 大阪环状线', 'JR 大阪環状線', 'JR Osaka Loop Line'),
    route: names('全环 · 19 站', '全周 · 19 駅', 'Full loop · 19 stops'),
    platforms: 'elevated',
    train: true,
    startAnchorId: 'osaka',
    ridesOf: { region: 'kansai', lineId: 'sk:line:kansai:jr-west-loop' },
  },
  {
    corridor: 'osaka-namba',
    sceneVersion: '1.0.0',
    cityId: 'osaka-namba',
    region: 'kansai',
    city: OSAKA,
    line: names('大阪地铁千日前线', 'Osaka Metro 千日前線', 'Osaka Metro Sennichimae Line'),
    route: names('樱川 ⇄ 日本桥', '桜川 ⇄ 日本橋', 'Sakuragawa ⇄ Nippombashi'),
    platforms: 'underground',
    train: false,
    startAnchorId: 'namba',
    ridesOf: { region: 'kansai', lineId: 'sk:line:kansai:osaka-metro-sennichimae' },
  },
  {
    corridor: 'kyoto-station-shijo',
    sceneVersion: '1.0.0',
    cityId: 'kyoto-station-shijo',
    region: 'kansai',
    city: KYOTO,
    line: names('京都地铁乌丸线', '京都市営地下鉄 烏丸線', 'Kyoto Subway Karasuma Line'),
    route: names('京都 ⇄ 四条', '京都 ⇄ 四条', 'Kyoto ⇄ Shijo'),
    platforms: 'underground',
    train: false,
    startAnchorId: 'kyoto-subway',
    ridesOf: { region: 'kansai', lineId: 'sk:line:kansai:kyoto-subway-karasuma' },
  },
  {
    corridor: 'kyoto-hankyu-karasuma',
    sceneVersion: '1.0.0',
    cityId: 'kyoto-station-shijo',
    region: 'kansai',
    city: KYOTO,
    line: names('阪急京都线', '阪急京都線', 'Hankyu Kyoto Line'),
    route: names('乌丸 ⇄ 京都河原町', '烏丸 ⇄ 京都河原町', 'Karasuma ⇄ Kyoto-Kawaramachi'),
    platforms: 'underground',
    train: true,
    startAnchorId: 'karasuma',
    ridesOf: { region: 'kansai', lineId: 'sk:line:kansai:hankyu-kyoto' },
  },
  {
    corridor: 'nagoya-meieki-sakae',
    sceneVersion: '1.0.0',
    cityId: 'nagoya-meieki-sakae',
    region: null,
    city: names('名古屋', '名古屋', 'Nagoya'),
    line: names('名古屋地铁东山线', '名古屋市営地下鉄 東山線', 'Nagoya Subway Higashiyama Line'),
    route: names('名古屋 ⇄ 荣', '名古屋 ⇄ 栄', 'Nagoya ⇄ Sakae'),
    platforms: 'underground',
    train: false,
    startAnchorId: 'nagoya-subway',
    ridesOf: null,
  },
  {
    corridor: 'sapporo-chuo',
    sceneVersion: '1.0.0',
    cityId: 'sapporo-chuo',
    region: null,
    city: names('札幌', '札幌', 'Sapporo'),
    line: names('札幌地铁南北线', '札幌市営地下鉄 南北線', 'Sapporo Subway Namboku Line'),
    route: names('札幌 ⇄ 大通', 'さっぽろ ⇄ 大通', 'Sapporo ⇄ Odori'),
    platforms: 'underground',
    train: false,
    startAnchorId: 'sapporo-subway',
    ridesOf: null,
  },
];

export function getWorldCorridor(corridor: string | undefined): WorldCorridor | null {
  return WORLD_CORRIDORS.find((c) => c.corridor === corridor) ?? null;
}
