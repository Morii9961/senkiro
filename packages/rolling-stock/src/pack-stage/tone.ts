import { CustomToneMapping, ShaderChunk, type ToneMapping } from 'three';

/**
 * The car models were judged in Blender under "AgX - Medium High Contrast". Shown through another
 * curve the same paint looks lighter and more vivid, so the stage uses that one. three.js has AgX
 * itself; the look is a contrast of 1.2 around middle grey (log2 0.18 = -2.47393) in front of it.
 */
const PLAIN = 'vec3 CustomToneMapping( vec3 color ) { return color; }';
const AGX = /vec3 AgXToneMapping\( vec3 color \) \{[\s\S]*?\n\}/;
const LOG = 'color = log2( color );';

export function reviewToneMapping(): ToneMapping {
  const chunk = ShaderChunk.tonemapping_pars_fragment;
  const agx = AGX.exec(chunk)?.[0];
  if (chunk.includes(PLAIN) && agx?.includes(LOG)) {
    ShaderChunk.tonemapping_pars_fragment = chunk.replace(
      PLAIN,
      agx
        .replace('AgXToneMapping', 'CustomToneMapping')
        .replace(LOG, `${LOG}\n\tcolor = ( color + 2.47393 ) * 1.2 - 2.47393;`),
    );
  }
  return CustomToneMapping;
}
