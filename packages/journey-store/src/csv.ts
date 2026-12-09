import {
  JOURNEY_BACKUP_COLUMNS,
  type JourneyBackup,
  JourneyBackupError,
  parseJourneyJson,
  SCHEMA_VERSION,
} from '@senkiro/local-db';

type Table = Exclude<keyof JourneyBackup, 'schemaVersion'>;
const tables = Object.keys(JOURNEY_BACKUP_COLUMNS) as Table[];
const magic = 'senkiro-journey';
const V2_ONLY_TICKET_COLUMNS = new Set<string>(['fareProductKind', 'face', 'partSet']);
const V1_TICKET_COLUMNS = JOURNEY_BACKUP_COLUMNS.tickets.filter(
  (column) => !V2_ONLY_TICKET_COLUMNS.has(column),
);

function escapeCell(value: string): string {
  return /[",\r\n]/.test(value) ? `"${value.replaceAll('"', '""')}"` : value;
}

export function encodeJourneyCsv(snapshot: JourneyBackup): string {
  const rows: string[][] = [[magic, String(SCHEMA_VERSION)]];
  for (const table of tables) {
    const columns = JOURNEY_BACKUP_COLUMNS[table];
    rows.push(['table', table, ...columns]);
    for (const row of snapshot[table]) {
      rows.push([
        'row',
        table,
        ...columns.map((column) => JSON.stringify(row[column as keyof typeof row])),
      ]);
    }
  }
  return `${rows.map((row) => row.map(escapeCell).join(',')).join('\r\n')}\r\n`;
}

function* csvRows(source: string): Generator<string[]> {
  const field = /"((?:[^"]|"")*)"|([^",\r\n]*)/y;
  let cursor = source.charCodeAt(0) === 0xfeff ? 1 : 0;
  let row: string[] = [];
  while (cursor < source.length) {
    field.lastIndex = cursor;
    const match = field.exec(source);
    if (!match) {
      throw new Error('Invalid CSV cell.');
    }
    row.push(match[1] === undefined ? (match[2] ?? '') : match[1].replaceAll('""', '"'));
    cursor = field.lastIndex;
    if (source[cursor] === ',') {
      cursor += 1;
      if (cursor === source.length) {
        row.push('');
      }
      continue;
    }
    if (source.startsWith('\r\n', cursor)) {
      cursor += 2;
    } else if (source[cursor] === '\n') {
      cursor += 1;
    } else if (cursor !== source.length) {
      throw new Error('Invalid CSV cell or line ending.');
    }
    yield row;
    row = [];
  }
  if (row.length > 0) {
    yield row;
  }
}

export function decodeJourneyCsvWithVersion(source: string): {
  snapshot: JourneyBackup;
  sourceVersion: 1 | 2;
} {
  try {
    const rows = csvRows(source);
    const preamble = rows.next().value;
    if (preamble?.length !== 2 || preamble[0] !== magic || !/^\d+$/.test(preamble[1] ?? '')) {
      throw new Error('Invalid journey CSV backup header.');
    }
    const rawVersion = Number(preamble[1]);
    if (rawVersion !== 1 && rawVersion !== SCHEMA_VERSION) {
      throw new JourneyBackupError(
        'UNSUPPORTED_VERSION',
        'Unsupported journey CSV backup version.',
      );
    }
    const sourceVersion = rawVersion as 1 | 2;
    const output: Record<string, unknown> = { schemaVersion: sourceVersion };
    let active: Table | undefined;
    let entries: unknown[] = [];
    const expectedColumns = (table: Table): readonly string[] =>
      table === 'tickets' && sourceVersion === 1
        ? V1_TICKET_COLUMNS
        : JOURNEY_BACKUP_COLUMNS[table];
    for (const [kind, table, ...cells] of rows) {
      if (kind === 'table' && table && Object.hasOwn(JOURNEY_BACKUP_COLUMNS, table)) {
        active = table as Table;
        const columns = expectedColumns(active);
        if (
          Object.hasOwn(output, active) ||
          columns.length !== cells.length ||
          columns.some((column, index) => column !== cells[index])
        ) {
          throw new Error('Invalid or duplicate journey CSV table header.');
        }
        entries = [];
        output[active] = entries;
      } else if (kind === 'row' && active && table === active) {
        const columns = expectedColumns(active);
        if (columns.length !== cells.length) {
          throw new Error('Invalid journey CSV row width.');
        }
        entries.push(
          Object.fromEntries(
            columns.map((column, index) => [column, JSON.parse(cells[index] ?? '')]),
          ),
        );
      } else {
        throw new Error('Unknown journey CSV record type or table.');
      }
    }
    return {
      snapshot: parseJourneyJson(JSON.stringify(output)),
      sourceVersion,
    };
  } catch (error) {
    if (error instanceof JourneyBackupError) {
      throw error;
    }
    throw new JourneyBackupError(
      'INVALID_BACKUP',
      error instanceof Error ? error.message : 'Invalid journey CSV backup.',
    );
  }
}

export function decodeJourneyCsv(source: string): JourneyBackup {
  return decodeJourneyCsvWithVersion(source).snapshot;
}
