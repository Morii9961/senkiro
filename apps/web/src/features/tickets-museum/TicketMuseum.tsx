import {
  type AppTheme,
  COMMEMORATIVE_TEMPLATE_IDS,
  COMMEMORATIVE_WATERMARK,
  type CommemorativeTemplateId,
  type CommemorativeTicket,
  type JourneyAccess,
  type JourneyQuery,
  type JourneySnapshot,
  type JourneyTicketCandidate,
  type Locale,
  resolveLocalizedName,
  type SkId,
} from '@senkiro/contracts';
import { useCallback, useEffect, useMemo, useState } from 'react';
import styles from './museum.module.css';
import { MUSEUM_MESSAGES } from './museum-messages.ts';
import { TicketSpecimen } from './TicketSpecimen.tsx';
import {
  buildCommemorativeTicketFromCandidate,
  createSvgBlob,
  downloadBlob,
  type RenderedSvgArtifact,
  rasterizeSvgToPng,
  renderPosterSvg,
  renderTicketSvg,
  resolveTicketDisplayEndpoints,
} from './ticket-museum-api.ts';

export type TicketMuseumAccess = Pick<
  JourneyAccess,
  'readJourney' | 'readTicketCandidate' | 'saveTicket' | 'listTickets'
>;

export type TicketMuseumView = 'album' | 'collect' | 'detail' | 'poster';

export interface TicketExportRecord {
  readonly filename: string;
  readonly mimeType: string;
  readonly width: number;
  readonly height: number;
  readonly blob: Blob;
}

export interface TicketMuseumProps {
  readonly access: TicketMuseumAccess;
  readonly journeyQuery: JourneyQuery;
  readonly lang: Locale;
  readonly theme: AppTheme;
  readonly fixtureNotice?: string;
  readonly initialView?: TicketMuseumView;
  readonly initialTicketId?: SkId<'ticket'>;
  readonly initialTemplateId?: CommemorativeTemplateId;
  readonly onExportFile?: (record: TicketExportRecord) => void;
}

function makeTicketId(
  rideId: SkId<'ride'>,
  templateId: CommemorativeTemplateId,
  seq: number,
): SkId<'ticket'> {
  const rideSlug = rideId.split(':').at(-1) ?? 'ride';
  const cleanRideSlug = rideSlug.toLowerCase().replace(/[^a-z0-9-]/g, '-');
  return `sk:ticket:kansai:${cleanRideSlug}-${templateId}-${seq}`;
}

export function TicketMuseum({
  access,
  journeyQuery,
  lang,
  theme,
  fixtureNotice,
  initialView = 'album',
  initialTicketId,
  initialTemplateId,
  onExportFile,
}: TicketMuseumProps) {
  const copy = MUSEUM_MESSAGES[lang];

  const [view, setView] = useState<TicketMuseumView>(initialView);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);

  const [tickets, setTickets] = useState<readonly CommemorativeTicket[]>([]);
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
  const [scopeChoice, setScopeChoice] = useState<'unknown' | 'jr' | 'private'>('unknown');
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

    Promise.all([access.listTickets(), access.readJourney(journeyQuery)]).then(
      ([ticketsRes, journeyRes]) => {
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
        setTickets(ticketsRes.value);
        setSnapshot(journeyRes.value);

        const defaultTicketId = initialTicketId ?? ticketsRes.value[0]?.id ?? null;
        setSelectedTicketId((prev) =>
          prev !== null && ticketsRes.value.some((t) => t.id === prev) ? prev : defaultTicketId,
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
  }, [access, journeyQuery, initialTicketId, reloadNonce]);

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

  const detailArtifact = useMemo(() => {
    if (effectiveDetailTicket === null) {
      return null;
    }
    return renderTicketSvg(effectiveDetailTicket, { locale: lang, theme });
  }, [effectiveDetailTicket, lang, theme]);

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
    return renderPosterSvg(
      {
        ticket: { ...effectiveDetailTicket, rideId: effectiveDetailTicket.rideId },
        snapshot,
      },
      { locale: lang, theme },
    );
  }, [effectiveDetailTicket, linkedRideEntry, snapshot, lang, theme]);

  const collectKmTotal = useMemo(() => {
    if (selectedRideId === '' || snapshot === null) {
      return null;
    }
    const rideEntry = snapshot.timeline.find(({ ride }) => ride.id === selectedRideId);
    if (!rideEntry || rideEntry.segments.length === 0) {
      return null;
    }
    let sum = 0;
    for (const seg of rideEntry.segments) {
      if (seg.operatingKm === null) {
        return null;
      }
      sum += seg.operatingKm;
    }
    return sum;
  }, [selectedRideId, snapshot]);

  const collectResolution = useMemo(() => {
    if (candidate === null) {
      return null;
    }
    return resolveTicketDisplayEndpoints({
      candidate,
      operatorScope: scopeChoice,
      oneWayOperatingKm: collectKmTotal,
    });
  }, [candidate, scopeChoice, collectKmTotal]);

  const collectPreviewTicket = useMemo(() => {
    if (candidate === null) {
      return null;
    }
    return buildCommemorativeTicketFromCandidate({
      ticketId: makeTicketId(candidate.ride.id, collectTemplateId, tickets.length + 1),
      templateId: collectTemplateId,
      candidate,
      seatClassLabel: seatInput,
      operatorScope: scopeChoice,
      oneWayOperatingKm: collectKmTotal,
    });
  }, [candidate, collectTemplateId, tickets.length, seatInput, scopeChoice, collectKmTotal]);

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

  const handleExportSvg = useCallback(
    (artifact: RenderedSvgArtifact, filename: string) => {
      setExportError(null);
      try {
        const blob = createSvgBlob(artifact);
        triggerDownload(blob, filename, artifact.width, artifact.height, 'SVG');
      } catch (error: unknown) {
        setExportError(`${copy.exportError}${String(error)}`);
      }
    },
    [copy.exportError, triggerDownload],
  );

  const handleExportPng = useCallback(
    async (artifact: RenderedSvgArtifact, filename: string) => {
      setExporting(true);
      setExportError(null);
      try {
        const result = await rasterizeSvgToPng(artifact, { scale: 2 });
        triggerDownload(result.blob, filename, result.width, result.height, 'PNG');
      } catch (error: unknown) {
        setExportError(`${copy.exportError}${String(error)}`);
      } finally {
        setExporting(false);
      }
    },
    [copy.exportError, triggerDownload],
  );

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
    setSaveError(null);
    setSeatInput('');
    setView('album');
  }, []);

  const openTicketDetail = useCallback((ticket: CommemorativeTicket) => {
    setSelectedTicketId(ticket.id);
    setPreviewTemplateOverride(ticket.templateId);
    setExportStatus(null);
    setExportError(null);
    setView('detail');
  }, []);

  const detachedCount = useMemo(
    () => tickets.filter((ticket) => ticket.rideId === null).length,
    [tickets],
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
        </nav>
      </header>

      <p className={styles.honestyBanner}>{copy.honestyBanner}</p>

      {loading ? (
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
                const artifact = renderTicketSvg(ticket, { locale: lang, theme });
                const isDetached = ticket.rideId === null;
                return (
                  <article
                    key={ticket.id}
                    className={styles.albumCard}
                    data-ticket-card={ticket.id}
                  >
                    <div className={styles.cardHeader}>
                      <span className={styles.templateTitle}>
                        {copy.templateNames[ticket.templateId]}
                      </span>
                      <span className={isDetached ? styles.badgeDetached : styles.badgeLinked}>
                        {isDetached ? copy.badgeDetached : copy.badgeLinked}
                      </span>
                    </div>
                    <TicketSpecimen
                      artifact={artifact}
                      label={`${copy.templateNames[ticket.templateId]} — ${COMMEMORATIVE_WATERMARK}`}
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
            <button type="button" className={styles.button} onClick={handleCancelCollect}>
              {copy.backToAlbum}
            </button>
          </div>
          {snapshot === null || snapshot.timeline.length === 0 ? (
            <p className={styles.detachedNotice}>{copy.collectNoRides}</p>
          ) : (
            <>
              <label className={styles.field}>
                <span className={styles.fieldLabel}>{copy.collectSelectRide}</span>
                <select
                  className={styles.select}
                  value={selectedRideId}
                  onChange={(event) => setSelectedRideId(event.target.value as SkId<'ride'>)}
                >
                  {snapshot.timeline.map((entry) => (
                    <option key={entry.ride.id} value={entry.ride.id}>
                      {`${entry.ride.travelDate} · ${resolveLocalizedName(entry.ride.names, lang).text}`}
                    </option>
                  ))}
                </select>
              </label>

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

              <label className={styles.field}>
                <span className={styles.fieldLabel}>{copy.collectScopeLabel}</span>
                <select
                  className={styles.select}
                  value={scopeChoice}
                  onChange={(event) =>
                    setScopeChoice(event.target.value as 'unknown' | 'jr' | 'private')
                  }
                >
                  <option value="unknown">{copy.collectScopeAuto}</option>
                  <option value="jr">{copy.collectScopeJr}</option>
                  <option value="private">{copy.collectScopePrivate}</option>
                </select>
              </label>

              {collectResolution ? (
                <p className={styles.honestyBanner}>
                  {collectResolution.appliedRuleRef
                    ? copy.collectRuleApplied(collectResolution.appliedRuleRef)
                    : copy.collectRuleStationFallback}
                </p>
              ) : null}

              {collectPreviewArtifact ? (
                <TicketSpecimen
                  artifact={collectPreviewArtifact}
                  label={`${copy.templateNames[collectTemplateId]} — ${COMMEMORATIVE_WATERMARK}`}
                  testId="collect-preview-specimen"
                />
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
                  disabled={saving || collectPreviewTicket === null}
                  onClick={() => {
                    void handleSaveCollected();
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
      ) : view === 'poster' && effectiveDetailTicket !== null && posterArtifact !== null ? (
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
                void handleExportPng(posterArtifact, 'journey-poster-hd.png');
              }}
            >
              {exporting ? copy.exporting : copy.posterExportPng}
            </button>
            <button
              type="button"
              className={styles.button}
              onClick={() => handleExportSvg(posterArtifact, 'journey-poster-hd.svg')}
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
                label={`${copy.templateNames[effectiveDetailTicket.templateId]} — ${COMMEMORATIVE_WATERMARK}`}
                testId="detail-specimen"
              />
              {effectiveDetailTicket.rideId === null ? (
                <p className={styles.detachedNotice}>{copy.detachedNote}</p>
              ) : null}
            </div>

            <aside className={styles.sidePanel}>
              <div className={styles.templateSwitchGrid}>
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
                    void handleExportPng(
                      detailArtifact,
                      `ticket-${effectiveDetailTicket.templateId}.png`,
                    );
                  }}
                >
                  {exporting ? copy.exporting : copy.exportPng}
                </button>
                <button
                  type="button"
                  className={styles.button}
                  onClick={() =>
                    handleExportSvg(
                      detailArtifact,
                      `ticket-${effectiveDetailTicket.templateId}.svg`,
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
