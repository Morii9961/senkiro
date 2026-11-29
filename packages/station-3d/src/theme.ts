/**
 * Light and dark palettes shared by the 2D plan and the 3D scene (Lab C `sceneTheme.ts`:
 * graphite dark `#181c22`, paper light). Colours are display choices, not operator colours.
 */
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
  railing: string;
  track: string;
  platformDoor: string;
  bufferStop: string;
  ghost: string;
}

export const STATION_PALETTES: Readonly<Record<StationTheme, StationPalette>> = {
  light: {
    background: '#f4f1ea',
    panel: '#fbfaf6',
    panelBorder: '#cfc8ba',
    text: '#1f2328',
    mutedText: '#5d6470',
    unpaid: '#e6dfd3',
    paid: '#c2c7ce',
    platform: '#cbd3dc',
    roadway: '#c2c0ba',
    outline: '#7d8794',
    link: '#6b7380',
    gate: '#c75844',
    transferGate: '#18808a',
    gateCase: '#4c535b',
    tactile: '#dfb842',
    concreteEdge: '#edf0f1',
    contact: '#2a2926',
    vertical: '#2f6f9f',
    entrance: '#2e7d4f',
    selection: '#d97706',
    route: '#b8432a',
    railing: '#8a94a3',
    track: '#6f6a62',
    platformDoor: '#3a8f7a',
    bufferStop: '#b5452f',
    ghost: '#d9d4c8',
  },
  dark: {
    background: '#181c22',
    panel: '#2d333c',
    panelBorder: '#46505d',
    text: '#e8ebef',
    mutedText: '#a7b0bc',
    unpaid: '#383f4a',
    paid: '#4d535b',
    platform: '#434d59',
    roadway: '#2c313a',
    outline: '#8b97a6',
    link: '#9aa5b3',
    gate: '#ff7b6b',
    transferGate: '#58c7cf',
    gateCase: '#333942',
    tactile: '#dfb842',
    concreteEdge: '#919eac',
    contact: '#080b0e',
    vertical: '#79b8e6',
    entrance: '#6fd39a',
    selection: '#fbbf24',
    route: '#ff8a65',
    railing: '#9aa5b3',
    track: '#8f887d',
    platformDoor: '#5cc7ab',
    bufferStop: '#ff8a65',
    ghost: '#353c46',
  },
};

// Architectural tints use subdued HSL saturation. Track lines retain their published hues.
const OPERATOR_TINTS: Readonly<Record<string, readonly [light: string, dark: string]>> = {
  'jr-west': ['#bac4cd', '#485461'],
  'jr-central': ['#c9c0b2', '#61584c'],
  'jr-east': ['#bec6b5', '#505b4b'],
  kintetsu: ['#cbbabb', '#614f52'],
  'kyoto-subway': ['#b8c7bc', '#465b50'],
  'osaka-metro': ['#b5c8ca', '#42565b'],
  hankyu: ['#c5b9c2', '#5d4f5a'],
  hanshin: ['#babed0', '#4a5064'],
  keihan: ['#bdc4b4', '#50584a'],
  'tokyo-metro': ['#b9c6cf', '#475767'],
  toei: ['#c3c7b7', '#545b4b'],
  odakyu: ['#b8c5cd', '#475768'],
  keio: ['#c6bccc', '#5a4f63'],
  seibu: ['#cac4b4', '#5c5749'],
};

export function zoneFill(palette: StationPalette, zone: FareZone, isPlatform: boolean): string {
  if (zone === 'roadway') {
    return palette.roadway;
  }
  if (zone === 'unpaid') {
    return palette.unpaid;
  }
  if (isPlatform) {
    return palette.platform;
  }
  const colors = OPERATOR_TINTS[zone.slice(5)];
  return colors?.[palette === STATION_PALETTES.dark ? 1 : 0] ?? palette.paid;
}
