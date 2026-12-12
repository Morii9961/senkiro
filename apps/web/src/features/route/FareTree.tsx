/**
 * Collapsible fare explanation tree (spec §2.5 `FareExplanationNode`), shared by Route
 * itineraries and the Tickets fare calculator. Each level expands to the rule article,
 * the official link, the rule version and its start date. A node that is not `OK` shows
 * its status and reason but never an amount (spec §6.3).
 */
import type { FareExplanationNode, Locale, UnpricedFareQuoteStatus } from '@senkiro/contracts';
import { formatTemplate, UnknownValue } from '@senkiro/ui-kit';
import { useId, useState } from 'react';
import { nameOf } from '../atlas/atlas-index.ts';
import styles from './route.module.css';
import type { RouteCopy } from './route-messages.ts';

export function UnpricedFareReason({
  status,
  detail,
  copy,
}: {
  status: UnpricedFareQuoteStatus;
  detail: string;
  copy: RouteCopy;
}) {
  return (
    <span className={styles.fareReason}>
      <span>{copy.fare.unpriced[status]}</span>
      <br />
      <small>{detail}</small>
    </span>
  );
}

export function formatYen(amount: number, lang: Locale, copy: RouteCopy): string {
  return formatTemplate(copy.fare.yen, { yen: new Intl.NumberFormat(lang).format(amount) });
}

/** Only http(s) links are rendered as links. */
function safeUrl(url: string): string | null {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:' ? parsed.href : null;
  } catch {
    return null;
  }
}

function collectIds(nodes: readonly FareExplanationNode[], out: string[] = []): string[] {
  for (const node of nodes) {
    if (node.children.length > 0 || node.rule !== null) {
      out.push(node.id);
    }
    collectIds(node.children, out);
  }
  return out;
}

export interface FareTreeProps {
  nodes: readonly FareExplanationNode[];
  lang: Locale;
  copy: RouteCopy;
  /** Accessible name of the tree. */
  label: string;
}

export function FareTree({ nodes, lang, copy, label }: FareTreeProps) {
  const [open, setOpen] = useState<ReadonlySet<string>>(() => new Set());
  if (nodes.length === 0) {
    return <p className={styles.muted}>{copy.fare.noTree}</p>;
  }
  const all = collectIds(nodes);
  const toggle = (id: string) =>
    setOpen((current) => {
      const next = new Set(current);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  return (
    <div className={styles.fareTree} data-fare-tree="">
      <div className={styles.treeActions}>
        <button
          type="button"
          className={styles.linkButton}
          onClick={() => setOpen(new Set(all))}
          disabled={all.every((id) => open.has(id))}
        >
          {copy.fare.expandAll}
        </button>
      </div>
      <ul className={styles.treeLevel} aria-label={label}>
        {nodes.map((node) => (
          <TreeNode
            key={node.id}
            node={node}
            lang={lang}
            copy={copy}
            open={open}
            onToggle={toggle}
          />
        ))}
      </ul>
    </div>
  );
}

function TreeNode({
  node,
  lang,
  copy,
  open,
  onToggle,
}: {
  node: FareExplanationNode;
  lang: Locale;
  copy: RouteCopy;
  open: ReadonlySet<string>;
  onToggle: (id: string) => void;
}) {
  const bodyId = useId();
  const expandable = node.children.length > 0 || node.rule !== null;
  const expanded = open.has(node.id);
  const ok = node.status === 'OK';
  const title = nameOf(node.label, lang) ?? node.id;
  const url = node.rule === null ? null : safeUrl(node.rule.officialUrl);
  return (
    <li className={styles.treeNode} data-node-status={node.status} data-node-id={node.id}>
      <div className={styles.treeRow}>
        {expandable ? (
          <button
            type="button"
            className={styles.treeToggle}
            aria-expanded={expanded}
            aria-controls={bodyId}
            onClick={() => onToggle(node.id)}
          >
            <span className={styles.chevron} aria-hidden="true" />
            <span className={styles.treeLabel}>{title}</span>
          </button>
        ) : (
          <span className={styles.treeLabel}>{title}</span>
        )}
        <span className={styles.treeValue}>
          {ok && node.amountYen !== null ? (
            <span className={styles.amount} data-amount="">
              {formatYen(node.amountYen, lang, copy)}
            </span>
          ) : ok ? null : (
            <span className={styles.statusChip} data-status={node.status}>
              {copy.fare.status[node.status]}
            </span>
          )}
        </span>
      </div>
      {expandable && expanded ? (
        <div id={bodyId} className={styles.treeBody}>
          {node.rule !== null ? (
            <dl className={styles.ruleFacts} data-rule-id={node.rule.ruleId}>
              <dt>{formatTemplate(copy.fare.article, { ref: node.rule.articleRef })}</dt>
              <dd>
                {url === null ? (
                  node.rule.officialUrl
                ) : (
                  <a href={url} target="_blank" rel="noreferrer noopener">
                    {copy.fare.official}
                  </a>
                )}
              </dd>
              <dt>
                {node.rule.ruleVersion === null
                  ? copy.fare.versionUnknown
                  : formatTemplate(copy.fare.version, { version: node.rule.ruleVersion })}
              </dt>
              <dd>
                {node.rule.validFrom === null ? (
                  <UnknownValue lang={lang} kind="unknown" label={copy.fare.validFromUnknown} />
                ) : (
                  formatTemplate(copy.fare.validFrom, { date: node.rule.validFrom })
                )}
              </dd>
            </dl>
          ) : null}
          {node.children.length > 0 ? (
            <ul className={styles.treeLevel}>
              {node.children.map((child) => (
                <TreeNode
                  key={child.id}
                  node={child}
                  lang={lang}
                  copy={copy}
                  open={open}
                  onToggle={onToggle}
                />
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}
    </li>
  );
}
