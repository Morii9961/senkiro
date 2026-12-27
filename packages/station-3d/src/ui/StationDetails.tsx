import {
  isPaidFareZone,
  type Locale,
  type LocalizedNames,
  type SkId,
  type StationHubDataset,
  type StationLink,
  type StationPlace,
} from '@senkiro/contracts';
import { type CSSProperties, useState } from 'react';
import { linkWayLabel, nameText, placeKindLabel, t, transferCost } from '../i18n.ts';
import type { PlatformTransfer } from '../route/transfers.ts';
import { SourcesDialog } from './SourcesDialog.tsx';
import styles from './StationExplorer.module.css';
import { UnknownValue } from './UnknownValue.tsx';

interface DetailsProps {
  dataset: StationHubDataset;
  locale: Locale;
  facility: StationPlace | StationLink | undefined;
  onFocus?: (() => void) | undefined;
  onFloor?: (() => void) | undefined;
  onFrom?: (() => void) | undefined;
  onTo?: (() => void) | undefined;
  onEnterPlatform3d?: (() => void) | undefined;
  onNavigateExternalLine?: ((id: SkId<'line'>) => void) | undefined;
  /** Lines the host can open; the others show their name only. */
  isExternalLine?: ((id: SkId<'line'>) => boolean) | undefined;
  /** Derived transfers from the selected platform (route search, schematic). */
  transfers?: readonly PlatformTransfer[] | undefined;
  onSelectFacility?: ((id: SkId<'place'>) => void) | undefined;
}

function Label({ names, locale }: { names: LocalizedNames; locale: Locale }) {
  return nameText(names, locale) ?? <UnknownValue locale={locale} />;
}

export function StationDetails({
  dataset,
  locale,
  facility,
  onFocus,
  onFloor,
  onFrom,
  onTo,
  onEnterPlatform3d,
  onNavigateExternalLine,
  isExternalLine = () => true,
  transfers = [],
  onSelectFacility,
}: DetailsProps) {
  const [showSources, setShowSources] = useState(false);
  const place = facility && 'fareZone' in facility ? facility : undefined;
  const link = facility && 'fromPlaceId' in facility ? facility : undefined;
  const shared = place?.sharedStationIds ?? [];
  const stations = dataset.stations.filter(
    ({ id }) => id === place?.stationId || shared.includes(id),
  );
  const level = dataset.levels.find((item) => item.id === place?.levelId);
  const ownOperators = dataset.operators.filter(({ id }) =>
    stations.some(({ operatorId }) => operatorId === id),
  );
  const operators = ownOperators.length
    ? ownOperators
    : dataset.operators.filter(({ id }) => id === level?.operatorId);
  const sourceIds = new Set(facility?.provenance.sourceIds);
  if (place) {
    for (const id of place.terminus?.sourceIds ?? []) {
      sourceIds.add(id);
    }
    for (const track of place.tracks ?? []) {
      for (const id of [
        ...(track.platformDoors?.sourceIds ?? []),
        ...(track.terminus?.sourceIds ?? []),
      ]) {
        sourceIds.add(id);
      }
    }
  }
  const sources = facility
    ? dataset.sources.filter((source) => sourceIds.has(source.id))
    : dataset.sources;
  const lines = new Map(dataset.lines.map((line) => [line.id, line]));
  const officialLinks = dataset.externalLinks ?? [];
  const regionalLines = new Set(
    place?.tracks?.flatMap(({ services }) => services.map(({ railLineId }) => railLineId)),
  );
  const zone = place && (isPaidFareZone(place.fareZone) ? 'paid' : place.fareZone);
  const kind = place
    ? placeKindLabel(locale, place.kind)
    : link && linkWayLabel(locale, link.kind, link.ways);

  return (
    <section aria-label={t(locale, 'details')} data-station-details="" className={styles.details}>
      <h2>{t(locale, 'details')}</h2>
      {facility ? (
        <>
          <h3>{nameText(facility.names, locale) ?? kind}</h3>
          {locale !== 'ja' &&
          facility.names.ja &&
          facility.names.ja !== nameText(facility.names, locale) ? (
            <p className={styles.detailOriginal} lang="ja">
              {facility.names.ja}
            </p>
          ) : null}
          <div className={styles.detailBadges}>
            {level ? <span className={styles.badge}>{level.label}</span> : null}
            {zone ? <span className={styles.badge}>{t(locale, zone)}</span> : null}
            {[...regionalLines].map((id) => {
              const line = lines.get(id);
              return line ? (
                <span key={id} className={styles.badge} style={{ borderBlockEndColor: line.color }}>
                  <Label names={line.names} locale={locale} />
                </span>
              ) : null;
            })}
          </div>
          <dl>
            {operators.length ? (
              <>
                <dt>{t(locale, 'operator')}</dt>
                {operators.map(({ id, names }) => (
                  <dd key={id}>
                    <Label names={names} locale={locale} />
                  </dd>
                ))}
              </>
            ) : null}
            {stations.length ? (
              <>
                <dt>{t(locale, 'station')}</dt>
                {stations.map(({ id, names }) => (
                  <dd key={id}>
                    <Label names={names} locale={locale} />
                  </dd>
                ))}
              </>
            ) : null}
            {place && zone ? (
              <>
                {place.existence === 'unverified' ? <dd>{t(locale, 'unverified')}</dd> : null}
                {place.leadsTo ? (
                  <>
                    <dt>{t(locale, 'leadsTo')}</dt>
                    <dd>
                      <Label names={place.leadsTo} locale={locale} />
                    </dd>
                  </>
                ) : null}
              </>
            ) : null}
            {link ? (
              <>
                <dt>{t(locale, 'connection')}</dt>
                <dd>{t(locale, `connection.${link.connection}`)}</dd>
                <dt>{t(locale, 'stepFree')}</dt>
                <dd>
                  {link.stepFree === null ? (
                    <UnknownValue locale={locale} kind="unverified" />
                  ) : (
                    t(locale, link.stepFree ? 'yes' : 'no')
                  )}
                </dd>
                {link.hoursNote ? (
                  <>
                    <dt>{t(locale, 'hours')}</dt>
                    <dd>{link.hoursNote}</dd>
                  </>
                ) : null}
              </>
            ) : null}
          </dl>
          {place?.tracks?.length ? (
            <ul aria-label={t(locale, 'tracks')} className={styles.trackList}>
              {place.tracks.map((track) => (
                <li key={`${track.number}-${track.side ?? ''}`}>
                  {t(locale, 'tracks')} {track.number}
                  {track.platformDoors ? (
                    <div>
                      {t(locale, 'platformDoors')} ·{' '}
                      {t(locale, `doors.${track.platformDoors.status}`)}
                    </div>
                  ) : null}
                  {track.terminus ? <div>{t(locale, 'trackEnd')}</div> : null}
                  {track.sameTrackAs?.length ? (
                    <div>
                      {t(locale, 'sameTrack')} ·{' '}
                      {track.sameTrackAs.map(({ number }) => number).join(' / ')}
                    </div>
                  ) : null}
                  {track.services.map(({ railLineId, towards }) => {
                    const line = lines.get(railLineId);
                    const lineName = line ? nameText(line.names, locale) : null;
                    return (
                      <div key={`${railLineId}-${towards.ja}-${towards.en}`}>
                        {lineName && onNavigateExternalLine && isExternalLine(railLineId) ? (
                          <button
                            type="button"
                            onClick={() => onNavigateExternalLine(railLineId)}
                            style={{ '--station-line-color': line?.color } as CSSProperties}
                          >
                            {lineName}
                          </button>
                        ) : (
                          (lineName ?? <UnknownValue locale={locale} />)
                        )}
                        {' · '}
                        {t(locale, 'towards')} <Label names={towards} locale={locale} />
                      </div>
                    );
                  })}
                </li>
              ))}
            </ul>
          ) : null}
          {place?.kind === 'platform' && transfers.length ? (
            <section data-detail-transfers="" aria-label={t(locale, 'transfers')}>
              <h4>
                {t(locale, 'transfers')} <small>{t(locale, 'derivedSchematic')}</small>
              </h4>
              <ul className={styles.trackList}>
                {transfers.map(({ platform, gatePasses, levelChanges }) => (
                  <li key={platform.id} data-transfer-to={platform.id}>
                    {onSelectFacility ? (
                      <button type="button" onClick={() => onSelectFacility(platform.id)}>
                        <Label names={platform.names} locale={locale} />
                      </button>
                    ) : (
                      <Label names={platform.names} locale={locale} />
                    )}
                    <div>
                      <small>{transferCost(locale, gatePasses, levelChanges)}</small>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </>
      ) : (
        <p>{t(locale, 'selectHint')}</p>
      )}
      <div className={styles.detailActions}>
        {onEnterPlatform3d && place ? (
          <button
            type="button"
            className={styles.enterWorldAction}
            data-station-details-enter-3d={place.id}
            onClick={onEnterPlatform3d}
          >
            {t(locale, 'enterPlatform3d')}
          </button>
        ) : null}
        {onFrom ? (
          <button type="button" onClick={onFrom}>
            {t(locale, 'setStart')}
          </button>
        ) : null}
        {onTo ? (
          <button type="button" onClick={onTo}>
            {t(locale, 'setEnd')}
          </button>
        ) : null}
        {onFloor ? (
          <button type="button" onClick={onFloor}>
            {t(locale, 'showFloor')}
          </button>
        ) : null}
        {onFocus ? (
          <button type="button" onClick={onFocus}>
            {t(locale, 'focus')}
          </button>
        ) : null}
        {sources.length ? (
          <button
            type="button"
            className={styles.sourceTrigger}
            onClick={() => setShowSources(true)}
          >
            {t(locale, 'showSources')}
          </button>
        ) : null}
      </div>
      {showSources ? (
        <SourcesDialog sources={sources} locale={locale} onClose={() => setShowSources(false)} />
      ) : null}
      {officialLinks.length ? (
        <details className={styles.officialDisclosure}>
          <summary>
            {t(locale, 'officialLinks')} ({officialLinks.length})
          </summary>
          <ul className={styles.officialLinks}>
            {officialLinks.map((link) => (
              <li key={`${link.kind}-${link.url}-${link.stationId}`}>
                <a href={link.url} target="_blank" rel="noreferrer">
                  <Label names={link.label} locale={locale} />
                </a>
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </section>
  );
}
