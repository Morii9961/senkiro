import type { Locale, StationHubDataset, StationRouteFound } from '@senkiro/contracts';
import { type OrthographicCamera, Vector3 } from 'three';
import type { StationSelectionId } from '../plan2d/StationPlan2D.tsx';
import { STATION_PALETTES, type StationTheme } from '../theme.ts';
import styles from '../ui/StationExplorer.module.css';
import { floorColumn, slabOutlines } from './floorColumn.ts';
import { buildLabelCandidates, labelTier, type Tier } from './labelModel.ts';
import type { routeSegments } from './route3d.ts';

interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}
interface LabelState {
  dataset: StationHubDataset;
  anchors: ReadonlyMap<StationSelectionId, Vector3>;
  selection: StationSelectionId | null;
  route: StationRouteFound | null;
  routeSegments: ReturnType<typeof routeSegments>;
  extent: readonly Vector3[];
  step: number | undefined;
  singleLevel: boolean;
  locale: Locale;
  theme: StationTheme;
}

const SVG = 'http://www.w3.org/2000/svg';
const BORDER = 8;
/** Height kept clear above the canvas's bottom edge for the legend button. */
const LEGEND_INSET = 40;
const OFFSETS = [
  [0, -12],
  [0, 12],
  [-28, -12],
  [28, -12],
  [-28, 12],
  [28, 12],
  [0, -26],
  [0, 26],
  [-48, -25],
  [48, -25],
  [-48, 25],
  [48, 25],
  [-72, -38],
  [72, -38],
  [-72, 38],
  [72, 38],
  [0, -46],
  [0, 46],
] as const;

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

type LabelCandidate = ReturnType<typeof buildLabelCandidates>[number];

function labelId(item: LabelCandidate) {
  return JSON.stringify([item.key, item.title, item.kind, item.chips, item.pinned]);
}

function leader(
  document: Document,
  from: { x: number; y: number },
  to: { x: number; y: number },
  color: string,
) {
  const line = document.createElementNS(SVG, 'line');
  line.setAttribute('x1', String(from.x));
  line.setAttribute('y1', String(from.y));
  line.setAttribute('x2', String(to.x));
  line.setAttribute('y2', String(to.y));
  line.setAttribute('stroke', color);
  line.setAttribute('stroke-width', '1');
  line.setAttribute('stroke-opacity', '0.72');
  return line;
}

export class StationLabels {
  private readonly overlay: HTMLDivElement;
  private readonly leaders: SVGSVGElement;
  private readonly labels: HTMLDivElement;
  private readonly measure: HTMLDivElement;
  private readonly sizes = new Map<string, Pick<Rect, 'width' | 'height'>>();
  private previous = new Map<string, HTMLDivElement>();
  private tier: Tier = 0;

  constructor(private readonly host: HTMLElement) {
    const document = host.ownerDocument;
    this.overlay = document.createElement('div');
    this.overlay.dataset.stationLabels = '';
    this.overlay.setAttribute('aria-hidden', 'true');
    this.overlay.className = styles.labelOverlay ?? '';
    this.leaders = document.createElementNS(SVG, 'svg');
    this.leaders.setAttribute('width', '100%');
    this.leaders.setAttribute('height', '100%');
    this.leaders.style.position = 'absolute';
    this.labels = document.createElement('div');
    this.measure = document.createElement('div');
    this.measure.className = styles.labelMeasure ?? '';
    this.overlay.append(this.leaders, this.labels, this.measure);
    host.append(this.overlay);
  }

  dispose() {
    this.overlay.remove();
  }

  private element(item: LabelCandidate) {
    const label = this.host.ownerDocument.createElement('div');
    label.className = styles.label ?? '';
    label.dataset.stationLabel = item.key;
    label.dataset.labelKind = item.kind;
    if (item.pinned) {
      label.dataset.labelPinned = '';
    }
    const title = this.host.ownerDocument.createElement('span');
    title.className = styles.labelTitle ?? '';
    title.textContent = item.title;
    label.append(title);
    if (item.chips.length > 0) {
      const chips = this.host.ownerDocument.createElement('span');
      chips.className = styles.labelChips ?? '';
      for (const chip of item.chips) {
        const marker = this.host.ownerDocument.createElement('span');
        marker.className = styles.labelChip ?? '';
        marker.textContent = chip.label;
        if (chip.color) {
          marker.style.setProperty('--station-label-line', chip.color);
        }
        chips.append(marker);
      }
      label.append(chips);
    }
    return label;
  }

  private sizeOf(id: string, label: HTMLDivElement, maxWidth: number) {
    const cacheKey = `${id}:${maxWidth}`;
    let size = this.sizes.get(cacheKey);
    if (!size) {
      const copy = label.cloneNode(true) as HTMLDivElement;
      copy.style.maxWidth = `${maxWidth}px`;
      copy.style.width = 'max-content';
      this.measure.replaceChildren(copy);
      const rect = copy.getBoundingClientRect();
      size = { width: Math.ceil(rect.width), height: Math.ceil(rect.height) };
      this.sizes.set(cacheKey, size);
    }
    return size;
  }

  private place(label: HTMLDivElement, prior: HTMLDivElement | undefined, box: Rect) {
    Object.assign(label.style, {
      left: `${box.x}px`,
      top: `${box.y}px`,
      width: `${box.width}px`,
      height: `${box.height}px`,
    });
    if (!prior) {
      this.labels.append(label);
    }
  }

  update(state: LabelState, camera: OrthographicCamera, zoomFactor: number) {
    const width = this.host.clientWidth;
    const height = this.host.clientHeight;
    if (!width || !height) {
      return;
    }
    this.tier = labelTier(this.tier, zoomFactor);
    const tier: Tier = state.singleLevel ? (this.tier === 0 ? 1 : 2) : this.tier;
    const palette = STATION_PALETTES[state.theme];
    this.overlay.dataset.detail = ['far', 'mid', 'near'][tier] ?? 'far';
    this.overlay.style.setProperty('--station-label-ground', palette.background);
    this.overlay.style.setProperty('--station-label-gate', palette.gate);
    this.overlay.style.setProperty('--station-label-transfer', palette.transferGate);
    this.overlay.style.setProperty(
      '--station-label-entrance',
      state.theme === 'dark' ? '#ffb56e' : '#81430b',
    );
    this.overlay.style.setProperty('--station-label-route', palette.route);
    const document = this.host.ownerDocument;
    const wires = document.createDocumentFragment();
    const placed: Rect[] = [];
    const project = (world: Vector3) => {
      const p = world.clone().project(camera);
      return { x: (p.x * 0.5 + 0.5) * width, y: (-p.y * 0.5 + 0.5) * height, z: p.z };
    };
    const projected = state.extent.map(project);
    const modelWidth =
      Math.min(width, Math.max(...projected.map(({ x }) => x))) -
      Math.max(0, Math.min(...projected.map(({ x }) => x)));
    const modelHeight =
      Math.min(height, Math.max(...projected.map(({ y }) => y))) -
      Math.max(0, Math.min(...projected.map(({ y }) => y)));
    const budget = Math.max(0, modelWidth) * Math.max(0, modelHeight) * 0.163;
    let used = 0;
    const route = state.routeSegments.map(
      ([a, b]) =>
        [project(new Vector3(a.x, a.y, a.z)), project(new Vector3(b.x, b.y, b.z))] as const,
    );
    const currentLink =
      state.route?.steps.find((step) => step.index === state.step)?.linkId ?? null;
    const priorKeys = new Set(
      [...this.previous.values()].map((label) => label.dataset.stationLabel),
    );
    const items = buildLabelCandidates(
      state.dataset,
      {
        anchors: state.anchors,
        selection: state.selection,
        currentLink,
        endpoints: [
          state.route?.steps[0]?.fromPlaceId ?? null,
          state.route?.steps.at(-1)?.toPlaceId ?? null,
        ],
        tier,
      },
      state.locale,
    ).sort(
      (a, b) => b.rank + (priorKeys.has(b.key) ? 2 : 0) - a.rank - (priorKeys.has(a.key) ? 2 : 0),
    );
    const seen = new Map<string, { x: number; y: number }[]>();
    const present = new Map<string, HTMLDivElement>();
    const maxLabels =
      tier > 0
        ? 32
        : state.dataset.stations.length <= 4
          ? 12
          : state.dataset.stations.length <= 7
            ? 16
            : 18;
    const maxWidth = Math.min(220, Math.floor(width * 0.5));
    // Floor badges go first, in floor order beside each floor, so the other labels avoid them.
    // Every floor keeps its badge (P1-S4: Shinjuku lost B5F and B7F to the label quota); the
    // badges are the floor axis of the model and do not count against `maxLabels`.
    items.sort((a, b) => Number(Boolean(b.floor)) - Number(Boolean(a.floor)));
    // The other labels share what the floors leave of the quota, but every station keeps its
    // name, so Kyoto and Umeda open exactly as before and Shinjuku adds only its floor axis.
    const labelRoom = Math.max(
      items.filter(({ kind }) => kind === 'station').length,
      maxLabels - items.filter(({ floor }) => floor).length,
    );
    const floorElements = new Map<string, HTMLDivElement>();
    let floorsPlaced = 0;
    const slots = new Map(
      floorColumn(
        items.flatMap((item) => {
          if (!item.floor) {
            return [];
          }
          const id = labelId(item);
          const label = this.previous.get(id) ?? this.element(item);
          floorElements.set(id, label);
          const size = this.sizeOf(id, label, maxWidth);
          // One projection for both, so slab outlines share the corner objects (floorColumn
          // tells which corners lie on one slab by identity).
          const corners = item.floor.corners.map(project);
          return [
            {
              key: item.key,
              ordinal: item.floor.ordinal,
              corners,
              slabs: slabOutlines(corners),
              ...size,
            },
          ];
        }),
        { width, height },
        BORDER,
        6,
        LEGEND_INSET,
      ).map((slot) => [slot.key, slot]),
    );
    for (const item of items) {
      if (item.floor) {
        const slot = slots.get(item.key);
        const id = labelId(item);
        const prior = this.previous.get(id);
        const label = prior ?? floorElements.get(id);
        if (!slot || !label) {
          continue;
        }
        if (slot.leader) {
          const edgeX = Math.max(slot.x, Math.min(slot.x + slot.width, slot.anchor.x));
          const edgeY = Math.max(slot.y, Math.min(slot.y + slot.height, slot.anchor.y));
          wires.append(leader(document, slot.anchor, { x: edgeX, y: edgeY }, palette.mutedText));
        }
        this.place(label, prior, slot);
        present.set(id, label);
        placed.push(slot);
        floorsPlaced += 1;
        used += slot.width * slot.height;
        continue;
      }
      const { x, y, z } = project(item.model);
      if (
        z < -1 ||
        z > 1 ||
        x < 0 ||
        y < 0 ||
        x > width ||
        y > height ||
        placed.length - floorsPlaced >= labelRoom
      ) {
        continue;
      }
      const meaning = `${item.kind}:${item.title}:${item.chips.map(({ color }) => color).join()}`;
      const similar = seen.get(meaning) ?? [];
      if (!item.pinned && similar.some((p) => Math.hypot(x - p.x, y - p.y) < 240)) {
        continue;
      }
      const id = labelId(item);
      const prior = this.previous.get(id);
      const label = prior ?? this.element(item);
      const size = this.sizeOf(id, label, maxWidth);
      const { width: w, height: h } = size;
      if (!w || !h || (!item.pinned && used + w * h > budget)) {
        continue;
      }
      const options = OFFSETS.map(([dx, dy]) => ({
        x: Math.max(BORDER, Math.min(width - BORDER - w, x + dx - w / 2)),
        y: Math.max(BORDER, Math.min(height - BORDER - h, y + dy - (dy < 0 ? h : 0))),
        width: w,
        height: h,
      })).filter((rect) => {
        const edgeX = Math.max(rect.x, Math.min(rect.x + w, x));
        const edgeY = Math.max(rect.y, Math.min(rect.y + h, y));
        return (
          Math.hypot(x - edgeX, y - edgeY) <= 48 && !placed.some((other) => overlaps(other, rect))
        );
      });
      const box =
        options.find((rect) => !route.some(([a, b]) => crosses(rect, a, b))) ??
        (item.pinned || item.kind === 'station' ? options[0] : undefined);
      if (!box) {
        continue;
      }
      const edgeX = Math.max(box.x, Math.min(box.x + w, x));
      const edgeY = Math.max(box.y, Math.min(box.y + h, y));
      if (Math.hypot(x - edgeX, y - edgeY) >= 12) {
        wires.append(
          leader(
            document,
            { x, y },
            { x: edgeX, y: edgeY },
            item.pinned ? palette.route : palette.mutedText,
          ),
        );
      }
      this.place(label, prior, box);
      present.set(id, label);
      placed.push(box);
      used += w * h;
      seen.set(meaning, [...similar, { x, y }]);
    }
    this.measure.replaceChildren();
    for (const [id, label] of this.previous) {
      if (!present.has(id)) {
        label.remove();
      }
    }
    this.previous = present;
    this.leaders.replaceChildren(wires);
  }
}
