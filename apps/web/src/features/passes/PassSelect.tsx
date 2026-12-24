import { isSkId, type Locale, type SkId } from '@senkiro/contracts';
import type { PassSheet } from './pass-engine.ts';
import { familyName, passName } from './pass-format.ts';
import type { PassCopy } from './pass-messages.ts';
import styles from './passes.module.css';

/** All passes by family. An ID from a link that is not in the list shows as no choice. */
export function PassSelect({
  label,
  passes,
  value,
  onChange,
  copy,
  lang,
}: {
  label: string;
  passes: readonly PassSheet[];
  value: SkId<'pass'> | undefined;
  onChange: (id: SkId<'pass'>) => void;
  copy: PassCopy;
  lang: Locale;
}) {
  const families = [...new Set(passes.map(({ familyId }) => familyId))];
  return (
    <label className={styles.field}>
      {label}
      <select
        className={styles.input}
        value={passes.some(({ id }) => id === value) ? value : ''}
        data-pass-select=""
        onChange={({ target }) => {
          if (isSkId(target.value, 'pass')) {
            onChange(target.value);
          }
        }}
      >
        <option value="" disabled>
          {copy.map.choose}
        </option>
        {families.map((familyId) => {
          const variants = passes.filter((pass) => pass.familyId === familyId);
          const [first] = variants;
          return first === undefined ? null : (
            <optgroup key={familyId} label={familyName(first, lang)}>
              {variants.map((pass) => (
                <option key={pass.id} value={pass.id}>
                  {passName(pass, copy, lang)}
                </option>
              ))}
            </optgroup>
          );
        })}
      </select>
    </label>
  );
}
