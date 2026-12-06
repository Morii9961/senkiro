/**
 * Disambiguation candidate list shown when a map click or center-pick hits overlapping
 * stations/complexes or a stationless line crossing.
 */
import type { Locale } from '@senkiro/contracts';
import { useEffect, useRef } from 'react';
import styles from './atlas.module.css';
import { stationDisplayCodes } from './atlas-facts.ts';
import { type AtlasIndex, complexOperators, nameOf } from './atlas-index.ts';
import { ATLAS_EXTRA_MESSAGES, shortOperatorLabel } from './atlas-messages.ts';
import type { AtlasPick } from './atlas-pick.ts';
import type { AtlasPendingChoice } from './atlas-store.ts';

export interface AtlasCandidateListProps {
  choice: AtlasPendingChoice;
  index: AtlasIndex;
  lang: Locale;
  onSelect: (pick: AtlasPick) => void;
  onCancel: () => void;
}

interface CandidateDisplay {
  title: string;
  subtitle: string;
  color: string | null;
  codes: string[];
}

function describeCandidate(pick: AtlasPick, index: AtlasIndex, lang: Locale): CandidateDisplay {
  if (pick.kind === 'complex') {
    const complex = index.complexes.get(pick.id);
    const ops =
      complex === undefined
        ? []
        : complexOperators(index, complex).map((op) =>
            shortOperatorLabel(op.id, nameOf(op.names, lang) ?? op.id, lang),
          );
    return {
      title: complex === undefined ? pick.id : (nameOf(complex.names, lang) ?? pick.id),
      subtitle: ops.join(' · '),
      color: null,
      codes: [],
    };
  }
  if (pick.kind === 'station') {
    const station = index.stations.get(pick.id);
    const op = station === undefined ? undefined : index.operators.get(station.operatorId);
    const opLabel =
      op === undefined ? '' : shortOperatorLabel(op.id, nameOf(op.names, lang) ?? op.id, lang);
    return {
      title: station === undefined ? pick.id : (nameOf(station.names, lang) ?? pick.id),
      subtitle: opLabel,
      color: op?.brandColor ?? null,
      codes: station === undefined ? [] : stationDisplayCodes(station),
    };
  }
  const line = index.lines.get(pick.id);
  const op = line === undefined ? undefined : index.operators.get(line.operatorId);
  const opLabel =
    op === undefined ? '' : shortOperatorLabel(op.id, nameOf(op.names, lang) ?? op.id, lang);
  return {
    title: line === undefined ? pick.id : (nameOf(line.names, lang) ?? pick.id),
    subtitle: opLabel,
    color: line?.color ?? null,
    codes: [],
  };
}

export function AtlasCandidateList({
  choice,
  index,
  lang,
  onSelect,
  onCancel,
}: AtlasCandidateListProps) {
  const m = ATLAS_EXTRA_MESSAGES[lang].chooser;
  const listRef = useRef<HTMLDivElement>(null);
  const firstButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (choice.candidates.length > 0) {
      firstButtonRef.current?.focus();
    }
  }, [choice]);

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      onCancel();
      return;
    }
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') {
      return;
    }
    const buttons = [...(listRef.current?.querySelectorAll<HTMLButtonElement>('button') ?? [])];
    if (buttons.length === 0) {
      return;
    }
    event.preventDefault();
    const current = document.activeElement as HTMLButtonElement | null;
    const idx = current === null ? -1 : buttons.indexOf(current);
    const delta = event.key === 'ArrowDown' ? 1 : -1;
    const nextIdx = idx === -1 ? 0 : (idx + delta + buttons.length) % buttons.length;
    buttons[nextIdx]?.focus();
  };

  return (
    <div
      ref={listRef}
      className={styles.candidates}
      role="dialog"
      aria-label={choice.reason === 'crossing' ? m.crossingTitle : m.overlapTitle}
      data-atlas-candidates=""
      data-choice-reason={choice.reason}
      onKeyDown={handleKeyDown}
    >
      <div className={styles.candidatesHead}>
        <strong className={styles.candidatesTitle}>
          {choice.reason === 'crossing' ? m.crossingTitle : m.overlapTitle}
        </strong>
        <button
          type="button"
          className={styles.candidatesCancel}
          data-candidate-cancel=""
          onClick={onCancel}
        >
          {m.cancel}
        </button>
      </div>
      {choice.reason === 'crossing' ? (
        <p className={styles.candidatesNote}>{m.crossingNote}</p>
      ) : null}
      <ul className={styles.candidateList}>
        {choice.candidates.map((pick, idx) => {
          const info = describeCandidate(pick, index, lang);
          return (
            <li key={`${pick.kind}:${pick.id}`}>
              <button
                ref={idx === 0 ? firstButtonRef : undefined}
                type="button"
                className={styles.candidateButton}
                data-candidate-id={pick.id}
                data-candidate-kind={pick.kind}
                style={
                  info.color === null
                    ? undefined
                    : ({ '--sk-line-color': info.color } as React.CSSProperties)
                }
                onClick={() => onSelect(pick)}
              >
                <span className={styles.kind} data-kind={pick.kind}>
                  {m.kinds[pick.kind]}
                </span>
                <span className={styles.candidateBody}>
                  <span className={styles.candidateName}>{info.title}</span>
                  {info.subtitle !== '' || info.codes.length > 0 ? (
                    <span className={styles.meta}>
                      {info.subtitle}
                      {info.subtitle !== '' && info.codes.length > 0 ? ' · ' : ''}
                      {info.codes.join(' / ')}
                    </span>
                  ) : null}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <p className={styles.candidatesHint}>{m.hint}</p>
    </div>
  );
}
