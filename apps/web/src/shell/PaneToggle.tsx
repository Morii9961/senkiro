import { type RefObject, useEffect, useRef } from 'react';
import { useAppSearch, useMessages, useUpdateSearch } from '../app/hooks.ts';
import { paneOf } from '../app/search.ts';
import { useShellUi } from '../state/ui-store.ts';
import styles from './PaneToggle.module.css';

/**
 * Set when the pane switch is pressed. The switch itself unmounts with the old pane, so the
 * control that stands in its place in the new pane takes focus once, after the panel's own
 * open-focus has run.
 */
let focusAfterSwitch = false;

/**
 * Lets the new pane's switch control (or Atlas full's column button) take that focus. With
 * `take` false the request is only cleared: a full page puts focus on its own title.
 */
export function useFocusAfterPaneSwitch(ref: RefObject<HTMLElement | null>, take = true): void {
  useEffect(() => {
    if (!focusAfterSwitch) {
      return undefined;
    }
    if (!take) {
      focusAfterSwitch = false;
      return undefined;
    }
    const frame = requestAnimationFrame(() => {
      focusAfterSwitch = false;
      ref.current?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [ref, take]);
}

export interface PaneToggleProps {
  /** Positions the switch in its pane (top right of the panel or of the page header). */
  className?: string | undefined;
  /**
   * Whether arriving in this pane through the switch puts focus back on it (the drawer).
   * A full page leaves focus to its title, like any arrival on a page.
   */
  focusOnArrival?: boolean;
}

/**
 * Switches the current module between its half pane (column beside the map) and its full
 * pane (P3.5-W4-S1). The choice goes into the URL as `pane`, so Back and Forward restore it.
 * The label names the pane it leads to.
 */
export function PaneToggle({ className, focusOnArrival = true }: PaneToggleProps) {
  const search = useAppSearch();
  const m = useMessages();
  const update = useUpdateSearch();
  const setPanelOpen = useShellUi((state) => state.setPanelOpen);
  const button = useRef<HTMLButtonElement>(null);
  useFocusAfterPaneSwitch(button, focusOnArrival);
  const full = paneOf(search) === 'full';
  const next = full ? 'half' : 'full';

  return (
    <button
      ref={button}
      type="button"
      className={className === undefined ? styles.toggle : `${styles.toggle} ${className}`}
      data-pane-toggle={next}
      onClick={() => {
        focusAfterSwitch = true;
        // The half pane shows the module in its column, so the column must be open.
        if (full) {
          setPanelOpen(true);
        }
        update({ pane: next });
      }}
    >
      <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" focusable="false">
        {full ? (
          <path d="M2.5 2.5h11v11h-11zM7 2.5v11" fill="none" stroke="currentColor" />
        ) : (
          <path
            d="M9.5 2.5h4v4M13.5 2.5l-5 5M6.5 13.5h-4v-4M2.5 13.5l5-5"
            fill="none"
            stroke="currentColor"
          />
        )}
      </svg>
      <span>{full ? m.shell.paneHalf : m.shell.paneFull}</span>
    </button>
  );
}
