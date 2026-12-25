import { resolveLocalizedName } from '@senkiro/contracts';
import { FloatingCard } from '@senkiro/ui-kit';
import { useEffect, useId, useRef, useState } from 'react';
import { useAppSearch, useMessages, useUpdateSearch } from '../app/hooks.ts';
import { HUBS } from '../data/hubs.ts';
import { useShellSlots } from '../slots/slots.tsx';
import styles from './HubQuickEntry.module.css';

/** Atlas regions in their fixed order; `null` = the cities outside both atlas regions. */
const REGIONS = ['kansai', 'kanto', null] as const;

/**
 * Quick entry to the 3D hubs, grouped by region with the region on screen first. The list
 * opens folded to that region alone, so the map keeps its room; the button in the header
 * shows every group. Choosing a hub of the other region also switches the region, because a
 * hub implies its region in the URL contract; a hub of another city leaves it alone.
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
  const listId = useId();
  const [expanded, setExpanded] = useState(false);
  const groups = REGIONS.map((region) => ({
    region,
    name: region === null ? m.hubs.otherCities : m.regions[region].name,
    hubs: HUBS.filter((hub) => hub.region === region),
  })).toSorted((a, b) => Number(b.region === search.region) - Number(a.region === search.region));

  return (
    <div ref={anchor} className={styles.anchor} data-hub-quick-entry="">
      <FloatingCard
        as="aside"
        className={styles.card}
        density="compact"
        eyebrow="HUB"
        title={m.hubs.sectionTitle}
        headingLevel={2}
        actions={
          <button
            type="button"
            className={styles.toggle}
            data-hub-list-toggle=""
            aria-expanded={expanded}
            aria-controls={listId}
            onClick={() => setExpanded((shown) => !shown)}
          >
            {expanded ? m.hubs.showLess : m.hubs.showAll.replace('{count}', String(HUBS.length))}
          </button>
        }
      >
        <div id={listId} className={styles.groups}>
          {(expanded ? groups : groups.slice(0, 1)).map((group) => (
            <section
              key={group.region ?? 'other'}
              className={styles.group}
              data-hub-group={group.region ?? 'other'}
              aria-labelledby={`${listId}-${group.region ?? 'other'}`}
            >
              <h3 id={`${listId}-${group.region ?? 'other'}`} className={styles.groupName}>
                {group.name}
              </h3>
              <ul className={styles.list}>
                {group.hubs.map((hub) => {
                  const name = resolveLocalizedName(hub.names, search.lang);
                  const active = search.hub === hub.id;
                  const pending =
                    hub.status === 'phase-1-placeholder'
                      ? m.hubs.status.phase1
                      : explorerConnected
                        ? null
                        : m.hubs.status.slotPending;
                  return (
                    <li key={hub.id}>
                      <button
                        type="button"
                        className={styles.hub}
                        data-hub={hub.id}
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
                        {pending === null ? null : <span className={styles.status}>{pending}</span>}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      </FloatingCard>
    </div>
  );
}
