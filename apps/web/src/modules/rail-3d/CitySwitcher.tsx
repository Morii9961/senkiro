import type { AppRegion, Locale } from '@senkiro/contracts';
import { useEffect, useState } from 'react';
import { WORLD_CORRIDORS, type WorldCorridor } from '../../features/rail-3d/world-corridors.ts';
import styles from './cockpit.module.css';
import { WORLD_3D_MESSAGES } from './messages.ts';
import { packInstalled } from './world-source.ts';

/** The corridors of the region shown, or of all cities. One without its pack cannot be entered. */
export function CitySwitcher({
  current,
  region,
  lang,
  onSelect,
}: {
  readonly current: string | null;
  readonly region: AppRegion;
  readonly lang: Locale;
  readonly onSelect: (world: WorldCorridor) => void;
}) {
  const { cities } = WORLD_3D_MESSAGES[lang];
  const [everywhere, setEverywhere] = useState(false);
  const [installed, setInstalled] = useState<Readonly<Record<string, boolean>>>({});
  useEffect(() => {
    let live = true;
    for (const cityId of new Set(WORLD_CORRIDORS.map((c) => c.cityId))) {
      void packInstalled({ cityId }).then((is) => {
        if (live) {
          setInstalled((known) => ({ ...known, [cityId]: is }));
        }
      });
    }
    return () => {
      live = false;
    };
  }, []);
  const shown = WORLD_CORRIDORS.filter((c) => everywhere || c.region === region);
  return (
    <div data-world-3d-cities="">
      <div className={styles.row}>
        {[false, true].map((all) => (
          <button
            key={String(all)}
            type="button"
            className={styles.tab}
            data-world-3d-cities-scope={all ? 'all' : 'region'}
            aria-pressed={everywhere === all}
            onClick={() => setEverywhere(all)}
          >
            {all ? cities.everywhere : cities.regions[region]}
          </button>
        ))}
      </div>
      <ul className={styles.cities}>
        {shown.map((c) => {
          const missing = installed[c.cityId] === false;
          const here = c.corridor === current;
          return (
            <li key={c.corridor}>
              <button
                type="button"
                className={styles.city}
                data-world-3d-city={c.corridor}
                data-installed={installed[c.cityId]}
                aria-current={here || undefined}
                disabled={here || installed[c.cityId] !== true}
                onClick={() => onSelect(c)}
              >
                <strong>{c.city[lang]}</strong>
                <span>
                  {c.line[lang]}
                  <small>{c.route[lang]}</small>
                </span>
                <small>
                  {here ? `${cities.here} · ` : ''}
                  {cities.platforms[c.platforms]}
                  {c.train ? '' : ` · ${cities.stationOnly}`}
                </small>
                {missing ? <em>{cities.missing}</em> : null}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
