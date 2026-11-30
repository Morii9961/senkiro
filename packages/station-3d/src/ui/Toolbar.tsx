import type { Locale } from '@senkiro/contracts';
import { useRef } from 'react';
import { t } from '../i18n.ts';
import styles from './StationExplorer.module.css';

export function Toolbar({
  locale,
  options,
  selected,
  sceneVisible,
  unavailable,
  exploded,
  compactFloors,
  onFloor,
  onView,
  onExplode,
}: {
  locale: Locale;
  options: readonly { value: number | null; label: string; onRoute: boolean }[];
  selected: number | null;
  sceneVisible: boolean;
  unavailable: boolean;
  exploded: boolean;
  compactFloors: boolean;
  onFloor: (value: number | null) => void;
  onView: (value: '3d' | '2d') => void;
  onExplode: () => void;
}) {
  const menu = useRef<HTMLDetailsElement>(null);
  const show = (value: number | null) => {
    if (menu.current?.open) {
      menu.current.open = false;
    }
    onFloor(value);
  };
  const floors = options.map(({ value, label, onRoute }) => (
    <button
      key={value ?? 'all'}
      type="button"
      aria-pressed={selected === value}
      data-route-floor={onRoute ? '' : undefined}
      onClick={() => show(value)}
    >
      {label}
    </button>
  ));
  return (
    <div className={styles.tools}>
      <fieldset
        aria-label={t(locale, 'floors')}
        className={styles.floorButtons}
        data-compact-floors={compactFloors ? '' : undefined}
      >
        {floors}
      </fieldset>
      {compactFloors ? (
        <details ref={menu} className={styles.floorMenu}>
          <summary>
            {t(locale, 'floor')} · {options.find(({ value }) => value === selected)?.label}
          </summary>
          <div className={styles.floorPopup}>{floors}</div>
        </details>
      ) : null}
      <div className={styles.viewActions}>
        <fieldset aria-label={t(locale, 'viewMode')} className={styles.segmented}>
          <button
            type="button"
            aria-pressed={sceneVisible}
            disabled={unavailable}
            onClick={() => onView('3d')}
          >
            {t(locale, 'view3d')}
          </button>
          <button type="button" aria-pressed={!sceneVisible} onClick={() => onView('2d')}>
            {t(locale, 'view2d')}
          </button>
        </fieldset>
        {sceneVisible ? (
          <button
            type="button"
            aria-pressed={exploded}
            disabled={selected !== null}
            onClick={onExplode}
          >
            {t(locale, 'exploded')}
          </button>
        ) : null}
      </div>
    </div>
  );
}
