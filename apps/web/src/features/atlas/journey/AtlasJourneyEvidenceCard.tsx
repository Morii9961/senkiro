import { type Locale, resolveLocalizedName, type SkId, type TrackGraph } from '@senkiro/contracts';
import { KANSAI_MUNICIPALITY_SOURCES } from '@senkiro/data-kansai/municipalities';
import { LineBadge, UnknownValue } from '@senkiro/ui-kit';
import { useState } from 'react';
import styles from './atlas-journey.module.css';
import type { AtlasJourneyViewMode, AtlasLightingState } from './atlas-journey-layers.ts';
import { ATLAS_JOURNEY_MESSAGES } from './atlas-journey-messages.ts';

export interface AtlasJourneyEvidenceCardProps {
  readonly trackGraph: TrackGraph;
  readonly lighting: AtlasLightingState;
  readonly mode: AtlasJourneyViewMode;
  readonly lang: Locale;
  readonly selectedSegmentId: SkId<'segment'> | null;
  readonly selectedMunicipalityCode: string | null;
  readonly initialShowSources?: boolean;
}

export function AtlasJourneyEvidenceCard({
  trackGraph,
  lighting,
  mode,
  lang,
  selectedSegmentId,
  selectedMunicipalityCode,
  initialShowSources = false,
}: AtlasJourneyEvidenceCardProps) {
  const m = ATLAS_JOURNEY_MESSAGES[lang];
  const [showSources, setShowSources] = useState(initialShowSources);

  const segEv = selectedSegmentId ? lighting.segmentEvidence.get(selectedSegmentId) : undefined;
  const muniEv = selectedMunicipalityCode
    ? lighting.litMunicipalities.get(selectedMunicipalityCode)
    : undefined;

  const lineById = new Map(trackGraph.lines.map((l) => [l.id, l]));
  const stationById = new Map(trackGraph.stations.map((s) => [s.id, s]));

  return (
    <aside className={styles.evidenceCard} data-atlas-evidence="">
      <h4 className={styles.evidenceHeading}>{m.evidenceTitle}</h4>

      {segEv ? (
        <div className={styles.evidenceBody} data-segment-evidence={segEv.segment.id}>
          <div className={styles.evidenceBadgeRow}>
            <span className={segEv.lit ? styles.statusLit : styles.statusUnlit}>
              {segEv.lit ? m.segmentLitStatus : m.segmentUnlitStatus}
            </span>
            <code className={styles.codeTag}>{segEv.segment.id}</code>
          </div>
          <div className={styles.evidenceMeta}>
            <span>
              {(() => {
                const fromStation = stationById.get(segEv.segment.fromStationId);
                const toStation = stationById.get(segEv.segment.toStationId);
                const fromLabel = fromStation
                  ? resolveLocalizedName(fromStation.names, lang).text
                  : segEv.segment.fromStationId;
                const toLabel = toStation
                  ? resolveLocalizedName(toStation.names, lang).text
                  : segEv.segment.toStationId;
                return `${fromLabel} → ${toLabel}`;
              })()}
            </span>
            <span>
              {m.operatingKmLabel}:{' '}
              {segEv.segment.operatingKm === null ? (
                <UnknownValue lang={lang} label={m.operatingKmLabel} />
              ) : (
                `${segEv.segment.operatingKm.toFixed(1)} km`
              )}
            </span>
          </div>
          <div className={styles.badgeWrap}>
            {segEv.segment.railLineIds.map((lid) => {
              const line = lineById.get(lid);
              return line ? (
                <LineBadge
                  key={lid}
                  lineName={resolveLocalizedName(line.names, lang).text}
                  color={line.color ?? '#4f5662'}
                  prefix={line.stationCodePrefix}
                  lang={lang}
                  size="sm"
                />
              ) : null;
            })}
          </div>
          {segEv.rides.length > 0 ? (
            <div className={styles.evidenceListBlock}>
              <strong>{m.ridesHeading}</strong>
              <ul className={styles.plainList}>
                {segEv.rides.map((r) => (
                  <li key={r.ride.id}>
                    {r.ride.travelDate} · <code>{r.ride.id}</code>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      ) : muniEv ? (
        <div className={styles.evidenceBody} data-muni-evidence={muniEv.municipalityCode}>
          <div className={styles.evidenceBadgeRow}>
            <span className={styles.statusLit}>
              {resolveLocalizedName(muniEv.names, lang).text}
            </span>
            <code className={styles.codeTag}>{muniEv.municipalityCode}</code>
          </div>
          <p className={styles.evidenceText}>
            {m.firstVisitedLabel}: <strong>{muniEv.firstVisitedAt}</strong>
          </p>
          <ul className={styles.plainList}>
            {muniEv.triggeringRides.map((tr) => {
              const st = stationById.get(tr.stationId);
              return (
                <li key={`${tr.rideId}-${tr.stationId}`}>
                  {tr.travelDate} · {st ? resolveLocalizedName(st.names, lang).text : tr.stationId}
                </li>
              );
            })}
          </ul>
        </div>
      ) : (
        <p className={styles.mutedText}>{m.selectHint}</p>
      )}

      {/* Municipality breakdown when in municipality mode */}
      {mode === 'municipality' ? (
        <div className={styles.muniSummaryGrid}>
          <div>
            <h5 className={styles.subHeading}>{m.muniVisitedHeading}</h5>
            <ul className={styles.plainList}>
              {[...lighting.litMunicipalities.values()].map((item) => (
                <li key={item.municipalityCode}>
                  <code>{item.municipalityCode}</code> {resolveLocalizedName(item.names, lang).text}{' '}
                  ({item.firstVisitedAt})
                </li>
              ))}
            </ul>
          </div>
          {lighting.unresolvedVisits.length > 0 ? (
            <div>
              <h5 className={styles.subHeading}>{m.muniNullHeading}</h5>
              <ul className={styles.plainList}>
                {lighting.unresolvedVisits.map((uv) => {
                  const st = stationById.get(uv.stationId);
                  return (
                    <li key={`${uv.rideId}-${uv.stationId}`} data-unresolved-reason={uv.reason}>
                      <strong>
                        {st ? resolveLocalizedName(st.names, lang).text : uv.stationId}
                      </strong>{' '}
                      ({uv.travelDate}) → <code>null</code>
                      <div className={styles.reasonHint}>
                        {uv.reason === 'expired-kyoto-ward'
                          ? m.reasonExpiredKyoto
                          : uv.reason === 'ambiguous-or-edge'
                            ? m.reasonAmbiguous
                            : m.reasonOutOfVersion}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          ) : null}
        </div>
      ) : null}

      {/* Direct Statistics Bureau & Municipality source attribution disclosure */}
      <div className={styles.sourcesSection}>
        <button
          type="button"
          className={styles.sourceToggleBtn}
          aria-expanded={showSources}
          onClick={() => setShowSources((v) => !v)}
        >
          {m.sourcesToggle} ({KANSAI_MUNICIPALITY_SOURCES.length})
        </button>

        {showSources ? (
          <div className={styles.sourceList} data-municipality-sources="">
            <h5 className={styles.subHeading}>{m.sourcesHeading}</h5>
            <ul className={styles.plainList}>
              {KANSAI_MUNICIPALITY_SOURCES.map((src) => (
                <li key={src.id} className={styles.sourceItem}>
                  <div>
                    <strong>{src.title}</strong> · {src.publisher}
                  </div>
                  <div className={styles.sourceMeta}>
                    {src.license}
                    {src.sourceDate ? ` (${src.sourceDate})` : ''}
                  </div>
                  {src.url ? (
                    <a
                      href={src.url}
                      target="_blank"
                      rel="noreferrer"
                      className={styles.sourceLink}
                    >
                      {src.url}
                    </a>
                  ) : null}
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>
    </aside>
  );
}
