/** Splits a generated table (one tab-separated record per line) into its fields. */
export function parseTable(table: string): string[][] {
  // No trim(): a record may start or end with an empty field.
  return table
    .split('\n')
    .filter((line) => line !== '')
    .map((line) => line.split('\t'));
}

/** A comma-separated field; an empty field is an empty list. */
export function list(field: string | undefined): string[] {
  return field === undefined || field === '' ? [] : field.split(',');
}
