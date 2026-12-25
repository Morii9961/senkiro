import type { FareZone } from '@senkiro/contracts';

export type StationTheme = 'light' | 'dark';

export interface StationPalette {
  background: string;
  panel: string;
  panelBorder: string;
  text: string;
  mutedText: string;
  unpaid: string;
  paid: string;
  platform: string;
  roadway: string;
  outline: string;
  link: string;
  gate: string;
  transferGate: string;
  gateCase: string;
  tactile: string;
  concreteEdge: string;
  contact: string;
  vertical: string;
  entrance: string;
  selection: string;
  route: string;
  routeDim: string;
  routeHalo: string;
  railing: string;
  track: string;
  platformDoor: string;
  bufferStop: string;
  wall: string;
  trackBed: string;
  column: string;
  stairs: string;
  stairsSide: string;
  escalator: string;
  escalatorSide: string;
  elevatorGlass: string;
}

/** Display finishes are schematic. Carrier tints are independent of route and line colors. */
export const STATION_PALETTES: Readonly<Record<StationTheme, StationPalette>> = {
  light: {
    background: '#ebe7dd',
    panel: '#fbfaf6',
    panelBorder: '#cfc8ba',
    text: '#1f2328',
    mutedText: '#5d6470',
    unpaid: '#e2d5b7',
    paid: '#ccd4dc',
    platform: '#c9ced5',
    roadway: '#a49e91',
    outline: '#1d2733',
    link: '#6b7380',
    gate: '#18808a',
    transferGate: '#8250a0',
    gateCase: '#6a7480',
    tactile: '#e3c04b',
    concreteEdge: '#f7f7f4',
    contact: '#2a2f36',
    vertical: '#6c7681',
    entrance: '#c06a18',
    selection: '#0a58ff',
    route: '#f0401c',
    routeDim: '#f3a08c',
    routeHalo: '#ffffff',
    railing: '#22262b',
    track: '#4d535b',
    platformDoor: '#a9cfe6',
    bufferStop: '#b5452f',
    wall: '#f8f7f3',
    trackBed: '#8f8b84',
    column: '#eceae4',
    stairs: '#c4c8ce',
    stairsSide: '#8e96a0',
    escalator: '#474d55',
    escalatorSide: '#9fb6c6',
    elevatorGlass: '#a9cfe6',
  },
  dark: {
    background: '#262b33',
    panel: '#2d333c',
    panelBorder: '#46505d',
    text: '#e8ebef',
    mutedText: '#a7b0bc',
    unpaid: '#d8cbac',
    paid: '#bfc8d2',
    platform: '#bcc2ca',
    roadway: '#928c80',
    outline: '#10141a',
    link: '#9aa5b3',
    gate: '#1f929c',
    transferGate: '#8d5aac',
    gateCase: '#606a76',
    tactile: '#e2bd44',
    concreteEdge: '#f3f3ef',
    contact: '#0b0e12',
    vertical: '#646e79',
    entrance: '#d37a22',
    selection: '#2f7bff',
    route: '#ff5a30',
    routeDim: '#d99684',
    routeHalo: '#ffffff',
    railing: '#1b1f24',
    track: '#40464e',
    platformDoor: '#a4cde5',
    bufferStop: '#a9412d',
    wall: '#edece7',
    trackBed: '#7b7771',
    column: '#e3e1db',
    stairs: '#bbc0c7',
    stairsSide: '#858d97',
    escalator: '#3d434b',
    escalatorSide: '#98b0c1',
    elevatorGlass: '#a4cde5',
  },
};

export const OPERATOR_TINTS: Readonly<Record<string, readonly [light: string, dark: string]>> = {
  'jr-west': ['#b4cbe8', '#a0bfe5'],
  'jr-central': ['#d6c8e6', '#cab6e1'],
  kintetsu: ['#ebc4c8', '#e7b1b6'],
  'kyoto-subway': ['#bcdcc8', '#aad7bb'],
  'osaka-metro': ['#b5c8ca', '#a7bdc0'],
  hankyu: ['#d8c3ce', '#cbb5c1'],
  hanshin: ['#c8c4dc', '#bcb8d0'],
  keihan: ['#bdc4b4', '#b0b8a5'],
  // The original Lab C material pairs retain the operator hue on the dark table.
  'jr-east': ['#bfd8cf', '#b2cfc4'],
  keio: ['#d8c6de', '#cfbad6'],
  odakyu: ['#c2d0ea', '#b5c5e4'],
  'tokyo-metro': ['#eac6c1', '#e2b9b3'],
  toei: ['#cde1bd', '#c0d8ae'],
  seibu: ['#bfe0e2', '#b0d6d9'],
  // Ten more hubs: pale hues kept apart from the other companies of the same hub.
  tokyu: ['#edc3d6', '#e2b1c7'],
  keikyu: ['#b3d9ea', '#a3cde1'],
  sotetsu: ['#b6c3df', '#a7b6d6'],
  tobu: ['#bccbec', '#adbfe5'],
  nankai: ['#bfd9b4', '#b0cda4'],
  'yokohama-subway': ['#d3c9ea', '#c6bae2'],
  'jr-central-shinkansen': ['#c3cdea', '#b5c1e2'],
  'jr-east-shinkansen': ['#b5d6e8', '#a4c9de'],
  'kobe-subway': ['#bcdcc8', '#aad7bb'],
  'kobe-subway-kaigan': ['#b9d5e6', '#a8c8dc'],
  'port-liner': ['#ebc3b4', '#e0b3a2'],
  // Operators known only by their KSJ number: Meitetsu, Nagoya subway, Aonami Line.
  'ksj-8fd67facf0': ['#ebc3b4', '#e0b3a2'],
  'ksj-6303b6201c': ['#c1dbb9', '#b1cea8'],
  'ksj-a0cb53a6ff': ['#b5d6e8', '#a4c9de'],
  // JR Hokkaido, Sapporo subway.
  'ksj-75fa109132': ['#c3dfb7', '#b4d3a7'],
  'ksj-e2bb98609f': ['#b9c8e8', '#aabbe0'],
  // JR Kyushu, Fukuoka subway.
  'ksj-17d69347c6': ['#ebc0bc', '#e1b0ab'],
  'ksj-e57bc57dcc': ['#bcdcc8', '#aad7bb'],
};

export function zoneFill(palette: StationPalette, zone: FareZone, isPlatform: boolean): string {
  if (zone === 'roadway') {
    return palette.roadway;
  }
  if (isPlatform) {
    return palette.platform;
  }
  if (zone === 'unpaid') {
    return palette.unpaid;
  }
  return OPERATOR_TINTS[zone.slice(5)]?.[palette === STATION_PALETTES.dark ? 1 : 0] ?? palette.paid;
}
