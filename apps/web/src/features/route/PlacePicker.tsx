/**
 * Accessible place combobox (WAI-ARIA combobox + listbox): type in any of the four scripts,
 * move with ↑ / ↓, choose with Enter, close with Escape. Only a place `SkId` ever leaves
 * this component; free text never reaches the URL.
 */
import { type Locale, parseRoutePlaceRef } from '@senkiro/contracts';
import { formatTemplate, safeLineColor } from '@senkiro/ui-kit';
import {
  type CSSProperties,
  type KeyboardEvent,
  type Ref,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react';
import { StationNumberMarks, stationNumbersFor } from '../official-symbols/rail-marks.tsx';
import styles from './route.module.css';
import type { RouteCopy } from './route-messages.ts';
import {
  describePlace,
  type RoutePlaceKind,
  type RoutePlaceOption,
  type RoutePlaces,
  searchRoutePlaces,
} from './route-places.ts';

export interface PlacePickerProps {
  label: string;
  placeholder: string;
  /** Current URL value (`from` / `to`): a place `SkId`, a Phase 1 free-text value, or unset. */
  value: string | undefined;
  onChange: (id: string | undefined) => void;
  places: RoutePlaces;
  lang: Locale;
  copy: RouteCopy;
  kinds?: readonly RoutePlaceKind[] | undefined;
  inputRef?: Ref<HTMLInputElement>;
  resetDraft?: number;
  mapAction?: React.ReactNode;
  /** `data-end` hook for styling / tests (`from`, `to`). */
  end: 'from' | 'to';
}

export function PlacePicker({
  label,
  placeholder,
  value,
  onChange,
  places,
  lang,
  copy,
  kinds,
  inputRef,
  resetDraft,
  mapAction,
  end,
}: PlacePickerProps) {
  const inputId = useId();
  const listId = useId();
  const hintId = useId();
  const selected = useMemo(
    () => (value === undefined ? null : describePlace(places, value, lang, copy.picker)),
    [places, value, lang, copy],
  );
  const allowed = selected !== null && (kinds === undefined || kinds.includes(selected.kind));
  // A value that is neither a resolvable place nor allowed: keep its text for the user.
  const legacy =
    value !== undefined && selected === null && !value.startsWith('sk:') ? value : null;
  const committedText = allowed && selected !== null ? selected.title : (legacy ?? '');
  const [text, setText] = useState(committedText);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const closing = useRef<ReturnType<typeof setTimeout>>(undefined);

  // A map confirmation also replaces the draft when the confirmed station stayed the same.
  // biome-ignore lint/correctness/useExhaustiveDependencies: resetDraft is the explicit map confirmation revision.
  useEffect(() => {
    setText(committedText);
    setOpen(false);
  }, [committedText, resetDraft]);

  const results = useMemo(
    () => (open ? searchRoutePlaces(places, text, lang, copy.picker, kinds ? { kinds } : {}) : []),
    [open, places, text, lang, copy, kinds],
  );
  const activeIndex = Math.min(active, Math.max(results.length - 1, 0));

  const choose = (option: RoutePlaceOption) => {
    setOpen(false);
    setText(option.title);
    onChange(option.id);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setOpen(true);
      setActive(results.length === 0 ? 0 : (activeIndex + 1) % results.length);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setOpen(true);
      setActive(results.length === 0 ? 0 : (activeIndex - 1 + results.length) % results.length);
    } else if (event.key === 'Enter') {
      const option = results[activeIndex];
      if (open && option !== undefined) {
        event.preventDefault();
        choose(option);
      }
    } else if (event.key === 'Escape') {
      if (open) {
        event.preventDefault();
        setOpen(false);
        setText(committedText);
      }
    }
  };

  const optionId = (index: number) => `${listId}-${index}`;
  const showList = open && text.trim() !== '';
  const unresolved = value?.startsWith('sk:') === true && selected === null && !places.loading;

  return (
    <div className={styles.picker} data-end={end}>
      <label className={styles.fieldLabel} htmlFor={inputId}>
        <span className={styles.endDot} data-end={end} aria-hidden="true" />
        {label}
      </label>
      <div className={styles.pickerBox}>
        <input
          ref={inputRef}
          id={inputId}
          className={styles.input}
          role="combobox"
          aria-expanded={showList}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-describedby={hintId}
          aria-activedescendant={showList && results.length > 0 ? optionId(activeIndex) : undefined}
          autoComplete="off"
          spellCheck={false}
          value={text}
          placeholder={placeholder}
          data-place-id={allowed && selected !== null ? selected.id : ''}
          onChange={(event) => {
            setText(event.target.value);
            setActive(0);
            setOpen(true);
          }}
          onFocus={(event) => {
            // Back before the list closed: it would close on what is typed now.
            clearTimeout(closing.current);
            event.currentTarget.select();
          }}
          onBlur={() => {
            // Let a pointer choice land first.
            closing.current = setTimeout(() => {
              setOpen(false);
            }, 120);
          }}
          onKeyDown={onKeyDown}
        />
        {value !== undefined ? (
          <button
            type="button"
            className={styles.clear}
            aria-label={formatTemplate(copy.picker.clear, { label })}
            onClick={() => {
              setText('');
              setOpen(false);
              onChange(undefined);
            }}
          >
            ×
          </button>
        ) : null}
        <div
          id={listId}
          role="listbox"
          aria-label={label}
          className={styles.listbox}
          hidden={!showList}
        >
          {showList && results.length === 0 ? (
            <div className={styles.noMatch}>
              {places.loading ? copy.picker.loading : copy.picker.noMatch}
            </div>
          ) : null}
          {showList
            ? results.map((option, index) => {
                const color = option.color === null ? null : safeLineColor(option.color);
                return (
                  <div
                    key={option.id}
                    id={optionId(index)}
                    role="option"
                    aria-selected={index === activeIndex}
                    tabIndex={-1}
                    className={styles.option}
                    data-kind={option.kind}
                    data-place-id={option.id}
                    style={color === null ? undefined : ({ '--sk-op': color } as CSSProperties)}
                    onMouseDown={(event) => {
                      event.preventDefault();
                      choose(option);
                    }}
                    onMouseEnter={() => setActive(index)}
                  >
                    <span className={styles.optionKind}>{copy.picker.kind[option.kind]}</span>
                    <span className={styles.optionTitle}>{option.title}</span>
                    <PlaceMeta option={option} places={places} lang={lang} />
                  </div>
                );
              })
            : null}
        </div>
      </div>
      {mapAction}
      <p id={hintId} className={styles.pickerMeta}>
        {allowed && selected !== null ? (
          <>
            <span className={styles.kindChip} data-kind={selected.kind}>
              {copy.picker.kind[selected.kind]}
            </span>
            <PlaceMeta option={selected} places={places} lang={lang} inline />
          </>
        ) : legacy !== null ? (
          <span className={styles.warnText}>
            {formatTemplate(copy.picker.legacyText, { text: legacy })}
          </span>
        ) : selected !== null && !allowed ? (
          <span className={styles.warnText}>{copy.picker.stationOnly}</span>
        ) : unresolved ? (
          <span className={styles.warnText}>{copy.picker.unresolved}</span>
        ) : (
          copy.picker.hint
        )}
      </p>
    </div>
  );
}

/**
 * A place's secondary line. A station with a verified number shows it as a badge (the
 * operator's line symbol when there is one) instead of repeating the code as text.
 */
function PlaceMeta({
  option,
  places,
  lang,
  inline = false,
}: {
  option: RoutePlaceOption;
  places: RoutePlaces;
  lang: Locale;
  inline?: boolean;
}) {
  const ref = parseRoutePlaceRef(option.id);
  const station =
    ref?.kind === 'station' ? (places.index?.stations.get(ref.stationId) ?? null) : null;
  const numbers =
    station === null
      ? []
      : stationNumbersFor(station, places.index?.linesByStation.get(station.id) ?? []);
  const code = station?.stationCode ?? null;
  const meta =
    code !== null && numbers.some((entry) => entry.code === code) && option.meta.endsWith(code)
      ? option.meta.slice(0, -code.length).replace(/\s*·\s*$/, '')
      : option.meta;
  const marks = (
    <StationNumberMarks numbers={numbers} lang={lang} className={styles.stationMarks} />
  );
  if (inline) {
    return (
      <>
        {meta} {marks}
      </>
    );
  }
  return (
    <span className={styles.optionMeta}>
      {meta} {marks}
    </span>
  );
}
