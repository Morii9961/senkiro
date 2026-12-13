/**
 * Shared WebGL2 GLSL snippets and static shader legality validator (`W2-S2` M2 & M3).
 *
 * Enforces linear PBR shader hygiene (`W0-S3` §1.1):
 * - Zero manual `pow(..., 2.2)` gamma decoding in fragment shaders.
 * - Zero manual sRGB display conversion inside material hooks.
 * - Balanced braces & parentheses, valid uniform/varying references, zero NaN tokens.
 */

export const GLSL_HEIGHT_ENCODED_LAMP_UNIFORMS = /* glsl */ `
uniform sampler2D uLampMap;
uniform float uHasLampMap;
uniform float uLampGroundGain;
uniform vec4 uLampBoundsXZ;
uniform vec2 uLampHeightRange;
`;

/**
 * Samples the height-encoded overhead streetlamp map (`RGB` = linear radiance, `A` = normalized TP height).
 * Applies `mask = 1.0 - smoothstep(1.5, 3.5, abs(worldPos.y - lampY))` to prevent cross-level bleed
 * between underpasses (e.g. Ome-Kaido 31.5 m) and elevated railway bridges (e.g. O-Guard 37.7 m).
 */
export const GLSL_HEIGHT_ENCODED_LAMP_FUNCTION = /* glsl */ `
vec3 sampleHeightEncodedLampRadiance(vec3 worldPos, float receiverWeight) {
  if (uHasLampMap < 0.5 || uLampGroundGain <= 0.001) {
    return vec3(0.0);
  }
  vec2 lampUv = (worldPos.xz - uLampBoundsXZ.xy) * uLampBoundsXZ.w + vec2(0.5);
  if (lampUv.x < 0.0 || lampUv.x > 1.0 || lampUv.y < 0.0 || lampUv.y > 1.0) {
    return vec3(0.0);
  }
  vec4 lampSample = texture2D(uLampMap, lampUv);
  float lampElevationM = uLampHeightRange.x + lampSample.a * uLampHeightRange.y;
  float deltaY = abs(worldPos.y - lampElevationM);
  float heightMask = 1.0 - smoothstep(1.5, 3.5, deltaY);
  // Soft border fade near the edge of the 256 m lamp projection window
  vec2 edgeDist = min(lampUv, vec2(1.0) - lampUv);
  float edgeMask = smoothstep(0.0, 0.06, min(edgeDist.x, edgeDist.y));
  return lampSample.rgb * (heightMask * edgeMask * uLampGroundGain * receiverWeight);
}
`;

export interface GlslValidationReport {
  readonly shaderName: string;
  readonly valid: boolean;
  readonly errors: readonly string[];
}

/**
 * Validates custom GLSL vertex/fragment chunks statically in headless Node tests.
 */
export function validateGlslChunkSource(
  shaderName: string,
  vertexChunk: string,
  fragmentChunk: string,
  requiredSymbols: readonly string[] = [],
): GlslValidationReport {
  const errors: string[] = [];

  const checkBalanced = (label: string, src: string) => {
    let braceDepth = 0;
    let parenDepth = 0;
    for (let i = 0; i < src.length; i++) {
      const ch = src[i];
      if (ch === '{') {
        braceDepth++;
      } else if (ch === '}') {
        braceDepth--;
        if (braceDepth < 0) {
          errors.push(`${label}: unexpected closing brace`);
          break;
        }
      } else if (ch === '(') {
        parenDepth++;
      } else if (ch === ')') {
        parenDepth--;
        if (parenDepth < 0) {
          errors.push(`${label}: unexpected closing parenthesis`);
          break;
        }
      }
    }
    if (braceDepth !== 0) {
      errors.push(`${label}: unbalanced braces (${braceDepth})`);
    }
    if (parenDepth !== 0) {
      errors.push(`${label}: unbalanced parentheses (${parenDepth})`);
    }
    if (/\bNaN\b|\bInfinity\b/.test(src)) {
      errors.push(`${label}: contains NaN or Infinity token`);
    }
  };

  checkBalanced('vertex', vertexChunk);
  checkBalanced('fragment', fragmentChunk);

  // Enforce linear PBR iron laws (`W0-S3` §1.1)
  if (/pow\s*\([^;]*,\s*(?:vec3\s*\(\s*)?(?:2\.2|0\.4545)/.test(fragmentChunk)) {
    errors.push('fragment: prohibited manual gamma pow(2.2 / 0.4545) conversion');
  }
  if (/sRGBTransferOETF|linearToOutputTexel|gl_FragColor\s*=\s*vec4/.test(fragmentChunk)) {
    errors.push('fragment: prohibited early display sRGB encoding in material chunk');
  }

  const combined = `${vertexChunk}\n${fragmentChunk}`;
  for (const sym of requiredSymbols) {
    if (!combined.includes(sym)) {
      errors.push(`missing required symbol: ${sym}`);
    }
  }

  return {
    shaderName,
    valid: errors.length === 0,
    errors,
  };
}
