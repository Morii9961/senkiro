import type {
  FareZone,
  LocalizedNames,
  PlanPoint,
  PlatformTrack,
  SkId,
  SourceRecord,
  StationLevel,
  StationPlace,
  StepFree,
} from '@senkiro/contracts';
import { type Bounds, createEntity, createSector, middle, rect } from './parts.ts';

/** Entry helpers for a hub whose floors and stations are configured in one place, with its sources. */
export { type Bounds, buffer, joined, names } from './parts.ts';

type Feature = Partial<Pick<StationPlace, 'tracks' | 'terminus' | 'manager'>>;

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
  /** Where a lift opens: the area it serves and the plan position of its doors. */
  type Stop = readonly [area: StationPlace, x: number, z: number];

  const entity = createEntity(checkedAt);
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
    const { places, links, connect, walk, marker, bank, ...parts } = createSector({
      hub,
      complexId,
      entity,
      sourceIds,
    });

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
        anchor: middle([r]),
        existence: 'verified',
        geometryConfidence: 'schematic',
        asOf: checkedAt,
        ...features,
      };
      places.push(place);
      return place;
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

    function entrance(
      slug: string,
      parent: StationPlace,
      label: LocalizedNames,
      x: number,
      z: number,
    ) {
      return marker(slug, parent, 'entrance', label, [x, z]);
    }

    const lift = (
      slug: string,
      label: LocalizedNames,
      stops: readonly Stop[],
      notes: { hoursNote?: string; note?: string } = {},
    ) =>
      parts.lift(
        slug,
        label,
        stops.map(([parent, x, z]) => [parent, floorOf(parent), [x, z]] as const),
        notes,
      );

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

export function doors(
  since: string | null,
  sourceIds: string[],
  note = 'Door positions are schematic.',
): NonNullable<PlatformTrack['platformDoors']> {
  return { status: 'installed', since, sourceIds, note };
}
