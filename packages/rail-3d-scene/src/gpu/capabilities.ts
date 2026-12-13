import type { WebGL2Capabilities } from '../types.ts';

export interface WebGL2ContextProbe {
  getExtension(name: string): unknown;
  getParameter(pname: number): unknown;
}

const UNMASKED_VENDOR_WEBGL = 0x9245;
const UNMASKED_RENDERER_WEBGL = 0x9246;
const MAX_TEXTURE_MAX_ANISOTROPY_EXT = 0x84ff;

function isWebGL2Probe(value: unknown): value is WebGL2ContextProbe {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as WebGL2ContextProbe).getExtension === 'function' &&
    typeof (value as WebGL2ContextProbe).getParameter === 'function'
  );
}

export function createUnsupportedCapabilities(): WebGL2Capabilities {
  return {
    webgl2Supported: false,
    maxAnisotropy: 1,
    bptcSupported: false,
    rgtcSupported: false,
    etc2Supported: false,
    astcSupported: false,
    timerQuerySupported: false,
    floatRenderTargetSupported: false,
    textureFallbackMode: 'fallback_rgba8_512',
    maxFallbackTextureSize: 512,
    renderer: null,
    vendor: null,
  };
}

export function detectWebGL2Capabilities(
  contextOrCanvas: WebGL2ContextProbe | HTMLCanvasElement | null | undefined,
): WebGL2Capabilities {
  if (!contextOrCanvas) {
    return createUnsupportedCapabilities();
  }

  let gl: WebGL2ContextProbe | null = null;
  if (isWebGL2Probe(contextOrCanvas)) {
    gl = contextOrCanvas;
  } else if (typeof contextOrCanvas.getContext === 'function') {
    const acquired = contextOrCanvas.getContext('webgl2', {
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
    gl = isWebGL2Probe(acquired) ? acquired : null;
  }

  if (!gl) {
    return createUnsupportedCapabilities();
  }

  const bptcSupported = Boolean(gl.getExtension('EXT_texture_compression_bptc'));
  const rgtcSupported = Boolean(gl.getExtension('EXT_texture_compression_rgtc'));
  const etc2Supported = Boolean(gl.getExtension('WEBGL_compressed_texture_etc'));
  const astcSupported = Boolean(gl.getExtension('WEBGL_compressed_texture_astc'));
  const timerQuerySupported = Boolean(gl.getExtension('EXT_disjoint_timer_query_webgl2'));
  const floatRenderTargetSupported = Boolean(gl.getExtension('EXT_color_buffer_float'));

  const anisoExt =
    gl.getExtension('EXT_texture_filter_anisotropic') ??
    gl.getExtension('MOZ_EXT_texture_filter_anisotropic') ??
    gl.getExtension('WEBKIT_EXT_texture_filter_anisotropic');

  let maxAnisotropy = 1;
  if (anisoExt) {
    const raw = gl.getParameter(MAX_TEXTURE_MAX_ANISOTROPY_EXT);
    if (typeof raw === 'number' && Number.isFinite(raw) && raw >= 1) {
      maxAnisotropy = Math.min(16, Math.floor(raw));
    }
  }

  const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
  let renderer: string | null = null;
  let vendor: string | null = null;
  if (debugInfo) {
    const rawRenderer = gl.getParameter(UNMASKED_RENDERER_WEBGL);
    const rawVendor = gl.getParameter(UNMASKED_VENDOR_WEBGL);
    renderer = typeof rawRenderer === 'string' ? rawRenderer : null;
    vendor = typeof rawVendor === 'string' ? rawVendor : null;
  }

  // Per D3D-4 and visual-lighting-camera-spec §1.1: missing BPTC/RGTC automatically falls back to <=512px RGBA8.
  const hasDesktopCompression = bptcSupported && rgtcSupported;
  const textureFallbackMode = hasDesktopCompression ? 'compressed' : 'fallback_rgba8_512';

  return {
    webgl2Supported: true,
    maxAnisotropy,
    bptcSupported,
    rgtcSupported,
    etc2Supported,
    astcSupported,
    timerQuerySupported,
    floatRenderTargetSupported,
    textureFallbackMode,
    maxFallbackTextureSize: hasDesktopCompression ? 2048 : 512,
    renderer,
    vendor,
  };
}
