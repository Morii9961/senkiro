import { p4Fleet } from './p4-fleet.ts';

/**
 * Coarser levels of the Phase 4 trains. The GLBs live outside Git in the pack folder
 * `p4-fleet-lod/<series>/<version>/`; the near level is the original in `p4-fleet/`.
 * Entries between the series markers are written by tools/fleet-lod/build.ts.
 */
export type FleetLodLevel = 'near' | 'mid' | 'far';

export interface FleetLodNumbers {
  readonly triangles: number;
  /** Meshes times materials, as a plain glTF viewer draws them. */
  readonly draws: number;
  /** After the runtime has joined equal materials and all plain paints. */
  readonly mergedDraws: number;
  readonly vertices: number;
  /** Pictures unpacked to RGBA with mipmaps, when no other car shares them. */
  readonly textureBytes: number;
}

export interface FleetLodFile extends FleetLodNumbers {
  readonly file: string;
  readonly bytes: number;
  readonly sha256: string;
}

export interface FleetLodCar {
  /** The original these levels were made from. */
  readonly sourceSha256: string;
  readonly near: FleetLodNumbers;
  readonly mid: FleetLodFile;
  readonly far: FleetLodFile;
}

export interface FleetLodSeries {
  readonly packId: `p4-fleet-lod/${string}`;
  readonly version: string;
  /** Version of `p4-fleet/<series>` these levels belong to. */
  readonly sourceVersion: string;
  /**
   * Nodes of the original that a level no longer has, over all cars of the series. In `far` the
   * outside parts among them live on in `body_shell`, doors closed.
   */
  readonly droppedNodes: Readonly<Record<'mid' | 'far', readonly string[]>>;
  readonly cars: Readonly<Record<string, FleetLodCar>>;
}

/** Distance from the eye to the middle of a car from which on a level is good enough, metres. */
export const fleetLodFromM = { near: 0, mid: 30, far: 80 } as const;
/** Share of the distance a car has to come back before the finer level returns. */
export const fleetLodHysteresis = 0.1;

const ORDER: readonly FleetLodLevel[] = ['near', 'mid', 'far'];

/** Level for a car at `distanceM`; `current` keeps it from flickering at the border. */
export function pickFleetLod(distanceM: number, current?: FleetLodLevel): FleetLodLevel {
  const held = current ? ORDER.indexOf(current) : -1;
  let level: FleetLodLevel = 'near';
  ORDER.forEach((l, i) => {
    if (distanceM >= fleetLodFromM[l] * (i <= held ? 1 - fleetLodHysteresis : 1)) {
      level = l;
    }
  });
  return level;
}

/**
 * Path of a car below the pack root. `file` is the name of the original without `.glb`. Null when
 * there is no such level for this version of the train, so that the caller decides what to do.
 */
export function fleetLodPath(
  pack: { readonly series: string; readonly version: string },
  file: string,
  level: FleetLodLevel,
): string | null {
  const car = Object.entries(p4Fleet[pack.series]?.cars ?? {}).find(
    ([, c]) => c.file === `${file}.glb`,
  );
  if (level === 'near') {
    return `p4-fleet/${pack.series}/${pack.version}/${file}.glb`;
  }
  const lod = p4FleetLod[pack.series];
  const entry = car && lod?.cars[car[0]];
  return entry && lod.sourceVersion === pack.version
    ? `${lod.packId}/${lod.version}/${entry[level].file}`
    : null;
}

/** Whether a node of the original is still there, under its own name, in a level. */
export function fleetLodHasNode(series: string, level: FleetLodLevel, node: string): boolean {
  return level === 'near' || !p4FleetLod[series]?.droppedNodes[level].includes(node);
}

export const p4FleetLod: Readonly<Record<string, FleetLodSeries>> = {
  // jr-east-e233-0
  'jr-east-e233-0': {
    packId: 'p4-fleet-lod/jr-east-e233-0',
    version: '2026.12.26-2',
    sourceVersion: '2026.12.25-1',
    droppedNodes: {
      mid: [
        'luggage_racks',
        'saloon_end_front',
        'saloon_end_rear',
        'saloon_fittings',
        'toilet_door',
        'toilet_interior',
        'toilet_module',
        'tsurikawa',
      ],
      far: [
        'cab_front_assembly',
        'cab_interior',
        'cab_master_controller',
        'cab_mfd_aux',
        'cab_mfd_left',
        'cab_mfd_right',
        'cab_partition',
        'cab_partition_desk_seat',
        'cab_reverser',
        'cab_seat',
        'cab_sliding_door',
        'cab_windscreen',
        'cab_wiper_center',
        'cab_wiper_left',
        'cab_wiper_right',
        'deck_glazing',
        'deck_shell',
        'door_L1_a',
        'door_L1_b',
        'door_L2_a',
        'door_L2_b',
        'door_L3_a',
        'door_L3_b',
        'door_L4_a',
        'door_L4_b',
        'door_R1_a',
        'door_R1_b',
        'door_R2_a',
        'door_R2_b',
        'door_R3_a',
        'door_R3_b',
        'door_R4_a',
        'door_R4_b',
        'door_headers_and_sills',
        'gangway_door_front',
        'gangway_door_rear',
        'gangway_door_saloon_front',
        'gangway_door_saloon_rear',
        'gangway_front',
        'gangway_rear',
        'hvac_center',
        'hvac_front',
        'hvac_rear',
        'luggage_racks',
        'pantograph_main',
        'pantograph_second',
        'saloon_benches',
        'saloon_ceiling',
        'saloon_end_front',
        'saloon_end_rear',
        'saloon_fittings',
        'saloon_floor',
        'saloon_lcd_end_front',
        'saloon_lcd_end_rear',
        'saloon_lcd_left',
        'saloon_lcd_right',
        'saloon_lcd_walls',
        'side_glazing',
        'toilet_door',
        'toilet_interior',
        'toilet_module',
        'tsurikawa',
        'underfloor_equipment',
      ],
    },
    cars: {
      lead: {
        sourceSha256: 'a3dad0ce05d974202903c6706f51ee62633a70c85c41d32efd499c6578f19506',
        near: {
          triangles: 561964,
          draws: 403,
          mergedDraws: 47,
          vertices: 882501,
          textureBytes: 212547928,
        },
        mid: {
          file: 'lead.mid.glb',
          bytes: 1631156,
          sha256: '30e37fed2fb247e114068bf20d2e085b954ba6efbbd6d1065847c752ccfb2e8f',
          triangles: 65125,
          draws: 353,
          mergedDraws: 45,
          vertices: 79877,
          textureBytes: 17688872,
        },
        far: {
          file: 'lead.far.glb',
          bytes: 333600,
          sha256: '17bd0120092ac080cd0d2d9cf0c362bd3ca586c7e5de4033688e6fd2b114052a',
          triangles: 31641,
          draws: 86,
          mergedDraws: 20,
          vertices: 56851,
          textureBytes: 1725780,
        },
      },
      mid: {
        sourceSha256: '6bb034222472fc8c88c00872dea85e63f2ada2bcb83b7f9218c02d80acde3494',
        near: {
          triangles: 531922,
          draws: 325,
          mergedDraws: 36,
          vertices: 887217,
          textureBytes: 189392012,
        },
        mid: {
          file: 'mid.mid.glb',
          bytes: 1411460,
          sha256: '39f8028a6d7313fe2db4d0b1271dce46c240d549694e856116d067893b171ff3',
          triangles: 51268,
          draws: 273,
          mergedDraws: 34,
          vertices: 62055,
          textureBytes: 16028632,
        },
        far: {
          file: 'mid.far.glb',
          bytes: 263500,
          sha256: '2e6a3991b1653f282e91126cc6351fb28d793aa6bf945c2ea10b67fe23554807',
          triangles: 24050,
          draws: 61,
          mergedDraws: 15,
          vertices: 42046,
          textureBytes: 1594700,
        },
      },
      'green-4': {
        sourceSha256: '90ea3d898b72e1cd1986b685c03d466441e65cce00705f46765a63027d0ff889',
        near: {
          triangles: 498326,
          draws: 268,
          mergedDraws: 32,
          vertices: 757386,
          textureBytes: 159492592,
        },
        mid: {
          file: 'green-4.mid.glb',
          bytes: 1464732,
          sha256: 'f4783081cfc0fddf8503a0fa9cee6801d12b4ee4369372f543363dfceff3d028',
          triangles: 50649,
          draws: 203,
          mergedDraws: 29,
          vertices: 65123,
          textureBytes: 14964008,
        },
        far: {
          file: 'green-4.far.glb',
          bytes: 246816,
          sha256: '6b97a51ac8fced7ff73fd0635ac0f1994ef675acd05f0605649f8e043dcc23fe',
          triangles: 23405,
          draws: 56,
          mergedDraws: 14,
          vertices: 35937,
          textureBytes: 1594700,
        },
      },
      'green-5': {
        sourceSha256: '07dd181838d192c36355cfe4c5bb5a966c78c3b9c73281187e2f9fd6a4d6d723',
        near: {
          triangles: 541310,
          draws: 257,
          mergedDraws: 32,
          vertices: 816048,
          textureBytes: 159492592,
        },
        mid: {
          file: 'green-5.mid.glb',
          bytes: 1487392,
          sha256: '87e760b32f0661e55bc55de9d7f5fe92e861f784c2f7567f8d7b8808aaa7e4d4',
          triangles: 53502,
          draws: 208,
          mergedDraws: 29,
          vertices: 69418,
          textureBytes: 14964008,
        },
        far: {
          file: 'green-5.far.glb',
          bytes: 252540,
          sha256: '921d1325f943d1d2c2cd703542b0a0242e6745eefca56d21ab8fdb5418b51936',
          triangles: 24795,
          draws: 56,
          mergedDraws: 14,
          vertices: 37878,
          textureBytes: 1594700,
        },
      },
      'mid-toilet': {
        sourceSha256: '75a7572eb881462d406e31a78f13fbbfd73859dc91941fb5582e3cb9bdd09ae0',
        near: {
          triangles: 497674,
          draws: 338,
          mergedDraws: 34,
          vertices: 841304,
          textureBytes: 181003408,
        },
        mid: {
          file: 'mid-toilet.mid.glb',
          bytes: 1297004,
          sha256: '8faf2d595b1f4d64e44160eb99d4b4c0e96138345ad1fd2fce96028eb0aee7f0',
          triangles: 46691,
          draws: 265,
          mergedDraws: 31,
          vertices: 55465,
          textureBytes: 14980060,
        },
        far: {
          file: 'mid-toilet.far.glb',
          bytes: 248612,
          sha256: 'c4f78d6baffeb44ff1e797d113225fd39c325504979223fbf651d518162171f2',
          triangles: 22369,
          draws: 57,
          mergedDraws: 14,
          vertices: 39104,
          textureBytes: 1594700,
        },
      },
      'mid-pantograph': {
        sourceSha256: 'aafc05a13f2471edd102f5cd1fea0ee43cb72835591748d8d7f266d4c2bb0542',
        near: {
          triangles: 547438,
          draws: 331,
          mergedDraws: 36,
          vertices: 906605,
          textureBytes: 189392012,
        },
        mid: {
          file: 'mid-pantograph.mid.glb',
          bytes: 1429304,
          sha256: '792250424a4be1437c102138a448897f4fdae794131e54d552ed22706a9bbe46',
          triangles: 53849,
          draws: 279,
          mergedDraws: 34,
          vertices: 64856,
          textureBytes: 16028632,
        },
        far: {
          file: 'mid-pantograph.far.glb',
          bytes: 271464,
          sha256: 'a8dbf545c27adec790940011dd260e0641c90a9b6ce24bfb7a9fc7f1b4f98e64',
          triangles: 25175,
          draws: 62,
          mergedDraws: 15,
          vertices: 44287,
          textureBytes: 1594700,
        },
      },
      'mid-pantograph-spare': {
        sourceSha256: '83f8d20bdb2512b6ffde2e03b3602f81aca585ce351bd260bea9172d029f32dd',
        near: {
          triangles: 559670,
          draws: 335,
          mergedDraws: 36,
          vertices: 918869,
          textureBytes: 189392012,
        },
        mid: {
          file: 'mid-pantograph-spare.mid.glb',
          bytes: 1442784,
          sha256: '43c14bc2c53364efab71e610ed2bc52ac88ffc4b7a2fda481fdae4111b7429b3',
          triangles: 55995,
          draws: 283,
          mergedDraws: 34,
          vertices: 67116,
          textureBytes: 16028632,
        },
        far: {
          file: 'mid-pantograph-spare.far.glb',
          bytes: 276372,
          sha256: '663f96b896007a81e7bf4bc47f055c9958b272dfae537d60ef9cc227af631fbb',
          triangles: 25902,
          draws: 62,
          mergedDraws: 15,
          vertices: 45758,
          textureBytes: 1594700,
        },
      },
      'lead-rear': {
        sourceSha256: 'ad084cd73e849a6c996435f8bb061721e5fe5addb4be34ed6b8622617b8b9950',
        near: {
          triangles: 561964,
          draws: 403,
          mergedDraws: 47,
          vertices: 882485,
          textureBytes: 212547928,
        },
        mid: {
          file: 'lead-rear.mid.glb',
          bytes: 1631008,
          sha256: 'd178bb7a7e27edc5fdce96402f7a12ced9acac0cd712a95ddc7a47e4e72ded3d',
          triangles: 65098,
          draws: 353,
          mergedDraws: 45,
          vertices: 79839,
          textureBytes: 17688872,
        },
        far: {
          file: 'lead-rear.far.glb',
          bytes: 333684,
          sha256: 'c92db20e4223b2ac3fc870ef2e3198d7bd0feb05fea805501488d08202ac2a1d',
          triangles: 31643,
          draws: 86,
          mergedDraws: 20,
          vertices: 56841,
          textureBytes: 1725780,
        },
      },
    },
  },
  // end jr-east-e233-0
  // jr-east-e235-1000
  'jr-east-e235-1000': {
    packId: 'p4-fleet-lod/jr-east-e235-1000',
    version: '2026.12.26-2',
    sourceVersion: '2026.12.26-1',
    droppedNodes: {
      mid: [
        'luggage_racks',
        'saloon_end_front',
        'saloon_end_rear',
        'saloon_fittings',
        'toilet_door',
        'toilet_interior',
        'toilet_module',
        'tsurikawa',
      ],
      far: [
        'cab_chin',
        'cab_electrical_coupler',
        'cab_front_assembly',
        'cab_interior',
        'cab_master_controller',
        'cab_mfd_aux',
        'cab_mfd_left',
        'cab_mfd_right',
        'cab_partition',
        'cab_partition_desk_seat',
        'cab_reverser',
        'cab_seat',
        'cab_sliding_door',
        'cab_windscreen',
        'cab_wiper_aux_right',
        'cab_wiper_left',
        'cab_wiper_right',
        'deck_glazing',
        'deck_shell',
        'door_L1_a',
        'door_L1_b',
        'door_L2_a',
        'door_L2_b',
        'door_L3_a',
        'door_L3_b',
        'door_L4_a',
        'door_L4_b',
        'door_R1_a',
        'door_R1_b',
        'door_R2_a',
        'door_R2_b',
        'door_R3_a',
        'door_R3_b',
        'door_R4_a',
        'door_R4_b',
        'door_headers_and_sills',
        'gangway_door_front',
        'gangway_door_rear',
        'gangway_front',
        'gangway_rear',
        'hvac_au737_center',
        'hvac_au742_front',
        'hvac_au742_rear',
        'luggage_racks',
        'pantograph_main',
        'saloon_benches',
        'saloon_ceiling',
        'saloon_end_front',
        'saloon_end_rear',
        'saloon_fittings',
        'saloon_floor',
        'saloon_lcd_end_front',
        'saloon_lcd_end_rear',
        'saloon_lcd_left',
        'saloon_lcd_right',
        'saloon_lcd_wall_left',
        'saloon_lcd_wall_right',
        'saloon_lcd_walls',
        'side_glazing',
        'toilet_door',
        'toilet_interior',
        'toilet_module',
        'tsurikawa',
        'underfloor_equipment',
      ],
    },
    cars: {
      lead: {
        sourceSha256: 'ead8e1e647d9824cbedf0d1a1d4f48754354fe3f8c963179e83bd50dd339fc68',
        near: {
          triangles: 445867,
          draws: 376,
          mergedDraws: 48,
          vertices: 536221,
          textureBytes: 213149616,
        },
        mid: {
          file: 'lead.mid.glb',
          bytes: 1482924,
          sha256: 'beed3a2bd659037a803db7c88a788d1109922a24480ad2e24b9c0101f543d5bf',
          triangles: 54619,
          draws: 331,
          mergedDraws: 43,
          vertices: 73930,
          textureBytes: 17826376,
        },
        far: {
          file: 'lead.far.glb',
          bytes: 324224,
          sha256: 'cc0770541e2194de81e0ee35661eb40fb2e4d5c49e269e195b4e060511bd060f',
          triangles: 27253,
          draws: 83,
          mergedDraws: 23,
          vertices: 51123,
          textureBytes: 2052444,
        },
      },
      mid: {
        sourceSha256: '24d799fd5781746be72ea9773c154721c505e5ea957c905eecea16f737e9bce2',
        near: {
          triangles: 394970,
          draws: 281,
          mergedDraws: 35,
          vertices: 479991,
          textureBytes: 181271652,
        },
        mid: {
          file: 'mid.mid.glb',
          bytes: 1226852,
          sha256: '578b7c7cb0e0b4ea78bf1aef85eef30fa7812954202edcb35b3eb87017cf2358',
          triangles: 40316,
          draws: 251,
          mergedDraws: 31,
          vertices: 53583,
          textureBytes: 14658136,
        },
        far: {
          file: 'mid.far.glb',
          bytes: 238108,
          sha256: '03b9301de13eca5a4c6be3808774b7ddd67b6ef5573db5ff8db496221a66a3be',
          triangles: 18529,
          draws: 59,
          mergedDraws: 15,
          vertices: 34065,
          textureBytes: 1594700,
        },
      },
      'mid-pantograph': {
        sourceSha256: 'c2c7e2da559e087581c9e351c8064dd8b004db320abe8e11e3796bc6eb28aa74',
        near: {
          triangles: 419722,
          draws: 291,
          mergedDraws: 35,
          vertices: 505762,
          textureBytes: 181271652,
        },
        mid: {
          file: 'mid-pantograph.mid.glb',
          bytes: 1250940,
          sha256: '5030c28fbb93bda1af68e22a21053f4a01bcd6b24e1dbdc0ceae2f6395a747be',
          triangles: 43663,
          draws: 261,
          mergedDraws: 31,
          vertices: 57838,
          textureBytes: 14658136,
        },
        far: {
          file: 'mid-pantograph.far.glb',
          bytes: 246612,
          sha256: '47452a035fe0dbcfcb9b7bf4c66e50738e20d02f0a8256897b6cb5865f53a826',
          triangles: 19479,
          draws: 60,
          mergedDraws: 15,
          vertices: 36231,
          textureBytes: 1594700,
        },
      },
      'green-4': {
        sourceSha256: '0a2a93c8af0707605dcb8764267ce4f740ef08ac9089109eb1d79c6c97e8e251',
        near: {
          triangles: 453898,
          draws: 189,
          mergedDraws: 33,
          vertices: 732562,
          textureBytes: 163391764,
        },
        mid: {
          file: 'green-4.mid.glb',
          bytes: 1364344,
          sha256: 'c4ae1852a5c190e10b47db5f2fa950a9efa038bdecc97e11b708e69f8d1b5f56',
          triangles: 51568,
          draws: 155,
          mergedDraws: 29,
          vertices: 68190,
          textureBytes: 14825536,
        },
        far: {
          file: 'green-4.far.glb',
          bytes: 261844,
          sha256: 'cb12116bae0989ede14d9d80856ebf4e13ab1b45ad3fe63e9e84b49bb0269358',
          triangles: 24746,
          draws: 59,
          mergedDraws: 14,
          vertices: 39165,
          textureBytes: 1594700,
        },
      },
      'green-5': {
        sourceSha256: '6a12e314e21c0696e90b9726d3c455df28a0d647025d65b13cc5214a5c26c9b7',
        near: {
          triangles: 458482,
          draws: 206,
          mergedDraws: 31,
          vertices: 734249,
          textureBytes: 158094492,
        },
        mid: {
          file: 'green-5.mid.glb',
          bytes: 1360828,
          sha256: 'a46bc4d3daba413b188c6f82bc1704f5a0c4bfc5757aac23777a061435e5d3e3',
          triangles: 50490,
          draws: 155,
          mergedDraws: 28,
          vertices: 66982,
          textureBytes: 14614484,
        },
        far: {
          file: 'green-5.far.glb',
          bytes: 258304,
          sha256: '35dffa57f94f7ad8a8afa273e344bf0e76664e14d1533f9406fa0017c58111a6',
          triangles: 23774,
          draws: 60,
          mergedDraws: 14,
          vertices: 37862,
          textureBytes: 1594700,
        },
      },
    },
  },
  // end jr-east-e235-1000
  // new series go above
};
