export type WorldRuntimeErrorCode =
  | 'WEBGL2_UNAVAILABLE'
  | 'CONTEXT_LOST'
  | 'ASSET_MISSING'
  | 'ALIGNMENT_INVALID'
  | 'PACK_MISMATCH'
  | 'GLB_CONTRACT'
  | 'DISPOSED';

/** Every failure names what is missing. Nothing in this package draws a stand-in instead. */
export class WorldRuntimeError extends Error {
  override readonly name = 'WorldRuntimeError';
  readonly code: WorldRuntimeErrorCode;
  readonly detail: string | null;

  constructor(code: WorldRuntimeErrorCode, message: string, detail: string | null = null) {
    super(message);
    this.code = code;
    this.detail = detail;
  }
}
