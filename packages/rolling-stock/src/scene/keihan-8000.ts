import { DRACO_GLTF_CONFIG, DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export async function loadKeihan8000() {
  const decoder = new DRACOLoader().setDecoderPath(DRACO_GLTF_CONFIG).setWorkerLimit(1);
  try {
    const url = new URL('../../assets/models/keihan-8000.glb', import.meta.url);
    const { scene } = await new GLTFLoader().setDRACOLoader(decoder).loadAsync(url.href);
    scene.position.y = 0.08; // Rail head above the stage plinth, in metres.
    return scene;
  } finally {
    decoder.dispose();
  }
}
