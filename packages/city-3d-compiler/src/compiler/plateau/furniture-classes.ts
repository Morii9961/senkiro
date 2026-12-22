/**
 * Which PLATEAU `frn:CityFurniture` features become street instances. The function code list mixes
 * free-standing objects with painted road markings, fences, manholes and stairways; only objects
 * that stand on a single point are instanced. Classification uses the dataset's own code-list
 * labels, so it applies to every city; everything else is counted in the pack manifest.
 */

export interface FurnitureClass {
  readonly kind: 'streetlight' | 'furniture';
  readonly variant: number;
}

/** `INST.variant` of street furniture (OSM and PLATEAU sources share the numbering). */
export const FURNITURE_VARIANTS = {
  bench: 1,
  vending_machine: 2,
  waste_basket: 3,
  post_box: 4,
  telephone: 5,
  fire_hydrant: 6,
  bus_stop: 7,
  bicycle_parking: 8,
  pole: 9,
  traffic_signal: 10,
  road_sign: 11,
  notice_board: 12,
  advertising_sign: 13,
} as const;

const RULES: readonly (readonly [RegExp, FurnitureClass])[] = [
  [/照明|街灯|街路灯/, { kind: 'streetlight', variant: 0 }],
  [/信号機/, { kind: 'furniture', variant: FURNITURE_VARIANTS.traffic_signal }],
  [/標識/, { kind: 'furniture', variant: FURNITURE_VARIANTS.road_sign }],
  [/停留所/, { kind: 'furniture', variant: FURNITURE_VARIANTS.bus_stop }],
  [/電話ボックス/, { kind: 'furniture', variant: FURNITURE_VARIANTS.telephone }],
  [/掲示板/, { kind: 'furniture', variant: FURNITURE_VARIANTS.notice_board }],
  [/看板（自立式）/, { kind: 'furniture', variant: FURNITURE_VARIANTS.advertising_sign }],
  [/ベンチ/, { kind: 'furniture', variant: FURNITURE_VARIANTS.bench }],
  [/郵便ポスト/, { kind: 'furniture', variant: FURNITURE_VARIANTS.post_box }],
  [/消火栓/, { kind: 'furniture', variant: FURNITURE_VARIANTS.fire_hydrant }],
  [/^柱$|電柱/, { kind: 'furniture', variant: FURNITURE_VARIANTS.pole }],
];

/** `null` for anything that is not a free-standing object (or has no resolvable label). */
export function classifyFurniture(functionLabel: string | null): FurnitureClass | null {
  if (functionLabel === null) {
    return null;
  }
  return RULES.find(([pattern]) => pattern.test(functionLabel))?.[1] ?? null;
}
