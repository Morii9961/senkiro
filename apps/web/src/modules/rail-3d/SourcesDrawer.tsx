import type { CityPackConfig } from '@senkiro/city-3d-core';
import type { Locale } from '@senkiro/contracts';
import styles from './cockpit.module.css';
import { WORLD_3D_MESSAGES } from './messages.ts';

/** Every source the city pack declares, word for word, and what in the scene is not measured. */
export function SourcesDrawer({
  open,
  city,
  underground,
  lang,
  onClose,
}: {
  readonly city: CityPackConfig | null;
  readonly underground: boolean;
  readonly open: boolean;
  readonly lang: Locale;
  readonly onClose: () => void;
}) {
  if (!open) {
    return null;
  }
  const { drawer, close } = WORLD_3D_MESSAGES[lang];
  return (
    <aside
      className={styles.drawer}
      role="dialog"
      aria-modal="false"
      aria-label={drawer.title}
      data-rail-3d-attribution-drawer=""
    >
      <div className={styles.drawerHead}>
        <h2>{drawer.title}</h2>
        <button
          type="button"
          className={styles.button}
          data-rail-3d-attribution-close=""
          onClick={onClose}
        >
          {close}
        </button>
      </div>
      <div className={styles.drawerBody}>
        <section>
          <h3>{drawer.honestyTitle}</h3>
          <ul>
            {[...drawer.honesty, ...(underground ? drawer.underground : [])].map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </section>
        <section>
          <h3>{drawer.dataTitle}</h3>
          <ul lang="ja">
            {city?.attributions.map((a) => (
              <li key={a.id} data-world-3d-attribution={a.id}>
                <a href={a.url} target="_blank" rel="noreferrer">
                  {a.text}
                </a>
                <small>{a.license}</small>
              </li>
            ))}
          </ul>
        </section>
        <section>
          <h3>{drawer.assetsTitle}</h3>
          <ul>
            {drawer.assets.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </section>
      </div>
    </aside>
  );
}
