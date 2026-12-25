import type { Locale, PlatformTrack, StationHubDataset, StationPlace } from '@senkiro/contracts';
import type { Vector3 } from 'three';
import { linkKindLabel, nameText, t } from '../i18n.ts';
import { floorLabel } from '../plan2d/layout.ts';
import type { StationSelectionId } from '../plan2d/StationPlan2D.tsx';
import { footprintBounds } from '../planGeometry.ts';
import { presentationOf } from './presentation.ts';

export type Tier = 0 | 1 | 2;
export type LabelKind =
  | 'station'
  | 'floor'
  | 'platform'
  | 'gate'
  | 'transfer'
  | 'entrance'
  | 'place'
  | 'vertical'
  | 'endpoint';
interface Chip {
  label: string;
  color: string;
}
interface LabelCandidate {
  key: string;
  title: string;
  chips: Chip[];
  kind: LabelKind;
  rank: number;
  model: Vector3;
  pinned?: boolean;
  /**
   * Floor badges: the floor, its slab corners (the badge column ties to one of them) and
   * its slab area (larger floors keep their badge when room runs short).
   */
  floor?: { ordinal: number; corners: Vector3[]; area: number };
}
export interface LabelView {
  anchors: ReadonlyMap<StationSelectionId, Vector3>;
  selection: StationSelectionId | null;
  currentLink: StationSelectionId | null;
  endpoints: readonly [StationSelectionId | null, StationSelectionId | null];
  tier: Tier;
}

export function labelTier(previous: Tier, zoom: number): Tier {
  if (zoom >= 1.8 * (previous === 2 ? 0.88 : 1.12)) {
    return 2;
  }
  return zoom >= 1.12 * (previous > 0 ? 0.88 : 1.12) ? 1 : 0;
}

/** Separators of a combined track entry such as `'1・2'` (both faces of one island). */
const TRACK_SEPARATOR = /[・·･/／]/;

/**
 * Short label of a platform's tracks. Combined entries (`'1・2'`) are split and repeated
 * numbers dropped, so `['1', '2', '1・2']` reads `1·2`; three or more consecutive numbers
 * read as a range (`1–4`).
 */
export function trackRange(numbers: readonly string[]) {
  const split = [
    ...new Set(
      numbers.flatMap((entry) =>
        entry
          .split(TRACK_SEPARATOR)
          .map((part) => part.trim())
          .filter(Boolean),
      ),
    ),
  ];
  const numeric = split.every((track) => /^\d+$/.test(track));
  const tracks = numeric
    ? split.toSorted((a, b) => Number(a) - Number(b))
    : split.toSorted((a, b) => a.localeCompare(b, 'ja'));
  const [first] = tracks;
  const last = tracks.at(-1);
  const continuous =
    first !== undefined &&
    numeric &&
    tracks.every((track, i) => Number(track) === Number(first) + i);
  return tracks.length > 2 && continuous ? `${first}–${last}` : tracks.join('·');
}

export function buildLabelCandidates(dataset: StationHubDataset, view: LabelView, locale: Locale) {
  const {
    anchors,
    tier,
    selection,
    currentLink,
    endpoints: [from, to],
  } = view;
  const candidates: LabelCandidate[] = [];
  const lines = new Map(dataset.lines.map((line) => [line.id, line]));
  const places = new Map(dataset.places.map((place) => [place.id, place]));
  const levels = new Map(dataset.levels.map((level) => [level.id, level]));
  const extentArea = (place: StationPlace) =>
    place.footprint.reduce((sum, rect) => sum + (rect.x1 - rect.x0) * (rect.z1 - rect.z0), 0);
  const chipsFor = (tracks: readonly PlatformTrack[]) =>
    [
      ...new Set(
        tracks.flatMap((track) =>
          track.services.flatMap(({ railLineId }) => {
            const color = lines.get(railLineId)?.color;
            return color ? [color] : [];
          }),
        ),
      ),
    ]
      .slice(0, 4)
      .map((color) => ({ label: '', color }));

  const visiblePlaces = dataset.places.filter((place) => anchors.has(place.id));
  const usesLabCLabels = presentationOf(dataset).stationLabelsOverFootprint;
  if (tier < 2) {
    // A station with no place of its own uses another company's platform (Minatomirai at Yokohama,
    // Hanshin at Osaka-Namba): its lines go on the label of the station that has the platform.
    const guests = dataset.stations.filter(
      ({ id }) => !dataset.places.some(({ stationId }) => stationId === id),
    );
    for (const station of dataset.stations) {
      const areas = visiblePlaces.filter(
        (place) =>
          place.stationId === station.id && place.kind !== 'entrance' && place.kind !== 'landing',
      );
      const platform = areas
        .filter((place) => place.kind === 'platform')
        .sort((a, b) => extentArea(b) - extentArea(a))[0];
      const model = platform && anchors.get(platform.id)?.clone();
      const bounds = usesLabCLabels && footprintBounds(areas.flatMap(({ footprint }) => footprint));
      if (model && bounds) {
        const top = Math.max(...areas.flatMap(({ id }) => anchors.get(id)?.y ?? []));
        model.set((bounds.x0 + bounds.x1) / 2, top + 2.4, (bounds.z0 + bounds.z1) / 2);
      }
      const title = nameText(station.names, locale);
      if (!model || !title) {
        continue;
      }
      const service = new Map<string, Chip>();
      const served = new Set(
        areas.flatMap(({ tracks = [] }) =>
          tracks.flatMap(({ services }) => services.map(({ railLineId }) => railLineId)),
        ),
      );
      const guestLines = guests
        .flatMap(({ railLineIds }) => railLineIds)
        .filter((id) => served.has(id));
      for (const id of new Set([...station.railLineIds, ...guestLines])) {
        const line = lines.get(id);
        const label = line && (line.stationCodePrefix ?? nameText(line.names, locale));
        // A chip that only repeats words of the station name (Kyoto «京都站（东海道新干线）»)
        // adds nothing and crowded the name (P1-S4).
        if (line && label && !service.has(label) && !title.includes(label)) {
          service.set(label, { label, color: line.color });
        }
      }
      const chips = usesLabCLabels ? [] : [...service.values()].slice(0, 4);
      if (!usesLabCLabels && service.size > 4) {
        chips.push({ label: `+${service.size - 4}`, color: '' });
      }
      candidates.push({ key: station.id, title, chips, model, rank: 180, kind: 'station' });
    }
  }
  const ordinalMarks = new Map<number, { model: Vector3; corners: Vector3[]; area: number }>();
  for (const place of visiblePlaces) {
    if (place.kind === 'landing' || place.kind === 'entrance' || place.fareZone === 'roadway') {
      continue;
    }
    const level = levels.get(place.levelId);
    const model = anchors.get(place.id);
    if (!level || !model) {
      continue;
    }
    const mark = ordinalMarks.get(level.ordinal) ?? { model: model.clone(), corners: [], area: 0 };
    mark.area += extentArea(place);
    for (const { x0, x1, z0, z1 } of place.footprint) {
      if (mark.corners.length === 0 || x0 < mark.model.x) {
        mark.model = model.clone().setX(x0).setZ(z1);
      }
      for (const [x, z] of [
        [x0, z0],
        [x1, z0],
        [x0, z1],
        [x1, z1],
      ] as const) {
        mark.corners.push(model.clone().setX(x).setZ(z));
      }
    }
    ordinalMarks.set(level.ordinal, mark);
  }
  for (const [ordinal, { model, corners, area }] of ordinalMarks) {
    candidates.push({
      key: `floor:${ordinal}`,
      title: floorLabel(dataset.levels, ordinal, locale),
      chips: [],
      kind: 'floor',
      model,
      rank: 95,
      floor: { ordinal, corners, area },
    });
  }

  for (const place of visiblePlaces) {
    const model = anchors.get(place.id);
    if (!model || place.fareZone === 'roadway') {
      continue;
    }
    const name = nameText(place.names, locale);
    const pinned = place.id === selection || place.id === from || place.id === to;
    const mainExit = place.kind === 'entrance' && /口(?:（[^）]*）)?$/.test(place.names.ja ?? '');
    const minimum = place.kind === 'entrance' ? (mainExit ? 0 : 2) : 1;
    if (!name || (!pinned && (place.kind === 'landing' || tier < minimum))) {
      continue;
    }
    const isEndpoint = place.id === from || place.id === to;
    const selected = place.id === selection;
    const platform = place.kind === 'platform';
    const title = isEndpoint
      ? t(locale, place.id === from ? 'departure' : 'arrival')
      : platform && !selected
        ? trackRange((place.tracks ?? []).map(({ number }) => number)) || name
        : name;
    const kind = isEndpoint
      ? 'endpoint'
      : platform
        ? 'platform'
        : place.kind === 'entrance'
          ? 'entrance'
          : 'place';
    const rank = isEndpoint ? 300 : selected ? 290 : platform ? 85 : mainExit ? 70 : 40;
    candidates.push({
      key: place.id,
      title,
      chips: chipsFor(place.tracks ?? []),
      model,
      rank,
      pinned,
      kind,
    });
  }
  for (const link of dataset.links) {
    const model = anchors.get(link.id);
    const pinned = link.id === selection || link.id === currentLink;
    if (!model || (link.kind === 'passage' && !pinned)) {
      continue;
    }
    const transfer = link.gateKind === 'transfer';
    if (!pinned && tier < (transfer ? 1 : 2)) {
      continue;
    }
    const ownName = nameText(link.names, locale);
    const kind = transfer ? 'transfer' : link.kind === 'gate' ? 'gate' : 'vertical';
    const start = places.get(link.fromPlaceId);
    const end = places.get(link.toPlaceId);
    const floorFrom = start && levels.get(start.levelId)?.label;
    const floorTo = end && levels.get(end.levelId)?.label;
    const way = linkKindLabel(locale, link.kind);
    const span = floorFrom && floorTo && floorFrom !== floorTo ? ` ${floorFrom}–${floorTo}` : '';
    const title = pinned || kind !== 'vertical' ? (ownName ?? way) : `${way}${span}`;
    const rank = pinned ? 285 : transfer ? 82 : kind === 'gate' ? 50 : 25;
    candidates.push({ key: link.id, title, chips: [], model, rank, pinned, kind });
  }
  return candidates;
}
