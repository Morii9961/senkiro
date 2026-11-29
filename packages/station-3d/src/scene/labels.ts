import type {
  Locale,
  StationHubDataset,
  StationPlace,
  StationRouteFound,
} from '@senkiro/contracts';
import { type PerspectiveCamera, Vector3 } from 'three';
import { linkKindLabel, nameText, t } from '../i18n.ts';
import type { StationSelectionId } from '../plan2d/StationPlan2D.tsx';
import { STATION_PALETTES, type StationTheme } from '../theme.ts';
import type { routeSegments } from './route3d.ts';

type Tier = 0 | 1 | 2;
interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}
interface Candidate {
  key: string;
  title: string;
  colors: string[];
  rank: number;
  model: Vector3;
}
interface LabelState {
  dataset: StationHubDataset;
  anchors: ReadonlyMap<StationSelectionId, Vector3>;
  floor: number | null;
  selection: StationSelectionId | null;
  route: StationRouteFound | null;
  routeSegments: ReturnType<typeof routeSegments>;
  locale: Locale;
  theme: StationTheme;
}

const SVG = 'http://www.w3.org/2000/svg';
const HYSTERESIS = 0.07;
const MID = 3.25;
const NEAR = 8.6;
const BORDER = 8;
const FONT = '600 12px/17px system-ui, sans-serif';
const OFFSETS = [
  [0, -14],
  [0, 18],
  [16, -16],
  [-16, -16],
  [20, 16],
  [-20, 16],
  [0, -29],
  [0, 32],
  [32, -28],
  [-32, -28],
  [35, 28],
  [-35, 28],
  [0, -43],
  [0, 43],
  [64, -34],
  [-64, -34],
  [67, 36],
  [-67, 36],
  [0, -58],
  [0, 58],
] as const;

export function labelTier(current: Tier, pixels: number): Tier {
  if (pixels >= NEAR * (current === 2 ? 1 - HYSTERESIS : 1 + HYSTERESIS)) {
    return 2;
  }
  return pixels >= MID * (current > 0 ? 1 - HYSTERESIS : 1 + HYSTERESIS) ? 1 : 0;
}

function overlaps(a: Rect, b: Rect) {
  return (
    a.x < b.x + b.width + 4 &&
    b.x < a.x + a.width + 4 &&
    a.y < b.y + b.height + 4 &&
    b.y < a.y + a.height + 4
  );
}

function crosses(rect: Rect, a: { x: number; y: number }, b: { x: number; y: number }) {
  const left = rect.x - 6;
  const right = rect.x + rect.width + 6;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  if (Math.max(a.x, b.x) < left || Math.min(a.x, b.x) > right) {
    return false;
  }
  const x0 = dx === 0 ? 0 : Math.max(0, Math.min((left - a.x) / dx, (right - a.x) / dx));
  const x1 = dx === 0 ? 1 : Math.min(1, Math.max((left - a.x) / dx, (right - a.x) / dx));
  return (
    Math.max(a.y + x0 * dy, a.y + x1 * dy) >= rect.y - 6 &&
    Math.min(a.y + x0 * dy, a.y + x1 * dy) <= rect.y + rect.height + 6
  );
}

export class StationLabels {
  private readonly overlay: HTMLDivElement;
  private readonly leaders: SVGSVGElement;
  private readonly labels: HTMLDivElement;
  private readonly measure: HTMLSpanElement;
  private readonly widths = new Map<string, number>();
  private previous: ReadonlySet<string> = new Set();
  private tier: Tier = 0;

  constructor(private readonly host: HTMLElement) {
    const document = host.ownerDocument;
    this.overlay = document.createElement('div');
    this.overlay.dataset.stationLabels = '';
    this.overlay.setAttribute('aria-hidden', 'true');
    Object.assign(this.overlay.style, {
      position: 'absolute',
      inset: '0',
      pointerEvents: 'none',
      overflow: 'hidden',
    });
    this.leaders = document.createElementNS(SVG, 'svg');
    this.leaders.setAttribute('width', '100%');
    this.leaders.setAttribute('height', '100%');
    this.leaders.style.position = 'absolute';
    this.labels = document.createElement('div');
    this.measure = document.createElement('span');
    Object.assign(this.measure.style, {
      position: 'absolute',
      visibility: 'hidden',
      whiteSpace: 'nowrap',
      font: FONT,
    });
    this.overlay.append(this.leaders, this.labels, this.measure);
    host.append(this.overlay);
  }

  dispose() {
    this.overlay.remove();
  }

  update(state: LabelState, camera: PerspectiveCamera, distance: number) {
    const width = this.host.clientWidth;
    const height = this.host.clientHeight;
    if (!width || !height) {
      return;
    }
    const px = height / (2 * Math.tan((camera.fov * Math.PI) / 360) * Math.max(distance, 1));
    this.tier = labelTier(this.tier, px);
    const tier = Math.min(2, this.tier + (state.floor === null ? 0 : 1));
    const palette = STATION_PALETTES[state.theme];
    this.overlay.dataset.detail = ['far', 'mid', 'near'][tier] ?? 'far';
    const items = this.candidates(state, tier).sort(
      (a, b) =>
        b.rank + (this.previous.has(b.key) ? 3 : 0) - a.rank - (this.previous.has(a.key) ? 3 : 0),
    );
    const document = this.host.ownerDocument;
    const text = document.createDocumentFragment();
    const lines = document.createDocumentFragment();
    const placed: Rect[] = [];
    const project = (p: Vector3) => {
      p.project(camera);
      return { x: (p.x * 0.5 + 0.5) * width, y: (-p.y * 0.5 + 0.5) * height };
    };
    const route = state.routeSegments.map(
      ([a, b]) =>
        [project(new Vector3(a.x, a.y, a.z)), project(new Vector3(b.x, b.y, b.z))] as const,
    );
    const seen = new Map<string, { x: number; y: number }[]>();
    const present = new Set<string>();
    for (const item of items) {
      const point = item.model.clone();
      point.y += 0.5;
      point.project(camera);
      if (point.z < -1 || point.z > 1 || Math.abs(point.x) > 0.98 || Math.abs(point.y) > 0.98) {
        continue;
      }
      const x = (point.x * 0.5 + 0.5) * width;
      const y = (-point.y * 0.5 + 0.5) * height;
      const meaning = `${item.title}:${item.colors.join()}`;
      const similar = seen.get(meaning) ?? [];
      if (item.rank < 100 && similar.some((p) => Math.hypot(x - p.x, y - p.y) < 240)) {
        continue;
      }
      let measured = this.widths.get(item.title);
      if (measured === undefined) {
        this.measure.textContent = item.title;
        measured = this.measure.getBoundingClientRect().width;
        this.widths.set(item.title, measured);
      }
      const fullWidth = Math.max(34, Math.ceil(measured) + (item.colors.length ? 19 : 16));
      const labelWidth = Math.min(width - BORDER * 2, 290, fullWidth);
      const multiline = fullWidth > labelWidth;
      const labelHeight = multiline ? 40 : 23;
      const candidates = OFFSETS.map(([dx, dy]) => ({
        x: Math.max(BORDER, Math.min(width - BORDER - labelWidth, x + dx - labelWidth / 2)),
        y: y + dy - (dy < 0 ? labelHeight : 0),
        width: labelWidth,
        height: labelHeight,
      })).filter(
        (rect) =>
          rect.y >= BORDER &&
          rect.y + rect.height <= height - BORDER &&
          !placed.some((other) => overlaps(other, rect)),
      );
      const box =
        candidates.find((rect) => !route.some(([a, b]) => crosses(rect, a, b))) ??
        (item.rank >= 220 ? candidates[0] : undefined);
      if (!box) {
        continue;
      }
      const edgeX = Math.max(box.x, Math.min(box.x + box.width, x));
      const edgeY = Math.max(box.y, Math.min(box.y + box.height, y));
      const offset = Math.hypot(x - edgeX, y - edgeY);
      if (offset >= 12 && offset <= 82) {
        const line = document.createElementNS(SVG, 'line');
        line.setAttribute('x1', String(x));
        line.setAttribute('x2', String(edgeX));
        line.setAttribute('y1', String(y));
        line.setAttribute('y2', String(edgeY));
        line.setAttribute('stroke', item.rank >= 100 ? palette.route : palette.mutedText);
        line.setAttribute('stroke-width', '1');
        line.setAttribute('stroke-opacity', '0.72');
        lines.append(line);
      }
      const label = document.createElement('div');
      label.dataset.stationLabel = item.key;
      label.textContent = item.title;
      Object.assign(label.style, {
        position: 'absolute',
        left: `${box.x}px`,
        top: `${box.y}px`,
        width: `${box.width}px`,
        height: `${box.height}px`,
        boxSizing: 'border-box',
        padding: '2px 6px',
        whiteSpace: multiline ? 'normal' : 'nowrap',
        textWrap: multiline ? 'balance' : 'nowrap',
        overflow: 'hidden',
        overflowWrap: 'anywhere',
        color: palette.text,
        background: palette.panel,
        border: `1px solid ${item.rank >= 100 ? palette.route : palette.panelBorder}`,
        borderLeft: item.colors[0] ? `4px solid ${item.colors[0]}` : '',
        borderRadius: '4px',
        font: FONT,
      });
      text.append(label);
      placed.push(box);
      seen.set(meaning, [...similar, { x, y }]);
      present.add(item.key);
    }
    this.previous = present;
    this.leaders.replaceChildren(lines);
    this.labels.replaceChildren(text);
  }

  private candidates(state: LabelState, tier: number) {
    const { dataset, anchors, floor, selection, route, locale } = state;
    const out: Candidate[] = [];
    const floors = new Map(dataset.levels.map((level) => [level.id, level.ordinal]));
    const lineColors = new Map(dataset.lines.map((line) => [line.id, line.color]));
    const placeMap = new Map(dataset.places.map((place) => [place.id, place]));
    const routePlaces = new Set(route?.steps.flatMap((step) => [step.fromPlaceId, step.toPlaceId]));
    const routeLinks = new Set(route?.steps.map((step) => step.linkId));
    const ends = new Map([
      [route?.steps[0]?.fromPlaceId, t(locale, 'from')],
      [route?.steps.at(-1)?.toPlaceId, t(locale, 'to')],
    ]);
    const placeColors = (place: StationPlace) => [
      ...new Set(
        (place.tracks ?? [])
          .flatMap((track) => track.services.map((service) => lineColors.get(service.railLineId)))
          .filter((color): color is string => color !== undefined),
      ),
    ];
    const isOnFloor = (place: StationPlace | undefined) =>
      floor === null || (place !== undefined && floors.get(place.levelId) === floor);

    if (tier === 0) {
      for (const station of dataset.stations) {
        const place = dataset.places.find(
          (p) => p.stationId === station.id && p.kind === 'platform' && isOnFloor(p),
        );
        const model = place && anchors.get(place.id);
        const title = nameText(station.names, locale);
        if (place && model && title) {
          out.push({ key: station.id, title, colors: placeColors(place), model, rank: 60 });
        }
      }
    }
    for (const place of dataset.places) {
      const model = anchors.get(place.id);
      const title = nameText(place.names, locale);
      if (!model || !title || place.fareZone === 'roadway') {
        continue;
      }
      const end = ends.get(place.id);
      const onRoute = routePlaces.has(place.id) && place.kind !== 'landing' && isOnFloor(place);
      const rank =
        selection === place.id
          ? 230
          : end && isOnFloor(place)
            ? 220
            : onRoute
              ? 108
              : place.kind === 'platform'
                ? 62
                : place.kind === 'entrance'
                  ? 48
                  : 35;
      const minimum = place.kind === 'platform' || place.kind === 'entrance' ? 1 : 2;
      if (
        rank >= 100 ||
        (place.kind !== 'landing' &&
          isOnFloor(place) &&
          tier >= minimum &&
          (!route || place.kind === 'platform'))
      ) {
        out.push({
          key: place.id,
          title: end ? `${end} · ${title}` : title,
          colors: placeColors(place),
          rank,
          model,
        });
      }
    }
    for (const link of dataset.links) {
      const model = anchors.get(link.id);
      if (!model || link.kind === 'passage') {
        continue;
      }
      const title = nameText(link.names, locale) ?? linkKindLabel(locale, link.kind);
      const primary = link.gateKind === 'transfer';
      const onFloor =
        isOnFloor(placeMap.get(link.fromPlaceId)) || isOnFloor(placeMap.get(link.toPlaceId));
      const rank =
        selection === link.id
          ? 230
          : routeLinks.has(link.id) && onFloor
            ? 112
            : primary
              ? 68
              : link.kind === 'gate'
                ? 45
                : 28;
      const minimum = primary ? 1 : 2;
      if (rank >= 100 || (tier >= minimum && onFloor && !route)) {
        out.push({ key: link.id, title, colors: [], rank, model });
      }
    }
    return out;
  }
}
