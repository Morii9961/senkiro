import type { Locale, StationHubDataset } from '@senkiro/contracts';
import { nameText, placeKindLabel, t } from '../i18n.ts';
import { STATION_PALETTES, type StationTheme, zoneFill } from '../theme.ts';
import styles from './StationExplorer.module.css';

export function CanvasOverlay({
  dataset,
  locale,
  theme,
  title,
  onZoom,
  onReset,
}: {
  dataset: StationHubDataset;
  locale: Locale;
  theme: StationTheme;
  title: string;
  onZoom: (factor: number) => void;
  onReset: () => void;
}) {
  const palette = STATION_PALETTES[theme];
  const zones = new Set(dataset.places.map(({ fareZone }) => fareZone));
  const swatches = [
    { color: palette.unpaid, title: t(locale, 'unpaid') },
    ...dataset.operators.flatMap((operator) => {
      const zone = `paid:${operator.id.split(':').at(-1)}` as const;
      if (!zones.has(zone)) {
        return [];
      }
      return [
        {
          color: zoneFill(palette, zone, false),
          title: nameText(operator.names, locale) ?? t(locale, 'paid'),
        },
      ];
    }),
    { color: palette.platform, title: placeKindLabel(locale, 'platform') },
    { color: palette.route, title: t(locale, 'routeLine') },
  ];
  return (
    <>
      <span className={styles.axon} aria-hidden="true">
        {title}
      </span>
      <details className={styles.canvasLegend}>
        <summary>{t(locale, 'mapLegend')}</summary>
        <ul>
          {swatches.map(({ color, title: label }) => (
            <li key={label}>
              <span style={{ background: color }} aria-hidden="true" />
              {label}
            </li>
          ))}
        </ul>
      </details>
      <div className={styles.canvasZoom}>
        <button type="button" aria-label={t(locale, 'zoomIn')} onClick={() => onZoom(1.18)}>
          ＋
        </button>
        <button type="button" aria-label={t(locale, 'zoomOut')} onClick={() => onZoom(1 / 1.18)}>
          −
        </button>
        <button type="button" aria-label={t(locale, 'resetView')} onClick={onReset}>
          ↺
        </button>
      </div>
    </>
  );
}
