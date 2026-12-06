import type { AppTheme, Locale } from '@senkiro/contracts';
import { resolveLocalizedName } from '@senkiro/contracts';
import { useEffect, useRef, useState } from 'react';
import { getPreviewRendererStats, requestVehiclePreviewImage } from '../scene/preview-renderer.ts';
import type { CameraPreset } from '../scene/RollingStockSceneController.ts';
import styles from './RollingStockStage.module.css';
import { type PreviewVehicleItem, VehicleSilhouetteSvg } from './VehicleSilhouetteSvg.tsx';

export interface RollingStockPreviewProps {
  readonly item: PreviewVehicleItem;
  readonly theme: AppTheme;
  readonly lang: Locale;
  readonly width?: number;
  readonly height?: number;
  readonly preset?: CameraPreset;
  readonly forceFallback?: boolean;
}

export function RollingStockPreview({
  item,
  theme,
  lang,
  width = 360,
  height = 202,
  preset = 'front',
  forceFallback = false,
}: RollingStockPreviewProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(() => typeof IntersectionObserver !== 'function');
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [mode, setMode] = useState<'loading' | 'webgl' | 'silhouette'>(() =>
    forceFallback || getPreviewRendererStats().webglAvailable === false ? 'silhouette' : 'loading',
  );

  useEffect(() => {
    if (visible) {
      return;
    }
    const el = hostRef.current;
    if (!el || typeof IntersectionObserver !== 'function') {
      setVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: '640px 0px' },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [visible]);

  useEffect(() => {
    if (forceFallback) {
      setImageUrl(null);
      setMode('silhouette');
      return;
    }
    if (!visible) {
      return;
    }
    let active = true;
    void requestVehiclePreviewImage({
      seriesId: item.id,
      theme,
      width,
      height,
      preset,
    }).then((url) => {
      if (!active) {
        return;
      }
      if (url) {
        setImageUrl(url);
        setMode('webgl');
      } else {
        setImageUrl(null);
        setMode('silhouette');
      }
    });
    return () => {
      active = false;
    };
  }, [forceFallback, visible, item.id, theme, width, height, preset]);

  const title = resolveLocalizedName(item.names, lang).text;

  return (
    <div
      ref={hostRef}
      className={styles.previewBox}
      data-series-preview={item.id}
      data-preview-mode={mode}
    >
      {imageUrl && mode === 'webgl' ? (
        <img src={imageUrl} alt={title} className={styles.previewImg} />
      ) : (
        <VehicleSilhouetteSvg item={item} lang={lang} className={styles.previewSvg} />
      )}
    </div>
  );
}
