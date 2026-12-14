import type { Locale } from '@senkiro/contracts';
import styles from './Rail3dViewport.module.css';
import { getCorridorManifestData } from './runtime/corridor-runtime.ts';
import { RAIL_3D_HUD_MESSAGES } from './runtime/hud-messages.ts';

export interface Rail3dAttributionDrawerProps {
  readonly open: boolean;
  readonly lang: Locale;
  readonly onClose: () => void;
}

/**
 * Exhibition Timetable zero-radius drawer displaying the 7 official corridor attributions,
 * verified source licenses (PLATEAU / GSI DEM / MLIT N02-24 / AGPL-3.0-only), and D3D-1
 * honesty disclosure directly from `@senkiro/data-tokyo-3d`.
 */
export function Rail3dAttributionDrawer({ open, lang, onClose }: Rail3dAttributionDrawerProps) {
  if (!open) {
    return null;
  }
  const copy = RAIL_3D_HUD_MESSAGES[lang].attribution;
  const { manifest, provenance } = getCorridorManifestData();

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
