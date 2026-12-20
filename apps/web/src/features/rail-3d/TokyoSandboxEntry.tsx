import type { SkId } from '@senkiro/contracts';
import { useAppSearch, useUpdateSearch } from '../../app/hooks.ts';
import { TOKYO_CORE_SANDBOX_CORRIDOR_ID, TOKYO_CORE_SANDBOX_SCENE_VERSION } from './coverage.ts';
import { RAIL_3D_ENTRY_MESSAGES } from './entry-messages.ts';
import { captureAtlasReturnSnapshot } from './return-snapshot.ts';
import styles from './TokyoSandboxEntry.module.css';

export interface TokyoSandboxEntryProps {
  /** `'floating'` sits on the Kanto Atlas map canvas; `'inline'` sits inside an Atlas entry drawer. */
  readonly variant?: 'floating' | 'inline';
  /** Shifts below the Atlas full-pane column toggle button when `atlasFull` is active. */
  readonly belowColumnToggle?: boolean;
  readonly allOperatorIds?: readonly SkId<'operator'>[];
}

const FOCUS_ID = `entry-${TOKYO_CORE_SANDBOX_CORRIDOR_ID}`;

/**
 * Lightweight zero-radius Kanto Atlas entry into the Tokyo Core 3D Sandbox.
 * Loaded lazily (`lazyWithPreload`) so neither its copy nor any 3D runtime enters the shell entry chunk.
 */
export function TokyoSandboxEntry({
  variant = 'floating',
  belowColumnToggle = false,
  allOperatorIds,
}: TokyoSandboxEntryProps) {
  const search = useAppSearch();
  const update = useUpdateSearch();

  if (search.region !== 'kanto' || search.module !== 'atlas') {
    return null;
  }

  const copy = RAIL_3D_ENTRY_MESSAGES[search.lang].sandboxEntry;

  const handleEnter = () => {
    captureAtlasReturnSnapshot(search, {
      ...(allOperatorIds ? { allOperatorIds } : {}),
      focusId: FOCUS_ID,
    });
    update({
      region: 'kanto',
      module: 'atlas',
      corridor: TOKYO_CORE_SANDBOX_CORRIDOR_ID,
      sceneVersion: TOKYO_CORE_SANDBOX_SCENE_VERSION,
      camera: undefined,
      hub: undefined,
      level: undefined,
      selection: undefined,
      hubFrom: undefined,
      hubTo: undefined,
      trackNumber: undefined,
    });
  };

  if (variant === 'inline') {
    return (
      <section
        className={styles.inlineCard}
        data-tokyo-sandbox-entry="inline"
        aria-label={copy.title}
      >
        <span className={styles.inlineEyebrow}>{copy.eyebrow}</span>
        <h4 className={styles.inlineTitle}>{copy.title}</h4>
        <p className={styles.inlineSubtitle}>{copy.subtitle}</p>
        <button
          type="button"
          className={styles.inlineButton}
          data-enter-tokyo-sandbox={TOKYO_CORE_SANDBOX_CORRIDOR_ID}
          data-rail-3d-focus={FOCUS_ID}
          onClick={handleEnter}
        >
          <span className={styles.badge3d} aria-hidden="true">
            3D
          </span>
          {copy.action}
        </button>
      </section>
    );
  }

  return (
    <div
      className={
        belowColumnToggle ? `${styles.floating} ${styles.floatingOffset}` : styles.floating
      }
      data-tokyo-sandbox-entry="floating"
    >
      <button
        type="button"
        className={styles.floatingButton}
        data-enter-tokyo-sandbox={TOKYO_CORE_SANDBOX_CORRIDOR_ID}
        data-rail-3d-focus={FOCUS_ID}
        onClick={handleEnter}
      >
        <span className={styles.badge3d} aria-hidden="true">
          3D
        </span>
        <span>{copy.action}</span>
      </button>
    </div>
  );
}
