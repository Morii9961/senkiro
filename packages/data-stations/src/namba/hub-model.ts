import type {
  BaseEntity,
  EntityIdPrefix,
  FareZone,
  LocalizedNames,
  PlanPoint,
  PlanRect,
  PlatformSide,
  PlatformTrack,
  SkId,
  SourceRecord,
  StationLevel,
  StationLink,
  StationPlace,
  StepFree,
} from '@senkiro/contracts';

export type Bounds = readonly [x0: number, z0: number, x1: number, z1: number];
type Device = 'stairs' | 'escalator' | 'elevator';
type Feature = Partial<Pick<StationPlace, 'tracks' | 'terminus' | 'manager'>>;
type LinkExtra = Partial<
  Pick<
    StationLink,
    'gateKind' | 'position' | 'declaredSpan' | 'hoursNote' | 'connection' | 'direction'
  >
>;

export function names(ja: string, en: string, zh: string): LocalizedNames {
  return { ja, ja_kana: null, en, zh };
}

/** Join two names with the same separator in every language. */
export function joined(a: LocalizedNames, b: LocalizedNames, separator: string) {
  return names(
    `${a.ja}${separator}${b.ja}`,
    `${a.en}${separator}${b.en}`,
    `${a.zh}${separator}${b.zh}`,
  );
}

const facility = {
  stairs: names('階段', 'Stairs', '楼梯'),
  escalator: names('エスカレーター', 'Escalator', '扶梯'),
  elevator: names('エレベーター', 'Elevator', '电梯'),
  passage: names('連絡通路', 'Passage', '连接通道'),
};

function rect([x0, z0, x1, z1]: Bounds): PlanRect {
  return { x0, z0, x1, z1 };
}

function intersection(outer: PlanRect, hole: PlanRect): PlanRect {
  return {
    x0: Math.max(outer.x0, hole.x0),
    x1: Math.min(outer.x1, hole.x1),
    z0: Math.max(outer.z0, hole.z0),
    z1: Math.min(outer.z1, hole.z1),
  };
}

function cut(outer: PlanRect, hole: PlanRect): PlanRect[] {
  if (hole.x0 >= hole.x1 || hole.z0 >= hole.z1) {
    return [outer];
  }
  return [
    { ...outer, x1: hole.x0 },
    { ...outer, x0: hole.x1 },
    { x0: hole.x0, x1: hole.x1, z0: outer.z0, z1: hole.z0 },
    { x0: hole.x0, x1: hole.x1, z0: hole.z1, z1: outer.z1 },
  ].filter((part) => part.x1 > part.x0 && part.z1 > part.z0);
}

function middle(rectangle: PlanRect): PlanPoint {
  return { x: (rectangle.x0 + rectangle.x1) / 2, z: (rectangle.z0 + rectangle.z1) / 2 };
}

const size = (r: PlanRect) => (r.x1 - r.x0) * (r.z1 - r.z0);

interface HubConfig<Floor extends string, Owner extends string> {
  /** Slug used in place, link, level and source IDs. */
  hub: string;
  complexId: SkId<'complex'>;
  checkedAt: string;
  /** Unified floors from the bottom up; `label` is what the floor switcher prints. */
  floors: Record<Floor, { ordinal: number; label: LocalizedNames }>;
  /** Station that holds the places of each paid area. */
  stations: Record<Owner, SkId<'station'>>;
}

/**
 * Authoring helpers for one hub. The Sannomiya pack uses them too. Every slab is a plain rectangle;
 * landings and entrances are cut out of the slab they stand on, so no two footprints overlap.
 */
export function hubModel<Floor extends string, Owner extends string>({
  hub,
  complexId,
  checkedAt,
  floors,
  stations,
}: HubConfig<Floor, Owner>) {
  type Zone = 'unpaid' | `paid:${Owner}`;
  /** One flight. Opening hours and one-way running belong to a device, not to the bank. */
  type Flight = Device | { kind: Device; hoursNote?: string; note?: string };
  /** Where a lift opens: the area it serves and the plan position of its doors. */
  type Stop = readonly [area: StationPlace, x: number, z: number];

  const levelId = (floor: Floor): SkId<'level'> =>
    `sk:level:${hub}:${floor.toLowerCase().replaceAll(' ', '-')}`;
  const floorById = new Map<string, Floor>();
  for (const floor of Object.keys(floors) as Floor[]) {
    floorById.set(levelId(floor), floor);
  }
  function floorOf(place: StationPlace): Floor {
    const floor = floorById.get(place.levelId);
    if (!floor) {
      throw new Error(`Unknown floor of ${place.id}`);
    }
    return floor;
  }

  function entity<T extends EntityIdPrefix>(
    id: SkId<T>,
    label: LocalizedNames,
    sourceIds: string[],
  ): BaseEntity<T> {
    return {
      id,
      names: label,
      externalIds: {},
      provenance: { sourceIds, dataNature: 'manual-verified', lastVerifiedAt: checkedAt },
      validFrom: null,
      validTo: null,
    };
  }

  function level(floor: Floor, sourceIds: string[], note: string): StationLevel {
    const { ordinal, label } = floors[floor];
    return {
      ...entity(levelId(floor), label, sourceIds),
      complexId,
      label: floor,
      ordinal,
      elevation: ordinal * 4,
      elevationNote: `${note} Schematic elevation in model units.`,
      stationId: null,
      operatorId: null,
    };
  }

  function sector(sourceIds: string[]) {
    const places: StationPlace[] = [];
    const links: StationLink[] = [];

    function area(
      slug: string,
      floor: Floor,
      zone: Zone,
      kind: 'platform' | 'concourse' | 'passage',
      label: LocalizedNames,
      bounds: Bounds,
      features: Feature = {},
    ): StationPlace {
      const r = rect(bounds);
      const owner = zone === 'unpaid' ? null : (zone.slice('paid:'.length) as Owner);
      const place: StationPlace = {
        ...entity(`sk:place:${hub}:${slug}`, label, sourceIds),
        complexId,
        levelId: levelId(floor),
        stationId: owner ? stations[owner] : null,
        fareZone: zone as FareZone,
        kind,
        manager: owner ? 'railway' : 'unknown',
        footprint: [r],
        anchor: middle(r),
        existence: 'verified',
        geometryConfidence: 'schematic',
        asOf: checkedAt,
        ...features,
      };
      places.push(place);
      return place;
    }

    function connect(
      slug: string,
      kind: StationLink['kind'],
      from: StationPlace,
      to: StationPlace,
      label: LocalizedNames,
      stepFree: StepFree,
      extra: LinkExtra = {},
      note?: string,
    ) {
      const base = entity(`sk:link:${hub}:${slug}`, label, sourceIds);
      links.push({
        ...base,
        ...(note ? { provenance: { ...base.provenance, note } } : {}),
        complexId,
        kind,
        fromPlaceId: from.id,
        toPlaceId: to.id,
        stepFree,
        hasSteps: stepFree === null ? null : !stepFree,
        connection: 'verified',
        direction: kind === 'escalator' ? 'unknown' : 'both',
        ...extra,
      });
    }

    function walk(
      slug: string,
      from: StationPlace,
      to: StationPlace,
      stepFree: StepFree = true,
      extra: LinkExtra = {},
      note?: string,
    ) {
      const between = joined(from.names, to.names, ' → ');
      const label = joined(facility.passage, between, ' · ');
      connect(slug, 'passage', from, to, label, stepFree, extra, note);
    }

    function gate(
      slug: string,
      from: StationPlace,
      to: StationPlace,
      label: LocalizedNames,
      position: PlanPoint,
      stepFree: StepFree,
      {
        gateKind = 'ticket',
        note,
        ...extra
      }: {
        gateKind?: 'ticket' | 'transfer';
        hoursNote?: string;
        direction?: 'forward';
        note?: string;
      } = {},
    ) {
      connect(slug, 'gate', from, to, label, stepFree, { position, gateKind, ...extra }, note);
    }

    /** Partition the parent slab around a facility stop instead of overlapping two floors. */
    function marker(
      slug: string,
      parent: StationPlace,
      kind: 'landing' | 'entrance',
      label: LocalizedNames,
      x: number,
      z: number,
    ) {
      const opening = rect([x - 0.6, z - 0.6, x + 0.6, z + 0.6]);
      const occupied = parent.footprint
        .map((r) => intersection(r, opening))
        .filter((r) => r.x0 < r.x1 && r.z0 < r.z1)
        .reduce((total, r) => total + size(r), 0);
      if (Math.abs(occupied - size(opening)) > 1e-8) {
        throw new Error(`${hub} facility ${slug} does not fit in ${parent.id}`);
      }
      parent.footprint = parent.footprint.flatMap((r) => cut(r, intersection(r, opening)));
      const largest = parent.footprint.toSorted((a, b) => size(b) - size(a))[0];
      if (largest) {
        parent.anchor = middle(largest);
      }
      const point: StationPlace = {
        ...parent,
        ...entity(`sk:place:${hub}:${slug}`, label, sourceIds),
        kind,
        footprint: [opening],
        anchor: { x, z }, // Stops inherit the host station and fare zone.
      };
      delete point.tracks;
      delete point.terminus;
      places.push(point);
      walk(`${slug}-approach`, parent, point);
      return point;
    }

    function entrance(
      slug: string,
      parent: StationPlace,
      label: LocalizedNames,
      x: number,
      z: number,
    ) {
      return marker(slug, parent, 'entrance', label, x, z);
    }

    /** A floor the flight or lift car passes without stopping has to be declared. */
    function span(lower: StationPlace, upper: StationPlace): LinkExtra {
      return { declaredSpan: [lower.levelId, upper.levelId] };
    }

    function bank(
      slug: string,
      from: StationPlace,
      to: StationPlace,
      label: LocalizedNames,
      low: readonly [number, number],
      high: readonly [number, number],
      flights: readonly Flight[],
    ) {
      const lowerLabel = joined(label, names('下端', 'lower landing', '下端'), ' · ');
      const upperLabel = joined(label, names('上端', 'upper landing', '上端'), ' · ');
      const lower = marker(`${slug}-lower`, from, 'landing', lowerLabel, ...low);
      const upper = marker(`${slug}-upper`, to, 'landing', upperLabel, ...high);
      for (const [index, entry] of flights.entries()) {
        const flight = typeof entry === 'string' ? { kind: entry } : entry;
        connect(
          `${slug}-${flight.kind}`,
          flight.kind,
          lower,
          upper,
          joined(label, facility[flight.kind], ' · '),
          flight.kind === 'elevator',
          {
            position: {
              x: (low[0] + high[0]) / 2 + (index - (flights.length - 1) / 2) * 0.4,
              z: (low[1] + high[1]) / 2,
            },
            ...span(lower, upper),
            ...(flight.hoursNote ? { hoursNote: flight.hoursNote } : {}),
          },
          flight.note,
        );
      }
    }

    /**
     * One lift car with any number of stops, listed from the bottom up. Each pair of neighbouring
     * stops becomes one link, so a floor the car skips is declared and never looks like a stop.
     */
    function lift(
      slug: string,
      label: LocalizedNames,
      stops: readonly Stop[],
      { hoursNote, note }: { hoursNote?: string; note?: string } = {},
    ) {
      const landings = stops.map(([parent, x, z]) => {
        const floor = floorOf(parent);
        const id = floor.toLowerCase().replaceAll(' ', '-');
        const doors = names(`${floor} のりば`, `${floor} doors`, `${floor} 门口`);
        const place = marker(`${slug}-${id}`, parent, 'landing', joined(label, doors, ' · '), x, z);
        return { floor, id, x, z, place };
      });
      for (const [index, upper] of landings.entries()) {
        const lower = landings[index - 1];
        if (!lower) {
          continue;
        }
        const stretch = `${lower.floor}–${upper.floor}`;
        connect(
          `${slug}-${lower.id}-${upper.id}`,
          'elevator',
          lower.place,
          upper.place,
          joined(
            label,
            names(`エレベーター ${stretch}`, `Elevator ${stretch}`, `电梯 ${stretch}`),
            ' · ',
          ),
          true,
          {
            position: { x: (lower.x + upper.x) / 2, z: (lower.z + upper.z) / 2 },
            ...span(lower.place, upper.place),
            ...(hoursNote ? { hoursNote } : {}),
          },
          note,
        );
      }
    }

    return { places, links, area, walk, gate, entrance, bank, lift };
  }

  return { entity, level, sector };
}

type Terms = Pick<SourceRecord, 'license' | 'licenseUrl' | 'commercialUse'>;

/** Rights reserved by the publisher: facts were read, nothing was copied. */
export const reserved = (
  licenseUrl: string | null,
  commercialUse: Terms['commercialUse'] = 'conditional',
): Terms => ({
  license: 'Publisher rights reserved. Consulted for station facts only.',
  licenseUrl,
  commercialUse,
});

export function sourceRegistry(hub: string, checkedAt: string) {
  return {
    official(
      slug: string,
      publisher: string,
      title: string,
      url: string,
      notes: string,
      rights: Terms,
      sourceDate: string | null = null,
    ): SourceRecord {
      return {
        id: `sk:source:${hub}:${slug}`,
        title,
        publisher,
        url,
        retrievedAt: checkedAt,
        sourceDate,
        ...rights,
        redistribution: 'no',
        shareAlike: false,
        attributionText: `${publisher} · ${title}`,
        notes,
      };
    },
    /** Wikipedia articles, used for dates and numbering that operators do not print. */
    article(slug: string, title: string, notes: string): SourceRecord {
      return {
        id: `sk:source:${hub}:${slug}`,
        title,
        publisher: 'ウィキペディア日本語版',
        url: `https://ja.wikipedia.org/wiki/${encodeURI(title.replaceAll(' ', '_'))}`,
        retrievedAt: checkedAt,
        sourceDate: null,
        license: 'CC BY-SA 4.0',
        licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/deed.ja',
        commercialUse: 'conditional',
        redistribution: 'conditional',
        shareAlike: true,
        attributionText: `「${title}」『フリー百科事典 ウィキペディア日本語版』`,
        notes,
      };
    },
    /** OpenStreetMap objects around the station, read through the Overpass API. */
    openStreetMap(url: string, notes: string): SourceRecord {
      return {
        id: `sk:source:${hub}:openstreetmap`,
        title: 'OpenStreetMap railway=platform / stop / track_ref',
        publisher: 'OpenStreetMap contributors',
        url,
        retrievedAt: checkedAt,
        sourceDate: checkedAt,
        license: 'ODbL 1.0',
        licenseUrl: 'https://opendatacommons.org/licenses/odbl/1-0/',
        commercialUse: 'conditional',
        redistribution: 'conditional',
        shareAlike: true,
        attributionText: '© OpenStreetMap contributors',
        notes,
      };
    },
  };
}

/** The national dataset the station codes and coordinates come from. */
export const ksjRecord = (checkedAt: string, notes: string): SourceRecord => ({
  id: 'sk:source:jp:mlit-ksj-n02-24',
  title: '国土数値情報 鉄道データ（N02・令和6年度 / 2024年版）',
  publisher: '国土交通省（MLIT）',
  url: 'https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-N02.html',
  retrievedAt: checkedAt,
  sourceDate: '2024',
  license: '公共データ利用規約（第1.0版）/ CC BY 4.0 互換',
  licenseUrl: 'https://nlftp.mlit.go.jp/ksj/other/agreement.html',
  commercialUse: 'yes',
  redistribution: 'yes',
  shareAlike: false,
  attributionText: '出典：国土数値情報（鉄道データ N02-24）（国土交通省）を加工して作成',
  notes,
});

/** Closed end of a terminal track. */
export function buffer(
  end: PlatformSide,
  sourceId: string,
  note = 'Terminal face. Buffer and track details are schematic.',
): NonNullable<StationPlace['terminus']> {
  return { end, sourceIds: [sourceId], note };
}

export function doors(
  since: string | null,
  sourceIds: string[],
  note = 'Door positions are schematic.',
): NonNullable<PlatformTrack['platformDoors']> {
  return { status: 'installed', since, sourceIds, note };
}
