import type { Locale } from '@senkiro/contracts';
import styles from './Rail3dViewport.module.css';
import { getCorridorManifestData } from './runtime/corridor-runtime.ts';
import { RAIL_3D_HUD_MESSAGES } from './runtime/hud-messages.ts';
import { getV2AttributionSummary } from './runtime/v2-sandbox-runtime.ts';

export interface Rail3dAttributionDrawerProps {
  readonly open: boolean;
  readonly lang: Locale;
  readonly onClose: () => void;
}

/**
 * Exhibition Timetable zero-radius drawer displaying:
 * - V2 7-ward PLATEAU 2025 (MLIT), GSI 5m/10m DEM, Poly Haven CC0 PBR/HDRI sources;
 * - Transparent Yamanote 7 missing stations & 3 two-vertex straight chords disclosure;
 * - All 7 verified corridor attributions & D3D-1 honesty disclosure from `@senkiro/data-tokyo-3d`.
 */
export function Rail3dAttributionDrawer({ open, lang, onClose }: Rail3dAttributionDrawerProps) {
  if (!open) {
    return null;
  }
  const hud = RAIL_3D_HUD_MESSAGES[lang];
  const copy = hud.attribution;
  const v2Copy = hud.v2.attributionV2;
  const { manifest, provenance } = getCorridorManifestData();
  const v2Summary = getV2AttributionSummary();

  return (
    <aside
      className={styles.attributionDrawer}
      role="dialog"
      aria-modal="false"
      aria-label={copy.title}
      data-rail-3d-attribution-drawer=""
    >
      <div className={styles.drawerHead}>
        <h3 className={styles.drawerTitle}>{copy.title}</h3>
        <button
          type="button"
          className={styles.hudButton}
          data-rail-3d-attribution-close=""
          onClick={onClose}
        >
          {copy.close}
        </button>
      </div>
      <div className={styles.drawerBody}>
        <section className={styles.drawerSection} data-attribution-section="honesty">
          <h4 className={styles.drawerHeading}>{copy.honestyHeading}</h4>
          <p className={styles.drawerText}>{copy.honestyBody}</p>
          <dl className={styles.drawerMeta}>
            <dt>{copy.dataNatureLabel}</dt>
            <dd>{provenance.dataNature}</dd>
            <dt>{copy.verifiedAtLabel}</dt>
            <dd>{provenance.lastVerifiedAt ?? '—'}</dd>
          </dl>
        </section>

        <section className={styles.drawerSection} data-attribution-section="v2-tokyo-sources">
          <h4 className={styles.drawerHeading}>{v2Copy.heading}</h4>
          <dl className={styles.drawerMeta}>
            <dt>{v2Copy.plateauLabel}</dt>
            <dd data-v2-plateau-attribution="">
              {v2Summary.plateauAttributionText} ({v2Summary.plateauWardNamesJa.join(' · ')},{' '}
              {v2Summary.plateauLayerCount} URLs)
            </dd>
            <dt>{v2Copy.gsiLabel}</dt>
            <dd data-v2-gsi-attribution="">{v2Summary.gsiDemAttributionText}</dd>
            <dt>{v2Copy.polyHavenLabel}</dt>
            <dd data-v2-polyhaven-attribution="">
              {v2Summary.polyHavenLicense} ({v2Summary.polyHavenMaterialCount} PBR +{' '}
              {v2Summary.polyHavenHdriCount} HDRI)
            </dd>
          </dl>
        </section>

        <section className={styles.drawerSection} data-attribution-section="yamanote-honesty">
          <h4 className={styles.drawerHeading}>{v2Copy.yamanoteHeading}</h4>
          <p className={styles.drawerText}>{v2Copy.yamanoteSummary}</p>
          <dl className={styles.drawerMeta}>
            <dt>{v2Copy.missingStationsLabel}</dt>
            <dd data-v2-yamanote-missing={v2Summary.yamanoteHonesty.missingStationsCount}>
              {v2Summary.yamanoteHonesty.missingStations
                .map((station) => `${station.code} ${station.nameJa}`)
                .join(' · ')}
            </dd>
            <dt>{v2Copy.straightChordsLabel}</dt>
            <dd data-v2-yamanote-chords={v2Summary.yamanoteHonesty.straightChordLegCount}>
              {v2Copy.straightChordsValue}
            </dd>
          </dl>
        </section>

        <section className={styles.drawerSection} data-attribution-section="attributions">
          <h4 className={styles.drawerHeading}>{copy.attributionsHeading}</h4>
          <ul className={styles.attributionList}>
            {manifest.attributions.map((item) => (
              <li key={item} data-attribution-item="">
                {item}
              </li>
            ))}
          </ul>
        </section>

        <section className={styles.drawerSection} data-attribution-section="sources">
          <h4 className={styles.drawerHeading}>{copy.sourcesHeading}</h4>
          <ul className={styles.sourceList}>
            {manifest.verifiedSources.map((src) => (
              <li
                key={src.sourceId}
                className={styles.sourceItem}
                data-verified-source={src.sourceId}
              >
                <div className={styles.sourceHeader}>
                  <strong>{src.publisher}</strong>
                  <span className={styles.sourceId}>{src.sourceId}</span>
                </div>
                <p className={styles.sourceLicense}>
                  {copy.licenseLabel}: {src.licenseVersion} · {src.retrievedAt}
                </p>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </aside>
  );
}
