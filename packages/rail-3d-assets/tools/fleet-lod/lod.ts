import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import {
  type Document,
  type Material,
  type Node,
  NodeIO,
  type Primitive,
  PropertyType,
  type Texture,
} from '@gltf-transform/core';
import { ALL_EXTENSIONS, KHRDracoMeshCompression } from '@gltf-transform/extensions';
import {
  areaM2,
  type Floats,
  type Indices,
  join,
  keepOnly,
  move,
  ready,
  type Seen,
  type Soup,
  simplify,
  sink,
  visible,
} from './geometry.ts';
import { decodePng, encodePng, mean, type Picture, type PictureKind, shrink } from './png.ts';
import {
  DOOR_PAINT,
  INSIDE,
  LABELS_OUTSIDE,
  type LevelRule,
  type LodLevel,
  RULES,
  SIGNAL_MATERIALS,
  SKIN,
  STICKERS,
  sinkM,
} from './rules.ts';

export interface GlbStats {
  readonly bytes: number;
  readonly sha256: string;
  readonly triangles: number;
  /** One per material and node, as a plain glTF viewer draws it. */
  readonly draws: number;
  /** After the runtime joined equal materials and all plain paints; bogies and wheels included. */
  readonly mergedDraws: number;
  readonly vertices: number;
  /** Pictures unpacked to RGBA with mipmaps. */
  readonly textureBytes: number;
  readonly nodes: readonly string[];
}

// The package has no types.
const draco3d = createRequire(import.meta.url)('draco3dgltf') as Readonly<
  Record<'createDecoderModule' | 'createEncoderModule', () => Promise<unknown>>
>;

let io: Promise<NodeIO> | null = null;

function open(): Promise<NodeIO> {
  io ??= (async () => {
    await ready();
    return new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
      'draco3d.decoder': await draco3d.createDecoderModule(),
      'draco3d.encoder': await draco3d.createEncoderModule(),
    });
  })();
  return io;
}

export async function readGlb(bytes: Uint8Array): Promise<Document> {
  return (await open()).readBinary(bytes);
}

export function measure(doc: Document, bytes: Uint8Array): GlbStats {
  const root = doc.getRoot();
  let [triangles, draws, vertices] = [0, 0, 0];
  const groups = { body: new Set<string>(), inside: new Set<string>(), bogie: new Set<string>() };
  const nodes = root.listNodes();
  for (const node of nodes) {
    const name = node.getName();
    const group = /^(?:bogie|wheelset)_/.test(name)
      ? groups.bogie
      : INSIDE.test(name) || /^(?:saloon_lcd|cab_mfd)_/.test(name)
        ? groups.inside
        : groups.body;
    for (const p of node.getMesh()?.listPrimitives() ?? []) {
      triangles += (p.getIndices()?.getCount() ?? 0) / 3;
      vertices += p.getAttribute('POSITION')?.getCount() ?? 0;
      draws += 1;
      const m = p.getMaterial();
      if (m) {
        const wheel = name.startsWith('wheelset_') ? 'wheel|' : '';
        group.add(wheel + (group !== groups.bogie && isPlain(m) ? 'paint' : m.getName()));
      }
    }
  }
  return {
    bytes: bytes.length,
    sha256: createHash('sha256').update(bytes).digest('hex'),
    triangles,
    draws,
    mergedDraws: groups.body.size + groups.inside.size + groups.bogie.size,
    vertices,
    textureBytes: root.listTextures().reduce((sum, t) => sum + unpackedBytes(t), 0),
    nodes: nodes.map((n) => n.getName()).sort(),
  };
}

function unpackedBytes(t: Texture): number {
  let [w, h] = t.getSize() ?? [0, 0];
  let sum = w * h * 4;
  while (w > 1 || h > 1) {
    w = Math.max(1, w >> 1);
    h = Math.max(1, h >> 1);
    sum += w * h * 4;
  }
  return sum;
}

/** The rule of `mergePlainPaints` in `world-3d-runtime`. */
function isPlain(m: Material): boolean {
  return (
    m.getAlphaMode() !== 'BLEND' &&
    m.listExtensions().every((e) => !/clearcoat|specular|ior/.test(e.extensionName)) &&
    !m.getBaseColorTexture() &&
    !m.getNormalTexture() &&
    !m.getMetallicRoughnessTexture() &&
    !m.getEmissiveTexture() &&
    m.getEmissiveFactor().every((v) => v === 0) &&
    !/^mat_v3_(?:head|tail|green)$/.test(m.getName())
  );
}

interface Part {
  readonly source: string;
  readonly node: Node;
  readonly material: Material;
  /** Whether paint of doors lies on the same node. */
  readonly striped: boolean;
  /** In the axes of `node`. */
  readonly soup: Soup;
}

/** Makes one coarser level of a car. The same bytes in give the same bytes out. */
export async function makeLevel(source: Uint8Array, level: LodLevel): Promise<Uint8Array> {
  const rule = RULES[level];
  const doc = await readGlb(source);
  const root = doc.getRoot();
  const shell = root.listNodes().find((n) => n.getName() === 'body_shell');
  if (!shell) {
    throw new Error('The car has no body_shell.');
  }
  if (shell.getWorldMatrix().some((v, i) => v !== (i % 5 === 0 ? 1 : 0))) {
    throw new Error('body_shell does not stand at the origin.');
  }

  // Pictures first: whether a material still has one decides whether its triangles need uv.
  const stickers = new Set(
    root
      .listNodes()
      .filter((n) => LABELS_OUTSIDE.test(n.getName()))
      .flatMap((n) => n.getMesh()?.listPrimitives() ?? [])
      .map((p) => p.getMaterial())
      .filter((m) => m?.getName() === 'mat_v3_labels'),
  );
  for (const m of root.listMaterials()) {
    reducePictures(m, rule, stickers.has(m) ? STICKERS : m.getName());
  }

  const parts: Part[] = [];
  const nodes = root.listNodes();
  for (const node of nodes) {
    const name = node.getName();
    if (rule.drop.test(name)) {
      continue;
    }
    const own = rule.keep.test(name);
    const primitives = node.getMesh()?.listPrimitives() ?? [];
    const striped = primitives.some((p) => DOOR_PAINT.test(p.getMaterial()?.getName() ?? ''));
    for (const p of primitives) {
      const material = p.getMaterial();
      if (!material) {
        throw new Error(`${name} has a mesh without a material.`);
      }
      if (material.getAlphaMode() === 'MASK' && !material.getBaseColorTexture()) {
        // Lettering without its picture would turn into blank plates.
        continue;
      }
      const soup = readSoup(p, usesUv(material));
      parts.push({
        source: name,
        node: own ? node : shell,
        material,
        striped,
        soup: own ? soup : move(soup, node.getWorldMatrix()),
      });
    }
  }

  const coarse = parts.map((p) => ({ ...p, soup: coarsen(p, rule, level) }));
  const flags = visible(
    coarse.map(
      (p): Seen => ({
        ...move(p.soup, p.node.getWorldMatrix()),
        solid:
          p.material.getAlphaMode() === 'OPAQUE' &&
          !(rule.doorsOpen && /^door_[LR]\d_[ab]$/.test(p.source)),
      }),
    ),
    rule.cellM,
  );
  const joined = new Map<Node, Map<Material, Soup[]>>();
  coarse.forEach((p, i) => {
    const soup = SIGNAL_MATERIALS.test(p.material.getName())
      ? p.soup
      : keepOnly(p.soup, flags[i] as Uint8Array);
    if (soup.index.length > 0) {
      const of = joined.get(p.node) ?? new Map<Material, Soup[]>();
      joined.set(p.node, of);
      of.set(p.material, [...(of.get(p.material) ?? []), soup]);
    }
  });

  for (const mesh of root.listMeshes()) {
    for (const p of mesh.listPrimitives()) {
      p.dispose();
    }
    mesh.dispose();
  }
  for (const node of nodes) {
    const of = joined.get(node);
    if (of) {
      const mesh = doc.createMesh(node.getName());
      for (const [material, soups] of of) {
        mesh.addPrimitive(writePrimitive(doc, join(soups), material));
      }
      node.setMesh(mesh);
    }
  }
  for (const node of nodes) {
    if (rule.drop.test(node.getName()) || !rule.keep.test(node.getName())) {
      node.dispose();
    }
  }
  sweep(doc);
  const scene = root.listScenes()[0];
  scene?.setExtras({
    ...scene.getExtras(),
    lodLevel: level,
    lodErrorM: rule.errorM,
    positionBits: rule.positionBits,
  });
  doc
    .createExtension(KHRDracoMeshCompression)
    .setRequired(true)
    .setEncoderOptions({
      method: KHRDracoMeshCompression.EncoderMethod.EDGEBREAKER,
      encodeSpeed: 2,
      decodeSpeed: 5,
      quantizationBits: { POSITION: rule.positionBits, NORMAL: 10, TEX_COORD: 14 },
      quantizationVolume: 'mesh',
    });
  return (await open()).writeBinary(doc);
}

function coarsen(part: Part, rule: LevelRule, level: LodLevel): Soup {
  const { source, material } = part;
  const at = part.node.getWorldTranslation();
  const depth = sinkM(source, material.getName(), part.striped);
  const soup = depth > 0 ? sink(part.soup, depth, at) : part.soup;
  const errorM = INSIDE.test(source)
    ? rule.insideErrorM
    : SKIN.test(source)
      ? rule.skinErrorM
      : rule.errorM;
  if (!SIGNAL_MATERIALS.test(material.getName())) {
    return simplify(soup, {
      errorM,
      pruneM: rule.pruneM,
      normalWeightM: level === 'mid' ? Math.max(0.01, errorM * 1.5) : 0,
      uvWeightM: 0.02,
    });
  }
  if (soup.index.length <= 600) {
    return soup;
  }
  // Lamps are small: take less off until they keep their size.
  const area = areaM2(soup);
  for (let error = errorM / 2; error > 0.0002; error /= 2) {
    const less = simplify(soup, {
      errorM: error,
      pruneM: 0,
      normalWeightM: 0,
      uvWeightM: 1,
    });
    if (areaM2(less) > area * 0.75) {
      return less;
    }
  }
  return soup;
}

function readSoup(p: Primitive, uv: boolean): Soup {
  const take = (name: string) => {
    const a = p.getAttribute(name);
    if (!a) {
      throw new Error(`A mesh of ${p.getMaterial()?.getName()} has no ${name}.`);
    }
    return Float32Array.from(a.getArray() ?? []);
  };
  return {
    position: take('POSITION'),
    normal: take('NORMAL'),
    uv: uv ? take('TEXCOORD_0') : null,
    index: Uint32Array.from(p.getIndices()?.getArray() ?? []),
  };
}

function writePrimitive(doc: Document, s: Soup, material: Material): Primitive {
  const buffer = doc.getRoot().listBuffers()[0] ?? doc.createBuffer();
  const accessor = (type: 'VEC2' | 'VEC3' | 'SCALAR', array: Floats | Indices) =>
    doc.createAccessor().setType(type).setArray(array).setBuffer(buffer);
  const p = doc
    .createPrimitive()
    .setMaterial(material)
    .setIndices(accessor('SCALAR', s.index))
    .setAttribute('POSITION', accessor('VEC3', s.position))
    .setAttribute('NORMAL', accessor('VEC3', s.normal));
  return s.uv ? p.setAttribute('TEXCOORD_0', accessor('VEC2', s.uv)) : p;
}

function usesUv(m: Material): boolean {
  return Boolean(
    m.getBaseColorTexture() ||
      m.getNormalTexture() ||
      m.getMetallicRoughnessTexture() ||
      m.getEmissiveTexture(),
  );
}

/** Pictures by their hash: both levels of a car start from the same ones. */
const decoded = new Map<string, Picture>();

function picture(t: Texture): Picture {
  if (t.getMimeType() !== 'image/png') {
    throw new Error(`${t.getName()} is ${t.getMimeType()}, not a PNG.`);
  }
  const bytes = t.getImage() ?? new Uint8Array(0);
  const key = createHash('sha256').update(bytes).digest('hex');
  const p = decoded.get(key) ?? decodePng(bytes);
  decoded.set(key, p);
  return p;
}

/**
 * Shrinks the pictures of a material, or puts their mean into its factors. `name` is the material
 * whose size it takes.
 */
function reducePictures(m: Material, rule: LevelRule, name: string): void {
  // A lit panel without its picture would shine as a blank white plate.
  const least = m.getEmissiveTexture() ? 128 : 0;
  const longest = rule.pictures.find(([of]) => of.test(name))?.[1] ?? least;
  if (longest > 0) {
    resize(m.getBaseColorTexture(), longest, 'color');
    resize(m.getEmissiveTexture(), longest, 'color');
    resize(m.getNormalTexture(), longest, 'normal');
    resize(m.getMetallicRoughnessTexture(), longest, 'data');
    return;
  }
  const base = m.getBaseColorTexture();
  if (base) {
    const p = picture(base);
    // One pixel is the mean in linear light.
    const { data } = shrink(p, 1, 1, 'color');
    const [r, g, b] = [0, 1, 2].map((k) => {
      const c = (data[k] as number) / 255;
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    }) as [number, number, number];
    const f = m.getBaseColorFactor();
    m.setBaseColorFactor([f[0] * r, f[1] * g, f[2] * b, f[3]]).setBaseColorTexture(null);
  }
  const mr = m.getMetallicRoughnessTexture();
  if (mr) {
    const [, rough, metal] = mean(picture(mr));
    m.setRoughnessFactor(m.getRoughnessFactor() * rough)
      .setMetallicFactor(m.getMetallicFactor() * metal)
      .setMetallicRoughnessTexture(null);
  }
  m.setNormalTexture(null).setEmissiveTexture(null);
}

function resize(t: Texture | null, longest: number, kind: PictureKind): void {
  const size = t?.getSize();
  if (!t || !size || Math.max(...size) <= longest) {
    return;
  }
  const scale = longest / Math.max(...size);
  const p = shrink(
    picture(t),
    Math.max(1, Math.round(size[0] * scale)),
    Math.max(1, Math.round(size[1] * scale)),
    kind,
  );
  t.setImage(encodePng(p));
}

/** Removes what nothing refers to any more. */
function sweep(doc: Document): void {
  const root = doc.getRoot();
  const used = (p: { listParents(): { propertyType: string }[] }) =>
    p.listParents().some((parent) => parent.propertyType !== PropertyType.ROOT);
  for (const list of [
    root.listMeshes(),
    root.listMaterials(),
    root.listTextures(),
    root.listAccessors(),
  ]) {
    for (const p of list) {
      if (!used(p)) {
        p.dispose();
      }
    }
  }
}
