import { type KeyboardEvent, useId, useMemo, useState } from 'react';
import { normalizeSearchText } from '../atlas/atlas-index.ts';
import styles from './journey.module.css';

export interface RideSearchOption<T extends string = string> {
  readonly id: T;
  readonly title: string;
  readonly meta: string;
  readonly terms: readonly (string | null)[];
}

interface RideSearchProps<T extends string> {
  readonly label: string;
  readonly placeholder?: string;
  readonly options: readonly RideSearchOption<T>[];
  readonly selected: T | null;
  readonly onSelect: (id: T | null) => void;
  readonly noMatch: string;
  readonly clearLabel: string;
}

export function RideEntrySearch<T extends string>({
  label,
  placeholder,
  options,
  selected,
  onSelect,
  noMatch,
  clearLabel,
}: RideSearchProps<T>) {
  const id = useId();
  const listId = `${id}-list`;
  const selectedOption = options.find((option) => option.id === selected);
  const [query, setQuery] = useState<string | null>(null);
  const [active, setActive] = useState(-1);
  const normalized = normalizeSearchText(query ?? '');
  const matches = useMemo(() => {
    if (!normalized) {
      return [];
    }
    return options
      .flatMap((option) => {
        const matched = [option.title, ...option.terms]
          .filter((part) => part !== null)
          .map(normalizeSearchText)
          .filter((part) => part.includes(normalized));
        if (!matched.length) {
          return [];
        }
        const rank = matched.includes(normalized)
          ? 0
          : matched.some((part) => part.startsWith(normalized))
            ? 1
            : 2;
        return [{ option, rank }];
      })
      .sort((a, b) => a.rank - b.rank)
      .slice(0, 8)
      .map(({ option }) => option);
  }, [options, normalized]);
  const showList = normalized !== '';
  const choose = (option: RideSearchOption<T>) => {
    onSelect(option.id);
    setQuery(null);
    setActive(-1);
  };

  function keyboard(event: KeyboardEvent<HTMLInputElement>) {
    if (event.nativeEvent.isComposing || event.keyCode === 229 || !showList) {
      return;
    }
    if ((event.key === 'ArrowDown' || event.key === 'ArrowUp') && matches.length > 0) {
      event.preventDefault();
      const index =
        event.key === 'ArrowDown'
          ? (active + 1) % matches.length
          : active <= 0
            ? matches.length - 1
            : active - 1;
      setActive(index);
      event.currentTarget.ownerDocument
        .getElementById(`${listId}-${index}`)
        ?.scrollIntoView?.({ block: 'nearest' });
    } else if (event.key === 'Enter') {
      event.preventDefault();
      const option = matches[Math.max(0, active)];
      if (option) {
        choose(option);
      }
    } else if (event.key === 'Escape') {
      event.preventDefault();
      setQuery(null);
    }
  }

  return (
    <div className={styles.entrySearch}>
      <label className={styles.entryLabel} htmlFor={id}>
        {label}
      </label>
      <div className={styles.entrySearchInput}>
        <input
          id={id}
          className={styles.input}
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={showList}
          aria-controls={listId}
          aria-activedescendant={
            showList && active >= 0 && matches[active] ? `${listId}-${active}` : undefined
          }
          value={query ?? selectedOption?.title ?? ''}
          placeholder={placeholder}
          autoComplete="off"
          spellCheck={false}
          onFocus={(event) => event.currentTarget.select()}
          onBlur={(event) => {
            const list = event.currentTarget.ownerDocument.getElementById(listId);
            if (!list?.contains(event.relatedTarget)) {
              setQuery(null);
            }
          }}
          onChange={(event) => {
            setQuery(event.target.value);
            setActive(-1);
          }}
          onKeyDown={keyboard}
        />
        {selected !== null ? (
          <button
            type="button"
            className={styles.entryClear}
            aria-label={`${clearLabel} ${label}`}
            onClick={() => {
              onSelect(null);
              setQuery(null);
            }}
          >
            ×
          </button>
        ) : null}
      </div>
      {selectedOption?.meta && !showList ? <small>{selectedOption.meta}</small> : null}
      <div
        id={listId}
        role="listbox"
        aria-label={label}
        hidden={!showList}
        className={styles.entryOptions}
      >
        {showList
          ? matches.map((option, index) => (
              <button
                key={option.id}
                id={`${listId}-${index}`}
                type="button"
                role="option"
                tabIndex={-1}
                aria-selected={active === index}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => choose(option)}
              >
                <strong>{option.title}</strong>
                {option.meta ? <small>{option.meta}</small> : null}
              </button>
            ))
          : null}
      </div>
      {showList && matches.length === 0 ? <small role="status">{noMatch}</small> : null}
    </div>
  );
}
