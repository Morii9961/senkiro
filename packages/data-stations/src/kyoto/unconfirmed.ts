import { centralMap, kintetsuMap, subwayMap, westAccess, westMap } from './sources.ts';

export const unconfirmedConnections = [
  {
    subject: 'JR 地下中央口の改札',
    reason:
      'JR West lists the Underground East Gate separately from the 1F Central Gate. The underground central area is public concourse only.',
    sourceIds: [westMap.id, westAccess.id],
  },
  {
    subject: 'JR 地下東口のエレベーター・34番',
    reason:
      'The official access table does not confirm a step-free path from the paid underground east passage or to the alighting face on track 34.',
    sourceIds: [westMap.id, westAccess.id],
  },
  {
    subject: 'JR 東乗換口の段差',
    reason: 'The East Transfer Gate is on the plan; its step-free status is unspecified.',
    sourceIds: [westMap.id, centralMap.id],
  },
  {
    subject: '奈良線 8・9番ホームの西端',
    reason:
      'Track 8 extends west. The schematic omits the single-face track 9 buffer since the station contract describes a terminus for the whole shared platform.',
    sourceIds: [westMap.id],
  },
  {
    subject: '近鉄ホームの階段・地下鉄直通改札',
    reason:
      'The Kintetsu gate and terminal are on the same storey. The lifts and stairs to Hachijo are outside the gate, and the subway interchange is out of gate.',
    sourceIds: [kintetsuMap.id, subwayMap.id],
  },
] as const;
