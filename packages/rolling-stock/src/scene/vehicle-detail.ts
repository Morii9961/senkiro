import type { SkId } from '@senkiro/contracts';
import { DRACO_GLTF_CONFIG, DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const models = new Map<string, URL>([
  ['sk:vehicle:jp:jr-west-223', new URL('../../assets/models/jr-west-223.glb', import.meta.url)],
  ['sk:vehicle:jp:jr-west-225', new URL('../../assets/models/jr-west-225.glb', import.meta.url)],
  ['sk:vehicle:jp:jr-west-281', new URL('../../assets/models/jr-west-281.glb', import.meta.url)],
  ['sk:vehicle:jp:keihan-8000', new URL('../../assets/models/keihan-8000.glb', import.meta.url)],
  [
    'sk:vehicle:jp:kintetsu-80000',
    new URL('../../assets/models/kintetsu-80000.glb', import.meta.url),
  ],
  [
    'sk:vehicle:jp:shinkansen-n700s',
    new URL('../../assets/models/shinkansen-n700s.glb', import.meta.url),
  ],
]);

export async function loadVehicleDetail(seriesId: SkId<'vehicle'>) {
  const url = models.get(seriesId);
  if (!url) {
    return null;
  }
  const decoder = new DRACOLoader().setDecoderPath(DRACO_GLTF_CONFIG).setWorkerLimit(1);
  try {
    const { scene } = await new GLTFLoader().setDRACOLoader(decoder).loadAsync(url.href);
    scene.position.y = 0.08; // Rail head above the stage plinth, in metres.
    return scene;
  } finally {
    decoder.dispose();
  }
}
