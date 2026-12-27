import type { AppTheme } from '@senkiro/contracts';
import {
  BackSide,
  BoxGeometry,
  Color,
  DirectionalLight,
  Group,
  HalfFloatType,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  NeutralToneMapping,
  PCFShadowMap,
  type PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  Scene,
  type ShaderMaterial,
  ShadowMaterial,
  Vector2,
  type WebGLRenderer,
  WebGLRenderTarget,
} from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import type { CarShape } from './camera.ts';
import type { PackStageView } from './types.ts';

/** `full` adds the mirror image on the floor, which draws the car a second time. */
export type StudioQuality = 'full' | 'light';

const FLOOR_Y = -0.015;

const LOOK = {
  light: {
    floor: '#dedbd0',
    contact: '#6f6c64',
    rail: '#8e9196',
    groove: '#4b4c4d',
    shadow: 0.26,
    mirror: 0.55,
    key: 2.6,
    rim: 1.2,
    environment: 0.95,
  },
  dark: {
    floor: '#1a1d23',
    contact: '#050608',
    rail: '#747a84',
    groove: '#08090b',
    shadow: 0.5,
    mirror: 0.8,
    key: 1.7,
    rim: 3.4,
    environment: 0.8,
  },
} as const;

const FLOOR_SHADER = {
  name: 'PackStageFloor',
  uniforms: {
    color: { value: null },
    tDiffuse: { value: null },
    textureMatrix: { value: null },
    contactColor: { value: new Color() },
    halfCar: { value: new Vector2() },
    mirror: { value: 0 },
  },
  vertexShader: /* glsl */ `
    uniform mat4 textureMatrix;
    varying vec4 vMirror;
    varying vec3 vWorld;
    void main() {
      vMirror = textureMatrix * vec4(position, 1.0);
      vec4 world = modelMatrix * vec4(position, 1.0);
      vWorld = world.xyz;
      gl_Position = projectionMatrix * viewMatrix * world;
    }`,
  fragmentShader: /* glsl */ `
    uniform vec3 color;
    uniform vec3 contactColor;
    uniform vec2 halfCar;
    uniform float mirror;
    uniform sampler2D tDiffuse;
    varying vec4 vMirror;
    varying vec3 vWorld;
    #include <common>
    void main() {
      vec2 d = abs(vWorld.xz) - halfCar;
      float away = length(max(d, 0.0));
      float under = min(max(d.x, d.y), 0.0);
      vec3 base = mix(color, contactColor,
        0.85 * exp(-away * 2.6) * smoothstep(0.35, -0.9, under + away * 0.4));

      vec2 uv = vMirror.xy / vMirror.w;
      vec4 seen = vec4(0.0);
      float weight = 0.0;
      for (int i = -2; i <= 2; i++) {
        for (int j = -2; j <= 2; j++) {
          float w = exp(-0.35 * float(i * i + j * j));
          seen += w * texture2D(tDiffuse, uv + vec2(float(i), float(j) * 1.6) * 0.0016);
          weight += w;
        }
      }
      seen /= weight;
      #ifdef TONE_MAPPING
        seen.rgb = toneMapping(seen.rgb);
      #endif
      float grazing = 1.0 - abs(normalize(cameraPosition - vWorld).y);
      float strength = mirror * (0.12 + 0.6 * pow(grazing, 4.0));
      vec3 result = base * (1.0 - seen.a * strength) + seen.rgb * strength;

      float edge = length(vWorld.xz / vec2(halfCar.x + 16.0, 15.0));
      gl_FragColor = vec4(result, 1.0 - smoothstep(0.35, 1.0, edge));
      #include <colorspace_fragment>
    }`,
};

interface Panel {
  readonly size: readonly [number, number, number];
  readonly at: readonly [number, number, number];
  readonly light: number;
  readonly tint?: string;
}

/** A closed room of glowing panels, used only as the light and the reflections on the car. */
function room(
  size: readonly [number, number, number],
  wall: number,
  panels: readonly Panel[],
): Scene {
  const scene = new Scene();
  const box = new BoxGeometry(1, 1, 1);
  const add = (panel: Panel, side?: typeof BackSide) => {
    const material = new MeshBasicMaterial({
      color: new Color(panel.tint ?? '#ffffff').multiplyScalar(panel.light),
      ...(side === undefined ? {} : { side }),
    });
    const mesh = new Mesh(box, material);
    mesh.scale.set(...panel.size);
    mesh.position.set(...panel.at);
    scene.add(mesh);
  };
  add({ size, at: [0, 0, 0], light: wall }, BackSide);
  for (const panel of panels) {
    add(panel);
  }
  return scene;
}

function studioRoom(theme: AppTheme): Scene {
  const dark = theme === 'dark';
  return room([40, 24, 40], dark ? 0.06 : 0.42, [
    // Floor: what the sills and the underside see.
    { size: [38, 0.2, 38], at: [0, -11, 0], light: dark ? 0.05 : 0.3, tint: '#f2ecdf' },
    // Long softbox above, the bright band along the shoulder of the body.
    { size: [34, 0.2, 7], at: [0, 11, 3], light: dark ? 3.4 : 4.2 },
    // Standing light banks on both sides and in front of the cab.
    { size: [30, 3.4, 0.2], at: [2, 5, 19], light: dark ? 1.9 : 3, tint: '#fffcf6' },
    { size: [30, 3, 0.2], at: [2, -0.6, 19], light: dark ? 0.3 : 0.75, tint: '#fffaf2' },
    { size: [24, 2.4, 0.2], at: [-4, 6, -19], light: dark ? 3.6 : 1.5, tint: '#eef3ff' },
    { size: [0.2, 7, 9], at: [19, 3, 7], light: dark ? 1.7 : 2.4 },
    { size: [0.2, 4, 12], at: [-19, 5, -4], light: dark ? 1.6 : 1.1, tint: '#eef3ff' },
    // What bare steel shows when one looks along the side: a tall pale wall behind each end.
    { size: [0.2, 9, 15], at: [-18.6, -2, 11.5], light: dark ? 0.55 : 1.5, tint: '#fbf9f4' },
    { size: [0.2, 9, 15], at: [18.6, -2, 11.5], light: dark ? 0.55 : 1.5, tint: '#fbf9f4' },
  ]);
}

/** Rows of ceiling lamps, windows at both sides, a floor that gives little back. */
function saloonRoom(): Scene {
  return room([20, 2.4, 2.8], 0.5, [
    { size: [19.8, 0.02, 2.7], at: [0, 1.17, 0], light: 0.9 },
    { size: [19.8, 0.04, 0.3], at: [0, 1.13, 0.62], light: 9, tint: '#fffdf8' },
    { size: [19.8, 0.04, 0.3], at: [0, 1.13, -0.62], light: 9, tint: '#fffdf8' },
    { size: [17, 0.8, 0.02], at: [0, 0.25, 1.38], light: 1.1, tint: '#f4f7ff' },
    { size: [17, 0.8, 0.02], at: [0, 0.25, -1.38], light: 1.1, tint: '#f4f7ff' },
    { size: [19.8, 0.02, 2.7], at: [0, -1.17, 0], light: 0.8, tint: '#efece6' },
  ]);
}

/** Daylight comes in through the windscreen and the side windows, the ceiling is dim. */
function cabRoom(): Scene {
  return room([3, 2.4, 2.8], 0.55, [
    { size: [0.02, 1.1, 2.4], at: [1.48, 0.45, 0], light: 3.2, tint: '#f6f8ff' },
    { size: [1.2, 0.8, 0.02], at: [0.4, 0.3, 1.38], light: 2.2, tint: '#f6f8ff' },
    { size: [1.2, 0.8, 0.02], at: [0.4, 0.3, -1.38], light: 2.2, tint: '#f6f8ff' },
    { size: [0.7, 0.03, 0.4], at: [-0.4, 1.17, 0], light: 3 },
    { size: [2.9, 0.02, 2.7], at: [0, -1.17, 0], light: 0.35 },
  ]);
}

function emptyRoom(scene: Scene): void {
  scene.traverse((node) => {
    if (node instanceof Mesh) {
      node.geometry.dispose();
      (node.material as MeshBasicMaterial).dispose();
    }
  });
}

export interface Studio {
  setCar(car: CarShape): void;
  setTheme(theme: AppTheme): void;
  setView(view: PackStageView): void;
  /** Call when what stands on the stage has changed. */
  refreshShadow(): void;
  resize(width: number, height: number): void;
  render(camera: PerspectiveCamera): void;
  dispose(): void;
}

/** Light, floor and rails around one car. The backdrop itself is the page behind the canvas. */
export class PhotoStudio implements Studio {
  private readonly key = new DirectionalLight('#fffaf4', 1);
  private readonly rim = new DirectionalLight('#dfe9ff', 1);
  private readonly floorGeometry = new PlaneGeometry(1, 1);
  private readonly floor: Reflector;
  private readonly shadowCatcher: Mesh<PlaneGeometry, ShadowMaterial>;
  private readonly track = new Group();
  private readonly bar = new BoxGeometry(1, 1, 1);
  private readonly railMaterial = new MeshStandardMaterial({ metalness: 0.85, roughness: 0.35 });
  private readonly grooveMaterial = new MeshStandardMaterial({ metalness: 0, roughness: 1 });
  private readonly pmrem: PMREMGenerator;
  private readonly rooms = new Map<string, WebGLRenderTarget>();
  private inside: { readonly composer: EffectComposer; readonly shade: GTAOPass } | null = null;
  private size = { width: 1, height: 1 };
  private theme: AppTheme = 'light';
  private view: PackStageView = 'exterior';

  constructor(
    private readonly renderer: WebGLRenderer,
    private readonly scene: Scene,
    private readonly quality: StudioQuality,
  ) {
    renderer.toneMapping = NeutralToneMapping;
    renderer.setClearColor(0x000000, 0);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = PCFShadowMap;
    renderer.shadowMap.autoUpdate = false;
    this.pmrem = new PMREMGenerator(renderer);

    this.key.position.set(9, 17, 13);
    this.key.castShadow = true;
    const size = quality === 'full' ? 4096 : 2048;
    this.key.shadow.mapSize.set(size, size);
    this.key.shadow.bias = -0.0004;
    this.key.shadow.normalBias = 0.02;
    this.key.shadow.radius = 5;
    this.rim.position.set(-9, 9, -14);

    this.floor = new Reflector(this.floorGeometry, {
      shader: FLOOR_SHADER,
      textureWidth: 16,
      textureHeight: 16,
      multisample: quality === 'full' ? 4 : 0,
    });
    this.floorMaterial.transparent = true;
    this.floorMaterial.depthWrite = false;
    this.floor.renderOrder = -2;
    this.shadowCatcher = new Mesh(this.floorGeometry, new ShadowMaterial());
    this.shadowCatcher.material.depthWrite = false;
    this.shadowCatcher.renderOrder = -1;
    this.shadowCatcher.receiveShadow = true;
    for (const [mesh, y] of [
      [this.floor, FLOOR_Y],
      [this.shadowCatcher, FLOOR_Y + 0.004],
    ] as const) {
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.y = y;
      mesh.scale.set(64, 40, 1);
    }
    if (quality === 'light') {
      // The mirror image is what makes the floor expensive.
      this.floor.onBeforeRender = () => undefined;
    }
    scene.add(
      this.key,
      this.key.target,
      this.rim,
      this.rim.target,
      this.floor,
      this.shadowCatcher,
      this.track,
    );
    this.apply();
  }

  private get floorMaterial(): ShaderMaterial {
    return this.floor.material as ShaderMaterial;
  }

  setCar(car: CarShape): void {
    const halfLength = car.lengthM / 2;
    const uniforms = this.floorMaterial.uniforms;
    uniforms.halfCar?.value.set(halfLength - 0.4, car.widthM / 2 - 0.25);
    const shadow = this.key.shadow.camera;
    shadow.left = -halfLength - 3;
    shadow.right = halfLength + 3;
    shadow.top = 8;
    shadow.bottom = -8;
    shadow.near = 1;
    shadow.far = 50;
    shadow.updateProjectionMatrix();
    this.track.clear();
    const length = car.lengthM + 14;
    for (const side of [-1, 1]) {
      const rail = new Mesh(this.bar, this.railMaterial);
      rail.scale.set(length, 0.1, 0.065);
      rail.position.set(0, -0.05, side * (car.gaugeM / 2 + 0.0325));
      const groove = new Mesh(this.bar, this.grooveMaterial);
      groove.scale.set(length, 0.1, 0.045);
      groove.position.set(0, -0.0605, side * (car.gaugeM / 2 - 0.0225));
      rail.receiveShadow = true;
      this.track.add(rail, groove);
    }
    this.refreshShadow();
  }

  setTheme(theme: AppTheme): void {
    this.theme = theme;
    this.apply();
  }

  setView(view: PackStageView): void {
    this.view = view;
    this.apply();
  }

  refreshShadow(): void {
    this.renderer.shadowMap.needsUpdate = true;
  }

  resize(width: number, height: number): void {
    this.size = { width, height };
    if (this.quality === 'full') {
      this.inside?.composer.setSize(width, height);
      const ratio = this.renderer.getPixelRatio() * 0.6;
      this.floor
        .getRenderTarget()
        .setSize(Math.max(1, Math.round(width * ratio)), Math.max(1, Math.round(height * ratio)));
    }
  }

  render(camera: PerspectiveCamera): void {
    if (this.view === 'exterior' || this.quality === 'light') {
      this.renderer.render(this.scene, camera);
      return;
    }
    this.inside ??= this.corners(camera);
    this.inside.shade.updateGtaoMaterial({ radius: this.view === 'cab' ? 0.18 : 0.3 });
    this.inside.composer.render();
  }

  dispose(): void {
    for (const target of this.rooms.values()) {
      target.dispose();
    }
    this.rooms.clear();
    if (this.inside) {
      this.inside.shade.dispose();
      this.inside.composer.dispose();
      this.inside = null;
    }
    this.pmrem.dispose();
    this.floor.dispose();
    this.floorGeometry.dispose();
    this.shadowCatcher.material.dispose();
    this.bar.dispose();
    this.railMaterial.dispose();
    this.grooveMaterial.dispose();
    this.key.shadow.dispose();
    this.scene.environment = null;
    this.scene.clear();
  }

  /** Darkens corners and the space under seats, which a lamp-lit room lives on. */
  private corners(camera: PerspectiveCamera): NonNullable<PhotoStudio['inside']> {
    const { width, height } = this.size;
    const picture = new WebGLRenderTarget(width, height, { type: HalfFloatType, samples: 4 });
    const composer = new EffectComposer(this.renderer, picture);
    composer.setPixelRatio(this.renderer.getPixelRatio());
    composer.setSize(width, height);
    const shade = new GTAOPass(this.scene, camera, width, height);
    // Thin poles must not throw a halo on the wall far behind them.
    shade.updateGtaoMaterial({ distanceExponent: 1.4, thickness: 0.12, scale: 1, samples: 24 });
    shade.updatePdMaterial({
      lumaPhi: 10,
      depthPhi: 2,
      normalPhi: 3,
      radius: 8,
      rings: 2,
      samples: 24,
    });
    shade.blendIntensity = 0.75;
    composer.addPass(new RenderPass(this.scene, camera));
    composer.addPass(shade);
    composer.addPass(new OutputPass());
    return { composer, shade };
  }

  private environment(name: 'light' | 'dark' | 'saloon' | 'cab'): WebGLRenderTarget {
    const known = this.rooms.get(name);
    if (known) {
      return known;
    }
    const lit = name === 'saloon' ? saloonRoom() : name === 'cab' ? cabRoom() : studioRoom(name);
    const target = this.pmrem.fromScene(lit, name === 'light' || name === 'dark' ? 0.015 : 0.03);
    emptyRoom(lit);
    this.rooms.set(name, target);
    return target;
  }

  private apply(): void {
    const look = LOOK[this.theme];
    const outside = this.view === 'exterior';
    this.scene.environment = this.environment(
      outside ? this.theme : this.view === 'saloon' ? 'saloon' : 'cab',
    ).texture;
    this.scene.environmentIntensity = outside
      ? look.environment
      : this.view === 'saloon'
        ? 0.82
        : 0.95;
    this.key.intensity = outside ? look.key : this.view === 'saloon' ? 1 : 0;
    this.rim.intensity = outside ? look.rim : 0;
    this.shadowCatcher.material.opacity = look.shadow;
    this.railMaterial.color.set(look.rail);
    this.grooveMaterial.color.set(look.groove);
    const { color, contactColor, mirror } = this.floorMaterial.uniforms;
    color?.value.set(look.floor);
    contactColor?.value.set(look.contact);
    if (mirror) {
      mirror.value = this.quality === 'full' ? look.mirror : 0;
    }
    // Seen from inside, the floor is a strip below the windows: not worth a second drawing.
    this.floor.visible = outside;
  }
}
