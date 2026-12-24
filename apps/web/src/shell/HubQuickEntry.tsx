import { resolveLocalizedName } from '@senkiro/contracts';
import { FloatingCard } from '@senkiro/ui-kit';
import { useEffect, useRef } from 'react';
import { useAppSearch, useMessages, useUpdateSearch } from '../app/hooks.ts';
import { HUBS } from '../data/hubs.ts';
import { useShellSlots } from '../slots/slots.tsx';
import styles from './HubQuickEntry.module.css';

/**
 * Quick-entry cards for the 3D hubs (Umeda, Kyoto, Shinjuku). Hubs of the current region
 * come first; choosing a hub in the other region also switches the region, because a hub
 * implies its region in the URL contract.
 */
export interface HubQuickEntryProps {
  /**
   * Reports the card's height (0 when unmounted), so the shell can lift the map's
   * bottom-left attribution above it instead of letting the card cover it.
   */
  onHeightChange?: (height: number) => void;
}

export function HubQuickEntry({ onHeightChange }: HubQuickEntryProps = {}) {
  const anchor = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = anchor.current;
    if (element === null || onHeightChange === undefined) {
      return undefined;
    }
    const measure = () => onHeightChange(Math.round(element.getBoundingClientRect().height));
    measure();
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    observer?.observe(element);
    return () => {
      observer?.disconnect();
      onHeightChange(0);
    };
  }, [onHeightChange]);
  const search = useAppSearch();
  const m = useMessages();
  const update = useUpdateSearch();
  const explorerConnected = useShellSlots().stationExplorer !== undefined;
  const ordered = HUBS.slice(0, 3).toSorted(
    (a, b) => Number(b.region === search.region) - Number(a.region === search.region),
  );

  return (
    <div ref={anchor} className={styles.anchor} data-hub-quick-entry="">
      <FloatingCard
        as="aside"
        className={styles.card}
        density="compact"
        eyebrow="HUB"
        title={m.hubs.sectionTitle}
        headingLevel={2}
      >
        <ul className={styles.list}>
          {ordered.map((hub) => {
            const name = resolveLocalizedName(hub.names, search.lang);
            const active = search.hub === hub.id;
            const statusText =
              hub.status === 'phase-1-placeholder'
                ? m.hubs.status.phase1
                : explorerConnected
                  ? m.hubs.status.connected
                  : m.hubs.status.slotPending;
            return (
              <li key={hub.id}>
                <button
                  type="button"
                  className={styles.hub}
                  data-active={active}
                  data-status={hub.status}
                  aria-pressed={active}
                  aria-label={m.hubs.open.replace('{hub}', name.text)}
                  onClick={() =>
                    update({
                      hub: hub.id,
                      region: hub.region ?? search.region,
                      level: undefined,
                      selection: undefined,
                    })
                  }
                >
                  <span className={styles.name} lang={name.isFallback ? 'ja' : undefined}>
                    {name.text}
                  </span>
                  <span className={styles.region}>
                    {hub.region === null ? m.hubs.otherCities : m.regions[hub.region].name}
                  </span>
                  <span className={styles.status}>{statusText}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </FloatingCard>
    </div>
  );
}
