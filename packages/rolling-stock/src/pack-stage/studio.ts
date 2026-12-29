import type { AppTheme } from '@senkiro/contracts';
import {
  BackSide,
  BoxGeometry,
  Color,
  DirectionalLight,
  DoubleSide,
  Group,
  HalfFloatType,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  type Object3D,
  PCFShadowMap,
  type PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  RectAreaLight,
  Scene,
  ShaderMaterial,
  ShadowMaterial,
  SphereGeometry,
  Vector2,
  type WebGLRenderer,
  WebGLRenderTarget,
} from 'three';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import type { CarShape } from './camera.ts';
import { reviewToneMapping } from './tone.ts';
import type { PackStageView } from './types.ts';

/** `full` adds the mirror image on the floor, which draws the car a second time. */
export type StudioQuality = 'full' | 'light';

const FLOOR_Y = -0.015;

const LOOK = {
  light: {
    floor: '#dedbd0',
    contact: '#35322d',
    rail: '#8e9196',
    groove: '#4b4c4d',
    shadow: 0.34,
    mirror: 0.3,
    exposure: 0.92,
    environment: 0.62,
    key: 1.1,
    above: 0.45,
    side: 24,
    roof: 6,
    sky: '#f4f4f0',
    ground: '#8f8c82',
    outside: 1.15,
  },
  dark: {
    floor: '#1a1d23',
    contact: '#030304',
    rail: '#747a84',
    groove: '#08090b',
    shadow: 0.6,
    mirror: 0.15,
    exposure: 1,
    environment: 0.6,
    key: 0.9,
    above: 0.5,
    side: 20,
    roof: 30,
    sky: '#2b313c',
    ground: '#0c0e12',
    outside: 0.6,
  },
} as const;

/** What one sees through the windows from inside: a plain sky, a floor and the line between. */
const OUTSIDE_SHADER = {
  uniforms: {
    sky: { value: new Color() },
    ground: { value: new Color() },
    light: { value: 1 },
  },
  vertexShader: /* glsl */ `
    varying vec3 vWay;
    void main() {
      vWay = position;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: /* glsl */ `
    uniform vec3 sky;
    uniform vec3 ground;
    uniform float light;
    varying vec3 vWay;
    void main() {
      float up = normalize(vWay).y;
      vec3 above = mix(sky * 0.82, sky, smoothstep(0.0, 0.35, up));
      vec3 below = mix(ground, ground * 0.7, smoothstep(0.0, -0.5, up));
      gl_FragColor = vec4(light * mix(below, above, smoothstep(-0.035, 0.02, up)), 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
};

const FLOOR_SHADER = {
  name: 'PackStageFloor',
  uniforms: {
    color: { value: null },
    tDiffuse: { value: null },
    textureMatrix: { value: null },
    contactColor: { value: new Color() },
    halfCar: { value: new Vector2() },
    mirror: { value: 0 },
    /** 1 with a car on the track, 0 while the track is empty. */
    stands: { value: 0 },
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
    uniform float stands;
    uniform sampler2D tDiffuse;
    varying vec4 vMirror;
    varying vec3 vWorld;
    #include <common>
    void main() {
      vec2 d = abs(vWorld.xz) - halfCar;
      float away = length(max(d, 0.0));
      float under = min(max(d.x, d.y), 0.0);
      vec3 base = mix(color, contactColor,
        stands * 0.94 * exp(-away * 2.2) * smoothstep(0.3, -0.7, under + away * 0.3));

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
  return room([40, 24, 40], dark ? 0.06 : 0.3, [
    // Floor: what the sills and the underside see.
    { size: [38, 0.2, 38], at: [0, -11, 0], light: dark ? 0.05 : 0.2, tint: '#f2ecdf' },
    // Long softbox above, the bright band along the shoulder of the body.
    { size: [34, 0.2, 7], at: [0, 11, 3], light: dark ? 3.4 : 4.2 },
    // Standing light banks on both sides and in front of the cab.
    { size: [30, 3.4, 0.2], at: [2, 5, 19], light: dark ? 1.9 : 4.4, tint: '#fffcf6' },
    { size: [30, 3, 0.2], at: [2, -0.6, 19], light: dark ? 0.3 : 0.35, tint: '#fffaf2' },
    { size: [24, 2.4, 0.2], at: [-4, 6, -19], light: dark ? 3.6 : 1.5, tint: '#eef3ff' },
    { size: [0.2, 7, 9], at: [19, 3, 7], light: dark ? 1.7 : 2.4 },
    { size: [0.2, 4, 12], at: [-19, 5, -4], light: dark ? 1.6 : 1.1, tint: '#eef3ff' },
    // What bare steel shows when one looks along the side: pale walls behind both ends that stop
    // at the horizon, so the side runs from light at the roof to dark at the sill.
    { size: [0.2, 7, 15], at: [-18.6, 3, 11.5], light: dark ? 1.9 : 5, tint: '#fbf9f4' },
    { size: [0.2, 7, 15], at: [18.6, 3, 11.5], light: dark ? 1.9 : 5, tint: '#fbf9f4' },
    { size: [0.2, 7, 15], at: [-18.6, -5, 11.5], light: dark ? 0.05 : 0.12, tint: '#f2ecdf' },
    { size: [0.2, 7, 15], at: [18.6, -5, 11.5], light: dark ? 0.05 : 0.12, tint: '#f2ecdf' },
  ]);
}

/** What the walls of a saloon give back. The lamps themselves are real lights, see `apply`. */
function saloonRoom(): Scene {
  return room([20, 2.4, 2.8], 0.4, [
    { size: [19.8, 0.02, 2.7], at: [0, 1.17, 0], light: 0.3 },
    { size: [19.8, 0.04, 0.24], at: [0, 1.13, 0.62], light: 2.2 },
    { size: [19.8, 0.04, 0.24], at: [0, 1.13, -0.62], light: 2.2 },
    { size: [17, 0.8, 0.02], at: [0, 0.25, 1.38], light: 1.4, tint: '#f4f7ff' },
    { size: [17, 0.8, 0.02], at: [0, 0.25, -1.38], light: 1.4, tint: '#f4f7ff' },
    // The ceiling has no light of its own: it lives on what comes back from below.
    { size: [19.8, 0.02, 2.7], at: [0, -1.17, 0], light: 0.8, tint: '#f6efe4' },
  ]);
}

/** Daylight comes in through the windscreen and the side windows, the ceiling is dim. */
function cabRoom(): Scene {
  return room([3, 2.4, 2.8], 0.36, [
    { size: [0.02, 1.1, 2.4], at: [1.48, 0.45, 0], light: 1.1, tint: '#f6f8ff' },
    { size: [1.2, 0.8, 0.02], at: [0.4, 0.3, 1.38], light: 1.4, tint: '#f6f8ff' },
    { size: [1.2, 0.8, 0.02], at: [0.4, 0.3, -1.38], light: 1.4, tint: '#f6f8ff' },
    { size: [2.9, 0.02, 2.7], at: [0, -1.17, 0], light: 0.12 },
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

/** The room the eye stands in. */
export interface Inside {
  readonly eyeX: number;
  /** Underside of the ceiling: the lamps hang here, and nothing above them throws a shadow. */
  readonly ceilingY: number;
  readonly lamp: string;
}

export interface Studio {
  setCar(car: CarShape): void;
  setTheme(theme: AppTheme): void;
  setView(view: PackStageView, inside: Inside | null): void;
  /**
   * Builds the shaders of `root` in the background. Drawn without this, each one stops the page
   * for a moment, and there are dozens.
   */
  prepare(root: Object3D, camera: PerspectiveCamera): Promise<void>;
  /** Says whether a car stands on the track. An empty track has no shadow under a car. */
  setStanding(standing: boolean): void;
  resize(width: number, height: number): void;
  render(camera: PerspectiveCamera): void;
  dispose(): void;
}

/** Light, floor and rails around one car. The backdrop itself is the page behind the canvas. */
export class PhotoStudio implements Studio {
  /**
   * The same four lights serve every view: another number of them would mean new shaders, and a
   * pause, at each change. Two throw shadows, two are long strips that model the surfaces.
   */
  private readonly key = new DirectionalLight('#fffaf4', 1);
  private readonly above = new DirectionalLight('#ffffff', 1);
  private readonly strips = [new RectAreaLight(), new RectAreaLight()] as const;
  private readonly outside = new Mesh(
    new SphereGeometry(80, 48, 32),
    new ShaderMaterial({ ...OUTSIDE_SHADER, side: BackSide, depthWrite: false }),
  );
  private readonly floorGeometry = new PlaneGeometry(1, 1);
  private readonly floor: Reflector;
  private readonly shadowCatcher: Mesh<PlaneGeometry, ShadowMaterial>;
  private readonly track = new Group();
  private readonly bar = new BoxGeometry(1, 1, 1);
  private readonly railMaterial = new MeshStandardMaterial({ metalness: 0.85, roughness: 0.35 });
  private readonly grooveMaterial = new MeshStandardMaterial({ metalness: 0, roughness: 1 });
  private readonly pmrem: PMREMGenerator;
  private readonly rooms = new Map<string, WebGLRenderTarget>();
  private corners: { readonly composer: EffectComposer; readonly shade: GTAOPass } | null = null;
  private size = { width: 1, height: 1 };
  private theme: AppTheme = 'light';
  private view: PackStageView = 'exterior';
  private inside: Inside | null = null;
  private car: CarShape | null = null;

  constructor(
    private readonly renderer: WebGLRenderer,
    private readonly scene: Scene,
    private readonly quality: StudioQuality,
  ) {
    renderer.toneMapping = reviewToneMapping();
    RectAreaLightUniformsLib.init();
    renderer.setClearColor(0x000000, 0);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = PCFShadowMap;
    renderer.shadowMap.autoUpdate = false;
    this.pmrem = new PMREMGenerator(renderer);

    const fine = quality === 'full' ? 4096 : 2048;
    for (const [light, height] of [
      [this.key, fine / 2],
      [this.above, fine / 4],
    ] as const) {
      light.castShadow = true;
      light.shadow.mapSize.set(fine, height);
      light.shadow.bias = -0.0004;
      light.shadow.normalBias = 0.02;
      light.shadow.radius = 5;
    }
    this.outside.renderOrder = -3;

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
      this.above,
      this.above.target,
      ...this.strips,
      this.outside,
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
    this.car = car;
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
    this.apply();
  }

  setTheme(theme: AppTheme): void {
    this.theme = theme;
    this.apply();
  }

  setView(view: PackStageView, inside: Inside | null): void {
    this.view = view;
    this.inside = inside;
    this.apply();
  }

  async prepare(root: Object3D, camera: PerspectiveCamera): Promise<void> {
    if (this.quality === 'full') {
      // The mirror image and the inside views are drawn aside first, where colours are not yet
      // toned for the screen. That makes them other shaders than the ones of the screen.
      let ready: Promise<unknown>;
      this.renderer.setRenderTarget(this.floor.getRenderTarget());
      try {
        ready = this.renderer.compileAsync(root, camera, this.scene);
      } finally {
        this.renderer.setRenderTarget(null);
      }
      await ready;
    }
    await this.renderer.compileAsync(root, camera, this.scene);
  }

  setStanding(standing: boolean): void {
    const { stands } = this.floorMaterial.uniforms;
    if (stands) {
      stands.value = standing ? 1 : 0;
    }
    this.renderer.shadowMap.needsUpdate = true;
  }

  resize(width: number, height: number): void {
    this.size = { width, height };
    if (this.quality === 'full') {
      this.corners?.composer.setSize(width, height);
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
    this.corners ??= this.darkCorners(camera);
    // Thin poles in the saloon must not throw a halo on the wall far behind them; the desk of a cab
    // has to darken the whole space for the feet.
    this.corners.shade.updateGtaoMaterial(
      this.view === 'cab'
        ? { radius: 0.6, thickness: 0.6, scale: 1.3 }
        : { radius: 0.4, thickness: 0.12, scale: 1.1 },
    );
    this.corners.composer.render();
  }

  dispose(): void {
    for (const target of this.rooms.values()) {
      target.dispose();
    }
    this.rooms.clear();
    if (this.corners) {
      this.corners.shade.dispose();
      this.corners.composer.dispose();
      this.corners = null;
    }
    this.pmrem.dispose();
    this.floor.dispose();
    this.floorGeometry.dispose();
    this.shadowCatcher.material.dispose();
    this.bar.dispose();
    this.railMaterial.dispose();
    this.grooveMaterial.dispose();
    this.key.shadow.dispose();
    this.above.shadow.dispose();
    this.outside.geometry.dispose();
    this.outside.material.dispose();
    this.scene.environment = null;
    this.scene.clear();
  }

  /** Darkens corners and the space under seats, which a lamp-lit room lives on. */
  private darkCorners(camera: PerspectiveCamera): NonNullable<PhotoStudio['corners']> {
    const { width, height } = this.size;
    const picture = new WebGLRenderTarget(width, height, { type: HalfFloatType, samples: 4 });
    const composer = new EffectComposer(this.renderer, picture);
    composer.setPixelRatio(this.renderer.getPixelRatio());
    composer.setSize(width, height);
    const shade = new GTAOPass(this.scene, camera, width, height);
    // Panels of the cars are single sheets. Without their backs one would see the shading of what
    // lies behind them, such as the seats of the upper deck on the ceiling of the lower one.
    shade.normalMaterial.side = DoubleSide;
    shade.updateGtaoMaterial({ distanceExponent: 1.4, samples: 24 });
    shade.updatePdMaterial({
      lumaPhi: 10,
      depthPhi: 2,
      normalPhi: 3,
      radius: 8,
      rings: 2,
      samples: 24,
    });
    shade.blendIntensity = 1;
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
      this.view === 'exterior' ? this.theme : this.view,
    ).texture;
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
    this.shadowCatcher.visible = outside;
    this.outside.visible = !outside;
    const { sky, ground, light } = this.outside.material.uniforms;
    sky?.value.set(look.sky);
    ground?.value.set(look.ground);
    if (light) {
      light.value = look.outside;
    }
    if (outside) {
      this.lightExterior();
    } else if (this.view === 'saloon') {
      this.lightSaloon();
    } else {
      this.lightCab();
    }
    this.renderer.shadowMap.needsUpdate = true;
  }

  /** A long strip along the side, one behind the roof, and a soft light that grounds the car. */
  private lightExterior(): void {
    const look = LOOK[this.theme];
    const half = (this.car?.lengthM ?? 20) / 2;
    this.renderer.toneMappingExposure = look.exposure;
    this.scene.environmentIntensity = look.environment;
    aim(this.key, look.key, [9, 17, 13], [0, 0, 0], [half + 3, 8], 1, 50);
    aim(this.above, look.above, [0, 20, 0.5], [0, 0, 0], [half + 3, 5], 1, 30);
    this.key.color.set('#fffaf4');
    this.above.color.set('#ffffff');
    const [side, roof] = this.strips;
    strip(side, look.side, '#fff4e4', [half * 3.2, 0.7], [0, 5.6, 6.5], [0, 2.4, 0]);
    strip(roof, look.roof, '#dbe7ff', [half * 3, 1.2], [0, 7, -7.5], [0, 2.8, 0]);
  }

  /** Two rows of lamps under the ceiling. Only what hangs or stands below them throws shadows. */
  private lightSaloon(): void {
    const { ceilingY = 3.3, lamp = '#ffffff' } = this.inside ?? {};
    const half = (this.car?.lengthM ?? 20) / 2;
    const y = ceilingY - 0.05;
    this.renderer.toneMappingExposure = 0.92;
    this.scene.environmentIntensity = 0.4;
    for (const [light, z] of [
      [this.key, 0.55],
      [this.above, -0.55],
    ] as const) {
      light.color.set(lamp);
      aim(light, 0.45, [0, y, z], [0, y - 2.4, -z * 0.5], [half, 1.7], 0.02, 3.4);
    }
    for (const [index, light] of this.strips.entries()) {
      const z = index === 0 ? 0.6 : -0.6;
      strip(light, 3.2, lamp, [half * 1.8, 0.22], [0, y, z], [0, y - 1, z * 0.9]);
    }
  }

  /** Day through the windscreen, with the shadow of the pillars, and a weak lamp above. */
  private lightCab(): void {
    const { eyeX = 8, ceilingY = 3.3, lamp = '#ffffff' } = this.inside ?? {};
    this.renderer.toneMappingExposure = 1;
    this.scene.environmentIntensity = 0.7;
    this.key.color.set('#fff6ea');
    this.above.color.set(lamp);
    aim(this.key, 1.6, [eyeX + 7, ceilingY + 3.2, 3.4], [eyeX, 2, -0.2], [3, 3], 1, 16);
    aim(this.above, 0.2, [eyeX, ceilingY - 0.05, 0], [eyeX, 1, 0], [2.2, 1.6], 0.02, 3.2);
    const [front, top] = this.strips;
    strip(front, 0.3, '#eef4ff', [2.4, 1], [eyeX + 2.4, 3, 0], [eyeX, 2, 0]);
    strip(top, 0, lamp, [0.8, 0.3], [eyeX - 0.2, ceilingY - 0.04, 0], [eyeX - 0.2, 1, 0]);
  }
}

type At = readonly [x: number, y: number, z: number];

/** Points a parallel light and fits its shadow to `half` metres along and across the car. */
function aim(
  light: DirectionalLight,
  intensity: number,
  from: At,
  to: At,
  half: readonly [along: number, across: number],
  near: number,
  far: number,
): void {
  light.intensity = intensity;
  light.position.set(...from);
  light.target.position.set(...to);
  const camera = light.shadow.camera;
  // Looking straight down, "up" is the side of the car, so the long edge of the map runs along it.
  camera.up.set(0, 0, from[1] > to[1] ? -1 : 1);
  [camera.left, camera.right, camera.bottom, camera.top] = [-half[0], half[0], -half[1], half[1]];
  camera.near = near;
  camera.far = far;
  camera.updateProjectionMatrix();
}

function strip(
  light: RectAreaLight,
  intensity: number,
  color: string,
  size: readonly [width: number, height: number],
  from: At,
  to: At,
): void {
  light.intensity = intensity;
  light.color.set(color);
  [light.width, light.height] = size;
  light.position.set(...from);
  // The width runs level; for a strip that shines straight down, along the car.
  const falls = Math.hypot(from[0] - to[0], from[2] - to[2]) < 0.5;
  light.up.set(0, falls ? 0 : 1, falls ? 1 : 0);
  light.lookAt(...to);
}
