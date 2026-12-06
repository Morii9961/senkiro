import type { AppTheme, Locale, SkId } from '@senkiro/contracts';
import { useEffect, useMemo, useRef, useState } from 'react';
import { getRollingStockById } from '../catalog.ts';
import { getSharedRollingStockGlbCache, type RollingStockGlbCache } from '../glb-cache.ts';
import {
  type CameraPreset,
  type LodMode,
  type RollingStockControllerStats,
  RollingStockSceneController,
} from '../scene/RollingStockSceneController.ts';
import styles from './RollingStockStage.module.css';
import { VehicleSilhouetteSvg } from './VehicleSilhouetteSvg.tsx';

export interface RollingStockStageProps {
  readonly seriesId: SkId<'vehicle'>;
  readonly theme: AppTheme;
  readonly lang: Locale;
  readonly initialLodMode?: LodMode;
  readonly initialPreset?: CameraPreset;
  readonly forceFallback?: boolean;
  readonly glbCache?: RollingStockGlbCache;
  readonly onStatsChange?: (stats: RollingStockControllerStats) => void;
}

const LABELS = {
  'zh-CN': {
    auto: '自动',
    front: '车头',
    far: '远景',
    mid: '中景',
    near: '近景',
    reset: '重置视角',
    fallbackTitle: 'WebGL 不可用 · 静态车型示意图回退',
    fallbackNote: '当前环境未启用 WebGL，已切换为静态侧视示意图与涂装色带。',
    representative: '代表性 3D 示意模型',
    verifiedDim: '尺寸已核实 · 代表性模型',
    lodLabel: 'LOD',
  },
  ja: {
    auto: '自動',
    front: '先頭',
    far: '遠景',
    mid: '中景',
    near: '近景',
    reset: '視点リセット',
    fallbackTitle: 'WebGL 非対応 · 静的車両模式図',
    fallbackNote: 'WebGL が利用できないため、静的側面図と塗装カラーで表示しています。',
    representative: '代表 3D 示意モデル',
    verifiedDim: '諸元確認済・代表モデル',
    lodLabel: 'LOD',
  },
  en: {
    auto: 'Auto',
    front: 'Front',
    far: 'Far',
    mid: 'Mid',
    near: 'Near',
    reset: 'Reset view',
    fallbackTitle: 'WebGL unavailable · Static schematic fallback',
    fallbackNote: 'WebGL is unavailable here; displaying static schematic elevation & livery.',
    representative: 'Representative 3D schematic',
    verifiedDim: 'Verified dimensions · schematic mesh',
    lodLabel: 'LOD',
  },
} as const;

export function RollingStockStage({
  seriesId,
  theme,
  lang,
  initialLodMode = 'auto',
  initialPreset = 'showcase',
  forceFallback = false,
  glbCache,
  onStatsChange,
}: RollingStockStageProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const controllerRef = useRef<RollingStockSceneController | null>(null);
  const sharedCache = useMemo(() => glbCache ?? getSharedRollingStockGlbCache(), [glbCache]);
  const [webglReady, setWebglReady] = useState(!forceFallback);
  const [lodMode, setLodMode] = useState<LodMode>(initialLodMode);
  const [preset, setPreset] = useState<CameraPreset>(initialPreset);
  const [stats, setStats] = useState<RollingStockControllerStats | null>(null);
  const onStatsRef = useRef(onStatsChange);
  onStatsRef.current = onStatsChange;

  const item = getRollingStockById(seriesId);
  const t = LABELS[lang];

  useEffect(() => {
    const host = hostRef.current;
    if (!host || forceFallback) {
      setWebglReady(false);
      return;
    }

    const ctrl = new RollingStockSceneController(host, {
      cache: sharedCache,
      onStats: (next) => {
        setStats(next);
        onStatsRef.current?.(next);
      },
      onWebglUnavailable: () => setWebglReady(false),
    });
    const initial = ctrl.getStats();
    setWebglReady(initial.webglAvailable);
    controllerRef.current = ctrl;

    return () => {
      ctrl.dispose();
      if (controllerRef.current === ctrl) {
        controllerRef.current = null;
      }
    };
  }, [forceFallback, sharedCache]);

  useEffect(() => {
    const ctrl = controllerRef.current;
    if (!ctrl || forceFallback) {
      return;
    }
    ctrl.setSeries(seriesId);
    ctrl.setTheme(theme);
    ctrl.setLocale(lang);
    ctrl.setLodMode(lodMode);
    ctrl.setCameraPreset(preset);
  }, [seriesId, theme, lang, lodMode, preset, forceFallback]);

  const applyPreset = (nextPreset: CameraPreset, nextLod: LodMode) => {
    setLodMode(nextLod);
    setPreset(nextPreset);
    controllerRef.current?.setLodMode(nextLod);
    controllerRef.current?.setCameraPreset(nextPreset);
  };

  return (
    <div
      className={styles.stageRoot}
      data-rolling-stock-stage=""
      data-series-id={seriesId}
      data-webgl={webglReady ? 'true' : 'false'}
      data-active-lod={stats?.activeLod ?? 'fallback'}
      data-renderer={stats?.rendererBackend ?? 'static-svg'}
    >
      <div className={styles.stageViewport}>
        {webglReady ? (
          <>
            <div ref={hostRef} className={styles.canvasHost} />
            <div className={styles.badgeTopLeft}>
              <span className={styles.natureBadge}>
                {item?.modelNature === 'verified-dimensions' ? t.verifiedDim : t.representative}
              </span>
              {stats ? (
                <span className={styles.metricBadge}>
                  {t.lodLabel}: {stats.activeLod.toUpperCase()} · {stats.triangles}△
                </span>
              ) : null}
            </div>
          </>
        ) : item ? (
          <div className={styles.fallbackBox} data-webgl-fallback="">
            <div className={styles.fallbackHeader}>
              <span className={styles.natureBadge}>
                {item.modelNature === 'verified-dimensions' ? t.verifiedDim : t.representative}
              </span>
            </div>
            <div className={styles.fallbackTitle}>{t.fallbackTitle}</div>
            <VehicleSilhouetteSvg item={item} lang={lang} className={styles.fallbackSvg} />
            <p className={styles.fallbackNote}>{t.fallbackNote}</p>
          </div>
        ) : null}
      </div>

      {webglReady ? (
        <div className={styles.toolbar} role="toolbar" aria-label="3D view controls">
          <div className={styles.presetGroup}>
            <button
              type="button"
              className={styles.toolBtn}
              aria-pressed={preset === 'showcase' && lodMode === 'auto'}
              onClick={() => applyPreset('showcase', 'auto')}
            >
              {t.auto}
            </button>
            <button
              type="button"
              className={styles.toolBtn}
              aria-pressed={preset === 'front' && lodMode === 'auto'}
              onClick={() => applyPreset('front', 'auto')}
            >
              {t.front}
            </button>
            <button
              type="button"
              className={styles.toolBtn}
              aria-pressed={preset === 'far'}
              onClick={() => applyPreset('far', 'low')}
            >
              {t.far}
            </button>
            <button
              type="button"
              className={styles.toolBtn}
              aria-pressed={preset === 'mid'}
              onClick={() => applyPreset('mid', 'medium')}
            >
              {t.mid}
            </button>
            <button
              type="button"
              className={styles.toolBtn}
              aria-pressed={preset === 'near'}
              onClick={() => applyPreset('near', 'high')}
            >
              {t.near}
            </button>
          </div>
          <button
            type="button"
            className={styles.toolBtn}
            onClick={() => applyPreset(initialPreset, 'auto')}
          >
            {t.reset}
          </button>
        </div>
      ) : null}
    </div>
  );
}
