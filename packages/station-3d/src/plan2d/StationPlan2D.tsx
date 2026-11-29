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
import { linkKindLabel, nameText, placeKindLabel, t } from '../i18n.ts';
import {
  clampToFootprint,
  deckWalls,
  footprintBounds,
  linkPorts,
  openingsFor,
  pointInRect,
} from '../planGeometry.ts';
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
} from './layout.ts';
import { PlanPanel, type ZoomCommand } from './PlanPanel.tsx';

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

const GLYPHS = { stairs: 'S', escalator: 'E', elevator: 'L' };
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

function titleForPanel(dataset: StationHubDataset, places: StationPlace[], locale: Locale) {
  const ids = new Set(places.map((place) => place.stationId));
  const names = new Set(
    dataset.stations
      .filter((station) => ids.has(station.id))
      .flatMap((station) => nameText(station.names, locale) ?? []),
  );
  return [...names].join(' · ') || nameText(dataset.complex.names, locale) || t(locale, 'station');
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
    () => new Map(floors.map((ordinal) => [ordinal, floorLayout(dataset, ordinal)])),
    [dataset, floors],
  );
  const layout = layouts.get(floor) ?? floorLayout(dataset, floor);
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
  const routePoints = useMemo(
    () => (route ? buildRoutePoints(dataset, route) : []),
    [dataset, route],
  );
  const onRoute = new Set(route?.steps.map((step) => step.linkId));
  const activeLevels = new Set(layout.levels.map(({ id }) => id));
  const north = northVector(layout.rotated, planNorth);
  const label = floorLabel(dataset.levels, floor);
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
              return [
                line(
                  `${track.number}-rail`,
                  ...first,
                  projection,
                  palette.track,
                  0.9,
                  track.number,
                ),
                line(`${track.number}-outer`, ...second, projection, palette.track, 0.9),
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
    const kinds = new Set(bank.map(({ kind }) => kind));
    const glyph =
      place.kind === 'entrance'
        ? '⇲'
        : Object.entries(GLYPHS)
            .filter(([kind]) => kinds.has(kind as StationLink['kind']))
            .map(([, text]) => text)
            .join('') || '·';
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
        <rect
          x={p.x - (glyph.length * 2.2 + 2)}
          y={p.y - 5}
          width={glyph.length * 4.4 + 4}
          height={10}
          rx={2.5}
          fill={fill}
          stroke={selectedId === id ? palette.selection : palette.panel}
          strokeWidth={1}
        />
        <text
          x={p.x}
          y={p.y + 0.3}
          dominantBaseline="central"
          textAnchor="middle"
          fontSize={6.8}
          fontWeight={700}
          fill={palette.background}
          pointerEvents="none"
        >
          {glyph}
        </text>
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

  function labels(
    places: StationPlace[],
    projection: PanelProjection,
    bank: ReadonlyMap<SkId<'place'>, StationLink[]>,
    strokes: ReturnType<typeof course>,
  ) {
    const occupied = places.flatMap((place) => {
      const links = bank.get(place.id);
      if (!links && place.kind !== 'entrance' && place.kind !== 'landing') {
        return [];
      }
      return [{ ...projection.point(accessPosition(place, links ?? []).real), width: 22 }];
    });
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
    const sorted = places.toSorted(
      (a, b) => Number(b.kind === 'platform') - Number(a.kind === 'platform'),
    );
    return sorted.flatMap((place) => {
      const name = nameText(place.names, locale);
      if (
        !name ||
        place.fareZone === 'roadway' ||
        place.kind === 'landing' ||
        place.kind === 'entrance'
      ) {
        return [];
      }
      const candidates = place.footprint
        .map((rect) => ({
          rect,
          box: projection.rect(rect),
        }))
        .sort((a, b) => b.box.width * b.box.height - a.box.width * a.box.height);
      const available = candidates.find(({ box }) => box.width >= 29 && box.height >= 12);
      if (!available) {
        return [];
      }
      const maxWidth = available.box.width - 8;
      const characters = [...name];
      const measure = (character: string) => character.codePointAt(0) ?? 0;
      const widths = characters.map((character) =>
        measure(character) > 255 ? 11.5 : /[ilI .·]/.test(character) ? 3.8 : 6.7,
      );
      let width = widths.reduce((sum, next) => sum + next, 0);
      let text = name;
      if (width > maxWidth) {
        let count = 0;
        width = 11.5;
        for (const next of widths) {
          if (width + next > maxWidth) {
            break;
          }
          width += next;
          count += 1;
        }
        if (count < 4) {
          return [];
        }
        text = `${characters.slice(0, count).join('')}…`;
      }
      const origin = projection.point(center(available.rect));
      const lateral = Math.max(0, (available.box.width - width) / 2 - 4);
      const p = [0, -12, 12, -24, 24]
        .flatMap((dy) =>
          [0, -lateral, lateral].map((dx) => ({ x: origin.x + dx, y: origin.y + dy })),
        )
        .find(
          ({ x, y }) =>
            y >= available.box.y + 6 &&
            y <= available.box.y + available.box.height - 6 &&
            !occupied.some(
              (box) =>
                Math.abs(y - box.y) < 11 && Math.abs(x - box.x) < (width + box.width) / 2 + 4,
            ) &&
            !routeBounds.some(
              (line) =>
                y + 8 > line.y0 &&
                y - 8 < line.y1 &&
                x + width / 2 + 4 > line.x0 &&
                x - width / 2 - 4 < line.x1,
            ),
        );
      if (!p) {
        return [];
      }
      occupied.push({ x: p.x, y: p.y, width });
      return [
        <text
          key={place.id}
          x={p.x}
          y={p.y}
          textAnchor="middle"
          dominantBaseline="middle"
          fontSize={11.5}
          fontWeight={650}
          fill={palette.text}
          stroke={palette.panel}
          strokeOpacity={0.77}
          strokeWidth={2.6}
          paintOrder="stroke"
          pointerEvents="none"
        >
          {text}
          {text === name ? null : <title>{name}</title>}
        </text>,
      ];
    });
  }

  function drawPanel(extent: PlanRect, places: StationPlace[], projection: PanelProjection) {
    const ids = new Set(places.map(({ id }) => id));
    const bank = new Map<SkId<'place'>, StationLink[]>();
    for (const link of dataset.links) {
      if (isVerticalLinkKind(link.kind)) {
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
    return (
      <>
        {places
          .filter(({ kind }) => kind !== 'entrance' && kind !== 'landing')
          .map((place) => area(place, projection))}
        {places
          .filter(
            ({ kind, fareZone }) =>
              (kind === 'passage' || kind === 'concourse') && fareZone !== 'roadway',
          )
          .flatMap((place) =>
            deckWalls(place.footprint, openingsFor(place, dataset.links, placeById)).map((wall) => {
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
            }),
          )}
        {strokes.map((stroke) => {
          const points = stroke.map(({ x, y }) => `${x},${y}`).join(' ');
          return (
            <polyline
              key={points}
              data-plan-route=""
              points={points}
              fill="none"
              stroke={palette.route}
              strokeWidth={3.1}
              strokeLinejoin="round"
              strokeLinecap="round"
              pointerEvents="none"
            />
          );
        })}
        {dataset.links
          .filter(
            (link) => link.kind === 'gate' && ids.has(link.fromPlaceId) && ids.has(link.toPlaceId),
          )
          .map((link) => gate(link, projection))}
        {labels(places, projection, bank, strokes)}
        {places.map((place) => access(place, bank.get(place.id) ?? [], projection))}
      </>
    );
  }

  return (
    <div
      data-station-plan-2d=""
      data-station-theme={theme}
      className={styles.plan}
      data-floor={floor}
      data-plan-rotated={layout.rotated}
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
                onClick={() => onFloorChange?.(ordinal)}
              >
                {floorLabel(dataset.levels, ordinal)}
              </button>
            ))}
          </div>
        )}
        <div style={{ display: 'flex', gap: 4 }}>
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
              const ids = new Set(block.placeIds);
              const places = layout.places.filter(({ id }) => ids.has(id));
              const projection = panelProjection(layout, grid, { ...box, x: 0, y: -PANEL_HEAD });
              return (
                <PlanPanel
                  key={`${floor}-${box.block}`}
                  title={titleForPanel(dataset, places, locale)}
                  label={`${t(locale, 'floor')} ${label}`}
                  offset={grid.panels.indexOf(box)}
                  compass={
                    <span
                      data-compass={north ? 'known' : 'unknown'}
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
                  {drawPanel(block.extent, places, projection)}
                </PlanPanel>
              );
            })}
          </div>
        ))}
      </div>
      <footer
        data-plan-note=""
        style={{ marginBlockStart: 8, fontSize: 12, color: palette.mutedText }}
      >
        {t(locale, 'schematicNote')}
        {selectedId !== null ? (
          <>
            <span aria-hidden="true"> · </span>
            <span data-selected-name="">
              {(selected && nameText(selected.names, locale)) ?? <UnknownValue locale={locale} />}
            </span>
          </>
        ) : null}
      </footer>
    </div>
  );
}
