import { COMMEMORATIVE_WATERMARK, ContractViolationError } from '@senkiro/contracts';
import { inspectRenderedSvgSafety } from './guard.ts';
import type { RenderedSvgArtifact } from './render-ticket.ts';

export interface SealedArtifactRecord {
  readonly kind: 'ticket' | 'poster';
  readonly svg: string;
  readonly width: number;
  readonly height: number;
  readonly watermark: typeof COMMEMORATIVE_WATERMARK;
  readonly allowsBarcode: false;
}

/**
 * Module-private capability seal ensuring public SVG/PNG export functions only accept
 * immutable artifacts produced in-process by `renderTicketSvg` or `renderPosterSvg`.
 * Not exported from `@senkiro/ticket-museum` index.
 */
const SEALED_ARTIFACTS = new WeakMap<RenderedSvgArtifact, SealedArtifactRecord>();

export function sealRenderedArtifact(
  kind: 'ticket' | 'poster',
  data: {
    readonly svg: string;
    readonly width: number;
    readonly height: number;
  },
): RenderedSvgArtifact {
  const safety = inspectRenderedSvgSafety(data.svg);
  if (!safety.ok) {
    throw new ContractViolationError('INVALID_COMMEMORATIVE_TICKET', [
      `refusing to seal unsafe ${kind} SVG: ${safety.forbiddenMatches.join(', ') || 'missing visible SENKIRO記念館'}`,
    ]);
  }
  const record: SealedArtifactRecord = Object.freeze({
    kind,
    svg: data.svg,
    width: data.width,
    height: data.height,
    watermark: COMMEMORATIVE_WATERMARK,
    allowsBarcode: false,
  });
  const artifact: RenderedSvgArtifact = Object.freeze({
    svg: record.svg,
    width: record.width,
    height: record.height,
    watermark: COMMEMORATIVE_WATERMARK,
    allowsBarcode: false,
  });
  SEALED_ARTIFACTS.set(artifact, record);
  return artifact;
}

export function assertSealedArtifact(artifact: unknown): SealedArtifactRecord {
  if (typeof artifact !== 'object' || artifact === null) {
    throw new ContractViolationError('INVALID_COMMEMORATIVE_TICKET', [
      'export requires a verified artifact produced by renderTicketSvg or renderPosterSvg',
    ]);
  }
  const candidate = artifact as RenderedSvgArtifact;
  const record = SEALED_ARTIFACTS.get(candidate);
  if (record === undefined) {
    throw new ContractViolationError('INVALID_COMMEMORATIVE_TICKET', [
      'unverified or cloned artifact rejected: only sealed renderer output may be exported',
    ]);
  }
  if (
    candidate.svg !== record.svg ||
    candidate.width !== record.width ||
    candidate.height !== record.height ||
    candidate.watermark !== COMMEMORATIVE_WATERMARK ||
    candidate.allowsBarcode !== false
  ) {
    throw new ContractViolationError('INVALID_COMMEMORATIVE_TICKET', [
      'tampered artifact fields rejected during export',
    ]);
  }
  const safety = inspectRenderedSvgSafety(record.svg);
  if (!safety.ok) {
    throw new ContractViolationError('INVALID_COMMEMORATIVE_TICKET', [
      `sealed artifact failed SVG safety re-check: ${safety.forbiddenMatches.join(', ') || 'missing visible SENKIRO記念館'}`,
    ]);
  }
  return record;
}
