import {
  type AppTheme,
  COMMEMORATIVE_TEMPLATE_IDS,
  COMMEMORATIVE_WATERMARK,
  type CommemorativeTemplateId,
  type CommemorativeTicket,
  type CommemorativeTicketPartSet,
  type JourneyAccess,
  type JourneyQuery,
  type JourneySnapshot,
  type JourneyTicketCandidate,
  type Locale,
  resolveLocalizedName,
  type SkId,
} from '@senkiro/contracts';
import type { JourneyConnectionTicketAccess } from '@senkiro/journey-store';
import type { ConnectionTicketCoverage } from '@senkiro/local-db';
import { useCallback, useEffect, useId, useMemo, useState } from 'react';
import { ConnectionCoverageList, ConnectionTicket } from './ConnectionTicket.tsx';
import { FaceFieldTable } from './FaceFieldTable.tsx';
import { FaceSamples } from './FaceSamples.tsx';
import { type CollectAddOnChoice, type CollectBaseChoice, FACE_MESSAGES } from './face-messages.ts';
import styles from './museum.module.css';
import { CONNECTION_MESSAGES, MUSEUM_MESSAGES } from './museum-messages.ts';
import { SAMPLE_MESSAGES } from './sample-messages.ts';
import { STYLE_MESSAGES } from './style-messages.ts';
import { TicketSpecimen } from './TicketSpecimen.tsx';
import {
  sanitizeFaceRecords,
  type TicketFaceRecord,
  type TicketFaceStore,
} from './ticket-face-store.ts';
import {
  buildCommemorativeTicketFromCandidate,
  buildMuseumTicketFace,
  type CityZoneResolutionInput,
  describeFaceFields,
  downloadBlob,
  type EndpointZoneStatus,
  exportPosterPng,
  exportPosterSvg,
  exportPosterWithFacePng,
  exportPosterWithFaceSvg,
  exportTicketFacePng,
  exportTicketFaceSvg,
  exportTicketPng,
  exportTicketSvg,
  FACE_SIZE_BASIS,
  FACE_STYLE_SPECS,
  FARE_PRODUCT_SPECS,
  type FaceStyleMatch,
  faceCanvasOf,
  type MuseumFaceContext,
  type MuseumFareProductKind,
  type MuseumTicketFace,
  matchFaceStyle,
  POSTER_SPEC,
  type RenderedSvgArtifact,
  renderPosterSvg,
  renderPosterWithFaceSvg,
  renderTicketFaceSvg,
  renderTicketSvg,
  resolveTicketDisplayEndpoints,
  styledFaceCanvas,
  TICKET_FACE_STYLE_IDS,
  TICKET_TEMPLATE_SPECS,
  type TicketEndpointResolution,
  type TicketFaceStyleId,
  validateMuseumTicketFace,
} from './ticket-museum-api.ts';

export type TicketMuseumAccess = Pick<
  JourneyAccess,
  'readJourney' | 'readTicketCandidate' | 'saveTicket' | 'listTickets'
>;

export type TicketMuseumView = 'album' | 'collect' | 'detail' | 'poster' | 'samples';

export interface TicketExportRecord {
  readonly filename: string;
  readonly mimeType: string;
  readonly width: number;
  readonly height: number;
  readonly blob: Blob;
}

export interface TicketMuseumProps {
  readonly access: TicketMuseumAccess;
  readonly connectionAccess?: JourneyConnectionTicketAccess;
  readonly journeyQuery: JourneyQuery;
  readonly lang: Locale;
  readonly theme: AppTheme;
  readonly fixtureNotice?: string;
  readonly initialView?: TicketMuseumView;
  readonly initialTicketId?: SkId<'ticket'>;
  readonly initialTemplateId?: CommemorativeTemplateId;
  readonly resolveCityZoneEvidence?: (
    candidate: JourneyTicketCandidate,
  ) => Pick<CityZoneResolutionInput, 'originEvidence' | 'destinationEvidence'>;
  readonly onExportFile?: (record: TicketExportRecord) => void;
  readonly stationLabel?: (id: SkId<'station'>) => string;
  /** Optional face persistence (Exit wires a durable one once the contract has the fields). */
  readonly faceStore?: TicketFaceStore;
  /** Issuer text and sourced quotes from Route/Journey; omitted → those fields stay blank. */
  readonly resolveFaceContext?: (candidate: JourneyTicketCandidate) => MuseumFaceContext | null;
  readonly initialCollectBase?: CollectBaseChoice;
  readonly initialCollectAddOn?: CollectAddOnChoice;
  /** P3.5-W4-S6 · Face style for new tickets: automatic operator match or a manual pick. */
  readonly initialCollectStyle?: CollectStyleChoice;
}

export type CollectStyleChoice = 'auto' | TicketFaceStyleId;

/** Detail preview of another style: `legacy` shows the face without a style (P3.5-F1 look). */
type DetailStylePreview = TicketFaceStyleId | 'legacy' | null;

interface CollectPart {
  readonly kind: MuseumFareProductKind;
  readonly match: FaceStyleMatch;
  readonly styleId: TicketFaceStyleId;
  readonly ticket: CommemorativeTicket;
  readonly face: MuseumTicketFace;
  readonly resolution: TicketEndpointResolution;
  readonly artifact: RenderedSvgArtifact;
}

interface ReservedInput {
  readonly departureTime: string;
  readonly arrivalTime: string;
  readonly car: string;
  readonly seat: string;
}

const EMPTY_RESERVED: ReservedInput = { departureTime: '', arrivalTime: '', car: '', seat: '' };

function makeTicketId(
  rideId: SkId<'ride'>,
  templateId: CommemorativeTemplateId,
  seq: number,
): SkId<'ticket'> {
  const rideSlug = rideId.split(':').at(-1) ?? 'ride';
  const cleanRideSlug = rideSlug.toLowerCase().replace(/[^a-z0-9-]/g, '-');
  return `sk:ticket:kansai:${cleanRideSlug}-${templateId}-${seq}`;
}

function rideSlugOf(rideId: SkId<'ride'>): string {
  return (rideId.split(':').at(-1) ?? 'ride').toLowerCase().replace(/[^a-z0-9-]/g, '-');
}

function makeFaceTicketId(
  rideId: SkId<'ride'>,
  kind: MuseumFareProductKind,
  seq: number,
): SkId<'ticket'> {
  return `sk:ticket:kansai:${rideSlugOf(rideId)}-${kind}-${seq}`;
}

function resolveTicketFace(
  ticket: CommemorativeTicket,
  fallbackRecord: TicketFaceRecord | null,
): MuseumTicketFace | null {
  const candidate = ticket.face ?? fallbackRecord?.face ?? null;
  if (candidate === null) {
    return null;
  }
  if (ticket.fareProductKind !== null && candidate.kind !== ticket.fareProductKind) {
    return null;
  }
  try {
    return validateMuseumTicketFace(candidate);
  } catch {
    return null;
  }
}

function resolveTicketPartSet(
  ticket: CommemorativeTicket,
  fallbackRecord: TicketFaceRecord | null,
): CommemorativeTicketPartSet | null {
  if (ticket.partSet !== null) {
    return ticket.partSet;
  }
  if (fallbackRecord !== null) {
    return {
      setId: fallbackRecord.setId,
      part: fallbackRecord.part,
      partCount: fallbackRecord.partCount,
    };
  }
  return null;
}

function resolveReadableStationName(
  stationId: SkId<'station'>,
  stationLabel: ((id: SkId<'station'>) => string) | undefined,
): string | null {
  if (stationLabel === undefined) {
    return null;
  }
  const resolved = stationLabel(stationId).trim();
  if (resolved.length === 0 || resolved === stationId || resolved.startsWith('sk:station:')) {
    return null;
  }
  return resolved;
}

export function TicketMuseum({
  access,
  connectionAccess,
  journeyQuery,
  lang,
  theme,
  fixtureNotice,
  initialView = 'album',
  initialTicketId,
  initialTemplateId,
  resolveCityZoneEvidence,
  onExportFile,
  stationLabel,
  faceStore,
  resolveFaceContext,
  initialCollectBase = 'legacy',
  initialCollectAddOn = 'none',
  initialCollectStyle = 'auto',
}: TicketMuseumProps) {
  const copy = MUSEUM_MESSAGES[lang];
  const connectionCopy = CONNECTION_MESSAGES[lang];
  const faceCopy = FACE_MESSAGES[lang];
  const styleCopy = STYLE_MESSAGES[lang];

  const [view, setView] = useState<TicketMuseumView>(initialView);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);

  const [tickets, setTickets] = useState<readonly CommemorativeTicket[]>([]);
  const [coverage, setCoverage] = useState<ReadonlyMap<SkId<'ticket'>, ConnectionTicketCoverage>>(
    new Map(),
  );
  const [connectionMode, setConnectionMode] = useState(false);
  const [faces, setFaces] = useState<ReadonlyMap<SkId<'ticket'>, TicketFaceRecord>>(new Map());
  const [snapshot, setSnapshot] = useState<JourneySnapshot | null>(null);

  const [selectedTicketId, setSelectedTicketId] = useState<SkId<'ticket'> | null>(
    initialTicketId ?? null,
  );
  const [previewTemplateOverride, setPreviewTemplateOverride] =
    useState<CommemorativeTemplateId | null>(initialTemplateId ?? null);

  // Collect state
  const [selectedRideId, setSelectedRideId] = useState<SkId<'ride'> | ''>('');
  const [candidate, setCandidate] = useState<JourneyTicketCandidate | null>(null);
  const [collectTemplateId, setCollectTemplateId] = useState<CommemorativeTemplateId>(
    initialTemplateId ?? 'jnr-seiji',
  );
  const [seatInput, setSeatInput] = useState('');
  const [collectBase, setCollectBase] = useState<CollectBaseChoice>(initialCollectBase);
  const [collectAddOn, setCollectAddOn] = useState<CollectAddOnChoice>(initialCollectAddOn);
  const [reservedInput, setReservedInput] = useState<ReservedInput>(EMPTY_RESERVED);
  const [collectStyle, setCollectStyle] = useState<CollectStyleChoice>(initialCollectStyle);
  const [detailStylePreview, setDetailStylePreview] = useState<DetailStylePreview>(null);
  const [expandedStationIdsTicketId, setExpandedStationIdsTicketId] =
    useState<SkId<'ticket'> | null>(null);
  const stationIdsPanelId = useId();
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  // Export state
  const [exporting, setExporting] = useState(false);
  const [exportStatus, setExportStatus] = useState<string | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);

  // biome-ignore lint/correctness/useExhaustiveDependencies: `reloadNonce` intentionally re-runs initial data load on retry/save.
  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError(null);

    Promise.all([
      connectionAccess?.listTicketAlbum() ??
        access
          .listTickets()
          .then((result) =>
            result.ok
              ? { ok: true as const, value: { tickets: result.value, coverage: new Map() } }
              : result,
          ),
      access.readJourney(journeyQuery),
      faceStore ? faceStore.listFaces() : Promise.resolve([] as readonly TicketFaceRecord[]),
    ]).then(
      ([ticketsRes, journeyRes, faceRecords]) => {
        if (!active) {
          return;
        }
        if (!ticketsRes.ok) {
          setLoadError(ticketsRes.message);
          setLoading(false);
          return;
        }
        if (!journeyRes.ok) {
          setLoadError(journeyRes.message);
          setLoading(false);
          return;
        }
        setTickets(ticketsRes.value.tickets);
        setCoverage(ticketsRes.value.coverage);
        setSnapshot(journeyRes.value);
        setFaces(sanitizeFaceRecords(faceRecords));

        const defaultTicketId = initialTicketId ?? ticketsRes.value.tickets[0]?.id ?? null;
        setSelectedTicketId((prev) =>
          prev !== null && ticketsRes.value.tickets.some((t) => t.id === prev)
            ? prev
            : defaultTicketId,
        );

        const firstRideId = journeyRes.value.timeline[0]?.ride.id ?? '';
        setSelectedRideId((prev) =>
          prev !== '' && journeyRes.value.timeline.some((entry) => entry.ride.id === prev)
            ? prev
            : firstRideId,
        );
        setLoading(false);
      },
      (error: unknown) => {
        if (active) {
          setLoadError(String(error));
          setLoading(false);
        }
      },
    );

    return () => {
      active = false;
    };
  }, [access, connectionAccess, faceStore, journeyQuery, initialTicketId, reloadNonce]);

  useEffect(() => {
    if (selectedRideId === '') {
      setCandidate(null);
      return;
    }
    let active = true;
    access.readTicketCandidate(selectedRideId).then(
      (res) => {
        if (!active) {
          return;
        }
        if (res.ok) {
          setCandidate(res.value);
        } else {
          setCandidate(null);
        }
      },
      () => {
        if (active) {
          setCandidate(null);
        }
      },
    );
    return () => {
      active = false;
    };
  }, [access, selectedRideId]);

  const selectedTicket = useMemo(
    () => tickets.find((item) => item.id === selectedTicketId) ?? tickets[0] ?? null,
    [tickets, selectedTicketId],
  );

  const detailCoverage = selectedTicket === null ? undefined : coverage.get(selectedTicket.id);

  const effectiveDetailTicket = useMemo(() => {
    if (selectedTicket === null) {
      return null;
    }
    if (previewTemplateOverride === null || previewTemplateOverride === selectedTicket.templateId) {
      return selectedTicket;
    }
    return {
      ...selectedTicket,
      templateId: previewTemplateOverride,
    };
  }, [selectedTicket, previewTemplateOverride]);

  const stationIdsExpanded =
    effectiveDetailTicket !== null && expandedStationIdsTicketId === effectiveDetailTicket.id;

  const detailFaceRecord = useMemo(
    () => (selectedTicket === null ? null : (faces.get(selectedTicket.id) ?? null)),
    [faces, selectedTicket],
  );
  const detailFace = useMemo(
    () => (selectedTicket === null ? null : resolveTicketFace(selectedTicket, detailFaceRecord)),
    [selectedTicket, detailFaceRecord],
  );
  const detailShownFace = useMemo((): MuseumTicketFace | null => {
    if (detailFace === null || detailStylePreview === null) {
      return detailFace;
    }
    if (detailStylePreview === 'legacy') {
      const { styleId: _savedStyle, ...unstyled } = detailFace;
      return unstyled;
    }
    return { ...detailFace, styleId: detailStylePreview };
  }, [detailFace, detailStylePreview]);
  const detailPartSet = useMemo(
    () => (selectedTicket === null ? null : resolveTicketPartSet(selectedTicket, detailFaceRecord)),
    [selectedTicket, detailFaceRecord],
  );

  const detailArtifact = useMemo(() => {
    if (effectiveDetailTicket === null) {
      return null;
    }
    if (detailShownFace !== null && selectedTicket !== null) {
      return renderTicketFaceSvg(selectedTicket, detailShownFace, {
        locale: lang,
        theme,
        confirmedConnection: detailCoverage !== undefined,
      });
    }
    const fallbackTicket =
      effectiveDetailTicket.face !== null
        ? { ...effectiveDetailTicket, face: null }
        : effectiveDetailTicket;
    return renderTicketSvg(fallbackTicket, { locale: lang, theme });
  }, [effectiveDetailTicket, detailShownFace, selectedTicket, detailCoverage, lang, theme]);

  const siblingTickets = useMemo(() => {
    if (detailPartSet === null) {
      return [];
    }
    return tickets
      .map((ticket) => ({
        ticket,
        partSet: resolveTicketPartSet(ticket, faces.get(ticket.id) ?? null),
        face: resolveTicketFace(ticket, faces.get(ticket.id) ?? null),
      }))
      .filter(
        (
          entry,
        ): entry is {
          ticket: CommemorativeTicket;
          partSet: CommemorativeTicketPartSet;
          face: MuseumTicketFace | null;
        } => entry.partSet !== null && entry.partSet.setId === detailPartSet.setId,
      )
      .sort((a, b) => a.partSet.part - b.partSet.part);
  }, [detailPartSet, faces, tickets]);

  const linkedRideEntry = useMemo(() => {
    if (
      effectiveDetailTicket === null ||
      effectiveDetailTicket.rideId === null ||
      snapshot === null
    ) {
      return null;
    }
    return snapshot.timeline.find(({ ride }) => ride.id === effectiveDetailTicket.rideId) ?? null;
  }, [effectiveDetailTicket, snapshot]);

  const posterArtifact = useMemo(() => {
    if (
      effectiveDetailTicket === null ||
      effectiveDetailTicket.rideId === null ||
      linkedRideEntry === null ||
      snapshot === null
    ) {
      return null;
    }
    const posterInput = {
      ticket: { ...effectiveDetailTicket, rideId: effectiveDetailTicket.rideId },
      snapshot,
    };
    return detailShownFace !== null
      ? renderPosterWithFaceSvg(posterInput, detailShownFace, { locale: lang, theme })
      : renderPosterSvg(
          posterInput.ticket.face !== null
            ? { ...posterInput, ticket: { ...posterInput.ticket, face: null } }
            : posterInput,
          { locale: lang, theme },
        );
  }, [effectiveDetailTicket, detailShownFace, linkedRideEntry, snapshot, lang, theme]);

  const collectEvidence = useMemo(() => {
    if (candidate === null || resolveCityZoneEvidence === undefined) {
      return {};
    }
    return resolveCityZoneEvidence(candidate);
  }, [candidate, resolveCityZoneEvidence]);

  const collectResolution = useMemo(() => {
    if (candidate === null) {
      return null;
    }
    return resolveTicketDisplayEndpoints({
      candidate,
      ...collectEvidence,
    });
  }, [candidate, collectEvidence]);

  const collectPreviewTicket = useMemo(() => {
    if (candidate === null) {
      return null;
    }
    return buildCommemorativeTicketFromCandidate({
      ticketId: makeTicketId(candidate.ride.id, collectTemplateId, tickets.length + 1),
      templateId: collectTemplateId,
      candidate,
      seatClassLabel: seatInput,
      ...collectEvidence,
    });
  }, [candidate, collectTemplateId, tickets.length, seatInput, collectEvidence]);

  const collectKinds = useMemo((): readonly MuseumFareProductKind[] => {
    if (collectBase === 'legacy') {
      return [];
    }
    if (collectBase === 'jr-fare' && collectAddOn !== 'none') {
      return ['jr-fare', collectAddOn];
    }
    return [collectBase];
  }, [collectBase, collectAddOn]);

  const collectParts = useMemo((): readonly CollectPart[] => {
    if (candidate === null || collectKinds.length === 0) {
      return [];
    }
    const context = resolveFaceContext?.(candidate) ?? null;
    const operators =
      context?.operators ??
      (context?.issuerSourceRef
        ? [{ id: context.issuerSourceRef, label: context.issuerLabel ?? '' }]
        : []);
    let seq = tickets.length + 1;
    while (
      collectKinds.some((kind) =>
        tickets.some((item) => item.id === makeFaceTicketId(candidate.ride.id, kind, seq)),
      )
    ) {
      seq += 1;
    }
    const setId = collectKinds.length > 1 ? `${rideSlugOf(candidate.ride.id)}-${seq}` : null;
    return collectKinds.map((kind, index) => {
      const resolution = resolveTicketDisplayEndpoints({
        candidate,
        ...collectEvidence,
        productKind: kind,
      });
      const match = matchFaceStyle({ operatorIds: operators.map((item) => item.id), kind });
      const styleId = collectStyle === 'auto' ? match.styleId : collectStyle;
      // A connection ticket is issued by the first operator of the ride (C13 layout).
      const first = operators[0];
      const partContext: MuseumFaceContext | null =
        styleId === 'renraku-jr-private' &&
        (context?.issuerLabel ?? null) === null &&
        first !== undefined &&
        first.label.length > 0
          ? { ...context, issuerLabel: first.label, issuerSourceRef: first.id }
          : context;
      const face = buildMuseumTicketFace({
        kind,
        candidate,
        context: partContext,
        userInput: reservedInput,
        soleProductForRide: collectKinds.length === 1,
        styleId,
      });
      const partSet: CommemorativeTicketPartSet | null =
        setId !== null ? { setId, part: index + 1, partCount: collectKinds.length } : null;
      const ticket = buildCommemorativeTicketFromCandidate({
        ticketId: makeFaceTicketId(candidate.ride.id, kind, seq),
        templateId: FARE_PRODUCT_SPECS[kind].fallbackTemplateId,
        candidate,
        seatClassLabel: seatInput,
        ...collectEvidence,
        productKind: kind,
        face,
        partSet,
      });
      return {
        kind,
        match,
        styleId,
        ticket,
        face,
        resolution,
        artifact: renderTicketFaceSvg(ticket, face, { locale: lang, theme }),
      };
    });
  }, [
    candidate,
    collectKinds,
    collectEvidence,
    resolveFaceContext,
    reservedInput,
    seatInput,
    tickets,
    collectStyle,
    lang,
    theme,
  ]);

  const collectPreviewArtifact = useMemo(() => {
    if (collectPreviewTicket === null) {
      return null;
    }
    return renderTicketSvg(collectPreviewTicket, { locale: lang, theme });
  }, [collectPreviewTicket, lang, theme]);

  const triggerDownload = useCallback(
    (blob: Blob, filename: string, width: number, height: number, kind: string) => {
      if (onExportFile) {
        onExportFile({ filename, mimeType: blob.type, width, height, blob });
      } else {
        downloadBlob(blob, filename);
      }
      setExportStatus(copy.exportedStatus(kind, `${width}×${height}`));
    },
    [copy, onExportFile],
  );

  const handleExportTicketSvg = useCallback(
    (ticket: CommemorativeTicket, filename: string, face: MuseumTicketFace | null) => {
      setExportError(null);
      try {
        const dims = face !== null ? faceCanvasOf(face) : TICKET_TEMPLATE_SPECS[ticket.templateId];
        const sanitizedTicket =
          face === null && ticket.face !== null ? { ...ticket, face: null } : ticket;
        const blob =
          face !== null
            ? exportTicketFaceSvg(ticket, face, {
                locale: lang,
                theme,
                confirmedConnection: coverage.has(ticket.id),
              })
            : exportTicketSvg(sanitizedTicket, { locale: lang, theme });
        triggerDownload(blob, filename, dims.width, dims.height, 'SVG');
      } catch (error: unknown) {
        setExportError(`${copy.exportError}${String(error)}`);
      }
    },
    [copy.exportError, coverage, lang, theme, triggerDownload],
  );

  const handleExportTicketPng = useCallback(
    async (ticket: CommemorativeTicket, filename: string, face: MuseumTicketFace | null) => {
      setExporting(true);
      setExportError(null);
      try {
        const sanitizedTicket =
          face === null && ticket.face !== null ? { ...ticket, face: null } : ticket;
        const result =
          face !== null
            ? await exportTicketFacePng(
                ticket,
                face,
                { locale: lang, theme, confirmedConnection: coverage.has(ticket.id) },
                { scale: 2 },
              )
            : await exportTicketPng(sanitizedTicket, { locale: lang, theme }, { scale: 2 });
        triggerDownload(result.blob, filename, result.width, result.height, 'PNG');
      } catch (error: unknown) {
        setExportError(`${copy.exportError}${String(error)}`);
      } finally {
        setExporting(false);
      }
    },
    [copy.exportError, coverage, lang, theme, triggerDownload],
  );

  const handleExportPosterSvg = useCallback(
    (
      ticket: CommemorativeTicket & { rideId: SkId<'ride'> },
      currentSnapshot: JourneySnapshot,
      face: MuseumTicketFace | null,
    ) => {
      setExportError(null);
      try {
        const sanitizedTicket =
          face === null && ticket.face !== null ? { ...ticket, face: null } : ticket;
        const blob =
          face !== null
            ? exportPosterWithFaceSvg({ ticket, snapshot: currentSnapshot }, face, {
                locale: lang,
                theme,
              })
            : exportPosterSvg(
                { ticket: sanitizedTicket, snapshot: currentSnapshot },
                { locale: lang, theme },
              );
        triggerDownload(
          blob,
          'journey-poster-hd.svg',
          POSTER_SPEC.width,
          POSTER_SPEC.height,
          'SVG',
        );
      } catch (error: unknown) {
        setExportError(`${copy.exportError}${String(error)}`);
      }
    },
    [copy.exportError, lang, theme, triggerDownload],
  );

  const handleExportPosterPng = useCallback(
    async (
      ticket: CommemorativeTicket & { rideId: SkId<'ride'> },
      currentSnapshot: JourneySnapshot,
      face: MuseumTicketFace | null,
    ) => {
      setExporting(true);
      setExportError(null);
      try {
        const sanitizedTicket =
          face === null && ticket.face !== null ? { ...ticket, face: null } : ticket;
        const result =
          face !== null
            ? await exportPosterWithFacePng(
                { ticket, snapshot: currentSnapshot },
                face,
                { locale: lang, theme },
                { scale: 2 },
              )
            : await exportPosterPng(
                { ticket: sanitizedTicket, snapshot: currentSnapshot },
                { locale: lang, theme },
                { scale: 2 },
              );
        triggerDownload(result.blob, 'journey-poster-hd.png', result.width, result.height, 'PNG');
      } catch (error: unknown) {
        setExportError(`${copy.exportError}${String(error)}`);
      } finally {
        setExporting(false);
      }
    },
    [copy.exportError, lang, theme, triggerDownload],
  );

  const handleSaveParts = useCallback(async () => {
    if (collectParts.length === 0 || candidate === null) {
      return;
    }
    setSaving(true);
    setSaveError(null);
    try {
      const saved: CommemorativeTicket[] = [];
      for (const part of collectParts) {
        const res = await access.saveTicket(part.ticket);
        if (!res.ok) {
          setSaveError(`${copy.collectSaveError}${res.message}`);
          if (saved.length > 0) {
            setReloadNonce((n) => n + 1);
          }
          return;
        }
        saved.push(res.value);
      }
      if (faceStore) {
        const setId =
          collectParts[0]?.ticket.partSet?.setId ??
          `${rideSlugOf(candidate.ride.id)}-${tickets.length + 1}`;
        await faceStore.saveFaces(
          collectParts.map((part, index) => ({
            ticketId: part.ticket.id,
            setId,
            part: part.ticket.partSet?.part ?? index + 1,
            partCount: part.ticket.partSet?.partCount ?? collectParts.length,
            face: part.face,
          })),
        );
      }
      const first = saved[0];
      if (first) {
        setSelectedTicketId(first.id);
        setPreviewTemplateOverride(first.templateId);
        setDetailStylePreview(null);
      }
      setExpandedStationIdsTicketId(null);
      setSeatInput('');
      setReservedInput(EMPTY_RESERVED);
      setView('detail');
      setReloadNonce((n) => n + 1);
    } catch (error: unknown) {
      setSaveError(`${copy.collectSaveError}${String(error)}`);
    } finally {
      setSaving(false);
    }
  }, [access, candidate, collectParts, copy.collectSaveError, faceStore, tickets.length]);

  const handleSaveCollected = useCallback(async () => {
    if (collectPreviewTicket === null) {
      return;
    }
    setSaving(true);
    setSaveError(null);
    try {
      const res = await access.saveTicket(collectPreviewTicket);
      if (!res.ok) {
        setSaveError(`${copy.collectSaveError}${res.message}`);
        return;
      }
      setSelectedTicketId(res.value.id);
      setPreviewTemplateOverride(res.value.templateId);
      setExpandedStationIdsTicketId(null);
      setSeatInput('');
      setView('detail');
      setReloadNonce((n) => n + 1);
    } catch (error: unknown) {
      setSaveError(`${copy.collectSaveError}${String(error)}`);
    } finally {
      setSaving(false);
    }
  }, [access, collectPreviewTicket, copy.collectSaveError]);

  const handleCancelCollect = useCallback(() => {
    setConnectionMode(false);
    setSaveError(null);
    setSeatInput('');
    setReservedInput(EMPTY_RESERVED);
    setView('album');
  }, []);

  const zoneLine = (label: string, status: EndpointZoneStatus) =>
    `${label} · ${faceCopy.zoneStatus[status]}`;

  const openTicketDetail = useCallback((ticket: CommemorativeTicket) => {
    setSelectedTicketId(ticket.id);
    setPreviewTemplateOverride(ticket.templateId);
    setDetailStylePreview(null);
    setExpandedStationIdsTicketId(null);
    setExportStatus(null);
    setExportError(null);
    setView('detail');
  }, []);

  const detachedCount = useMemo(
    () => tickets.filter((ticket) => ticket.rideId === null && !coverage.has(ticket.id)).length,
    [coverage, tickets],
  );

  return (
    <section
      className={styles.museum}
      data-tickets-museum=""
      data-theme={theme}
      aria-label={copy.moduleTitle}
    >
      {fixtureNotice ? (
        <p className={styles.fixtureBanner} role="note" data-fixture-notice="">
          {fixtureNotice}
        </p>
      ) : null}

      <header className={styles.header}>
        <div className={styles.titleGroup}>
          <h2 className={styles.title}>{copy.moduleTitle}</h2>
          <p className={styles.subtitle}>{copy.moduleSubtitle}</p>
        </div>
        <nav className={styles.navBar} aria-label={copy.navAlbum}>
          <button
            type="button"
            className={styles.button}
            aria-pressed={view === 'album'}
            onClick={() => {
              setExportStatus(null);
              setConnectionMode(false);
              setExpandedStationIdsTicketId(null);
              setView('album');
            }}
          >
            {copy.navAlbum}
          </button>
          <button
            type="button"
            className={styles.button}
            aria-pressed={view === 'collect'}
            onClick={() => {
              setSaveError(null);
              setView('collect');
            }}
          >
            {copy.navCollect}
          </button>
          <button
            type="button"
            className={styles.button}
            aria-pressed={view === 'samples'}
            onClick={() => {
              setExportStatus(null);
              setExportError(null);
              setConnectionMode(false);
              setExpandedStationIdsTicketId(null);
              setView('samples');
            }}
          >
            {SAMPLE_MESSAGES[lang].nav}
          </button>
        </nav>
      </header>

      <p className={styles.honestyBanner}>{copy.honestyBanner}</p>

      {view === 'samples' ? (
        <>
          <FaceSamples
            lang={lang}
            onFile={triggerDownload}
            onError={(error) => setExportError(`${copy.exportError}${String(error)}`)}
          />
          {exportStatus !== null ? (
            <p className={styles.statusMessage} role="status">
              {exportStatus}
            </p>
          ) : null}
          {exportError !== null ? (
            <p className={styles.errorMessage} role="alert">
              {exportError}
            </p>
          ) : null}
        </>
      ) : loading ? (
        <p className={styles.subtitle} role="status">
          {copy.loading}
        </p>
      ) : loadError !== null ? (
        <div className={styles.emptyCard} role="alert">
          <p className={styles.errorMessage}>
            {copy.loadError}
            {loadError}
          </p>
          <button
            type="button"
            className={styles.button}
            onClick={() => setReloadNonce((n) => n + 1)}
          >
            {copy.retry}
          </button>
        </div>
      ) : view === 'album' ? (
        tickets.length === 0 ? (
          <div className={styles.emptyCard} data-museum-empty="">
            <h3 className={styles.emptyTitle}>{copy.emptyTitle}</h3>
            <p className={styles.emptyBody}>{copy.emptyBody}</p>
            <button
              type="button"
              className={styles.primaryButton}
              onClick={() => setView('collect')}
            >
              {copy.emptyCta}
            </button>
          </div>
        ) : (
          <>
            <div className={styles.summaryRow}>
              <span>{copy.countSummary(tickets.length, detachedCount)}</span>
            </div>
            <div className={styles.albumGrid}>
              {tickets.map((ticket) => {
                const record = faces.get(ticket.id) ?? null;
                const face = resolveTicketFace(ticket, record);
                const partSet = resolveTicketPartSet(ticket, record);
                const siblingCount =
                  partSet === null
                    ? 0
                    : tickets.filter((other) => {
                        const otherPartSet = resolveTicketPartSet(
                          other,
                          faces.get(other.id) ?? null,
                        );
                        return otherPartSet?.setId === partSet.setId;
                      }).length;
                const connection = coverage.has(ticket.id);
                const artifact =
                  face !== null
                    ? renderTicketFaceSvg(ticket, face, {
                        locale: lang,
                        theme,
                        confirmedConnection: connection,
                      })
                    : renderTicketSvg(ticket.face !== null ? { ...ticket, face: null } : ticket, {
                        locale: lang,
                        theme,
                      });
                const isDetached = ticket.rideId === null && !connection;
                const kindLabel =
                  face !== null
                    ? faceCopy.kindNames[face.kind]
                    : ticket.fareProductKind !== null
                      ? faceCopy.kindNames[ticket.fareProductKind]
                      : copy.templateNames[ticket.templateId];
                const styledLabel =
                  face?.styleId !== undefined
                    ? `${kindLabel} · ${FACE_STYLE_SPECS[face.styleId].uiName[lang]}`
                    : kindLabel;
                const cardTitle =
                  partSet !== null && siblingCount > 1
                    ? faceCopy.partHeading(partSet.part, partSet.partCount, styledLabel)
                    : styledLabel;
                return (
                  <article
                    key={ticket.id}
                    className={styles.albumCard}
                    data-ticket-card={ticket.id}
                    data-face-kind={face?.kind ?? ticket.fareProductKind ?? 'legacy-unrecorded'}
                    data-face-style={face?.styleId ?? 'none'}
                  >
                    <div className={styles.cardHeader}>
                      <span className={styles.templateTitle}>{cardTitle}</span>
                      <span className={isDetached ? styles.badgeDetached : styles.badgeLinked}>
                        {connection
                          ? connectionCopy.savedCoverage
                          : isDetached
                            ? copy.badgeDetached
                            : copy.badgeLinked}
                      </span>
                    </div>
                    <TicketSpecimen
                      artifact={artifact}
                      label={`${cardTitle} — ${COMMEMORATIVE_WATERMARK}`}
                      testId={`album-specimen-${ticket.id}`}
                    />
                    {isDetached ? (
                      <p className={styles.detachedNotice}>{copy.detachedNote}</p>
                    ) : null}
                    <div className={styles.actionsRow}>
                      <button
                        type="button"
                        className={styles.primaryButton}
                        onClick={() => openTicketDetail(ticket)}
                      >
                        {copy.openDetail}
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          </>
        )
      ) : view === 'collect' ? (
        <div className={styles.form} data-museum-collect="">
          <div className={styles.cardHeader}>
            <h3 className={styles.sectionHeading}>{copy.collectHeading}</h3>
            {connectionAccess && snapshot && snapshot.timeline.length >= 2 ? (
              <button
                type="button"
                className={styles.button}
                data-connection-mode=""
                onClick={() => setConnectionMode(!connectionMode)}
              >
                {connectionMode ? connectionCopy.single : connectionCopy.chooseMode}
              </button>
            ) : null}
            <button type="button" className={styles.button} onClick={handleCancelCollect}>
              {copy.backToAlbum}
            </button>
          </div>
          {snapshot === null || snapshot.timeline.length === 0 ? (
            <p className={styles.detachedNotice}>{copy.collectNoRides}</p>
          ) : connectionMode && connectionAccess ? (
            <ConnectionTicket
              access={connectionAccess}
              query={journeyQuery}
              timeline={snapshot.timeline}
              lang={lang}
              theme={theme}
              {...(stationLabel ? { stationLabel } : {})}
              onSaved={(ticket) => {
                openTicketDetail(ticket);
                setConnectionMode(false);
                setReloadNonce((count) => count + 1);
              }}
            />
          ) : (
            <>
              <label className={styles.field}>
                <span className={styles.fieldLabel}>{copy.collectSelectRide}</span>
                <select
                  className={styles.select}
                  value={selectedRideId}
                  onChange={(event) => setSelectedRideId(event.target.value as SkId<'ride'>)}
                >
                  {snapshot.timeline.map(({ ride }) => (
                    <option key={ride.id} value={ride.id}>
                      {ride.travelDate} ·{' '}
                      {stationLabel
                        ? `${stationLabel(ride.originStationId)} → ${stationLabel(ride.destinationStationId)}`
                        : resolveLocalizedName(ride.names, lang).text}
                    </option>
                  ))}
                </select>
              </label>

              <fieldset className={styles.kindGroup} data-collect-kind="">
                <legend className={styles.sectionHeading}>{faceCopy.kindHeading}</legend>
                <p className={styles.subtitle}>{faceCopy.kindLead}</p>
                <span className={styles.fieldLabel}>{faceCopy.baseLabel}</span>
                <div className={styles.actionsRow}>
                  {(['jr-fare', 'private-fare', 'legacy'] as const).map((choice) => (
                    <button
                      key={choice}
                      type="button"
                      className={styles.button}
                      aria-pressed={collectBase === choice}
                      data-collect-base={choice}
                      onClick={() => {
                        setCollectBase(choice);
                        if (choice !== 'jr-fare') {
                          setCollectAddOn('none');
                        }
                      }}
                    >
                      {faceCopy.baseChoices[choice]}
                    </button>
                  ))}
                </div>
                {collectBase === 'jr-fare' ? (
                  <>
                    <span className={styles.fieldLabel}>{faceCopy.addOnLabel}</span>
                    <div className={styles.actionsRow}>
                      {(['none', 'jr-ltd-exp-unreserved', 'jr-ltd-exp-reserved'] as const).map(
                        (choice) => (
                          <button
                            key={choice}
                            type="button"
                            className={styles.button}
                            aria-pressed={collectAddOn === choice}
                            data-collect-addon={choice}
                            onClick={() => setCollectAddOn(choice)}
                          >
                            {faceCopy.addOnChoices[choice]}
                          </button>
                        ),
                      )}
                    </div>
                    {collectAddOn !== 'none' ? (
                      <p className={styles.subtitle}>{faceCopy.addOnRelation}</p>
                    ) : null}
                  </>
                ) : collectBase === 'private-fare' ? (
                  <p className={styles.subtitle}>{faceCopy.addOnPrivateNote}</p>
                ) : null}
              </fieldset>

              {collectBase !== 'legacy' ? (
                <fieldset className={styles.kindGroup} data-collect-style-group="">
                  <legend className={styles.sectionHeading}>{styleCopy.heading}</legend>
                  <p className={styles.subtitle}>{styleCopy.lead}</p>
                  <div className={styles.actionsRow}>
                    <button
                      type="button"
                      className={styles.button}
                      aria-pressed={collectStyle === 'auto'}
                      data-collect-style-auto=""
                      onClick={() => setCollectStyle('auto')}
                    >
                      {styleCopy.autoOption}
                    </button>
                    <label className={styles.field}>
                      <span className={styles.fieldLabel}>{styleCopy.selectLabel}</span>
                      <select
                        className={styles.select}
                        value={collectStyle === 'auto' ? '' : collectStyle}
                        data-collect-style=""
                        onChange={(event) => {
                          const value = event.target.value;
                          setCollectStyle(
                            value === ''
                              ? 'auto'
                              : (TICKET_FACE_STYLE_IDS.find((id) => id === value) ?? 'auto'),
                          );
                        }}
                      >
                        <option value="">{styleCopy.autoOption}</option>
                        {TICKET_FACE_STYLE_IDS.map((id) => (
                          <option key={id} value={id}>
                            {FACE_STYLE_SPECS[id].uiName[lang]}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                  <p className={styles.subtitle}>{styleCopy.antiForgeryNote}</p>
                </fieldset>
              ) : null}

              {collectBase === 'legacy' ? (
                <div className={styles.field}>
                  <span className={styles.fieldLabel}>{copy.templateLabel}</span>
                  <div className={styles.actionsRow}>
                    {COMMEMORATIVE_TEMPLATE_IDS.map((tid) => (
                      <button
                        key={tid}
                        type="button"
                        className={styles.button}
                        aria-pressed={collectTemplateId === tid}
                        onClick={() => setCollectTemplateId(tid)}
                      >
                        {copy.templateNames[tid]}
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}

              {collectKinds.includes('jr-ltd-exp-reserved') ? (
                <div className={styles.field}>
                  <span className={styles.fieldLabel}>{faceCopy.reservedInputsHeading}</span>
                  <div className={styles.inputGrid}>
                    {(
                      [
                        ['departureTime', faceCopy.departureLabel, faceCopy.timePlaceholder],
                        ['arrivalTime', faceCopy.arrivalLabel, faceCopy.timePlaceholder],
                        ['car', faceCopy.carLabel, faceCopy.carPlaceholder],
                        ['seat', faceCopy.seatLabel, faceCopy.seatPlaceholder],
                      ] as const
                    ).map(([key, label, placeholder]) => (
                      <label key={key} className={styles.field}>
                        <span className={styles.fieldLabel}>{label}</span>
                        <input
                          type="text"
                          className={styles.input}
                          value={reservedInput[key]}
                          placeholder={placeholder}
                          data-reserved-input={key}
                          onChange={(event) =>
                            setReservedInput((prev) => ({ ...prev, [key]: event.target.value }))
                          }
                        />
                      </label>
                    ))}
                  </div>
                </div>
              ) : null}

              <label className={styles.field}>
                <span className={styles.fieldLabel}>{copy.collectSeatLabel}</span>
                <input
                  type="text"
                  className={styles.input}
                  value={seatInput}
                  placeholder={copy.collectSeatPlaceholder}
                  onChange={(event) => setSeatInput(event.target.value)}
                />
              </label>

              {collectBase === 'legacy' && collectResolution ? (
                <p className={styles.honestyBanner}>
                  {collectResolution.appliedRuleRef
                    ? copy.collectRuleApplied(collectResolution.appliedRuleRef)
                    : copy.collectRuleStationFallback}
                </p>
              ) : null}

              {collectBase === 'legacy' && collectPreviewArtifact ? (
                <TicketSpecimen
                  artifact={collectPreviewArtifact}
                  label={`${copy.templateNames[collectTemplateId]} — ${COMMEMORATIVE_WATERMARK}`}
                  testId="collect-preview-specimen"
                />
              ) : null}

              {collectParts.length > 0 ? (
                <div className={styles.partList}>
                  {collectParts.map((part, index) => {
                    const name = faceCopy.kindNames[part.kind];
                    const heading =
                      collectParts.length > 1
                        ? faceCopy.partHeading(index + 1, collectParts.length, name)
                        : name;
                    return (
                      <section
                        key={part.kind}
                        className={styles.partBlock}
                        data-collect-part={part.kind}
                        data-face-style={part.styleId}
                        data-style-reason={part.match.reason}
                      >
                        <h4 className={styles.partHeading}>{heading}</h4>
                        <StyleNotes
                          styleId={part.styleId}
                          kind={part.kind}
                          autoReason={collectStyle === 'auto' ? part.match.reason : null}
                          lang={lang}
                        />
                        <ul className={styles.zoneList}>
                          <li>{zoneLine(faceCopy.zoneOrigin, part.resolution.originStatus)}</li>
                          <li>
                            {zoneLine(faceCopy.zoneDestination, part.resolution.destinationStatus)}
                          </li>
                          {part.resolution.appliedRuleRef ? (
                            <li>{copy.collectRuleApplied(part.resolution.appliedRuleRef)}</li>
                          ) : null}
                        </ul>
                        <TicketSpecimen
                          artifact={part.artifact}
                          label={`${heading} — ${COMMEMORATIVE_WATERMARK}`}
                          testId={`collect-part-${part.kind}`}
                        />
                        <FaceFieldTable
                          rows={describeFaceFields(
                            part.face,
                            {
                              value: `${resolveLocalizedName(part.ticket.displayOrigin, lang).text} → ${resolveLocalizedName(part.ticket.displayDestination, lang).text}`,
                              sourceRef: part.ticket.rideId,
                            },
                            part.ticket.travelDate,
                          )}
                          copy={faceCopy}
                        />
                      </section>
                    );
                  })}
                </div>
              ) : null}

              {saveError ? (
                <p className={styles.errorMessage} role="alert">
                  {saveError}
                </p>
              ) : null}

              <div className={styles.actionsRow}>
                <button
                  type="button"
                  className={styles.primaryButton}
                  disabled={
                    saving ||
                    (collectBase === 'legacy'
                      ? collectPreviewTicket === null
                      : collectParts.length === 0)
                  }
                  onClick={() => {
                    if (collectBase === 'legacy') {
                      void handleSaveCollected();
                    } else {
                      void handleSaveParts();
                    }
                  }}
                >
                  {saving ? copy.collectSaving : copy.collectSave}
                </button>
                <button type="button" className={styles.button} onClick={handleCancelCollect}>
                  {copy.collectCancel}
                </button>
              </div>
            </>
          )}
        </div>
      ) : view === 'poster' &&
        effectiveDetailTicket !== null &&
        effectiveDetailTicket.rideId !== null &&
        snapshot !== null &&
        posterArtifact !== null ? (
        <div className={styles.museum} data-museum-poster="">
          <div className={styles.cardHeader}>
            <h3 className={styles.sectionHeading}>{copy.posterHeading}</h3>
            <div className={styles.actionsRow}>
              <button type="button" className={styles.button} onClick={() => setView('detail')}>
                {copy.backToDetail}
              </button>
              <button type="button" className={styles.button} onClick={() => setView('album')}>
                {copy.backToAlbum}
              </button>
            </div>
          </div>

          <p className={styles.subtitle}>{copy.posterLead}</p>

          <div className={styles.actionsRow}>
            <button
              type="button"
              className={styles.primaryButton}
              disabled={exporting}
              onClick={() => {
                if (effectiveDetailTicket.rideId !== null) {
                  void handleExportPosterPng(
                    { ...effectiveDetailTicket, rideId: effectiveDetailTicket.rideId },
                    snapshot,
                    detailShownFace,
                  );
                }
              }}
            >
              {exporting ? copy.exporting : copy.posterExportPng}
            </button>
            <button
              type="button"
              className={styles.button}
              onClick={() => {
                if (effectiveDetailTicket.rideId !== null) {
                  handleExportPosterSvg(
                    { ...effectiveDetailTicket, rideId: effectiveDetailTicket.rideId },
                    snapshot,
                    detailShownFace,
                  );
                }
              }}
            >
              {copy.posterExportSvg}
            </button>
          </div>

          {exportStatus ? <p className={styles.statusMessage}>{exportStatus}</p> : null}
          {exportError ? (
            <p className={styles.errorMessage} role="alert">
              {exportError}
            </p>
          ) : null}

          <TicketSpecimen
            artifact={posterArtifact}
            label={`${copy.posterHeading} — ${COMMEMORATIVE_WATERMARK}`}
            testId="poster-specimen"
            poster
          />
        </div>
      ) : effectiveDetailTicket !== null && detailArtifact !== null ? (
        <div className={styles.museum} data-museum-detail="">
          <div className={styles.cardHeader}>
            <h3 className={styles.sectionHeading}>{copy.detailHeading}</h3>
            <button type="button" className={styles.button} onClick={() => setView('album')}>
              {copy.backToAlbum}
            </button>
          </div>

          <div className={styles.detailLayout}>
            <div className={styles.museum}>
              <TicketSpecimen
                artifact={detailArtifact}
                label={`${detailShownFace !== null ? faceCopy.kindNames[detailShownFace.kind] : copy.templateNames[effectiveDetailTicket.templateId]} — ${COMMEMORATIVE_WATERMARK}`}
                testId="detail-specimen"
              />
              {siblingTickets.length > 1 ? (
                <div className={styles.templateSwitchGrid} data-sibling-parts="">
                  <span className={styles.fieldLabel}>{faceCopy.siblingParts}</span>
                  <div className={styles.actionsRow}>
                    {siblingTickets.map((entry) => {
                      const entryLabel =
                        entry.face !== null
                          ? faceCopy.kindNames[entry.face.kind]
                          : entry.ticket.fareProductKind !== null
                            ? faceCopy.kindNames[entry.ticket.fareProductKind]
                            : copy.templateNames[entry.ticket.templateId];
                      return (
                        <button
                          key={entry.ticket.id}
                          type="button"
                          className={styles.button}
                          aria-pressed={entry.ticket.id === selectedTicket?.id}
                          onClick={() => openTicketDetail(entry.ticket)}
                        >
                          {faceCopy.partHeading(
                            entry.partSet.part,
                            entry.partSet.partCount,
                            entryLabel,
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : null}
              {detailFace === null && selectedTicket?.fareProductKind === null ? (
                <p className={styles.honestyBanner} data-legacy-face="">
                  {faceCopy.legacyFaceNote}
                </p>
              ) : null}
              {effectiveDetailTicket.rideId === null && detailCoverage === undefined ? (
                <p className={styles.detachedNotice}>{copy.detachedNote}</p>
              ) : null}
            </div>

            <aside className={styles.sidePanel}>
              {detailFace !== null && selectedTicket !== null ? (
                <div className={styles.templateSwitchGrid} data-detail-face={detailFace.kind}>
                  <span className={styles.fieldLabel}>{faceCopy.kindLabel}</span>
                  <strong>{faceCopy.kindNames[detailFace.kind]}</strong>
                  <p className={styles.subtitle}>{faceCopy.fixedFaceNote}</p>
                  <p className={styles.subtitle}>
                    {faceCopy.evidenceLabel}:{' '}
                    {FARE_PRODUCT_SPECS[detailFace.kind].evidence
                      .map((item) => item.assetId)
                      .join(' · ')}
                  </p>
                  <div
                    className={styles.templateSwitchGrid}
                    data-detail-style={detailShownFace?.styleId ?? 'none'}
                  >
                    <span className={styles.fieldLabel}>{styleCopy.detailLabel}</span>
                    <p className={styles.subtitle}>
                      {styleCopy.savedStyle}:{' '}
                      {detailFace.styleId !== undefined
                        ? FACE_STYLE_SPECS[detailFace.styleId].uiName[lang]
                        : styleCopy.detailLegacy}
                    </p>
                    {detailCoverage === undefined ? (
                      <>
                        <select
                          className={styles.select}
                          aria-label={styleCopy.detailLabel}
                          data-detail-style-select=""
                          value={detailStylePreview ?? ''}
                          onChange={(event) => {
                            const value = event.target.value;
                            setExportStatus(null);
                            setDetailStylePreview(
                              value === ''
                                ? null
                                : value === 'legacy'
                                  ? 'legacy'
                                  : (TICKET_FACE_STYLE_IDS.find((id) => id === value) ?? null),
                            );
                          }}
                        >
                          <option value="">{styleCopy.savedStyle}</option>
                          <option value="legacy">{styleCopy.detailLegacy}</option>
                          {TICKET_FACE_STYLE_IDS.map((id) => (
                            <option key={id} value={id}>
                              {FACE_STYLE_SPECS[id].uiName[lang]}
                            </option>
                          ))}
                        </select>
                        <p className={styles.subtitle}>{styleCopy.previewOnlyNote}</p>
                      </>
                    ) : null}
                    {detailShownFace?.styleId !== undefined ? (
                      <StyleNotes
                        styleId={detailShownFace.styleId}
                        kind={detailShownFace.kind}
                        autoReason={null}
                        lang={lang}
                      />
                    ) : null}
                  </div>
                  <FaceFieldTable
                    rows={describeFaceFields(
                      detailShownFace ?? detailFace,
                      {
                        value: `${resolveLocalizedName(selectedTicket.displayOrigin, lang).text} → ${resolveLocalizedName(selectedTicket.displayDestination, lang).text}`,
                        sourceRef: selectedTicket.rideId,
                      },
                      selectedTicket.travelDate,
                    ).filter(({ field }) => detailCoverage === undefined || field !== 'conditions')}
                    copy={faceCopy}
                  />
                </div>
              ) : (
                <div className={styles.templateSwitchGrid}>
                  {selectedTicket?.fareProductKind != null ? (
                    <>
                      <span className={styles.fieldLabel}>{faceCopy.kindLabel}</span>
                      <strong>{faceCopy.kindNames[selectedTicket.fareProductKind]}</strong>
                    </>
                  ) : null}
                  <span className={styles.fieldLabel}>{copy.previewTemplateSwitch}</span>
                  <div className={styles.actionsRow}>
                    {COMMEMORATIVE_TEMPLATE_IDS.map((tid) => (
                      <button
                        key={tid}
                        type="button"
                        className={styles.button}
                        aria-pressed={effectiveDetailTicket.templateId === tid}
                        onClick={() => {
                          setPreviewTemplateOverride(tid);
                          setExportStatus(null);
                        }}
                      >
                        {copy.templateNames[tid]}
                      </button>
                    ))}
                  </div>
                  <p className={styles.subtitle}>
                    {copy.templateDescriptions[effectiveDetailTicket.templateId]}
                  </p>
                </div>
              )}

              <div className={styles.templateSwitchGrid} data-actual-stations="">
                <span className={styles.fieldLabel}>
                  {detailCoverage === undefined
                    ? faceCopy.actualStationsHeading
                    : connectionCopy.savedCoverage}
                </span>
                {detailCoverage !== undefined ? (
                  <ConnectionCoverageList coverage={detailCoverage} lang={lang} />
                ) : linkedRideEntry !== null ? (
                  (() => {
                    const actualStations = [
                      ['origin', faceCopy.zoneOrigin, linkedRideEntry.ride.originStationId],
                      [
                        'destination',
                        faceCopy.zoneDestination,
                        linkedRideEntry.ride.destinationStationId,
                      ],
                    ] as const;
                    return (
                      <>
                        <ul className={styles.zoneList}>
                          {actualStations.map(([side, label, stationId]) => {
                            const readableName = resolveReadableStationName(
                              stationId,
                              stationLabel,
                            );
                            return (
                              <li key={side} data-actual-station={side}>
                                {label} ·{' '}
                                {readableName ?? (
                                  <span
                                    className={styles.emptyValue}
                                    data-actual-station-missing={side}
                                  >
                                    {faceCopy.actualStationNameUnavailable}
                                  </span>
                                )}
                              </li>
                            );
                          })}
                        </ul>
                        <div className={styles.stationIdDisclosure}>
                          <button
                            type="button"
                            className={styles.stationIdToggle}
                            aria-expanded={stationIdsExpanded}
                            aria-controls={stationIdsPanelId}
                            data-actual-station-ids-toggle=""
                            onClick={() =>
                              setExpandedStationIdsTicketId((prev) =>
                                prev === effectiveDetailTicket.id ? null : effectiveDetailTicket.id,
                              )
                            }
                          >
                            {stationIdsExpanded
                              ? faceCopy.actualStationIdsHide
                              : faceCopy.actualStationIdsShow}
                          </button>
                          {stationIdsExpanded ? (
                            <dl
                              id={stationIdsPanelId}
                              className={styles.stationIdPanel}
                              data-actual-station-ids=""
                            >
                              {actualStations.map(([side, label, stationId]) => (
                                <div
                                  key={side}
                                  className={styles.stationIdRow}
                                  data-actual-station-id={side}
                                >
                                  <dt>{label}</dt>
                                  <dd>
                                    <code className={styles.stationIdCode}>{stationId}</code>
                                  </dd>
                                </div>
                              ))}
                            </dl>
                          ) : null}
                        </div>
                      </>
                    );
                  })()
                ) : (
                  <p className={styles.subtitle}>
                    {effectiveDetailTicket.rideId === null
                      ? faceCopy.actualStationsDetached
                      : copy.posterUnavailableMissingRide}
                  </p>
                )}
              </div>

              <dl className={styles.metaList}>
                <div className={styles.metaRow}>
                  <dt>{copy.fieldOrigin}</dt>
                  <dd>{resolveLocalizedName(effectiveDetailTicket.displayOrigin, lang).text}</dd>
                </div>
                <div className={styles.metaRow}>
                  <dt>{copy.fieldDestination}</dt>
                  <dd>
                    {resolveLocalizedName(effectiveDetailTicket.displayDestination, lang).text}
                  </dd>
                </div>
                <div className={styles.metaRow}>
                  <dt>{copy.fieldDate}</dt>
                  <dd>{effectiveDetailTicket.travelDate}</dd>
                </div>
                <div className={styles.metaRow}>
                  <dt>{copy.fieldSeat}</dt>
                  <dd>{effectiveDetailTicket.seatClassLabel ?? copy.fieldSeatEmpty}</dd>
                </div>
                <div className={styles.metaRow}>
                  <dt>{copy.fieldWatermark}</dt>
                  <dd>{effectiveDetailTicket.nonValidWatermark}</dd>
                </div>
                <div className={styles.metaRow}>
                  <dt>{copy.fieldBarcode}</dt>
                  <dd>{copy.fieldBarcodeDisabled}</dd>
                </div>
              </dl>

              <div className={styles.actionsRow}>
                <button
                  type="button"
                  className={styles.primaryButton}
                  disabled={exporting}
                  onClick={() => {
                    void handleExportTicketPng(
                      detailFace !== null && selectedTicket !== null
                        ? selectedTicket
                        : effectiveDetailTicket,
                      `ticket-${detailShownFace?.kind ?? effectiveDetailTicket.templateId}${detailShownFace?.styleId ? `-${detailShownFace.styleId}` : ''}.png`,
                      detailShownFace,
                    );
                  }}
                >
                  {exporting ? copy.exporting : copy.exportPng}
                </button>
                <button
                  type="button"
                  className={styles.button}
                  onClick={() =>
                    handleExportTicketSvg(
                      detailFace !== null && selectedTicket !== null
                        ? selectedTicket
                        : effectiveDetailTicket,
                      `ticket-${detailShownFace?.kind ?? effectiveDetailTicket.templateId}${detailShownFace?.styleId ? `-${detailShownFace.styleId}` : ''}.svg`,
                      detailShownFace,
                    )
                  }
                >
                  {copy.exportSvg}
                </button>
              </div>

              {posterArtifact !== null ? (
                <button
                  type="button"
                  className={styles.button}
                  onClick={() => {
                    setExportStatus(null);
                    setView('poster');
                  }}
                >
                  {copy.openPoster}
                </button>
              ) : (
                <p className={styles.detachedNotice}>
                  {effectiveDetailTicket.rideId === null
                    ? copy.posterUnavailableDetached
                    : copy.posterUnavailableMissingRide}
                </p>
              )}

              {exportStatus ? <p className={styles.statusMessage}>{exportStatus}</p> : null}
              {exportError ? (
                <p className={styles.errorMessage} role="alert">
                  {exportError}
                </p>
              ) : null}
            </aside>
          </div>
        </div>
      ) : null}
    </section>
  );
}

/** Evidence, colour, size and anti-forgery notes for one face style. */
function StyleNotes({
  styleId,
  kind,
  autoReason,
  lang,
}: {
  readonly styleId: TicketFaceStyleId;
  readonly kind: MuseumFareProductKind;
  readonly autoReason: FaceStyleMatch['reason'] | null;
  readonly lang: Locale;
}) {
  const styleCopy = STYLE_MESSAGES[lang];
  const spec = FACE_STYLE_SPECS[styleId];
  const basis = FACE_SIZE_BASIS[styledFaceCanvas(kind).sizeBasis];
  return (
    <ul className={styles.zoneList} data-style-notes={styleId}>
      <li>
        <strong>
          {autoReason !== null ? styleCopy.autoResult(spec.uiName[lang]) : spec.uiName[lang]}
        </strong>
        {autoReason !== null ? ` · ${styleCopy.reasons[autoReason]}` : ''}
      </li>
      {spec.evidence.length > 0 ? (
        <li>
          {styleCopy.evidenceLabel}: {spec.evidence.map((item) => item.ref).join(' · ')}
        </li>
      ) : (
        <li>{styleCopy.originalNote}</li>
      )}
      {spec.colourEvidence === 'none' && spec.evidence.length > 0 ? (
        <li>{styleCopy.colourNoEvidence}</li>
      ) : null}
      <li>{styleCopy.sizeNote(basis.label)}</li>
    </ul>
  );
}
