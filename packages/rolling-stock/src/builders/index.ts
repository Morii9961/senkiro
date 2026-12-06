import { BoxGeometry, Group } from 'three';
import { getRollingStockById } from '../catalog.ts';
import type { LodLevel, RollingStockCatalogItem } from '../types.ts';
import { addJr223Face, addJr225Face, addKeihan8000Face, type FaceFrame } from './faces.ts';
import {
  addBogies,
  addDoorsAndWindows,
  addPart,
  addRoofEquipment,
  addSymmetricStripe,
  createLoftedHullGeometry,
  createMaterialBank,
  type MaterialBank,
  measureObjectTrianglesAndBounds,
} from './primitives.ts';
import type { BuiltVehicleAsset, HullStation } from './types.ts';

export type { BuiltVehicleAsset } from './types.ts';

function addCabLamps(
  group: Group,
  xFront: number,
  yHead: number,
  yTail: number,
  zSpacing: number,
  materials: MaterialBank,
  lod: LodLevel,
  tiltZ = 0,
): void {
  if (lod === 'low') {
    return;
  }
  const headGeo = new BoxGeometry(0.08, 0.14, 0.24);
  addPart(
    group,
    'Headlight_L',
    headGeo,
    materials.headlight,
    [xFront, yHead, -zSpacing],
    [0, 0, tiltZ],
  );
  addPart(
    group,
    'Headlight_R',
    headGeo.clone(),
    materials.headlight,
    [xFront, yHead, zSpacing],
    [0, 0, tiltZ],
  );
  if (lod === 'high') {
    const tailGeo = new BoxGeometry(0.06, 0.1, 0.18);
    addPart(
      group,
      'Taillight_L',
      tailGeo,
      materials.taillight,
      [xFront, yTail, -(zSpacing + 0.12)],
      [0, 0, tiltZ],
    );
    addPart(
      group,
      'Taillight_R',
      tailGeo.clone(),
      materials.taillight,
      [xFront, yTail, zSpacing + 0.12],
      [0, 0, tiltZ],
    );
    const coupler = new BoxGeometry(0.45, 0.22, 0.28);
    addPart(group, 'Coupler_Front', coupler, materials.metalDark, [xFront + 0.08, 0.72, 0]);
  }
}

function buildCommuterOrSubwayBody(
  item: RollingStockCatalogItem,
  lod: LodLevel,
  options: {
    lengthM: number;
    widthM: number;
    floorY: number;
    bodyTopY: number;
    cabSlopeM: number;
    highHeadlight?: boolean;
    twoToneSplitY?: number;
    gangwayFrame?: boolean;
    metallicBody?: boolean;
    continuousWindows?: boolean;
    doorsPerSide?: number;
    streamlinedHvac?: boolean;
    /** `custom`: skip the generic cab face so a series-specific face can be added. */
    face?: 'generic' | 'custom';
    belts?: boolean;
  },
): Group {
  const group = new Group();
  group.name = `${item.id}_${lod}`;
  const materials = createMaterialBank({
    ...item.livery,
    metallicBody: options.metallicBody ?? false,
  });

  const halfL = options.lengthM / 2;
  const halfW = options.widthM / 2;
  const detailed = lod === 'high';

  const stations: HullStation[] = [
    {
      x: -halfL,
      halfWidth: halfW,
      yBottom: options.floorY,
      yTop: options.bodyTopY,
      roofCrown: 0.28,
      cheekSlope: 0.24,
    },
    {
      x: halfL - 1.6,
      halfWidth: halfW,
      yBottom: options.floorY,
      yTop: options.bodyTopY,
      roofCrown: 0.28,
      cheekSlope: 0.24,
    },
    {
      x: halfL - options.cabSlopeM * 0.25,
      halfWidth: halfW * 0.96,
      yBottom: options.floorY + 0.04,
      yTop: options.bodyTopY - 0.06,
      roofCrown: 0.22,
      cheekSlope: 0.28,
    },
    {
      x: halfL,
      halfWidth: halfW * 0.88,
      yBottom: options.floorY + 0.08,
      yTop: options.bodyTopY - 0.14,
      roofCrown: 0.12,
      cheekSlope: 0.3,
    },
  ];
  const bodyGeo = createLoftedHullGeometry(stations, detailed);
  addPart(group, 'CarBody', bodyGeo, materials.body, [0, 0, 0]);

  if (options.twoToneSplitY !== undefined) {
    const upperH = options.bodyTopY - options.twoToneSplitY;
    const upperGeo = new BoxGeometry(options.lengthM - 0.4, upperH, options.widthM + 0.02);
    addPart(group, 'UpperTwoTone', upperGeo, materials.accentPrimary, [
      -0.12,
      options.twoToneSplitY + upperH / 2,
      0,
    ]);
  }

  // Side livery stripes
  const stripeLen = options.lengthM - 1.4;
  const belts = options.belts ?? true;
  if (belts) {
    addSideBelts(group, item, options, stripeLen, halfW, materials);
  }

  if ((options.face ?? 'generic') === 'generic') {
    addGenericCabFace(group, lod, options, halfL, halfW, materials);
  }

  addDoorsAndWindows(group, lod, {
    xStart: -halfL + 0.4,
    xEnd: halfL - 1.6,
    halfWidth: halfW,
    floorY: options.floorY,
    windowY: options.floorY + 1.56,
    windowHeight: 0.76,
    doorsPerSide: options.doorsPerSide ?? item.dimensionsMm.doorsPerSide ?? 3,
    doorHeight: 1.86,
    doorWidth: 1.25,
    materials,
    continuousWindowBand: options.continuousWindows ?? false,
  });

  addBogies(group, lod, {
    bogieCentersX: [-(halfL - 3.1), halfL - 3.1],
    trackGaugeM: (item.dimensionsMm.trackGaugeMm ?? 1067) / 1000,
    yBase: 0,
    wheelRadius: 0.43,
    materials,
  });

  addRoofEquipment(group, lod, {
    xCenter: -0.5,
    roofTopY: options.bodyTopY + 0.26,
    hasPantograph: item.hasPantograph,
    pantographX: -(halfL - 2.6),
    streamlinedHvac: options.streamlinedHvac ?? false,
    materials,
  });

  return group;
}

interface CommuterOptions {
  lengthM: number;
  widthM: number;
  floorY: number;
  bodyTopY: number;
  cabSlopeM: number;
  highHeadlight?: boolean;
  gangwayFrame?: boolean;
}

function addSideBelts(
  group: Group,
  item: RollingStockCatalogItem,
  options: CommuterOptions,
  stripeLen: number,
  halfW: number,
  materials: MaterialBank,
): void {
  addSymmetricStripe(
    group,
    'BeltPrimary',
    -0.25,
    stripeLen,
    options.floorY + 0.84,
    0.2,
    halfW,
    materials.accentPrimary,
  );
  if (item.livery.accentSecondary) {
    addSymmetricStripe(
      group,
      'BeltSecondary',
      -0.25,
      stripeLen,
      options.floorY + 0.68,
      0.09,
      halfW,
      materials.accentSecondary,
    );
  }
}

function addGenericCabFace(
  group: Group,
  lod: LodLevel,
  options: CommuterOptions,
  halfL: number,
  halfW: number,
  materials: MaterialBank,
): void {
  const frontX = halfL - 0.04;
  const tilt = -Math.atan2(options.cabSlopeM, 2.2);
  const cabMaskGeo = new BoxGeometry(0.14, 1.85, halfW * 1.72);
  addPart(
    group,
    'CabMask',
    cabMaskGeo,
    materials.cabMask,
    [frontX, options.floorY + 1.25, 0],
    [0, 0, tilt],
  );

  const frontGlassGeo = new BoxGeometry(0.16, 0.85, halfW * 1.48);
  addPart(
    group,
    'CabWindscreen',
    frontGlassGeo,
    materials.glass,
    [frontX + 0.02, options.floorY + 1.62, 0],
    [0, 0, tilt],
  );

  if (options.gangwayFrame && lod !== 'low') {
    const gangway = new BoxGeometry(0.18, 1.48, 0.56);
    addPart(
      group,
      'CabGangway',
      gangway,
      materials.body,
      [frontX + 0.02, options.floorY + 1.15, 0],
      [0, 0, tilt],
    );
  }

  const headY = options.highHeadlight ? options.floorY + 2.08 : options.floorY + 0.72;
  addCabLamps(
    group,
    frontX + 0.06,
    headY,
    options.floorY + 0.65,
    halfW * 0.58,
    materials,
    lod,
    tilt,
  );
}

function buildJr281Haruka(item: RollingStockCatalogItem, lod: LodLevel): Group {
  const group = new Group();
  group.name = `${item.id}_${lod}`;
  const materials = createMaterialBank(item.livery);
  const detailed = lod === 'high';

  // Streamlined airport express lead car (20.5m)
  const stations: HullStation[] = [
    { x: -10.2, halfWidth: 1.46, yBottom: 0.95, yTop: 3.35, roofCrown: 0.3, cheekSlope: 0.25 },
    { x: 6.2, halfWidth: 1.46, yBottom: 0.95, yTop: 3.35, roofCrown: 0.3, cheekSlope: 0.25 },
    { x: 8.6, halfWidth: 1.4, yBottom: 0.92, yTop: 3.05, roofCrown: 0.22, cheekSlope: 0.35 },
    { x: 10.3, halfWidth: 1.15, yBottom: 0.92, yTop: 2.22, roofCrown: 0.14, cheekSlope: 0.35 },
  ];
  addPart(
    group,
    'CarBody_Streamlined',
    createLoftedHullGeometry(stations, detailed),
    materials.body,
    [0, 0, 0],
  );

  // Photo VEH-281-01 (2016 livery): navy lower edge and split navy front skirt; no gold line.
  addSymmetricStripe(group, 'NavySkirt', -1.2, 17.6, 1.16, 0.38, 1.46, materials.accentPrimary);
  for (const side of [-1, 1]) {
    addPart(
      group,
      `NavyFrontSkirt_${side}`,
      new BoxGeometry(0.7, 0.5, 0.95),
      materials.accentPrimary,
      [10.05, 0.82, side * 0.62],
    );
  }

  // Wide dark wraparound windscreen on the rounded nose
  const visorStations: HullStation[] = [
    { x: 6.45, halfWidth: 1.26, yBottom: 2.4, yTop: 3.31, roofCrown: 0.27, cheekSlope: 0.25 },
    { x: 8.45, halfWidth: 1.14, yBottom: 2.08, yTop: 3.09, roofCrown: 0.25, cheekSlope: 0.25 },
    { x: 9.6, halfWidth: 0.96, yBottom: 1.86, yTop: 2.62, roofCrown: 0.19, cheekSlope: 0.22 },
  ];
  addPart(
    group,
    'HarukaCabGlass',
    createLoftedHullGeometry(visorStations, detailed),
    materials.glass,
    [0, 0, 0],
  );
  // Navy cap over the cab, wrapping the top of the windscreen
  const capStations: HullStation[] = [
    { x: 5.6, halfWidth: 1.5, yBottom: 3.12, yTop: 3.38, roofCrown: 0.31, cheekSlope: 0.25 },
    { x: 8.2, halfWidth: 1.44, yBottom: 2.92, yTop: 3.16, roofCrown: 0.27, cheekSlope: 0.25 },
    { x: 9.3, halfWidth: 1.24, yBottom: 2.62, yTop: 2.86, roofCrown: 0.22, cheekSlope: 0.22 },
  ];
  addPart(
    group,
    'HarukaNavyCap',
    createLoftedHullGeometry(capStations, detailed),
    materials.accentPrimary,
    [0, 0, 0],
  );
  // White centre gangway door splitting the windscreen and running down the nose,
  // backed by a thin dark seam frame so the door outline stays legible on the white hull.
  addPart(
    group,
    'HarukaCentreDoorFrameUpper',
    new BoxGeometry(3.22, 0.11, 0.56),
    materials.underframe,
    [8.14, 2.84, 0],
    [0, 0, -0.27],
  );
  addPart(
    group,
    'HarukaCentreDoor',
    new BoxGeometry(3.2, 0.13, 0.44),
    materials.body,
    [8.16, 2.86, 0],
    [0, 0, -0.27],
  );
  addPart(
    group,
    'HarukaCentreDoorFrameLower',
    new BoxGeometry(0.12, 1.14, 0.56),
    materials.underframe,
    [10.02, 1.95, 0],
    [0, 0, -0.45],
  );
  addPart(
    group,
    'HarukaCentreDoorLower',
    new BoxGeometry(0.14, 1.1, 0.44),
    materials.body,
    [10.05, 1.96, 0],
    [0, 0, -0.45],
  );
  if (lod !== 'low') {
    for (const side of [-1, 1]) {
      addPart(
        group,
        `HarukaLampBezel_${side}`,
        new BoxGeometry(0.08, 0.22, 0.48),
        materials.cabMask,
        [10.3, 1.62, side * 0.7],
        [0, 0, -0.4],
      );
      addPart(
        group,
        `HarukaLamp_${side}`,
        new BoxGeometry(0.09, 0.14, 0.38),
        materials.headlight,
        [10.34, 1.62, side * 0.7],
        [0, 0, -0.4],
      );
    }
  }

  addDoorsAndWindows(group, lod, {
    xStart: -9.8,
    xEnd: 6.0,
    halfWidth: 1.46,
    floorY: 0.98,
    windowY: 2.48,
    windowHeight: 0.74,
    doorsPerSide: 2,
    doorHeight: 1.82,
    doorWidth: 1.05,
    materials,
    continuousWindowBand: true,
  });

  addBogies(group, lod, {
    bogieCentersX: [-6.8, 6.4],
    trackGaugeM: 1.067,
    yBase: 0,
    wheelRadius: 0.43,
    materials,
  });

  addRoofEquipment(group, lod, {
    xCenter: -1.5,
    roofTopY: 3.63,
    hasPantograph: true,
    pantographX: -7.5,
    streamlinedHvac: true,
    materials,
  });

  return group;
}

function buildKintetsu80000Hinotori(item: RollingStockCatalogItem, lod: LodLevel): Group {
  const group = new Group();
  group.name = `${item.id}_${lod}`;
  const materials = createMaterialBank({ ...item.livery, metallicBody: true });
  const detailed = lod === 'high';

  // Metallic crimson lead car with raised high-decker forward lounge & sculpted brow
  const stations: HullStation[] = [
    { x: -10.3, halfWidth: 1.4, yBottom: 0.92, yTop: 3.45, roofCrown: 0.28, cheekSlope: 0.25 },
    { x: 4.5, halfWidth: 1.4, yBottom: 0.92, yTop: 3.45, roofCrown: 0.28, cheekSlope: 0.25 },
    { x: 7.4, halfWidth: 1.38, yBottom: 0.92, yTop: 3.68, roofCrown: 0.25, cheekSlope: 0.3 },
    { x: 9.2, halfWidth: 1.3, yBottom: 0.95, yTop: 3.35, roofCrown: 0.2, cheekSlope: 0.36 },
    { x: 10.6, halfWidth: 1.12, yBottom: 0.98, yTop: 2.38, roofCrown: 0.14, cheekSlope: 0.36 },
  ];
  addPart(
    group,
    'HinotoriBody',
    createLoftedHullGeometry(stations, detailed),
    materials.body,
    [0, 0, 0],
  );

  // Gold signature brow & side trim
  addSymmetricStripe(
    group,
    'HinotoriGoldWaist',
    -0.4,
    18.8,
    1.44,
    0.08,
    1.4,
    materials.accentPrimary,
  );
  const frontGoldBrow = new BoxGeometry(0.16, 0.08, 2.12);
  addPart(
    group,
    'HinotoriGoldBrow',
    frontGoldBrow,
    materials.accentPrimary,
    [10.52, 2.26, 0],
    [0, 0, -0.3],
  );

  // Panoramic high-decker cab & side wrap windows flush +3.5cm proud on the crimson nose
  const panoramicStations: HullStation[] = [
    { x: 7.45, halfWidth: 1.18, yBottom: 2.55, yTop: 3.71, roofCrown: 0.28, cheekSlope: 0.25 },
    { x: 9.15, halfWidth: 1.06, yBottom: 2.38, yTop: 3.4, roofCrown: 0.24, cheekSlope: 0.25 },
    { x: 10.05, halfWidth: 0.86, yBottom: 2.18, yTop: 2.84, roofCrown: 0.18, cheekSlope: 0.22 },
  ];
  addPart(
    group,
    'HinotoriPanoramicGlass',
    createLoftedHullGeometry(panoramicStations, detailed),
    materials.glass,
    [0, 0, 0],
  );
  if (lod !== 'low') {
    for (const [label, side] of [
      ['L', -1],
      ['R', 1],
    ] as const) {
      addPart(
        group,
        `HinotoriLampBezel_${label}`,
        new BoxGeometry(0.08, 0.11, 0.78),
        materials.cabMask,
        [10.6, 1.56, side * 0.58],
        [0, side * -0.14, -0.22],
      );
      addPart(
        group,
        `HinotoriLampStrip_${label}`,
        new BoxGeometry(0.09, 0.065, 0.72),
        materials.headlight,
        [10.65, 1.56, side * 0.58],
        [0, side * -0.14, -0.22],
      );
      if (lod === 'high') {
        addPart(
          group,
          `HinotoriTailStrip_${label}`,
          new BoxGeometry(0.07, 0.04, 0.42),
          materials.taillight,
          [10.65, 1.44, side * 0.64],
          [0, side * -0.14, -0.22],
        );
      }
    }
  }

  addDoorsAndWindows(group, lod, {
    xStart: -9.8,
    xEnd: 7.2,
    halfWidth: 1.4,
    floorY: 0.96,
    windowY: 2.6,
    windowHeight: 0.76,
    doorsPerSide: 1,
    doorHeight: 1.85,
    doorWidth: 1.0,
    materials,
    continuousWindowBand: true,
  });

  addBogies(group, lod, {
    bogieCentersX: [-6.9, 6.9],
    trackGaugeM: 1.435,
    yBase: 0,
    wheelRadius: 0.43,
    materials,
    skirted: true,
  });

  addRoofEquipment(group, lod, {
    xCenter: -2.0,
    roofTopY: 3.72,
    hasPantograph: true,
    pantographX: -7.8,
    streamlinedHvac: true,
    materials,
  });

  return group;
}

function buildShinkansenN700s(item: RollingStockCatalogItem, lod: LodLevel): Group {
  const group = new Group();
  group.name = `${item.id}_${lod}`;
  const materials = createMaterialBank(item.livery);
  const detailed = lod === 'high';

  // 27.35m lead car with long Dual Supreme Wing tapered nose (+X)
  const stations: HullStation[] = [
    { x: -13.6, halfWidth: 1.68, yBottom: 0.84, yTop: 3.25, roofCrown: 0.35, cheekSlope: 0.42 },
    { x: 3.8, halfWidth: 1.68, yBottom: 0.84, yTop: 3.25, roofCrown: 0.35, cheekSlope: 0.42 },
    { x: 6.4, halfWidth: 1.6, yBottom: 0.86, yTop: 2.98, roofCrown: 0.3, cheekSlope: 0.45 },
    { x: 9.2, halfWidth: 1.4, yBottom: 0.88, yTop: 2.48, roofCrown: 0.24, cheekSlope: 0.48 },
    { x: 11.6, halfWidth: 1.12, yBottom: 0.9, yTop: 1.9, roofCrown: 0.18, cheekSlope: 0.4 },
    { x: 13.7, halfWidth: 0.72, yBottom: 0.92, yTop: 1.38, roofCrown: 0.1, cheekSlope: 0.22 },
  ];
  addPart(
    group,
    'N700S_Shell',
    createLoftedHullGeometry(stations, detailed),
    materials.body,
    [0, 0, 0],
  );

  // Dual Supreme Wing subtle side ridges flush along the upper nose shoulders
  if (lod !== 'low') {
    for (const [idx, side] of [-1, 1].entries()) {
      const wing = new BoxGeometry(4.4, 0.14, 0.18);
      addPart(
        group,
        `SupremeWingRidge_${idx}`,
        wing,
        materials.body,
        [7.4, 2.28, side * 1.05],
        [0, side * -0.1, -0.24],
      );
    }
  }

  // Tokaido / Sanyo iconic double cobalt-blue stripes
  addSymmetricStripe(
    group,
    'BlueStripeMain',
    -4.2,
    17.8,
    1.68,
    0.19,
    1.68,
    materials.accentPrimary,
  );
  addSymmetricStripe(
    group,
    'BlueStripeSub',
    -4.2,
    17.8,
    1.46,
    0.07,
    1.68,
    materials.accentSecondary,
  );
  // Swept nose stripe conforming along the nose sides
  const noseStripeMain = new BoxGeometry(5.8, 0.15, 0.03);
  addPart(
    group,
    'NoseBlueSweep_L',
    noseStripeMain,
    materials.accentPrimary,
    [7.3, 1.61, -1.46],
    [0, 0.11, -0.05],
  );
  addPart(
    group,
    'NoseBlueSweep_R',
    noseStripeMain.clone(),
    materials.accentPrimary,
    [7.3, 1.61, 1.46],
    [0, -0.11, -0.05],
  );

  // Recessed aerodynamic cockpit canopy proud +4cm on the nose slope
  const canopyStations: HullStation[] = [
    { x: 6.45, halfWidth: 0.9, yBottom: 2.62, yTop: 3.04, roofCrown: 0.34, cheekSlope: 0.2 },
    { x: 8.05, halfWidth: 0.78, yBottom: 2.34, yTop: 2.74, roofCrown: 0.31, cheekSlope: 0.18 },
    { x: 9.15, halfWidth: 0.64, yBottom: 2.1, yTop: 2.54, roofCrown: 0.28, cheekSlope: 0.14 },
  ];
  addPart(
    group,
    'N700S_CockpitGlass',
    createLoftedHullGeometry(canopyStations, detailed),
    materials.glass,
    [0, 0, 0],
  );
  addCabLamps(group, 11.2, 1.88, 1.72, 0.84, materials, lod, -0.22);

  // Shinkansen small side windows (lower height than commuter EMUs)
  addDoorsAndWindows(group, lod, {
    xStart: -13.1,
    xEnd: 3.4,
    halfWidth: 1.68,
    floorY: 0.92,
    windowY: 2.22,
    windowHeight: 0.5,
    doorsPerSide: 2,
    doorHeight: 1.82,
    doorWidth: 0.95,
    materials,
  });

  // Full underbody acoustic skirts + bogies
  const skirt = new BoxGeometry(22.0, 0.52, 3.05);
  addPart(group, 'N700S_AcousticSkirt', skirt, materials.underframe, [-2.2, 0.62, 0]);

  addBogies(group, lod, {
    bogieCentersX: [-9.2, 6.2],
    trackGaugeM: 1.435,
    yBase: 0,
    wheelRadius: 0.43,
    materials,
    skirted: true,
  });

  // Acoustic pantograph shroud
  if (lod !== 'low') {
    const shroud = new BoxGeometry(2.6, 0.34, 1.65);
    addPart(group, 'PantographAcousticShroud', shroud, materials.roof, [-9.6, 3.68, 0]);
  }
  addRoofEquipment(group, lod, {
    xCenter: -2.0,
    roofTopY: 3.58,
    hasPantograph: true,
    pantographX: -9.6,
    streamlinedHvac: true,
    materials,
  });

  return group;
}

function isMetallicBody(item: RollingStockCatalogItem): boolean {
  return (
    (item.operatorId === 'sk:operator:jp:jr-west' ||
      item.operatorId === 'sk:operator:jp:jr-east' ||
      item.operatorId === 'sk:operator:jp:osaka-metro' ||
      item.operatorId === 'sk:operator:jp:hanshin' ||
      item.operatorId === 'sk:operator:jp:tokyo-metro') &&
    item.id !== 'sk:vehicle:jp:jr-west-221' &&
    item.id !== 'sk:vehicle:jp:tokyo-metro-1000'
  );
}

export function buildVehicleModel(
  seriesId: RollingStockCatalogItem['id'],
  lod: LodLevel = 'high',
): BuiltVehicleAsset {
  const item = getRollingStockById(seriesId);
  if (!item) {
    throw new Error(`Unknown rolling stock series: ${seriesId}`);
  }

  let group: Group;
  switch (seriesId) {
    case 'sk:vehicle:jp:jr-west-223':
    case 'sk:vehicle:jp:jr-west-225': {
      // Same 20 m three-door body; the cab faces differ (see identification.ts).
      const body = { lengthM: 20, widthM: 2.95, floorY: 0.96, bodyTopY: 3.36 };
      group = buildCommuterOrSubwayBody(item, lod, {
        ...body,
        cabSlopeM: 0.12,
        metallicBody: true,
        doorsPerSide: 3,
        face: 'custom',
      });
      const frame: FaceFrame = {
        frontX: body.lengthM / 2,
        floorY: body.floorY,
        topY: body.bodyTopY,
        halfWidth: (body.widthM / 2) * 0.9,
      };
      const faceMaterials = createMaterialBank({ ...item.livery, metallicBody: true });
      if (seriesId === 'sk:vehicle:jp:jr-west-223') {
        addJr223Face(group, lod, frame, faceMaterials);
      } else {
        addJr225Face(group, lod, frame, faceMaterials);
      }
      break;
    }
    case 'sk:vehicle:jp:jr-west-281':
      group = buildJr281Haruka(item, lod);
      break;
    case 'sk:vehicle:jp:keihan-8000':
      group = buildCommuterOrSubwayBody(item, lod, {
        lengthM: 18.7,
        widthM: 2.78,
        floorY: 0.95,
        bodyTopY: 3.34,
        cabSlopeM: 0.1,
        twoToneSplitY: 2.02,
        continuousWindows: true,
        doorsPerSide: 2,
        face: 'custom',
        belts: false,
      });
      addKeihan8000Face(
        group,
        lod,
        { frontX: 18.7 / 2, floorY: 0.95, topY: 3.34, halfWidth: (2.78 / 2) * 0.9 },
        createMaterialBank(item.livery),
      );
      break;
    case 'sk:vehicle:jp:kintetsu-80000':
      group = buildKintetsu80000Hinotori(item, lod);
      break;
    case 'sk:vehicle:jp:shinkansen-n700s':
      group = buildShinkansenN700s(item, lod);
      break;
    default: {
      const lengthM = (item.dimensionsMm.bodyLengthMm ?? 19800) / 1000;
      const widthM = (item.dimensionsMm.bodyWidthMm ?? 2850) / 1000;
      group = buildCommuterOrSubwayBody(item, lod, {
        lengthM,
        widthM,
        floorY: 0.96,
        bodyTopY: 3.34,
        cabSlopeM: 0.26,
        gangwayFrame: item.operatorId === 'sk:operator:jp:hankyu',
        metallicBody: isMetallicBody(item),
        doorsPerSide: item.dimensionsMm.doorsPerSide ?? 3,
      });
      break;
    }
  }

  const metrics = measureObjectTrianglesAndBounds(group);
  return {
    seriesId,
    lod,
    group,
    triangles: metrics.triangles,
    meshCount: metrics.meshCount,
    boundingBox: metrics.boundingBox,
  };
}
