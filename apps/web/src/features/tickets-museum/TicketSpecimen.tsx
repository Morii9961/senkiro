import { useEffect, useRef } from 'react';
import styles from './museum.module.css';
import { inspectRenderedSvgSafety, type RenderedSvgArtifact } from './ticket-museum-api.ts';

export interface TicketSpecimenProps {
  readonly artifact: RenderedSvgArtifact;
  readonly label: string;
  readonly testId?: string;
  readonly poster?: boolean;
}

/**
 * Safely mounts a validated SVG artifact into the DOM using `DOMParser` after running
 * `inspectRenderedSvgSafety()`, avoiding raw HTML injection and preserving vector clarity.
 */
export function TicketSpecimen({ artifact, label, testId, poster = false }: TicketSpecimenProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);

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
    host.replaceChildren(imported);
  }, [artifact.svg]);

  return (
    <figure className={styles.specimenFigure} aria-label={label} data-testid={testId}>
      <div
        ref={hostRef}
        className={poster ? `${styles.specimenStage} ${styles.posterStage}` : styles.specimenStage}
      />
    </figure>
  );
}
