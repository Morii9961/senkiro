import type { Locale } from '@senkiro/contracts';
import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import styles from './museum.module.css';
import { SAMPLE_MESSAGES } from './sample-messages.ts';
import { TicketSpecimen } from './TicketSpecimen.tsx';
import {
  createSvgBlob,
  describePrintedFace,
  PRINTED_SAMPLE_IDS,
  PRINTED_SAMPLES,
  type PrintedSampleId,
  type RenderedSvgArtifact,
  rasterizeSvgToPng,
  renderPrintedTicketSvg,
} from './ticket-museum-api.ts';

export interface FaceSamplesProps {
  readonly lang: Locale;
  /** Hands a finished file to the museum, which saves it or passes it on. */
  readonly onFile: (
    blob: Blob,
    filename: string,
    width: number,
    height: number,
    kind: 'PNG' | 'SVG',
  ) => void;
  readonly onError: (error: unknown) => void;
}

type Drawn =
  | { readonly id: PrintedSampleId; readonly artifact: RenderedSvgArtifact }
  | { readonly id: PrintedSampleId; readonly error: string };

/** P4-S12-B · The four real-format specimens: on screen, as a file and on paper. */
export function FaceSamples({ lang, onFile, onError }: FaceSamplesProps) {
  const copy = SAMPLE_MESSAGES[lang];
  const [id, setId] = useState<PrintedSampleId>('jr-long-distance');
  const [drawn, setDrawn] = useState<Drawn | null>(null);
  const [printing, setPrinting] = useState(false);
  const face = PRINTED_SAMPLES[id];
  const rows = useMemo(() => describePrintedFace(face), [face]);

  useEffect(() => {
    let current = true;
    renderPrintedTicketSvg(PRINTED_SAMPLES[id]).then(
      (artifact) => current && setDrawn({ id, artifact }),
      (error: unknown) => current && setDrawn({ id, error: String(error) }),
    );
    return () => {
      current = false;
    };
  }, [id]);

  // The sheet is in the page only while printing, so an ordinary page print is unchanged.
  useEffect(() => {
    if (!printing) {
      return;
    }
    const done = () => setPrinting(false);
    window.addEventListener('afterprint', done);
    window.print();
    return () => window.removeEventListener('afterprint', done);
  }, [printing]);

  const shown = drawn?.id === id ? drawn : null;
  const artifact = shown !== null && 'artifact' in shown ? shown.artifact : null;
  const filename = `senkiro-sample-${id}`;

  const savePng = async () => {
    if (artifact === null) {
      return;
    }
    try {
      const png = await rasterizeSvgToPng(artifact, { scale: 2 });
      onFile(png.blob, `${filename}.png`, png.width, png.height, 'PNG');
    } catch (error: unknown) {
      onError(error);
    }
  };
  const saveSvg = () => {
    if (artifact !== null) {
      const blob = createSvgBlob(artifact);
      onFile(blob, `${filename}.svg`, artifact.width, artifact.height, 'SVG');
    }
  };

  return (
    <div className={styles.partList} data-face-samples="">
      <h3 className={styles.sectionHeading}>{copy.heading}</h3>
      <p className={styles.emptyBody}>{copy.notice}</p>
      <fieldset className={styles.sampleChoice} aria-label={copy.choose}>
        {PRINTED_SAMPLE_IDS.map((sample) => (
          <button
            key={sample}
            type="button"
            className={styles.button}
            aria-pressed={sample === id}
            data-sample={sample}
            onClick={() => setId(sample)}
          >
            {copy.names[sample]}
          </button>
        ))}
      </fieldset>
      <div className={styles.detailLayout}>
        <div className={styles.partBlock}>
          {artifact !== null ? (
            <TicketSpecimen
              artifact={artifact}
              label={copy.names[id]}
              testId={`face-sample-${id}`}
            />
          ) : shown !== null && 'error' in shown ? (
            <p className={styles.errorMessage} role="alert">
              {copy.failed}
              {shown.error}
            </p>
          ) : (
            <p className={styles.sampleLoading} role="status">
              {copy.loading}
            </p>
          )}
          <div className={styles.actionsRow}>
            <button
              type="button"
              className={styles.primaryButton}
              disabled={artifact === null}
              onClick={savePng}
            >
              {copy.exportPng}
            </button>
            <button
              type="button"
              className={styles.button}
              disabled={artifact === null}
              onClick={saveSvg}
            >
              {copy.exportSvg}
            </button>
            <button
              type="button"
              className={styles.button}
              disabled={artifact === null || printing}
              onClick={() => setPrinting(true)}
            >
              {copy.print}
            </button>
          </div>
        </div>
        <table className={styles.fieldTable} data-sample-fields="">
          <caption className={styles.fieldLabel} style={{ textAlign: 'start' }}>
            {copy.fieldsCaption}
          </caption>
          <thead>
            <tr>
              <th scope="col">{copy.columnField}</th>
              <th scope="col">{copy.columnValue}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.field} data-sample-field={row.field}>
                <th scope="row">{copy.fields[row.field]}</th>
                <td>
                  {row.value === null ? (
                    <span className={styles.emptyValue}>{copy.notRecorded}</span>
                  ) : (
                    (copy.values[row.value] ?? row.value)
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {printing && artifact !== null
        ? createPortal(
            <div className={styles.printSheet} data-print-sheet="">
              <TicketSpecimen artifact={artifact} label={copy.names[id]} />
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}
