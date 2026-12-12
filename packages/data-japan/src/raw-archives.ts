/** Placeholder: replaced once the official archives are hashed. */
export interface JapanRawArchive {
  readonly file: string;
  readonly url: string;
  readonly bytes: number;
  readonly sha256: string;
  readonly prefectureCode?: string;
}
export const JAPAN_RAW_ARCHIVES: readonly JapanRawArchive[] = [];
