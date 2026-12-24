"""Original seamless textures, generated from noise and plain geometry. No photograph is used.

Each finish writes <name>_base.jpg (sRGB), <name>_orm.jpg (R occlusion, G roughness, B metallic) and
<name>_normal.jpg (tangent space, +Y up). Rows run along the track, columns across it.
"""
from math import pi
from pathlib import Path

import bpy
import numpy as np

SPAN = {  # metres across and along one repeat, as sections.TILE
    "paving": (2.4, 2.4), "edge_stone": (1.2, 1.2), "tactile": (.3, .3), "tactile_bar": (.1, .3),
    "concrete": (3.0, 3.0), "segment": (3.15, 2.4), "wall_tile": (1.2, 1.2), "wall_panel": (2.4, 2.4),
    "vault": (2.4, 2.4), "accent": (.6, .6), "steel": (1.0, 1.0), "stone": (1.2, 1.2), "porcelain": (1.2, 1.2),
}
SIZE = {"tactile": (512, 512), "tactile_bar": (128, 512), "accent": (1024, 1024), "steel": (1024, 1024),
        "porcelain": (1024, 1024), "edge_stone": (1024, 1024)}


def srgb(h):
    return np.array([int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)], np.float32)


class Field:
    def __init__(self, name, seed):
        self.w, self.h = SIZE.get(name, (2048, 2048))
        self.mu, self.mv = SPAN[name]
        self.rng = np.random.default_rng(seed)
        self.u = ((np.arange(self.w, dtype=np.float32) + .5) / self.w * self.mu)[None, :]
        self.v = ((np.arange(self.h, dtype=np.float32) + .5) / self.h * self.mv)[:, None]

    def noise(self, size_m, sharp=2.0, stretch=1.0):
        """Periodic noise with features near size_m, zero mean and unit deviation."""
        f = np.fft.rfft2(self.rng.standard_normal((self.h, self.w), dtype=np.float32))
        fu = np.fft.rfftfreq(self.w, self.mu / self.w)[None, :] * size_m
        fv = np.fft.fftfreq(self.h, self.mv / self.h)[:, None] * size_m * stretch
        r = fu * fu + fv * fv
        out = np.fft.irfft2(f * np.exp(-r * sharp), s=(self.h, self.w)).astype(np.float32)
        return (out - out.mean()) / out.std()

    def white(self):
        return self.rng.standard_normal((self.h, self.w), dtype=np.float32)

    def grid(self, pu, pv, joint, shift=0.0, bevel=.0015):
        """Joint mask (1 in the joint) and cell numbers of a running or stacked bond."""
        row = np.floor(self.v / pv)
        u = self.u + (row % 2) * shift
        du = np.abs((u / pu + .5) % 1 - .5) * pu
        dv = np.abs((self.v / pv + .5) % 1 - .5) * pv
        d = np.minimum(du, dv + 0 * du)
        mask = np.clip((joint / 2 + bevel - d) / bevel, 0, 1)
        nu, nv = max(1, round(self.mu / pu)), max(1, round(self.mv / pv))
        cell = (np.floor(u / pu) % nu + (row % nv) * nu).astype(int)
        return mask.astype(np.float32), cell, nu * nv


def write(folder, name, base, rough, height=None, metal=0.0, occlusion=1.0, strength=1.0, slope=None, span=None):
    """height in metres; slope overrides it with (d/du, d/dv)."""
    h, w = rough.shape
    mu, mv = span
    if slope is None:
        height = np.zeros((h, w), np.float32) if height is None else height
        du = (np.roll(height, -1, 1) - np.roll(height, 1, 1)) / (2 * mu / w)
        dv = (np.roll(height, -1, 0) - np.roll(height, 1, 0)) / (2 * mv / h)
    else:
        du, dv = slope
    nx, ny = -du * strength, -dv * strength
    inv = .5 / np.sqrt(1 + nx * nx + ny * ny)

    def save(suffix, channels, data):
        px = np.ones((h, w, 4), np.float32)
        for i, c in enumerate(channels):
            px[:, :, i] = np.clip(c, 0, 1)
        im = bpy.data.images.new(name + suffix, width=w, height=h, alpha=False)
        if data:
            im.colorspace_settings.name = "Non-Color"
        im.pixels.foreach_set(px.ravel())
        im.file_format = "JPEG"
        im.filepath_raw = str(Path(folder) / (name + suffix + ".jpg"))
        im.save(quality=93)
        bpy.data.images.remove(im)

    save("_base", [base[:, :, i] for i in range(3)], False)
    save("_orm", (np.broadcast_to(np.float32(occlusion), (h, w)), rough, np.broadcast_to(np.float32(metal), (h, w))), True)
    save("_normal", (.5 + nx * inv, .5 + ny * inv, .5 + inv), True)


def mix(a, b, t):
    return a * (1 - t[..., None]) + b * t[..., None]


def speckle(f, tones, sizes, cuts):
    """Granite: a ground tone with crystals of each following tone laid over it."""
    out = np.broadcast_to(srgb(tones[0]), (f.h, f.w, 3)).copy()
    for tone, size, cut in zip(tones[1:], sizes, cuts):
        out = mix(out, srgb(tone), np.clip((f.noise(size) - cut) * 3.5, 0, 1))
    return out


def paving(f):
    joint, cell, n = f.grid(.3, .6, .003)
    base = speckle(f, ("4b4e52", "2b2d30", "74777a", "191a1c", "a3a5a4"), (.007, .006, .005, .0035), (.45, .75, 1.1, 1.75))
    tone = f.rng.normal(1, .055, n).astype(np.float32)[cell]
    cloud = 1 + .035 * f.noise(.5) + .02 * f.noise(.12)
    base = base * (tone * cloud)[..., None]
    base = mix(base, srgb("1f2022"), joint * .85)
    fleck = f.noise(.005)
    rough = .305 + .022 * fleck + .022 * f.noise(.3) + f.rng.normal(0, .014, n).astype(np.float32)[cell]
    rough = np.clip(rough, .22, .385)
    rough = np.clip(rough + joint * .2, .22, .42)
    height = -.0011 * joint + .000006 * fleck + .00004 * f.noise(.25)
    return base, rough, height, {"occlusion": 1 - .45 * joint}


def edge_stone(f):
    joint, cell, n = f.grid(1.2, .6, .004)
    base = speckle(f, ("b4b3ae", "8d8d8a", "d2d0ca", "55565a"), (.006, .006, .004), (.6, .7, 1.7))
    base = base * f.rng.normal(1, .02, n).astype(np.float32)[cell][..., None]
    base = mix(base, srgb("4a4a49"), joint * .8)
    fleck = f.noise(.004)
    # Flamed finish: rougher than the field, so the edge never mirrors the lamps.
    rough = np.clip(.4 + .015 * fleck + .02 * f.noise(.2), .34, .42)
    return base, rough, -.0012 * joint + .00005 * fleck, {"occlusion": 1 - .4 * joint}


def yellow(f):
    base = np.broadcast_to(srgb("e2a50f"), (f.h, f.w, 3)) * (1 + .03 * f.noise(.03) + .02 * f.noise(.002))[..., None]
    rough = np.clip(.66 + .02 * f.noise(.01), .58, .74)
    return base, rough


def tactile(f):
    """JIS T 9251 dots: 25 to a 300 mm block, 60 mm pitch, 5 mm high, 12 mm top and 22 mm foot."""
    base, rough = yellow(f)
    joint, _, _ = f.grid(.3, .3, .002, bevel=.001)
    du = (f.u / .06) % 1 * .06 - .03
    dv = (f.v / .06) % 1 * .06 - .03
    d = np.sqrt(du * du + dv * dv)
    height = np.clip((.011 - d) / .005, 0, 1) * .005
    ring = np.clip(1 - np.abs(d - .0115) / .003, 0, 1)
    base = mix(base, srgb("a9780c"), .35 * ring) * (1 - .55 * joint[..., None])
    return base, rough, height - .0008 * joint, {"occlusion": 1 - .3 * ring - .3 * joint}


def tactile_bar(f):
    base, rough = yellow(f)
    joint, _, _ = f.grid(.3, .3, .002, bevel=.001)
    d = np.hypot(np.abs(f.u - .05), np.maximum(np.abs(f.v - .15) - .13, 0))
    height = np.clip((.0135 - d) / .005, 0, 1) * .005
    ring = np.clip(1 - np.abs(d - .014) / .003, 0, 1)
    base = mix(base, srgb("a9780c"), .35 * ring) * (1 - .55 * joint[..., None])
    return base, rough, height - .0008 * joint, {"occlusion": 1 - .3 * ring - .3 * joint}


def stains(f, amount):
    """Damp streaks: long along the profile (columns), narrow along the track."""
    s = f.noise(.09, stretch=1.0) * .5 + f.noise(.5) * .8
    return np.clip(s * amount, -.25, .25)


def concrete(f):
    joint, cell, n = f.grid(1.5, 1.0, .006, bevel=.003)
    base = np.broadcast_to(srgb("a3a29c"), (f.h, f.w, 3)).copy()
    base *= (1 + .012 * f.noise(.35) + .022 * f.noise(.03) + .03 * f.noise(.004) + stains(f, .016))[..., None]
    base *= f.rng.normal(1, .03, n).astype(np.float32)[cell][..., None]
    pores = np.clip((f.noise(.006) - 2.3) * 3, 0, 1)
    base = mix(base, srgb("4b4a47"), np.clip(joint * .5 + pores * .6, 0, 1))
    rough = np.clip(.82 + .04 * f.noise(.05), .68, .94)
    return base, rough, -.0012 * joint - .0012 * pores + .00025 * f.noise(.03) + .0004 * f.noise(.4), {"occlusion": 1 - .3 * joint - .4 * pores}


def segment(f):
    """Two rings of 1.2 m. Longitudinal joints are staggered by half a segment; four hand holes per segment."""
    joint, _, _ = f.grid(f.mu, 1.2, .012, shift=f.mu / 2, bevel=.005)
    row = np.floor(f.v / 1.2)
    u = (f.u + (row % 2) * f.mu / 2) % f.mu
    v = f.v % 1.2
    base = np.broadcast_to(srgb("9c9b95"), (f.h, f.w, 3)).copy()
    base *= (1 + .014 * f.noise(.4) + .022 * f.noise(.03) + .03 * f.noise(.004) + stains(f, .025))[..., None]

    def pocket(cu, cv, a, b, r):
        qu, qv = np.abs(u - cu) - a / 2 + r, np.abs(v - cv) - b / 2 + r
        sd = np.hypot(np.maximum(qu, 0), np.maximum(qv, 0)) + np.minimum(np.maximum(qu, qv), 0) - r
        return np.clip(-sd / .03, 0, 1)

    holes = np.zeros((f.h, f.w), np.float32)
    for k in range(4):
        cu = f.mu * (k + .5) / 4
        for cv in (.17, 1.03):
            holes = np.maximum(holes, pocket(cu, cv, .17, .13, .03))
    for cv in (.38, .82):
        for cu in (.17, f.mu - .17):
            holes = np.maximum(holes, pocket(cu, cv, .13, .17, .03))
    grout = np.zeros_like(holes)
    for cu in (f.mu * .25, f.mu * .75):
        grout = np.maximum(grout, np.clip((.03 - np.hypot(u - cu, v - .6)) / .006, 0, 1))
    pores = np.clip((f.noise(.006) - 2.4) * 3, 0, 1)
    base = mix(base, srgb("3f3e3b"), np.clip(joint * .75 + holes * .62 + pores * .5, 0, 1))
    base = mix(base, srgb("6b6a66"), grout * .8)
    rough = np.clip(.8 + .05 * f.noise(.06) - .08 * np.clip(f.noise(.5), 0, 1), .62, .94)
    height = -.009 * joint - .03 * holes - .004 * grout - .001 * pores + .0002 * f.noise(.03)
    return base, rough, height, {"occlusion": 1 - .45 * joint - .55 * holes, "strength": .75}


def wall_tile(f):
    """Glazed tiles 100 x 50 mm in stretcher bond; the long side lies along the track."""
    joint, cell, n = f.grid(.05, .1, .003, bevel=.0014)
    base = np.broadcast_to(srgb("dcdbd3"), (f.h, f.w, 3)) * f.rng.normal(1, .025, n).astype(np.float32)[cell][..., None]
    base = mix(base * (1 + .015 * f.noise(.3))[..., None], srgb("77766f"), joint * .9)
    rough = np.clip(.17 + .02 * f.noise(.02) + joint * .55, .12, .75)
    tilt = f.rng.normal(0, .004, (2, n)).astype(np.float32)
    height = -.0013 * joint + tilt[0][cell] * ((f.u % .05) - .025) + tilt[1][cell] * ((f.v % .1) - .05)
    return base, rough, height, {"occlusion": 1 - .35 * joint}


def wall_panel(f):
    """Enamelled steel panels, 1.2 m along by 2.4 m up, with a mid joint."""
    joint, cell, n = f.grid(1.2, 1.2, .008, bevel=.002)
    base = np.broadcast_to(srgb("e4e2da"), (f.h, f.w, 3)) * f.rng.normal(1, .008, n).astype(np.float32)[cell][..., None]
    base = mix(base, srgb("4a4b4b"), joint)
    peel = f.noise(.006)
    rough = np.clip(.24 + .012 * f.noise(.2) + joint * .5, .2, .8)
    return base, rough, -.004 * joint + .0000035 * peel + .0002 * f.noise(.5), {"occlusion": 1 - .6 * joint}


def vault(f):
    joint, cell, n = f.grid(.6, 1.2, .005, bevel=.0015)
    base = np.broadcast_to(srgb("e9e8e2"), (f.h, f.w, 3)) * f.rng.normal(1, .006, n).astype(np.float32)[cell][..., None]
    base = mix(base, srgb("7e7e7a"), joint * .85)
    rough = np.clip(.55 + .02 * f.noise(.03) + joint * .3, .5, .9)
    return base, rough, -.003 * joint, {"occlusion": 1 - .4 * joint}


def accent(f):
    """White here: the colour is the material's base colour factor, so the runtime can change it."""
    joint, cell, n = f.grid(.05, .05, .0035, bevel=.0014)
    base = np.broadcast_to(srgb("f4f4f4"), (f.h, f.w, 3)) * np.clip(f.rng.normal(.93, .05, n), .78, 1).astype(np.float32)[cell][..., None]
    base = mix(base, srgb("a5a5a2"), joint * .8)
    tilt = f.rng.normal(0, .008, (2, n)).astype(np.float32)
    height = -.0013 * joint + tilt[0][cell] * ((f.u % .05) - .025) + tilt[1][cell] * ((f.v % .05) - .025)
    return base, np.clip(.16 + .02 * f.noise(.02) + joint * .5, .1, .7), height, {"occlusion": 1 - .35 * joint}


def steel(f):
    """Hairline stainless: the grain runs along rows, which is the vertical of columns and doors."""
    f1 = np.fft.rfft2(f.white())
    fu = np.fft.rfftfreq(f.w, 1)[None, :]
    fv = np.fft.fftfreq(f.h, 1)[:, None]
    grain = np.fft.irfft2(f1 * np.exp(-(fv * 90) ** 2) * np.exp(-(fu * .9) ** 2), s=(f.h, f.w)).astype(np.float32)
    grain /= grain.std()
    base = np.broadcast_to(srgb("c9cbca"), (f.h, f.w, 3)) * (1 + .012 * grain + .008 * f.noise(.3))[..., None]
    rough = np.clip(.27 + .016 * grain + .014 * f.noise(.2), .2, .36)
    return base, rough, None, {"metal": .95, "slope": (.0065 * grain, .0008 * f.noise(.02))}


def stone(f):
    """Polished red-brown granite with stacked 0.6 m slabs."""
    joint, cell, n = f.grid(1.2, .6, .004)
    base = speckle(f, ("8a5143", "5c332c", "b98a7b", "2f2322", "cdb6aa"), (.0055, .005, .0035, .0032), (.4, .6, 1.2, 1.8))
    base = base * f.rng.normal(1, .04, n).astype(np.float32)[cell][..., None]
    base = mix(base, srgb("33241f"), joint * .8)
    return base, np.clip(.16 + .015 * f.noise(.01) + joint * .4, .12, .6), -.0012 * joint, {"occlusion": 1 - .4 * joint}


def porcelain(f):
    """Curved porcelain panels as on Nagoya and Osaka columns; the joints are modelled."""
    base = np.broadcast_to(srgb("ddd9cc"), (f.h, f.w, 3)) * (1 + .01 * f.noise(.2) + .008 * f.noise(.004))[..., None]
    return base, np.clip(.2 + .015 * f.noise(.05), .16, .26), .0000045 * f.noise(.008), {}


MAKERS = {k.__name__: k for k in (paving, edge_stone, tactile, tactile_bar, concrete, segment, wall_tile, wall_panel,
                                  vault, accent, steel, stone, porcelain)}


def mark(folder):
    """Boarding decal, 1024 x 2048 with alpha: two queue lanes with footprints and an arrow towards the door. Original artwork."""
    w, h = 1024, 2048
    x = ((np.arange(w, dtype=np.float32) + .5) / w * .6)[None, :]     # metres along the track
    y = ((np.arange(h, dtype=np.float32) + .5) / h * 1.2)[:, None]    # metres away from the train
    colour = np.zeros((h, w, 3), np.float32)
    alpha = np.zeros((h, w), np.float32)

    def paint(sd, tone, a=.94):
        nonlocal colour, alpha
        t = np.clip(-sd / .0012 + .5, 0, 1) * np.float32(a)
        colour = mix(colour, srgb(tone), np.where(alpha > 0, t, (t > 0).astype(np.float32)))
        alpha = np.maximum(alpha, t)

    def slab(cx, cy, a, b, r):
        qx, qy = np.abs(x - cx) - a / 2 + r, np.abs(y - cy) - b / 2 + r
        return np.hypot(np.maximum(qx, 0), np.maximum(qy, 0)) + np.minimum(np.maximum(qx, qy), 0) - r

    paint(slab(.3, .6, .58, 1.18, .04), "1d5f9c")
    paint(slab(.3, .6, .555, 1.155, .03), "eef2f3")
    paint(slab(.3, .6, .53, 1.13, .02), "1d5f9c")
    for cy in (.40, .74):
        for s in (-1, 1):
            cx = .3 + s * .068
            sole = np.sqrt(((x - cx - s * .004) / .75) ** 2 + (y - cy + .045) ** 2) - .058
            heel = np.sqrt(((x - cx) / .72) ** 2 + (y - cy - .085) ** 2) - .044
            waist = slab(cx, cy + .03, .05, .13, .02)
            paint(np.minimum(np.minimum(sole, heel), waist), "f3f5f4")
    head = np.maximum(np.abs(x - .3) * .75 + (.085 - y) * .66, y - .2)
    paint(np.minimum(np.maximum(head, .085 - y), slab(.3, .235, .06, .09, .002)), "f6c21c")
    wear = np.random.default_rng(7).standard_normal((h // 4, w // 4)).astype(np.float32)
    alpha *= np.clip(1.02 - .05 * np.abs(np.kron(wear, np.ones((4, 4), np.float32))), .8, 1)
    px = np.dstack([colour, alpha])[::-1]
    im = bpy.data.images.new("mark", width=w, height=h, alpha=True)
    im.pixels.foreach_set(np.ascontiguousarray(np.clip(px, 0, 1), dtype=np.float32).ravel())
    im.file_format = "PNG"
    im.filepath_raw = str(Path(folder) / "mark.png")
    im.save()
    bpy.data.images.remove(im)


def generate(folder, only=None):
    folder = Path(folder)
    folder.mkdir(parents=True, exist_ok=True)
    for i, (name, make) in enumerate(MAKERS.items()):
        if only and name not in only:
            continue
        f = Field(name, 4100 + i)
        base, rough, height, extra = make(f)
        write(folder, name, base, rough, height, span=SPAN[name], **extra)
        print("TEXTURE", name, f.w, f.h, f"rough {rough.min():.2f}..{rough.max():.2f}", flush=True)
    if not only or "mark" in only:
        mark(folder)


if __name__ == "__main__":
    import sys
    args = sys.argv[sys.argv.index("--") + 1:]
    generate(args[0], args[1:])
