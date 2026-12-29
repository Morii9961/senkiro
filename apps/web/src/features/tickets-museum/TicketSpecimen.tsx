import { useEffect, useId, useRef } from 'react';
import styles from './museum.module.css';
import { inspectRenderedSvgSafety, type RenderedSvgArtifact } from './ticket-museum-api.ts';

export interface TicketSpecimenProps {
  readonly artifact: RenderedSvgArtifact;
  readonly label: string;
  readonly testId?: string;
  readonly poster?: boolean;
}

/**
 * Ids are global in a page. When one ticket is mounted twice, `url(#…)` finds the first copy,
 * and a pattern inside a hidden copy (the screen's, while printing) draws nothing.
 */
function scopeIds(svg: Element, scope: string): void {
  for (const element of svg.querySelectorAll('[id]')) {
    element.id = `${element.id}-${scope}`;
  }
  for (const element of svg.querySelectorAll('*')) {
    for (const attribute of element.attributes) {
      if (attribute.value.startsWith('url(#')) {
        attribute.value = attribute.value.replace(/^url\(#([^)]+)\)$/, `url(#$1-${scope})`);
      }
    }
  }
}

/**
 * Safely mounts a validated SVG artifact into the DOM using `DOMParser` after running
 * `inspectRenderedSvgSafety()`, avoiding raw HTML injection and preserving vector clarity.
 */
export function TicketSpecimen({ artifact, label, testId, poster = false }: TicketSpecimenProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const scope = useId().replace(/[^A-Za-z0-9]/g, '');

  useEffect(() => {
    const host = hostRef.current;
    if (host === null) {
      return;
    }
    const safety = inspectRenderedSvgSafety(artifact.svg);
    if (!safety.ok) {
      host.replaceChildren();
      return;
    }
    const parser = new DOMParser();
    const doc = parser.parseFromString(artifact.svg, 'image/svg+xml');
    const svgRoot = doc.documentElement;
    if (svgRoot.tagName.toLowerCase() !== 'svg') {
      host.replaceChildren();
      return;
    }
    const imported = document.importNode(svgRoot, true);
    scopeIds(imported, scope);
    host.replaceChildren(imported);
  }, [artifact.svg, scope]);

  return (
    <figure className={styles.specimenFigure} aria-label={label} data-testid={testId}>
      <div
        ref={hostRef}
        className={poster ? `${styles.specimenStage} ${styles.posterStage}` : styles.specimenStage}
      />
    </figure>
  );
}
