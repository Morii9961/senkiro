/**
 * Stable JSON text for committed manifests: two-space indent, objects always expanded, arrays kept
 * on one line when they fit into 100 columns. This is what the repository's formatter produces, so
 * a regenerated pack needs no reformatting and diffs stay readable.
 */

const LINE_WIDTH = 100;

export function formatJson(value: unknown): string {
  return `${print(JSON.parse(JSON.stringify(value)) as unknown, 0, 0)}\n`;
}

/** @param used columns already taken on the current line (key, indent) plus a trailing comma. */
function print(value: unknown, depth: number, used: number): string {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value);
  }
  const pad = '  '.repeat(depth + 1);
  const close = '  '.repeat(depth);
  if (Array.isArray(value)) {
    const flat = value.every((v) => v === null || typeof v !== 'object');
    if (flat) {
      const inline = `[${value.map((v) => JSON.stringify(v)).join(', ')}]`;
      if (used + inline.length <= LINE_WIDTH) {
        return inline;
      }
    }
    const items = value.map((v) => pad + print(v, depth + 1, pad.length + 1));
    return `[\n${items.join(',\n')}\n${close}]`;
  }
  const entries = Object.entries(value);
  if (entries.length === 0) {
    return '{}';
  }
  const lines = entries.map(([key, v]) => {
    const head = `${pad}${JSON.stringify(key)}: `;
    return head + print(v, depth + 1, head.length + 1);
  });
  return `{\n${lines.join(',\n')}\n${close}}`;
}
