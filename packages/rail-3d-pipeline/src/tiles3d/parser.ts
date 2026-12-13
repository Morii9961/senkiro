import { isB3dmBuffer, parseB3dmContainer } from './b3dm.ts';
import { isGlbBuffer, parseGlbTilePayload } from './glb.ts';
import { detectContainerFormatFromUri } from './tileset.ts';
import type { ParsedTileResult, ParseTileOptions } from './types.ts';

/**
 * Dual-track 3D Tiles 1.0 (`.b3dm`) / 1.1 (`.glb`) binary parser (per W0-S1 Q2).
 *
 * Determines the container format directly from the binary magic header (`b3dm` vs `glTF`),
 * cross-checking optional URI extension hints without ever trusting PLATEAU catalog `format_version`.
 */
export async function parseTile3D(
  bytes: Uint8Array,
  options: ParseTileOptions = {},
): Promise<ParsedTileResult> {
  if (isB3dmBuffer(bytes)) {
    const b3dm = parseB3dmContainer(bytes);
    return parseGlbTilePayload(
      b3dm.glbBytes,
      {
        containerFormat: 'b3dm',
        tileVersion: '1.0',
        featureTableRtcCenter: b3dm.rtcCenter,
        batchTableProperties: b3dm.batchTableProperties,
      },
      options,
    );
  }

  if (isGlbBuffer(bytes)) {
    return parseGlbTilePayload(
      bytes,
      {
        containerFormat: 'glb',
        tileVersion: '1.1',
        featureTableRtcCenter: null,
        batchTableProperties: [],
      },
      options,
    );
  }

  const uriHint = options.uri ? detectContainerFormatFromUri(options.uri) : 'unknown';
  throw new Error(
    `Unrecognized 3D Tile binary container (expected "b3dm" or "glTF" magic header; uriHint="${uriHint}", byteLength=${bytes.byteLength}).`,
  );
}
