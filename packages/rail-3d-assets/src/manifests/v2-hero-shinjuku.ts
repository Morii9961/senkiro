import type { AtosHardwareSpecId } from '../materials-v2/atos-led-shader.ts';

type ShinjukuHero = {
  glbPath: `assets/glb/v2-hero-shinjuku/${string}.glb`;
  origin: {
    id: 'SJ-08';
    crs: 'EPSG:6677';
    eastM: number;
    northM: number;
    groundElevationTpM: number;
    localM: readonly [0, 0, 0];
  };
  clipBox: {
    id: 'shinjuku';
    widthM: 300;
    depthM: 300;
    center6677: { eastM: number; northM: number };
  };
  bytes: number;
  maxBytes: number;
  triangles: number;
  placedTriangles: number;
  draco: { compressionLevel: 8; positionQuantizationBits: 16 };
  atosSpecId: AtosHardwareSpecId;
  dynamicMaterialSlots: readonly string[];
  clockPivots: readonly string[];
  attachmentNodes: readonly string[];
  railTopElevationM: null;
  stop: null;
  doorAlignment: null;
  doorSyncAllowed: false;
};

// Right-handed metres, +X east, +Y up, +Z south. TP is the ground datum only.
// Platform and bridge heights are illustrative and must not drive train motion.
export const v2HeroShinjuku = {
  glbPath: 'assets/glb/v2-hero-shinjuku/shinjuku-hero.glb',
  origin: {
    id: 'SJ-08',
    crs: 'EPSG:6677',
    eastM: -12078.538,
    northM: -33985.805,
    groundElevationTpM: 31.4,
    localM: [0, 0, 0],
  },
  clipBox: {
    id: 'shinjuku',
    widthM: 300,
    depthM: 300,
    center6677: { eastM: -12075.234, northM: -34085.769 },
  },
  bytes: 2411408,
  maxBytes: 16_777_216,
  triangles: 275890,
  placedTriangles: 310202,
  draco: { compressionLevel: 8, positionQuantizationBits: 16 },
  atosSpecId: '24dot-fullcolor',
  dynamicMaterialSlots: ['ATOS_window_off', 'timing_window_off'],
  clockPivots: ['clock_hour', 'clock_minute', 'clock_second'],
  attachmentNodes: ['Service_yoke', 'Timing_bracket', 'rack_end', 'luminaire', 'lamp_socket'],
  railTopElevationM: null,
  stop: null,
  doorAlignment: null,
  doorSyncAllowed: false,
} as const satisfies ShinjukuHero;
