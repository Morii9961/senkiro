"""Cross-sections of every continuous part. Plain Python: Blender, pack.py and the manifest share it.

Points are (u, v) in metres, as Profile2 in world-3d-motion/src/track-geometry/profiles.ts: u to the
right looking along the line, v upwards, outward normal on the left of each edge.

Frames:
  track     u from the track centreline, v from rail top. Platform parts lie at u > 0; mirror for the other side.
  platform  u from the platform centreline, v from the walking surface. Points with |u| >= fixedHalfWidth
            move outwards by half of what the platform is wider than its nominal width.
  back      side platform, u from the back wall towards the track, v from the walking surface. Points
            beyond fixedHalfWidth move by the whole difference.
"""
from math import acos, asin, cos, hypot, pi, sin

PITCH = 12.0
ISLAND_WIDTH, SIDE_WIDTH = 7.2, 4.8
EDGE, SURFACE = 1.6, 1.1            # platform-plan.ts: PLATFORM_EDGE_M, PLATFORM_HEIGHT_M
TRAIN_HALF_WIDTH = 1.534            # platform-plan.ts: TRAIN_HALF_WIDTH_M
GUIDE = (.8, 1.1, 1.2)              # tactile blocks and their inner line, from the platform edge
CEILING, VAULT, SOFFIT = 3.05, 3.95, 4.1
VAULT_HALF = 1.5
LAMP = (2.87, 3.03)                 # ceiling light slot
BED, WALL = -.42, 2.35              # trackway floor and trackside wall
TRACK_SOFFIT = SURFACE + SOFFIT
TUNNEL_R, TUNNEL_Y = 3.0, 1.95
TWIN = 2.2                          # half the track spacing of the double box
WALKWAY = (1.9, .75)
STAIR_HALF = 1.7

# Metres covered by one repeat of the texture, across and along.
TILE = {
    "paving": (2.4, 2.4), "edge_stone": (1.2, 1.2), "tactile": (.3, .3), "tactile_bar": (.1, .3),
    "concrete": (3.0, 3.0), "segment": (3.15, 2.4), "wall_tile": (1.2, 1.2),
    "wall_panel": (2.4, 2.4), "vault": (2.4, 2.4), "accent": (.6, .6), "steel": (1.0, 1.0),
    "stone": (1.2, 1.2), "porcelain": (1.2, 1.2),
}


def circle(u, v, r, n=12):
    """Closed, clockwise."""
    return [(u + r * cos(-2 * pi * i / n), v + r * sin(-2 * pi * i / n)) for i in range(n)]


def rect(u0, v0, u1, v1, c=0):
    """Closed, clockwise, with chamfered corners."""
    if not c:
        return [(u0, v0), (u0, v1), (u1, v1), (u1, v0)]
    return [(u0, v0 + c), (u0, v1 - c), (u0 + c, v1), (u1 - c, v1),
            (u1, v1 - c), (u1, v0 + c), (u1 - c, v0), (u0 + c, v0)]


def strips(a, b, v, pitch=.1, gap=.01, deep=.014):
    """Linear metal ceiling from u=a down to u=b, seen from below."""
    n = max(1, round((a - b) / pitch))
    w = (a - b) / n
    out = [(a, v)]
    for i in range(n):
        u = a - (i + 1) * w
        if i < n - 1:
            out += [(u + gap / 2, v), (u + gap / 2, v + deep), (u - gap / 2, v + deep), (u - gap / 2, v)]
    return out + [(b, v)]


def nosing():
    out = [(EDGE, SURFACE - .07), (EDGE, SURFACE - .008), (EDGE + .003, SURFACE - .002), (EDGE + .008, SURFACE)]
    for i in range(4):
        u = EDGE + .014 + i * .012
        out += [(u, SURFACE), (u + .0015, SURFACE - .003), (u + .0045, SURFACE - .003), (u + .006, SURFACE)]
    return out + [(EDGE + .066, SURFACE)]


def ceiling_side():
    """From the fascia above the track to the vault, right-hand half."""
    out = [(ISLAND_WIDTH / 2, SOFFIT), (ISLAND_WIDTH / 2, CEILING + .006), (ISLAND_WIDTH / 2 - .006, CEILING)]
    out += strips(ISLAND_WIDTH / 2 - .02, LAMP[1] + .02, CEILING)
    return out + [(LAMP[1], CEILING)], [(LAMP[0], CEILING)] + strips(LAMP[0] - .02, VAULT_HALF + .03, CEILING) \
        + [(VAULT_HALF + .006, CEILING), (VAULT_HALF, CEILING + .006), (VAULT_HALF, CEILING + .16)]


SIDE_LAMP = .95                     # centre of the second light slot, from the back wall


def side_ceiling():
    """Flat ceiling of the side platform, right and left of its second light slot."""
    w = (LAMP[1] - LAMP[0]) / 2
    a = LAMP[0] - ISLAND_WIDTH / 2 + SIDE_WIDTH
    right = [(a, CEILING)] + strips(a - .02, SIDE_LAMP + w + .02, CEILING) + [(SIDE_LAMP + w, CEILING)]
    left = [(SIDE_LAMP - w, CEILING)] + strips(SIDE_LAMP - w - .02, .12, CEILING) + [(.1, CEILING)]
    return right, left


def vault(n=40):
    side, rise = VAULT_HALF + .17, .5
    r = (side * side + rise * rise) / (2 * rise)
    a = asin(side / r)
    arc = [(r * sin(a - 2 * a * i / n), VAULT - r + r * cos(a - 2 * a * i / n)) for i in range(n + 1)]
    low = CEILING + .16
    return [(VAULT_HALF, low), (side, low), *arc, (-side, low), (-VAULT_HALF, low)]


def ring(a0, a1, n):
    return [(TUNNEL_R * cos(a0 + (a1 - a0) * i / n), TUNNEL_Y + TUNNEL_R * sin(a0 + (a1 - a0) * i / n))
            for i in range(n + 1)]


def bed(left, right, centre=0):
    """Concrete slab with two rail plinths and a drain between them."""
    return [(left, BED)] + [(centre + u, v) for u, v in (
        (-1.13, BED), (-1.10, -.2), (-.36, -.2), (-.33, -.33), (.33, -.33), (.36, -.2), (1.10, -.2), (1.13, BED))] + [(right, BED)]


def rail(centre):
    """50 kgN proportions, as railProfile(): head 65 mm, height 153 mm."""
    k = [(-.0325, -.012), (-.028, -.002), (-.018, 0), (.018, 0), (.028, -.002), (.0325, -.012), (.0325, -.04),
         (.0075, -.052), (.0075, -.112), (.0635, -.14), (.0635, -.153), (-.0635, -.153), (-.0635, -.14),
         (-.0075, -.112), (-.0075, -.052), (-.0325, -.04)]
    return [(centre + u, v) for u, v in k]


def conductor(centre):
    """Rigid overhead conductor: aluminium T section holding the contact wire at 4.4 m."""
    w = centre
    return [(w - .045, 4.51), (w - .045, 4.518), (w + .045, 4.518), (w + .045, 4.51), (w + .012, 4.505), (w + .012, 4.44),
            (w + .02, 4.42), (w + .007, 4.41), (w + .005, 4.4), (w - .005, 4.4), (w - .007, 4.41), (w - .02, 4.42),
            (w - .012, 4.44), (w - .012, 4.505)]


GAUGE = 1.067 / 2 + .065 / 2
TRAYS = (3.62, 3.9, 4.18)           # heights of the cable ladders above rail top
SECTIONS = []


def add(key, node, frame, material, points, closed=False, fixed=None, sides=1, use=(), tile=None):
    pts = [(round(u, 4), round(v, 4)) for u, v in points]
    SECTIONS.append({"id": key, "node": node, "frame": frame, "material": material, "closed": closed,
                     "tileM": tile or TILE.get(material), "sides": sides, "fixedHalfWidthM": fixed,
                     "modules": list(use), "points": pts})


PLATFORM = ("island-bay", "side-bay", "island-stair", "island-lift", "island-end")
E = EDGE
add("edge-nosing", "edge_nosing", "track", "nosing", nosing(), use=PLATFORM)
add("edge-stone", "edge_stone", "track", "edge_stone", [(E + .066, SURFACE), (E + .37, SURFACE)], use=PLATFORM)
add("edge-drain", "edge_grates", "track", "drain",
    [(E + .37, SURFACE), (E + .376, SURFACE), (E + .376, SURFACE - .045), (E + .444, SURFACE - .045),
     (E + .444, SURFACE), (E + .45, SURFACE)], use=PLATFORM)
for i in range(4):
    u = E + .3835 + i * .0165
    add(f"edge-drain-bar-{i + 1}", "edge_grates", "track", "inox",
        rect(u - .0045, SURFACE - .024, u + .0045, SURFACE - .001, .001), True, use=PLATFORM)
add("edge-band", "edge_band", "track", "paving", [(E + .45, SURFACE), (E + GUIDE[0], SURFACE)], use=PLATFORM)
add("tactile-blocks", "tactile_tiles", "track", "tactile", [(E + GUIDE[0], SURFACE), (E + GUIDE[1], SURFACE)], use=PLATFORM)
add("tactile-inner-line", "tactile_tiles", "track", "tactile_bar", [(E + GUIDE[1], SURFACE), (E + GUIDE[2], SURFACE)], use=PLATFORM)
add("platform-side", "platform_side", "track", "concrete",
    [(E + .42, BED), (E + .42, .66), (E + .40, .68), (E + .05, .74), (E + .03, .76), (E + .03, SURFACE - .07), (E, SURFACE - .07)],
    use=PLATFORM)
for i, (v, r) in enumerate(((.52, .032), (.42, .026), (.34, .02))):
    add(f"platform-side-pipe-{i + 1}", "platform_side", "track", "service", circle(E + .36, v, r), True, use=PLATFORM)
h = ISLAND_WIDTH / 2 - GUIDE[2]
add("paving", "paving", "platform", "paving", [(-h, 0), (h, 0)], fixed=.01, use=("island-bay", "island-stair", "island-lift", "island-end"))
add("side-paving", "paving", "back", "paving", [(.12, 0), (SIDE_WIDTH - GUIDE[2], 0)], fixed=1, use=("side-bay",))
outer, inner = ceiling_side()
ISLANDS = PLATFORM[:1] + PLATFORM[2:]
add("ceiling-outer", "ceiling_panels", "platform", "ceiling", outer, fixed=2, sides=2, use=ISLANDS)
add("side-ceiling-outer", "ceiling_panels", "back", "ceiling", [(u - ISLAND_WIDTH / 2 + SIDE_WIDTH, v) for u, v in outer], fixed=1.5, use=("side-bay",))
add("ceiling-inner", "ceiling_panels", "platform", "ceiling", inner, fixed=2, sides=2, use=ISLANDS)
# Beside the stair opening the flat strip stops at the shaft and the vault is left out.
add("ceiling-stair", "ceiling_panels", "platform", "ceiling",
    [(LAMP[0], CEILING)] + strips(LAMP[0] - .02, STAIR_HALF + .14, CEILING) + [(STAIR_HALF + .12, CEILING), (STAIR_HALF + .12, CEILING + .1)],
    fixed=2, sides=2, use=("island-stair",))
add("ceiling-vault", "ceiling_vault", "platform", "vault", vault(), use=ISLANDS)
for name, pts in zip(("right", "left"), side_ceiling()):
    add(f"side-ceiling-{name}", "ceiling_panels", "back", "ceiling", pts, fixed=1.5 if name == "right" else None, use=("side-bay",))
# The back wall rises from the platform, so its points run down it: it faces +u.
add("back-wall-top", "back_wall", "back", "ceiling", [(.1, CEILING), (.1, 2.75)], use=("side-bay",))
add("back-wall-rail", "back_wall", "back", "inox", [(.1, 2.75), (.115, 2.75), (.115, 2.72), (.1, 2.72)], use=("side-bay",))
add("back-wall-panels", "back_wall", "back", "wall_panel", [(.1, 2.72), (.1, .32)], use=("side-bay",))
add("back-wall-skirting", "back_wall", "back", "stone_dark", [(.1, .32), (.112, .314), (.112, .008), (.12, 0)], use=("side-bay",))
TW = ("trackway-single",)
add("track-bed", "track_bed", "track", "concrete", bed(-WALL, E + .42), use=TW)
for s, name in ((-1, "left"), (1, "right")):
    add(f"rail-{name}", "track_rails", "track", "rail", rail(s * GAUGE), True, use=("trackway-single", "tunnel-circle"))
WALLS = [("trackside-upper", "concrete", [(0, TRACK_SOFFIT), (0, 3.3)]),
         ("trackside-cap", "inox", [(0, 3.3), (.03, 3.3), (.03, 3.26), (.02, 3.26)]),
         ("trackside-tile-upper", "wall_tile", [(.02, 3.26), (.02, 2.76)]),
         ("trackside-accent", "accent", [(.02, 2.76), (.024, 2.756), (.024, 2.604), (.02, 2.6)]),
         ("trackside-tile", "wall_tile", [(.02, 2.6), (.02, .92)]),
         ("trackside-ledge", "concrete", [(.02, .92), (.07, .9), (.07, BED)])]
for key, mat, pts in WALLS:
    add(key, "track_wall", "track", mat, [(-WALL + u, v) for u, v in pts], use=TW)
add("trackway-soffit", "track_soffit", "track", "concrete", [(E, TRACK_SOFFIT), (-WALL, TRACK_SOFFIT)], use=TW)
add("conductor-rail", "conductor_rail", "track", "alloy", conductor(0), True, use=("trackway-single", "tunnel-circle"))


def cables(prefix, wall, use, heights=TRAYS, face=lambda v: 0.0, sides=1):
    """Ladder rails and cables on a wall at u = wall, running along the tunnel. The arms are placed parts."""
    for j, v in enumerate(heights):
        w = wall + face(v)
        add(f"{prefix}-ladder-{j + 1}", "cable_runs", "track", "zinc", rect(w + .275, v, w + .28, v + .045), True, use=use, sides=sides)
        for i, r in enumerate((.026, .021, .03, .018, .024)[:5 - j]):
            add(f"{prefix}-cable-{j + 1}-{i + 1}", "cable_runs", "track", "cable" if i % 3 else "cable_grey",
                circle(w + .05 + i * .047, v + .006 + r, r, 10), True, use=use, sides=sides)


cables("trackside", -WALL, TW)
# Single circular tunnel. Six segments of 60 degrees; the texture carries joints and hand holes.
a = asin((TUNNEL_Y - BED) / TUNNEL_R)
chord = TUNNEL_R * cos(a)
add("tunnel-lining", "tunnel_wall", "track", "segment", ring(-a, pi + a, 96), use=("tunnel-circle",))
add("tunnel-bed", "track_bed", "track", "concrete", bed(-chord, chord), use=("tunnel-circle",))
wu, wv = WALKWAY
wall_u = lambda v: (TUNNEL_R ** 2 - (v - TUNNEL_Y) ** 2) ** .5  # noqa: E731
low = TUNNEL_Y - (TUNNEL_R ** 2 - wu ** 2) ** .5
add("tunnel-walkway", "walkway", "track", "concrete",
    [(wu, max(low, BED)), (wu, wv - .015), (wu + .015, wv), (wall_u(wv), wv)], use=("tunnel-circle",))
add("tunnel-handrail", "walkway", "track", "inox", circle(wall_u(1.75) - .09, 1.75, .019), True, use=("tunnel-circle",))
cables("tunnel", 0, ("tunnel-circle",), (1.35, 1.63, 1.91), lambda v: -wall_u(v + .06) + .01)
# Double box: tracks at u = -TWIN and +TWIN in the frame of the line between them.
BOX_WALL, BOX_TOP = TWIN + WALL, 4.9
DB = ("tunnel-box",)
add("box-lining", "tunnel_wall", "track", "concrete",
    [(BOX_WALL, BED), (BOX_WALL, BOX_TOP - .35), (BOX_WALL - .35, BOX_TOP), (-BOX_WALL + .35, BOX_TOP), (-BOX_WALL, BOX_TOP - .35), (-BOX_WALL, BED)],
    use=DB)
both = ("tunnel-box", "trackway-double")
for s, name in ((-1, "left"), (1, "right")):
    lo, hi = (-BOX_WALL, 0) if s < 0 else (0, BOX_WALL)
    add(f"box-bed-{name}", "track_bed", "track", "concrete", bed(lo, hi, s * TWIN), use=DB)
    lo, hi = (-TWIN - E - .42, 0) if s < 0 else (0, TWIN + E + .42)
    add(f"double-bed-{name}", "track_bed", "track", "concrete", bed(lo, hi, s * TWIN), use=("trackway-double",))
    for t, r in ((-1, "left"), (1, "right")):
        add(f"box-{name}-rail-{r}", "track_rails", "track", "rail", rail(s * TWIN + t * GAUGE), True, use=both)
    add(f"box-{name}-conductor", "conductor_rail", "track", "alloy", conductor(s * TWIN), True, use=both)
add("double-soffit", "track_soffit", "track", "concrete", [(TWIN + E, TRACK_SOFFIT), (-TWIN - E, TRACK_SOFFIT)], use=("trackway-double",))
cables("box", -BOX_WALL, DB, (2.7, 2.98, 3.26), sides=2)


def mirrored(points):
    return [(-u, v) for u, v in reversed(points)]


def sections(module):
    return [s for s in SECTIONS if module in s["modules"]]


def perimeter(points, closed):
    out = [0.0]
    for p, q in zip(points, points[1:] + (points[:1] if closed else [])):
        out.append(out[-1] + hypot(q[0] - p[0], q[1] - p[1]))
    return out


# Openings and occupied floor of the stair and lift bays, in bay coordinates (x along, z across).
# The stairs climb, so nothing cuts the floor.
OPENINGS = {
    "island-stair": {
        "floor": None,
        "ceiling": {"fromX": -3.6, "toX": 6.0, "halfWidthM": STAIR_HALF + .12},
        "footprint": {"fromX": -4.95, "toX": 6.0, "halfWidthM": 1.97},
    },
    "island-lift": {"floor": None, "ceiling": None, "footprint": {"fromX": -2.1, "toX": 1.63, "halfWidthM": 1.45}},
}

if __name__ == "__main__":
    for s in SECTIONS:
        us, vs = zip(*s["points"])
        print(f"{s['id']:24} {s['node']:16} {s['material']:12} {len(s['points']):3} u {min(us):.3f}..{max(us):.3f} v {min(vs):.3f}..{max(vs):.3f}")
