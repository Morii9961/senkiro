import type {
  Locale,
  PlanPoint,
  PlanRect,
  PlatformSide,
  SkId,
  StationHubDataset,
  StationLink,
  StationPlace,
  StationRouteFound,
} from '@senkiro/contracts';
import { type CSSProperties, type KeyboardEvent, useMemo, useState } from 'react';
import { isVerticalLinkKind } from '../graph/build.ts';
import {
  linkKindLabel,
  linkWayLabel,
  nameText,
  passageWayLabel,
  placeKindLabel,
  t,
} from '../i18n.ts';
import {
  clampToFootprint,
  deckWalls,
  footprintBounds,
  joinsFloors,
  linkPorts,
  openingsFor,
  PASSAGE_WIDTH,
  passageSpans,
  pointInRect,
} from '../planGeometry.ts';
import { trackRange } from '../scene/labelModel.ts';
import { buildRoutePoints } from '../scene/route3d.ts';
import { STATION_PALETTES, type StationTheme, zoneFill } from '../theme.ts';
import styles from '../ui/StationExplorer.module.css';
import { UnknownValue } from '../ui/UnknownValue.tsx';
import {
  floorForLevelParam,
  floorLabel,
  floorLayout,
  floorsTopDown,
  northVector,
  PANEL_HEAD,
  type PanelProjection,
  panelGrid,
  panelProjection,
  panelTitles,
} from './layout.ts';
import { PlacesList } from './PlacesList.tsx';
import { PlanPanel, type ZoomCommand } from './PlanPanel.tsx';
import { ACCESS_KINDS, type AccessKind, AccessSymbol } from './symbols.tsx';

export type StationSelectionId = SkId<'place'> | SkId<'link'>;

export interface StationPlan2DProps {
  dataset: StationHubDataset;
  locale: Locale;
  theme: StationTheme;
  /** Floor (level ordinal) to draw; `null` draws 1F when available. */
  activeFloor: number | null;
  onFloorChange?: (ordinal: number) => void;
  selectedId: StationSelectionId | null;
  onSelect?: (id: StationSelectionId | null) => void;
  route?: StationRouteFound | null;
  /** Model axis pointing north; `null` / absent = not established (compass says so). */
  planNorth?: PlatformSide | null;
  width?: number;
  height?: number;
  /** Hide the built-in floor buttons (when a parent renders its own floor control). */
  hideFloorPicker?: boolean;
}

const ZOOM = {
  'zh-CN': ['放大', '缩小', '重置平面图'],
  ja: ['拡大', '縮小', '平面図をリセット'],
  en: ['Zoom in', 'Zoom out', 'Reset plan'],
} as const;

function center(rect: PlanRect) {
  return { x: (rect.x0 + rect.x1) / 2, z: (rect.z0 + rect.z1) / 2 };
}

function trackLine(rect: PlanRect, side: PlatformSide, gap: number): [PlanPoint, PlanPoint] {
  if (side === 'z-' || side === 'z+') {
    const z = side === 'z-' ? rect.z0 - gap : rect.z1 + gap;
    return [
      { x: rect.x0, z },
      { x: rect.x1, z },
    ];
  }
  const x = side === 'x-' ? rect.x0 - gap : rect.x1 + gap;
  return [
    { x, z: rect.z0 },
    { x, z: rect.z1 },
  ];
}

/** Offsets of a track chip along the platform, as a share of its length (nearest first). */
const CHIP_ALONG = [
  0,
  ...[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].flatMap((n) => [-n * 0.04, n * 0.04]),
];
/** Offsets of a half-level mark along the edge it stands on, px, until it is clear. */
const HALF_LEVEL_SHIFTS = [0, 18, -18, 36, -36, 54, -54];
/** Offsets across the platform, px: on it first, then just beside it. */
const CHIP_ACROSS = [0, -20, 20, -38, 38, -56, 56];

/** Symbols of a link: its kind, or the ways a passage climbs. */
function linkMarks({ kind, ways }: StationLink): readonly AccessKind[] {
  if (kind === 'passage') {
    return ways ?? [];
  }
  return kind === 'gate' ? [] : [kind];
}

function accessMarks(place: StationPlace, bank: readonly StationLink[]): AccessKind[] {
  if (place.kind === 'entrance') {
    return ['entrance'];
  }
  const kinds = new Set(bank.flatMap(linkMarks));
  const marks = ACCESS_KINDS.filter((kind) => kinds.has(kind));
  return marks.length ? marks : ['landing'];
}

/** A badge or label on the plan by its centre, px. */
interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

function accessBadgeWidth(marks: readonly AccessKind[]) {
  return 4 + marks.length * 13;
}

export function StationPlan2D({
  dataset,
  locale,
  theme,
  activeFloor,
  selectedId,
  onSelect,
  onFloorChange,
  route,
  planNorth = dataset.planNorth ?? null,
  width = 960,
  height = 520,
  hideFloorPicker = false,
}: StationPlan2DProps) {
  const palette = STATION_PALETTES[theme];
  const floors = useMemo(() => floorsTopDown(dataset.levels), [dataset.levels]);
  const floor =
    activeFloor !== null && floors.includes(activeFloor)
      ? activeFloor
      : (floorForLevelParam(dataset.levels, '1F') ?? floors[0] ?? 0);
  const layouts = useMemo(
    () => new Map(floors.map((ordinal) => [ordinal, floorLayout(dataset, ordinal, planNorth)])),
    [dataset, floors, planNorth],
  );
  const layout = layouts.get(floor) ?? floorLayout(dataset, floor, planNorth);
  const floorOf = useMemo(() => {
    const ordinals = new Map(dataset.levels.map(({ id, ordinal }) => [id, ordinal]));
    return (id: StationPlace['levelId']) => ordinals.get(id);
  }, [dataset.levels]);
  // Same-floor passages between places that do not touch: schematic walkway bands.
  const floorSpans = useMemo(
    () =>
      passageSpans(
        dataset.links,
        new Map(dataset.places.map((place) => [place.id, place])),
        floorOf,
      ).filter(({ from }) => floorOf(from.levelId) === floor),
    [dataset, floor, floorOf],
  );
  const scaleCap = useMemo(() => {
    const candidates = [...layouts.values()].filter(
      (plan) =>
        plan.places.filter(
          ({ kind }) => kind === 'concourse' || kind === 'platform' || kind === 'passage',
        ).length >= 3,
    );
    return candidates.length
      ? Math.max(...candidates.map((plan) => panelGrid(plan, width, height).scale))
      : 40;
  }, [layouts, width, height]);
  const grid = panelGrid(layout, width, height, scaleCap);
  const [command, setCommand] = useState<ZoomCommand>({ factor: 0, serial: 0 });
  const placeById = useMemo(
    () => new Map(dataset.places.map((place) => [place.id, place])),
    [dataset.places],
  );
  // The legend lists what this floor has: ways to other floors, and half-level ones within it.
  const shownKinds = new Set<AccessKind>(
    dataset.links.flatMap((link) => {
      const ends = [link.fromPlaceId, link.toPlaceId].flatMap((id) => placeById.get(id) ?? []);
      return ends.some(({ levelId }) => floorOf(levelId) === floor) ? linkMarks(link) : [];
    }),
  );
  const routePoints = useMemo(
    () => (route ? buildRoutePoints(dataset, route) : []),
    [dataset, route],
  );
  const onRoute = new Set(route?.steps.map((step) => step.linkId));
  const lines = new Map(dataset.lines.map(({ id, color }) => [id, color]));
  const routeFloors = new Set(
    routePoints.flatMap(
      ({ levelId }) => dataset.levels.find(({ id }) => id === levelId)?.ordinal ?? [],
    ),
  );
  const endpoints = [
    { id: route?.steps[0]?.fromPlaceId, point: routePoints[0], label: t(locale, 'departure') },
    { id: route?.steps.at(-1)?.toPlaceId, point: routePoints.at(-1), label: t(locale, 'arrival') },
  ];
  const panelPlaces = layout.blocks.map((block) =>
    block.placeIds.flatMap((id) => placeById.get(id) ?? []),
  );
  const titles = panelTitles(dataset, panelPlaces, locale);
  const activeLevels = new Set(layout.levels.map(({ id }) => id));
  const north = northVector(layout.turn, planNorth);
  const label = floorLabel(dataset.levels, floor, locale);
  const selected =
    layout.places.find(({ id }) => id === selectedId) ??
    dataset.links.find(({ id }) => id === selectedId);
  const columns = new Map<number, typeof grid.panels>();
  for (const panel of grid.panels) {
    const stack = columns.get(panel.x) ?? [];
    stack.push(panel);
    columns.set(panel.x, stack);
  }

  const choose = (id: StationSelectionId) => (event: { stopPropagation(): void }) => {
    event.stopPropagation();
    onSelect?.(id);
  };
  const chooseKey = (id: StationSelectionId) => (event: KeyboardEvent<SVGGElement>) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      choose(id)(event);
    }
  };

  const line = (
    key: string,
    a: PlanPoint,
    b: PlanPoint,
    projection: PanelProjection,
    color: string,
    weight: number,
    track?: string,
  ) => {
    const from = projection.point(a);
    const to = projection.point(b);
    return (
      <line
        key={key}
        x1={from.x}
        y1={from.y}
        x2={to.x}
        y2={to.y}
        stroke={color}
        strokeWidth={weight}
        data-track={track}
        pointerEvents="none"
      />
    );
  };

  function area(place: StationPlace, projection: PanelProjection) {
    const extent = footprintBounds(place.footprint);
    const isPlatform = place.kind === 'platform';
    return (
      // biome-ignore lint/a11y/useSemanticElements: An interactive map feature must be an SVG group.
      <g
        key={place.id}
        data-place-id={place.id}
        data-kind={place.kind}
        role="button"
        tabIndex={0}
        aria-pressed={selectedId === place.id}
        aria-label={nameText(place.names, locale) ?? placeKindLabel(locale, place.kind)}
        onClick={choose(place.id)}
        onKeyDown={chooseKey(place.id)}
        style={{ cursor: 'pointer' }}
      >
        {place.footprint.map((bounds) => {
          const q = projection.rect(bounds);
          return (
            <rect
              key={`${bounds.x0},${bounds.z0},${bounds.x1},${bounds.z1}`}
              x={q.x}
              y={q.y}
              width={q.width}
              height={q.height}
              fill={zoneFill(palette, place.fareZone, isPlatform)}
              stroke={selectedId === place.id ? palette.selection : undefined}
              strokeWidth={selectedId === place.id ? 2.5 : 0}
            />
          );
        })}
        {isPlatform && extent
          ? (place.tracks ?? []).flatMap((track) => {
              if (!track.side) {
                return [];
              }
              const first = trackLine(extent, track.side, 0.36);
              const second = trackLine(extent, track.side, 0.92);
              const safety = trackLine(extent, track.side, -0.25);
              const color =
                track.services.flatMap(({ railLineId }) => lines.get(railLineId) ?? [])[0] ??
                palette.track;
              return [
                line(`${track.number}-rail`, ...first, projection, color, 1.5, track.number),
                line(`${track.number}-outer`, ...second, projection, color, 1.5),
                line(
                  `${track.number}-edge`,
                  ...safety,
                  projection,
                  track.platformDoors?.status === 'installed'
                    ? palette.platformDoor
                    : palette.tactile,
                  1.35,
                ),
              ];
            })
          : null}
        {extent && place.terminus
          ? line(
              'terminus',
              ...trackLine(extent, place.terminus.end, -0.12),
              projection,
              palette.bufferStop,
              2.8,
            )
          : null}
        <title>{nameText(place.names, locale) ?? t(locale, 'unknown')}</title>
      </g>
    );
  }

  function gate(link: StationLink, projection: PanelProjection) {
    const a = placeById.get(link.fromPlaceId);
    const b = placeById.get(link.toPlaceId);
    if (!a || !b) {
      return null;
    }
    const [start, end] = linkPorts(link, a, b);
    const p = projection.point({ x: (start.x + end.x) / 2, z: (start.z + end.z) / 2 });
    const accent = onRoute.has(link.id)
      ? palette.route
      : link.gateKind === 'transfer'
        ? palette.transferGate
        : palette.gate;
    const across = Math.abs(a.anchor.x - b.anchor.x) > Math.abs(a.anchor.z - b.anchor.z);
    return (
      // biome-ignore lint/a11y/useSemanticElements: An interactive map feature must be an SVG group.
      <g
        key={link.id}
        data-link-id={link.id}
        data-kind="gate"
        role="button"
        tabIndex={0}
        aria-pressed={selectedId === link.id}
        aria-label={nameText(link.names, locale) ?? linkKindLabel(locale, 'gate')}
        onClick={choose(link.id)}
        onKeyDown={chooseKey(link.id)}
        style={{ cursor: 'pointer' }}
      >
        <line
          x1={p.x - (across ? 0 : 7)}
          x2={p.x + (across ? 0 : 7)}
          y1={p.y - (across ? 7 : 0)}
          y2={p.y + (across ? 7 : 0)}
          stroke={accent}
          strokeWidth={selectedId === link.id ? 4 : 3.1}
        />
        <circle cx={p.x} cy={p.y} r={7} fill="transparent" />
      </g>
    );
  }

  function badge(
    { x, y }: { x: number; y: number },
    marks: readonly AccessKind[],
    fill: string,
    isSelected: boolean,
  ) {
    const badgeWidth = accessBadgeWidth(marks);
    return (
      <>
        <rect
          x={x - badgeWidth / 2}
          y={y - 8}
          width={badgeWidth}
          height={16}
          rx={3}
          fill={fill}
          stroke={isSelected ? palette.selection : palette.panel}
          strokeWidth={1}
        />
        {marks.map((kind, index) => (
          <g
            key={kind}
            data-plan-symbol={kind}
            transform={`translate(${x - badgeWidth / 2 + 2 + index * 13} ${y - 6})`}
            style={{ color: '#ffffff' }}
            pointerEvents="none"
          >
            <AccessSymbol kind={kind} />
          </g>
        ))}
      </>
    );
  }

  function accessPosition(place: StationPlace, bank: StationLink[]) {
    const shown =
      bank.find((link) => link.id === selectedId || onRoute.has(link.id)) ??
      bank.find((link) => link.kind === 'elevator') ??
      bank[0];
    const peerId = shown?.fromPlaceId === place.id ? shown.toPlaceId : shown?.fromPlaceId;
    const peer = peerId && placeById.get(peerId);
    const port = shown && peer ? linkPorts(shown, place, peer)[0] : place.anchor;
    return { shown, real: clampToFootprint(place, port, 0.18) };
  }

  function access(place: StationPlace, bank: StationLink[], projection: PanelProjection) {
    if (bank.length === 0 && place.kind !== 'entrance' && place.kind !== 'landing') {
      return null;
    }
    const { shown, real } = accessPosition(place, bank);
    const p = projection.point(real);
    const marks = accessMarks(place, bank);
    const id = shown?.id ?? place.id;
    const title = shown
      ? (nameText(shown.names, locale) ?? linkKindLabel(locale, shown.kind))
      : (nameText(place.names, locale) ?? placeKindLabel(locale, place.kind));
    const fill =
      shown && onRoute.has(shown.id)
        ? palette.route
        : place.kind === 'entrance'
          ? palette.entrance
          : palette.vertical;
    return (
      // biome-ignore lint/a11y/useSemanticElements: An interactive map feature must be an SVG group.
      <g
        key={id}
        data-place-id={place.kind === 'entrance' || place.kind === 'landing' ? place.id : undefined}
        data-link-id={shown?.id}
        data-kind={shown?.kind ?? place.kind}
        data-portal-x={real.x}
        data-portal-z={real.z}
        data-portal-place={place.id}
        role="button"
        tabIndex={0}
        aria-pressed={selectedId === id}
        aria-label={title}
        onClick={choose(id)}
        onKeyDown={chooseKey(id)}
        style={{ cursor: 'pointer' }}
      >
        {badge(p, marks, fill, selectedId === id)}
        <title>
          {bank.length > 1
            ? bank
                .map((link) => nameText(link.names, locale) ?? linkKindLabel(locale, link.kind))
                .join(' · ')
            : title}
        </title>
      </g>
    );
  }

  /** Steps, ramps and the like within this floor, each set where its two places meet. */
  function halfLevels(ids: ReadonlySet<string>, projection: PanelProjection, taken: Box[]) {
    const boxes = [...taken];
    return dataset.links.flatMap((link) => {
      const a = placeById.get(link.fromPlaceId);
      const b = placeById.get(link.toPlaceId);
      if (
        link.kind !== 'passage' ||
        !link.ways?.length ||
        !a ||
        !b ||
        !ids.has(a.id) ||
        !ids.has(b.id) ||
        floorOf(a.levelId) !== floorOf(b.levelId)
      ) {
        return [];
      }
      const kinds = new Set(link.ways);
      const marks = ACCESS_KINDS.filter((kind) => kind !== 'stairs' && kinds.has(kind));
      const [start, end] = linkPorts(link, a, b);
      const from = projection.point(start);
      const to = projection.point(end);
      const [p, q] = [projection.point(a.anchor), projection.point(b.anchor)];
      const sideways = Math.abs(p.x - q.x) > Math.abs(p.y - q.y);
      const size = { width: accessBadgeWidth(marks), height: 16 };
      const spots = HALF_LEVEL_SHIFTS.map((shift) => ({
        ...size,
        x: (from.x + to.x) / 2 + (sideways ? 0 : shift),
        y: (from.y + to.y) / 2 + (sideways ? shift : 0),
      }));
      const spot =
        spots.find((one) =>
          boxes.every(
            (other) =>
              Math.abs(one.x - other.x) >= (one.width + other.width) / 2 ||
              Math.abs(one.y - other.y) >= (one.height + other.height) / 2,
          ),
        ) ?? spots[0];
      if (!spot) {
        return [];
      }
      boxes.push(spot);
      return [{ link, marks, box: spot }];
    });
  }

  function halfLevel({ link, marks, box }: ReturnType<typeof halfLevels>[number]) {
    const title = [nameText(link.names, locale), linkWayLabel(locale, link.kind, link.ways)]
      .filter(Boolean)
      .join(' · ');
    return (
      // biome-ignore lint/a11y/useSemanticElements: An interactive map feature must be an SVG group.
      <g
        key={link.id}
        data-link-id={link.id}
        data-kind="passage"
        data-plan-half-level=""
        role="button"
        tabIndex={0}
        aria-pressed={selectedId === link.id}
        aria-label={title}
        onClick={choose(link.id)}
        onKeyDown={chooseKey(link.id)}
        style={{ cursor: 'pointer' }}
      >
        {badge(
          box,
          marks,
          onRoute.has(link.id) ? palette.route : palette.vertical,
          selectedId === link.id,
        )}
        <title>{title}</title>
      </g>
    );
  }

  function course(extent: PlanRect, projection: PanelProjection) {
    const strokes: { x: number; y: number }[][] = [];
    let active: { x: number; y: number }[] = [];
    for (const point of routePoints) {
      if (point.levelId && activeLevels.has(point.levelId) && pointInRect(extent, point)) {
        active.push(projection.point(point));
      } else {
        if (active.length > 1) {
          strokes.push(active);
        }
        active = [];
      }
    }
    if (active.length > 1) {
      strokes.push(active);
    }
    return strokes;
  }

  /** Room the access badges take, px. */
  function accessBoxes(
    places: StationPlace[],
    projection: PanelProjection,
    bank: ReadonlyMap<SkId<'place'>, StationLink[]>,
  ): Box[] {
    return places.flatMap((place) => {
      const links = bank.get(place.id);
      if (!links && place.kind !== 'entrance' && place.kind !== 'landing') {
        return [];
      }
      return [
        {
          ...projection.point(accessPosition(place, links ?? []).real),
          width: accessBadgeWidth(accessMarks(place, links ?? [])),
          height: 16,
        },
      ];
    });
  }

  function labels(
    places: StationPlace[],
    projection: PanelProjection,
    strokes: ReturnType<typeof course>,
    badges: readonly Box[],
  ) {
    const fallback: StationPlace[] = [];
    const occupied = [...badges];
    const routeBounds = strokes.flatMap((stroke) =>
      stroke.flatMap((b, index) => {
        const a = stroke[index - 1];
        return a
          ? [
              {
                x0: Math.min(a.x, b.x),
                x1: Math.max(a.x, b.x),
                y0: Math.min(a.y, b.y),
                y1: Math.max(a.y, b.y),
              },
            ]
          : [];
      }),
    );
    const measure = (text: string, px: number) =>
      [...text].reduce(
        (sum, glyph) =>
          sum + px * ((glyph.codePointAt(0) ?? 0) > 255 ? 1 : /[ ilI.]/.test(glyph) ? 0.34 : 0.66),
        0,
      );
    const ordinary = [];
    const chips = [];
    const ordered = places.toSorted(
      (a, b) => Number(b.kind === 'platform') - Number(a.kind === 'platform'),
    );
    for (const place of ordered) {
      if (place.fareZone === 'roadway' || place.kind === 'landing') {
        continue;
      }
      const name = nameText(place.names, locale);
      const candidate = place.footprint
        .map((rect) => ({ rect, box: projection.rect(rect) }))
        .sort((a, b) => b.box.width * b.box.height - a.box.width * a.box.height)[0];
      if (!name || !candidate || place.kind === 'entrance') {
        fallback.push(place);
        continue;
      }
      const { rect, box } = candidate;
      const origin = projection.point(center(rect));
      if (place.kind === 'platform') {
        const tracks = place.tracks ?? [];
        const title = trackRange(tracks.map(({ number }) => number));
        if (!title) {
          fallback.push(place);
          continue;
        }
        const colors = [
          ...new Set(
            tracks.flatMap((track) =>
              track.services.flatMap(({ railLineId }) => lines.get(railLineId) ?? []),
            ),
          ),
        ].slice(0, 4);
        const textWidth = measure(title, 12);
        const w = textWidth + colors.length * 9 + 12;
        // Slide the chip along the platform (then off it) until it clears every facility
        // icon and earlier chip; failing that, take the spot with the least overlap.
        const along = box.width >= box.height;
        const clash = (x: number, y: number) =>
          occupied.reduce(
            (sum, other) =>
              sum +
              Math.max(0, (other.width + w) / 2 + 3 - Math.abs(other.x - x)) *
                Math.max(0, (other.height + 16) / 2 + 2 - Math.abs(other.y - y)),
            0,
          );
        const spots = CHIP_ACROSS.flatMap((across) =>
          CHIP_ALONG.map((offset) => ({
            x: origin.x + (along ? box.width * offset : across),
            y: origin.y + (along ? across : box.height * offset),
          })),
        ).map((spot) => ({ ...spot, clash: clash(spot.x, spot.y) }));
        const position =
          spots.find((spot) => spot.clash === 0) ??
          spots.reduce((best, spot) => (spot.clash < best.clash ? spot : best));
        const { x, y } = position;
        occupied.push({ x, y, width: w, height: 16 });
        chips.push(
          <g
            key={place.id}
            transform={`translate(${x} ${y})`}
            data-plan-track-chip={place.id}
            pointerEvents="none"
          >
            <rect
              x={-w / 2}
              y={-8}
              width={w}
              height={16}
              rx={4}
              fill={palette.panel}
              stroke={palette.panelBorder}
            />
            <text
              x={-w / 2 + 6}
              y={0}
              dominantBaseline="central"
              fontSize={12}
              fontWeight={700}
              fill={palette.text}
            >
              {title}
            </text>
            {colors.map((color, i) => (
              <circle key={color} cx={-w / 2 + 9 + textWidth + i * 9} cy={0} r={3} fill={color} />
            ))}
          </g>,
        );
        fallback.push(place);
        continue;
      }

      const maxWidth = box.width - 8;
      let content = [name];
      let pixels = 12;
      if (measure(name, pixels) > maxWidth) {
        pixels = 11;
        const splitAt = [...name].flatMap((character, i) =>
          (locale === 'en' ? character === ' ' : i > 0) ? [i] : [],
        );
        const splits = splitAt
          .map((i) => [name.slice(0, i).trimEnd(), name.slice(i).trimStart()])
          .filter((pair) => pair.every((row) => measure(row, pixels) <= maxWidth))
          .sort(
            (a, b) =>
              Math.max(...a.map((row) => measure(row, pixels))) -
              Math.max(...b.map((row) => measure(row, pixels))),
          );
        const split = splits[0];
        if (!split) {
          fallback.push(place);
          continue;
        }
        content = split;
      }
      const width = Math.max(...content.map((row) => measure(row, pixels)));
      const height = 13 * content.length;
      const lateral = Math.max(0, (box.width - width) / 2 - 4);
      const point = [0, -12, 12, -24, 24]
        .flatMap((dy) =>
          [0, -lateral, lateral].map((dx) => ({ x: origin.x + dx, y: origin.y + dy })),
        )
        .find(
          ({ x, y }) =>
            y - height / 2 >= box.y &&
            y + height / 2 <= box.y + box.height &&
            !occupied.some(
              (other) =>
                Math.abs(y - other.y) < (height + other.height) / 2 + 3 &&
                Math.abs(x - other.x) < (width + other.width) / 2 + 3,
            ) &&
            !routeBounds.some(
              (edge) =>
                y + height / 2 + 3 > edge.y0 &&
                y - height / 2 - 3 < edge.y1 &&
                x + width / 2 + 3 > edge.x0 &&
                x - width / 2 - 3 < edge.x1,
            ),
        );
      if (!point) {
        fallback.push(place);
        continue;
      }
      occupied.push({ ...point, width, height });
      ordinary.push(
        <text
          key={place.id}
          x={point.x}
          y={point.y}
          textAnchor="middle"
          dominantBaseline="central"
          fontSize={pixels}
          fontWeight={650}
          fill={palette.text}
          stroke={palette.panel}
          strokeOpacity={0.75}
          strokeWidth={2.5}
          paintOrder="stroke"
          pointerEvents="none"
        >
          {content[1] ? (
            <>
              <tspan x={point.x} y={point.y - 6.5}>
                {content[0]}
              </tspan>
              <tspan x={point.x} y={point.y + 6.5}>
                {content[1]}
              </tspan>
            </>
          ) : (
            content[0]
          )}
        </text>,
      );
    }
    return { ordinary, chips, fallback };
  }

  function drawPanel(extent: PlanRect, places: StationPlace[], projection: PanelProjection) {
    const ids = new Set(places.map(({ id }) => id));
    const bank = new Map<SkId<'place'>, StationLink[]>();
    for (const link of dataset.links) {
      if (isVerticalLinkKind(link.kind) || joinsFloors(link, placeById, floorOf)) {
        for (const endpoint of [link.fromPlaceId, link.toPlaceId]) {
          if (ids.has(endpoint)) {
            const current = bank.get(endpoint) ?? [];
            current.push(link);
            bank.set(endpoint, current);
          }
        }
      }
    }
    const strokes = course(extent, projection);
    const accessRoom = accessBoxes(places, projection, bank);
    const half = halfLevels(ids, projection, accessRoom);
    const { ordinary, chips, fallback } = labels(places, projection, strokes, [
      ...accessRoom,
      ...half.map(({ box }) => box),
    ]);
    const drawing = (
      <>
        {floorSpans
          .filter(({ from, to }) => ids.has(from.id) && ids.has(to.id))
          .map(({ link, from, to, start, end }) => {
            const a = projection.point(start);
            const b = projection.point(end);
            const zone = from.fareZone === to.fareZone ? from.fareZone : 'unpaid';
            const band = PASSAGE_WIDTH * grid.scale;
            return (
              <g key={link.id} data-plan-connection={link.id} pointerEvents="none">
                <line
                  x1={a.x}
                  y1={a.y}
                  x2={b.x}
                  y2={b.y}
                  stroke={palette.outline}
                  strokeWidth={band + 1.6}
                />
                <line
                  data-plan-passage-band=""
                  x1={a.x}
                  y1={a.y}
                  x2={b.x}
                  y2={b.y}
                  stroke={zoneFill(palette, zone, false)}
                  strokeWidth={band}
                />
              </g>
            );
          })}
        {places
          .filter(({ kind }) => kind !== 'entrance' && kind !== 'landing')
          .map((place) => area(place, projection))}
        {places
          .filter(
            ({ kind, fareZone }) =>
              (kind === 'passage' || kind === 'concourse') && fareZone !== 'roadway',
          )
          .flatMap((place) =>
            deckWalls(place.footprint, openingsFor(place, dataset.links, placeById, floorOf)).map(
              (wall) => {
                const a =
                  wall.axis === 'x'
                    ? { x: wall.from, z: wall.fixed }
                    : { x: wall.fixed, z: wall.from };
                const b =
                  wall.axis === 'x' ? { x: wall.to, z: wall.fixed } : { x: wall.fixed, z: wall.to };
                return line(
                  `${place.id}-${wall.axis}-${wall.fixed}-${wall.from}-${wall.to}`,
                  a,
                  b,
                  projection,
                  palette.outline,
                  0.8,
                );
              },
            ),
          )}
        {strokes.map((stroke) => {
          const points = stroke.map(({ x, y }) => `${x},${y}`).join(' ');
          return (
            <g
              key={points}
              pointerEvents="none"
              fill="none"
              strokeLinejoin="round"
              strokeLinecap="round"
            >
              <polyline points={points} stroke={palette.routeHalo} strokeWidth={4.5} />
              <polyline data-plan-route="" points={points} stroke={palette.route} strokeWidth={3} />
            </g>
          );
        })}
        {dataset.links
          .filter(
            (link) => link.kind === 'gate' && ids.has(link.fromPlaceId) && ids.has(link.toPlaceId),
          )
          .map((link) => gate(link, projection))}
        {ordinary}
        {half.map(halfLevel)}
        {places.map((place) => access(place, bank.get(place.id) ?? [], projection))}
        {chips}
        {endpoints.map(({ id, point, label: endLabel }) => {
          if (!id || !point || !ids.has(id)) {
            return null;
          }
          const place = placeById.get(id);
          if (!place) {
            return null;
          }
          const at = clampToFootprint(place, point);
          const p = projection.point(at);
          const w = locale === 'en' ? 50 : 37;
          const captionY = p.y < 29 ? 8 : -25;
          return (
            <g
              key={id}
              data-plan-endpoint={id}
              data-endpoint-x={at.x}
              data-endpoint-z={at.z}
              transform={`translate(${p.x} ${p.y})`}
              pointerEvents="none"
            >
              <circle r={5} fill={palette.route} stroke={palette.routeHalo} strokeWidth={1.5} />
              <rect
                x={-w / 2}
                y={captionY}
                width={w}
                height={17}
                rx={4}
                fill={palette.panel}
                stroke={palette.route}
              />
              <text
                y={captionY + 9}
                fill={palette.text}
                fontSize={11}
                fontWeight={700}
                dominantBaseline="central"
                textAnchor="middle"
              >
                {endLabel}
              </text>
            </g>
          );
        })}
      </>
    );
    return { drawing, fallback };
  }

  return (
    <div
      data-station-plan-2d=""
      data-station-theme={theme}
      className={styles.plan}
      data-floor={floor}
      data-plan-rotated={layout.rotated}
      data-plan-turn={layout.turn}
      style={
        {
          background: palette.background,
          color: palette.text,
          '--station-plan-outline': palette.panelBorder,
        } as CSSProperties
      }
    >
      <div
        role="toolbar"
        aria-label={t(locale, 'floors')}
        data-plan-toolbar=""
        style={{
          display: 'flex',
          gap: 6,
          padding: '6px 0',
          justifyContent: hideFloorPicker ? 'flex-end' : 'space-between',
          flexWrap: 'wrap',
        }}
      >
        {hideFloorPicker ? null : (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
            {floors.map((ordinal) => (
              <button
                type="button"
                key={ordinal}
                aria-pressed={ordinal === floor}
                data-floor-button={ordinal}
                data-route-floor={routeFloors.has(ordinal) ? '' : undefined}
                onClick={() => onFloorChange?.(ordinal)}
              >
                {floorLabel(dataset.levels, ordinal, locale)}
              </button>
            ))}
          </div>
        )}
        <div style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
          {/* Shown once for every panel of the floor (Lab C plan title). */}
          <small data-plan-help="" style={{ opacity: 0.85, marginInlineEnd: 4 }}>
            {t(locale, 'planHelp')}
          </small>
          {['＋', '−', '↺'].map((symbol, index) => (
            <button
              type="button"
              key={symbol}
              aria-label={ZOOM[locale][index]}
              title={ZOOM[locale][index]}
              onClick={() =>
                setCommand(({ serial }) => ({
                  factor: [1.25, 0.8, 0][index] ?? 0,
                  serial: serial + 1,
                }))
              }
            >
              {symbol}
            </button>
          ))}
        </div>
      </div>
      <div
        data-plan-columns=""
        style={{ display: 'flex', gap: '1%', justifyContent: 'center', alignItems: 'start' }}
      >
        {[...columns.entries()].map(([x, stack]) => (
          <div
            key={x}
            style={{
              width: `${((stack[0]?.width ?? width) / width) * 100}%`,
              minWidth: 0,
              display: 'grid',
              gap: 8,
            }}
          >
            {stack.map((box) => {
              const block = layout.blocks[box.block];
              if (!block) {
                return null;
              }
              const places = panelPlaces[box.block] ?? [];
              const panelTitle = titles[box.block];
              const projection = panelProjection(layout, grid, { ...box, x: 0, y: -PANEL_HEAD });
              const { drawing, fallback } = drawPanel(block.extent, places, projection);
              return (
                <PlanPanel
                  key={`${floor}-${box.block}`}
                  title={panelTitle?.title ?? label}
                  label={`${t(locale, 'floor')} ${label} · ${panelTitle?.full ?? ''}`}
                  places={
                    <PlacesList
                      places={fallback}
                      locale={locale}
                      selectedId={selectedId}
                      onSelect={(id) => onSelect?.(id)}
                    />
                  }
                  offset={grid.panels.indexOf(box)}
                  titleWidth={box.width}
                  compass={
                    <span
                      data-panel-north={north ? 'known' : 'unknown'}
                      style={{ whiteSpace: 'nowrap' }}
                    >
                      {north ? (
                        <>
                          <span
                            aria-hidden="true"
                            style={{
                              display: 'inline-block',
                              transform: `rotate(${(Math.atan2(north.x, -north.y) * 180) / Math.PI}deg)`,
                            }}
                          >
                            ↑
                          </span>{' '}
                          {t(locale, 'north')}
                        </>
                      ) : (
                        <UnknownValue locale={locale} kind="unverified" />
                      )}
                    </span>
                  }
                  width={box.width}
                  height={box.height - PANEL_HEAD}
                  background={palette.panel}
                  canvas={palette.background}
                  command={command}
                  clear={() => onSelect?.(null)}
                >
                  {drawing}
                </PlanPanel>
              );
            })}
          </div>
        ))}
      </div>
      <section className={styles.planLegend} aria-label={t(locale, 'mapLegend')}>
        {north ? (
          <div
            className={styles.planCompass}
            data-compass="known"
            role="img"
            aria-label={t(locale, 'north')}
          >
            <svg width="26" height="26" viewBox="-13 -13 26 26" aria-hidden="true">
              <circle r={11} fill="none" stroke="currentColor" opacity={0.54} />
              <g transform={`rotate(${(Math.atan2(north.x, -north.y) * 180) / Math.PI})`}>
                <path d="M0-8 3 3 0 1-3 3Z" fill="currentColor" />
                <path d="M0 3V8M-8 0h2M6 0h2" stroke="currentColor" />
              </g>
            </svg>
            {t(locale, 'north')}
          </div>
        ) : (
          <span data-compass="unknown" title={t(locale, 'northUnknown')}>
            <UnknownValue locale={locale} kind="unverified" />
          </span>
        )}
        <ul>
          {floorSpans.length > 0 ? (
            <li>
              <svg width="16" height="12" viewBox="0 0 16 12" aria-hidden="true">
                <rect
                  x={0}
                  y={3}
                  width={16}
                  height={6}
                  fill={zoneFill(palette, 'unpaid', false)}
                  stroke={palette.outline}
                  strokeWidth={0.8}
                />
              </svg>
              {t(locale, 'schematicPassage')}
            </li>
          ) : null}
          {ACCESS_KINDS.filter((kind) => shownKinds.has(kind)).map((kind) => (
            <li key={kind}>
              <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
                <AccessSymbol kind={kind} />
              </svg>
              {kind === 'ramp' || kind === 'moving_walkway' || kind === 'steps'
                ? passageWayLabel(locale, kind)
                : linkKindLabel(locale, kind)}
            </li>
          ))}
        </ul>
      </section>
      <footer data-plan-note="" className={styles.planNote}>
        <p>
          {locale === 'zh-CN'
            ? `分 ${grid.panels.length} 栏显示，栏间距离与位置不按比例。`
            : locale === 'ja'
              ? `${grid.panels.length} 区画で表示。区画間の距離と位置は縮尺どおりではありません。`
              : `${grid.panels.length} panels. Distances and positions between panels are schematic.`}
        </p>
        <p>{t(locale, 'planSchematic')}</p>
      </footer>
      {selectedId !== null ? (
        <span className={styles.planSelectionStatus} data-selected-name="" role="status">
          {(selected && nameText(selected.names, locale)) ?? <UnknownValue locale={locale} />}
        </span>
      ) : null}
    </div>
  );
}
