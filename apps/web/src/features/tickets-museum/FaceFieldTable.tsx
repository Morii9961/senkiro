import type { FaceMessages } from './face-messages.ts';
import styles from './museum.module.css';
import type { FaceFieldRow } from './ticket-museum-api.ts';

export interface FaceFieldTableProps {
  readonly rows: readonly FaceFieldRow[];
  readonly copy: FaceMessages;
}

/** Field → printed value → basis. Missing values are shown as blank, never filled in. */
export function FaceFieldTable({ rows, copy }: FaceFieldTableProps) {
  return (
    <table className={styles.fieldTable} data-face-fields="">
      <caption className={styles.fieldLabel} style={{ textAlign: 'start' }}>
        {copy.fieldsCaption}
      </caption>
      <thead>
        <tr>
          <th scope="col">{copy.columnField}</th>
          <th scope="col">{copy.columnValue}</th>
          <th scope="col">{copy.columnStatus}</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.field} data-face-field={row.field} data-status={row.status}>
            <th scope="row">{copy.fieldNames[row.field]}</th>
            <td>
              {row.value === null ? (
                <span className={styles.emptyValue}>{copy.emptyValue}</span>
              ) : (
                row.value
              )}
            </td>
            <td>
              <span className={styles.statusChip} data-status={row.status}>
                {copy.statusNames[row.status]}
              </span>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
