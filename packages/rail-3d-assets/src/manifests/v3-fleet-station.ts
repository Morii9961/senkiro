import type { V2SharedFleetKey } from './v2-shared-fleet.ts';

/** Metres, +X forward, +Y up, +Z right. Station origins lie on the walking surface. */
export const v3AssetProfile = {
  blenderVersion: '5.3.1',
  maxBytes: 32 * 1024 * 1024,
  dracoLevel: 8,
  positionBits: 16,
  license: 'original',
} as const;

type Vector3M = readonly [number, number, number];
type Door = `door_${'L' | 'R'}${1 | 2 | 3 | 4}_${'a' | 'b'}`;
export const v3DoorNodes = (['L', 'R'] as const).flatMap((side) =>
  ([1, 2, 3, 4] as const).flatMap((n) => [`door_${side}${n}_a`, `door_${side}${n}_b`] as const),
) satisfies Door[];

export const v3BaySockets = {
  socket_atos: [0, 3.5895, 0.864],
  socket_clock: [1.902, 3.5895, 0.864],
  socket_timing: [4.028, 3.5895, 0.864],
  socket_station_sign: [0, 3.5895, -0.842],
  socket_column_sign: [-3, 2.18, 0.138],
  socket_telespi: [3, 1.569, 0.138],
  socket_vending: [-4.587, 0, 0],
  socket_bench: [0, 0, 0],
  socket_repeater: [-4.061, 3.5895, 0.864],
  socket_stop_button: [-3, 1.218, 0.138],
  socket_bins: [4.806, 0, 0],
  socket_rack: [-1, 4.013, -1.221],
} as const satisfies Record<`socket_${string}`, Vector3M>;

// ATOS variants are mutually exclusive. Street lights belong on the ground;
// complete V2 trains and bridges retain their rail-top origins as alternatives.
export const v3SharedMounts = {
  atos16ThreeColor: 'socket_atos',
  atos16Full: 'socket_atos',
  atos24Full: 'socket_atos',
  atosFpdLcd: 'socket_atos',
  timingDisplay: 'socket_timing',
  stationClock: 'socket_clock',
  signalMast: 'socket_signal',
  conductorRepeater: 'socket_repeater',
  cableRack: 'socket_rack',
  telespiBox: 'socket_telespi',
  stopButton: 'socket_stop_button',
  vendingMachine: 'socket_vending',
  trashBins: 'socket_bins',
  streetMast: 'ground',
  luminaire: 'streetMast',
  viaductYamanote: 'railTop',
  viaductGinza: 'railTop',
  e235CabinBayV2: 'railTop',
  e235BogieDetail: 'railTop',
  e2330Consist: 'railTop',
  n700sSandboxConsist: 'railTop',
} as const satisfies Record<
  V2SharedFleetKey,
  keyof typeof v3BaySockets | 'socket_signal' | 'ground' | 'streetMast' | 'railTop'
>;

interface Car {
  readonly glbPath: `assets/glb/v3-fleet/e235-v3-${'lead' | 'mid' | 'car10'}.glb`;
  readonly bodyLengthM: 19.57 | 19.5;
  readonly doorCentersM: readonly [number, number, number, number];
  readonly requiredNodes: readonly string[];
}
interface Module {
  readonly glbPath: `assets/glb/v3-station/jp-${string}-v3.glb`;
  readonly anchorPlane: 'platform' | 'railTop';
  readonly pitchM: 12 | 24;
  readonly sockets: Readonly<Record<`socket_${string}`, Vector3M>>;
  readonly requiredNodes: readonly string[];
}

const commonCar = [
  'body_shell',
  'side_glazing',
  'sign_dest_side_L',
  'sign_dest_side_R',
  'bogie_front',
  'bogie_rear',
  'underfloor_equipment',
  'hvac_au737_center',
  'saloon_benches',
  'tsurikawa',
  'luggage_racks',
  'saloon_ceiling',
  'saloon_lcd_left',
  'saloon_lcd_right',
  'gangway_rear',
  'door_headers_and_sills',
  ...v3DoorNodes,
] as const;
const platform = [
  'paving',
  'tactile_tiles',
  'edge_grates',
  'riveted_truss',
  'standing_seam_roof',
  'twin_fluorescents',
  'cable_tray_pipes_pa',
] as const;

/** Representative door locations from docs/3d-research/e235-spec-and-doors.md.
 * Apply signed extras.strokeX to the rest translation, never accumulate frame deltas.
 * Runtime shadow flags must propagate to each opaque child mesh.
 */
export const v3Cars = {
  lead: {
    glbPath: 'assets/glb/v3-fleet/e235-v3-lead.glb',
    bodyLengthM: 19.57,
    doorCentersM: [6.72, 2.47, -2.47, -7.41],
    requiredNodes: [
      ...commonCar,
      'cab_front_assembly',
      'cab_windscreen',
      'cab_chin',
      'cab_wiper_aux_right',
      'cab_partition',
      'cab_sliding_door',
      'cab_partition_desk_seat',
      'cab_mfd_left',
      'cab_mfd_right',
      'cab_master_controller',
      'cab_wiper_left',
      'cab_wiper_right',
      'light_head_L',
      'light_head_R',
      'light_tail_L',
      'light_tail_R',
      'sign_dest_front',
    ],
  },
  mid: {
    glbPath: 'assets/glb/v3-fleet/e235-v3-mid.glb',
    bodyLengthM: 19.5,
    doorCentersM: [7.41, 2.47, -2.47, -7.41],
    requiredNodes: [...commonCar, 'gangway_front', 'pantograph_main'],
  },
  car10: {
    glbPath: 'assets/glb/v3-fleet/e235-v3-car10.glb',
    bodyLengthM: 19.5,
    doorCentersM: [6.72, 2.47, -2.47, -7.41],
    requiredNodes: [...commonCar, 'gangway_front'],
  },
} as const satisfies Record<string, Car>;

export const v3StationModules = {
  bay: {
    glbPath: 'assets/glb/v3-station/jp-platform-bay-v3.glb',
    anchorPlane: 'platform',
    pitchM: 12,
    requiredNodes: [...platform, 'hanger_rails'],
    sockets: v3BaySockets,
  },
  stair: {
    glbPath: 'assets/glb/v3-station/jp-platform-stair-escalator-v3.glb',
    anchorPlane: 'platform',
    pitchM: 12,
    requiredNodes: [
      ...platform,
      'stair_treads',
      'escalator_comb',
      'guardrails',
      'exit_lightbox',
      'occlusion_well',
    ],
    sockets: { socket_station_explorer: [-4.164, -3.84, 0] },
  },
  viaduct: {
    glbPath: 'assets/glb/v3-station/jp-viaduct-truss-v3.glb',
    anchorPlane: 'railTop',
    pitchM: 24,
    requiredNodes: ['concrete_box', 'steel_girders', 'acoustic_wall_and_ducts', 'catenary_portal'],
    sockets: { socket_signal: [8, 0, 3.743] },
  },
} as const satisfies Record<string, Module>;
