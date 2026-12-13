"""E235-0 exterior. All dimensions relative to the coupler midpoint on top of rail."""
from math import pi, cos, sin
from geometry import (
    Mesh, CARS, SIDES, node, rounded, BODY, MATTE, GREEN, MASK, GLASS, ROOF,
    AC, SILVER, SEAL, DARK, STEEL, HEAD, TAIL, DEST
)


def sill(m, x, s, w):
    # Small return below the window. Leave the 36 mm door pocket unobstructed.
    profile = [(1.459, 1.13), (1.469, 1.55), (1.475, 1.79),
               (1.475, 1.828), (1.469, 1.845), (1.475, 1.853), (1.475, 1.93)]
    for (y0, z0), (y1, z1) in zip(profile, profile[1:]):
        a, b = x-s*w/2, x+s*w/2
        m.face(BODY, [(a, s*y0, z0), (a, s*y1, z1), (b, s*y1, z1), (b, s*y0, z0)])


def leaf(d):
    # Origin at the centre of the 36 mm section. Positive Y is outward.
    m = Mesh()
    m.box(SEAL, -d*.3125, 0, .925, .025, .036, 1.85)
    m.box(MATTE, d*.0125, 0, .425, .625, .036, .85)
    m.box(MATTE, d*.0125, 0, 1.81, .625, .036, .08)
    for k in (-1, 1):
        m.box(MATTE, d*.0125+k*.26375, 0, 1.31, .0975, .036, .92)
        m.side(GREEN, d*.0125+k*.26375, .0184, 1.31, .0975, .92, 1)
    m.pane(d*.0125, .018, 1.31, .43, .92, 1, GLASS, SEAL, corner=GREEN)
    m.face(GREEN, [(d*.0125-u, .0184, .44+v) for u, v in rounded(.625, .82, 0)],
           [(0, .922), (1, .922), (1, .615), (0, .615)])
    m.box(SEAL, d*.0125, .0186, .842, .43, .001, .014)
    m.side(GREEN, d*.0125, .0184, 1.81, .625, .08, 1)
    m.box(STEEL, d*.0125, .0188, .027, .625, .002, .009)
    return m


def doors(root, template):
    group = node("doors_group", root)
    shared = {}
    for s, side in SIDES:
        for i, center in enumerate(template["doorCentersXMm"], 1):
            for d, suffix in [(1, "a"), (-1, "b")]:
                name = f"door_{side}{i}_{suffix}"
                at = (center/1000+d*.325, s*1.435, 1.13)
                if s*d not in shared:
                    obj = leaf(s*d).emit(name, group, at)
                    shared[s*d] = obj.data
                else:
                    obj = node(name, group, at, shared[s*d])
                obj.rotation_euler.z = 0 if s == 1 else pi
                obj["slideX"] = d*.65


def wall(m, template, start, end):
    for s, _ in SIDES:
        holes = []
        for mm in template["doorCentersXMm"]:
            x = mm/1000
            if not start < x < end:
                continue
            holes.append((x-.65, x+.65))
            m.side(DARK, x, s*1.475, 3.0055, 1.30, .051, s)
            m.face(GREEN, [(x-s*u, s*1.475, 3.163+v) for u, v in rounded(1.30, .264, 0)],
                   [(0, .61), (2, .61), (2, .787), (0, .787)])
            m.box(STEEL, x, s*1.42, 1.115, 1.30, .11, .03)
            for d in (-1, 1):
                m.box(SEAL, x+d*.661, s*1.467, 2.055, .022, .016, 1.85)
            m.box(SEAL, x, s*1.463, 2.99, 1.30, .02, .02)
        for bay in template["windowBays"]:
            if bay["kind"] == "cab_and_crew_door":
                holes.append((7.91, 9.36))
                m.side(MATTE, 8.635, s*1.463, 2.165, 1.45, 2.07, s)
                m.box(STEEL, 7.916, s*1.466, 2.165, .012, .017, 2.07)
                m.side(SEAL, 8.22, s*1.464, 2.08, .58, 1.87, s)
                m.side(BODY, 8.22, s*1.465, 2.08, .55, 1.84, s)
                for x, w in [(8.22, .42), (9, .62)]:
                    m.pane(x, s*1.475, 2.46, w, .91, s, GLASS, MASK)
                m.box(STEEL, 8.43, s*1.47, 1.87, .04, .01, .19)
                continue
            x, w = bay["xCenterMm"]/1000, bay["widthMm"]/1000
            if not start < x < end:
                continue
            holes.append((x-w/2, x+w/2))
            sill(m, x, s, w)
            m.side(MATTE, x, s*1.474, 3.055, w, .29, s)
            m.pane(x, s*1.475, 2.42, w, .98, s, GLASS, SEAL, .12, corner=BODY)
            if bay["kind"].startswith("asymmetric"):
                m.box(MATTE, x+(.23 if x >= 0 else -.23), s*1.471, 2.42, .04, .008, .96)
                m.box(STEEL, x, s*1.473, 1.933, w-.12, .004, .014)
        cursor = start
        for a, b in sorted(holes)+[(end, end)]:
            if a-cursor > .0001:
                sill(m, (a+cursor)/2, s, a-cursor)
                m.side(BODY, (a+cursor)/2, s*1.475, 2.42, a-cursor, .98, s)
                m.side(MATTE, (a+cursor)/2, s*1.473, 3.055, a-cursor, .29, s)
            cursor = b


def carbody(root, lead):
    template = CARS["lead_tc_e235" if lead else "mid_standard"]
    a, b = -9.75, 9.36 if lead else 9.75
    center, length = (a+b)/2, b-a
    m = Mesh()
    m.box(MATTE, center, 0, 1.045, length, 2.79, .17)
    for s, _ in SIDES:
        m.face(MATTE, [(x, s*y, z) for x, y, z in
                       [(a, 1.395, .96), (a, 1.459, 1.13), (b, 1.459, 1.13), (b, 1.395, .96)]][::s])
        m.side(MATTE, center, s*1.474, 3.26, length, .12, s)
        m.side(MASK, 0, s*1.475, 3.24, .63, .124, s)
        m.box(ROOF, center, s*1.466, 3.32, length, .018, .017)
        m.box(ROOF, center, s*1.46, 3.335, length, .03, .03)
        for y in (1.14, 1.26):
            m.box(DARK, center, s*y, .91, length, .065, .10)
    if lead:
        m.box(MATTE, 9.338, 0, 2.145, .039, 2.92, 2.34)
    roof(m, a, b, 24)
    wall(m, template, a, b if lead else 3.12)
    if not lead:
        # The alternative panel is exported in a separate scene, not overlaid.
        for variant, key in [("standard", "mid_standard"), ("car10", "mid_t_car10")]:
            panel = Mesh()
            wall(panel, CARS[key], 3.12, b)
            panel.emit("side_"+variant, root)
    for i, x in enumerate([-4.7, -3.1, -1.32, .65, 2.67, 4.5]):
        m.box(DARK, x, 0, .655, 1.45, 2.13, .54, .06)
        for s, _ in SIDES:
            m.box(DARK, x, s*1.08, .66, 1.31, .03, .44)
            for j in range(6):
                m.box(SEAL, x-.36 if i%2 else x+.36, s*1.105, .55+.047*j, .46, .025, .019)
    if lead:
        for x, r, h in [(7.93, .048, .166), (8.48, .033, .19)]:
            m.rod(AC, (x, 0, 3.615), (x, 0, 3.62+h), r, 12)
            m.box(AC, x, 0, 3.62+h, .18, .094, .04, .025)
    m.emit("body_shell", root)
    doors(root, template)


def roof(m, a, b, n):
    p = [(1.475*cos(pi*i/n), 3.32+.30*sin(pi*i/n)) for i in range(n+1)]
    for i in range(n):
        m.face(ROOF, [(x, *p[j]) for x, j in ((a, i), (a, i+1), (b, i+1), (b, i))])
    for x, d in ((a, -1), (b, 1)):
        m.face(ROOF, [(x, y, z) for y, z in p[::d]])


def gear(root):
    wheels = None
    for x, name in [(6.9, "bogie_front"), (-6.9, "bogie_rear")]:
        m = Mesh()
        m.box(DARK, 0, 0, .555, .61, 2.22, .34)
        for s, _ in SIDES:
            y = s*.935
            m.box(DARK, 0, y, .53, 2.64, .25, .23, .08)
            for i in range(4):
                m.rod(SEAL if i%2 else DARK, (0, y, .65+i*.06), (0, y, .71+i*.06), .30-i*.015, 16)
            for u in (-1.05, 1.05):
                m.box(DARK, u, y, .44, .46, .38, .30, .075)
                m.rod(ROOF, (u, s*1.11, .43), (u, s*1.15, .43), .133, 16)
                m.rod(STEEL, (u*.49, y, .59), (u*.86, y, .87), .05)
                for i in range(6):
                    m.rod(DARK, (u+.092*cos(i*pi/3), s*1.15, .43+.092*sin(i*pi/3)),
                          (u+.092*cos(i*pi/3), s*1.169, .43+.092*sin(i*pi/3)), .017, 5)
        bogie = m.emit(name, root, (x, 0, 0))
        if not wheels:
            m = Mesh()
            m.rod(DARK, (0, -1, 0), (0, 1, 0), .099, 16)
            for s, _ in SIDES:
                for y, r, d, mat in [(.565, .43, .126, STEEL), (.64, .38, .046, DARK),
                                     (.7, .21, .08, ROOF)]:
                    m.rod(mat, (0, s*(y-d/2), 0), (0, s*(y+d/2), 0), r, 28)
            wheels = m.emit("wheelset_1", bogie, (1.05, 0, .43)).data
        else:
            node("wheelset_1", bogie, (1.05, 0, .43), wheels)
        node("wheelset_2", bogie, (-1.05, 0, .43), wheels)


def gangway(root, d):
    m = Mesh()
    m.box(MATTE, d*9.735, 0, 2.225, .03, 2.94, 2.19)
    for i in range(5):
        m.box(SEAL if i%2 else DARK, d*(9.775+i*.05), 0, 2.18, .05,
              1.28-i%2*.105, 2.21-i%2*.065)
    m.box(DARK, d*9.74, 0, .79, .52, .27, .25)
    m.emit("gangway_front" if d > 0 else "gangway_rear", root)


def hvac(root):
    m = Mesh()
    m.box(ROOF, 0, 0, 3.673, 4.38, 2.05, .16, .14)
    m.box(AC, 0, 0, 3.871, 4.28, 1.99, .31, .16)
    for s, _ in SIDES:
        for x in (-1.36, 0, 1.36):
            m.box(DARK, x, s*.996, 3.872, 1.2, .012, .198)
            for i in range(4):
                m.box(AC, x, s*1.008, 3.81+i*.042, 1.2, .016, .016)
        m.rod(DARK, (s*1.04, 0, 4.024), (s*1.04, 0, 4.03), .69, 28)
        for i in range(-8, 9):
            m.box(AC, s*1.04+i*.075, 0, 4.033, .017, 2*(.69**2-(i*.075)**2)**.5, .006)
    m.emit("hvac_au737_center", root)


def pantograph(root, raised):
    m = Mesh()
    z = 1.56 if raised else .33
    for s, _ in SIDES:
        for x in (-.68, .68):
            m.rod(SILVER, (x, s*.42, -.03), (x, s*.42, .12), .08)
        m.box(DARK, 0, s*.42, .135, 1.63, .085, .06)
        m.rod(AC, (-.64, s*.31, .14), (.86, s*.14, z*.52+.07), .04)
        m.rod(DARK, (.86, s*.14, z*.52+.07), (-.36, s*.04, z-.06), .03)
        m.rod(AC, (-.36, .65*s, z-.04), (-.36, .91*s, z-.17), .021)
    m.box(DARK, -.36, 0, z-.035, .19, 1.38, .07)
    m.emit("pantograph_main" if raised else "pantograph_reserve", root,
           (6.65 if raised else -6.65, 0, 3.62))

def apron(m, far=False):
    # Folded lower beam with a continuous recessed section below the coupler.
    outline = [(-1.255, .605), (-.64, .605), (-.5, .455), (.5, .455),
               (.64, .605), (1.255, .605), (1.255, .252), (1.16, .162),
               (-1.16, .162), (-1.255, .252)]
    def section(x):
        return [(x-.29*max(abs(y)-.7, 0), y, z) for y, z in reversed(outline)]
    m.solid(DARK if far else SILVER, section(9.21), section(9.731))
    if far:
        m.box(DARK, 9.77, 0, .79, .46, .31, .24)
        return
    m.box(SEAL, 9.24, 0, .85, .33, 2.38, .44)
    m.box(DARK, 9.605, 0, .77, .65, .31, .22)
    m.box(ROOF, 9.907, 0, .784, .106, .303, .218, .028)
    m.box(DARK, 9.963, -.066, .784, .074, .14, .129)
    m.rod(SEAL, (9.96, .061, .79), (9.973, .061, .79), .059, 16)
    m.rod(STEEL, (9.975, .061, .79), (9.987, .061, .79), .023, 12)
    m.box(DARK, 9.81, 0, .632, .253, .454, .065)
    m.box(STEEL, 9.751, 0, .554, .072, .82, .04)
    for s in (-1, 1):
        m.box(DARK, 9.51, s*.414, .71, .46, .091, .312)
        m.box(ROOF, 9.755, s*.414, .743, .052, .11, .181)
        m.rod(SEAL, (9.78, s*.414, .762), (9.79, s*.414, .762), .033)
        m.rod(DARK, (9.53, s*.60, .58), (9.48, s*.70, 1.02), .06)
        m.rod(SEAL, (9.505, s*.94, .535), (9.505, s*.94, 1.04), .09)
        for i in range(3):
            y = s*(.175+.04*i)
            m.rod(DARK, (9.91, y, .902), (9.92, y, .701), .016)
        m.rod(STEEL, (9.89, s*.12, .914), (9.89, s*.12, .96), .024)


def nose(root):
    m = Mesh()

    def rim(x, w, h, r, z):
        return [(x-.026*(max(0, abs(u)-1.06)/.415)**2, u, z+v) for u, v in rounded(w, h, r, 9)]

    # Shallow green surround and projecting lower lip. Keep a single dark brow.
    back = rim(9.36, 2.95, 2.66, .32, 2.29)
    shoulder = rim(9.69, 2.932, 2.647, .406, 2.29)
    lip = rim(9.820, 2.89, 2.526, .392, 2.345)
    inner = rim(9.807, 2.728, 2.323, .311, 2.39)
    reveal = rim(9.754, 2.706, 2.283, .298, 2.401)
    m.bridge(GREEN, back, shoulder)
    m.bridge(GREEN, shoulder, lip)
    m.bridge(GREEN, lip, inner)
    m.bridge(MASK, inner, reveal)
    m.face(MASK, [(9.718, y, z) for _, y, z in reveal])
    m.bridge(MASK, reveal, [(9.718, y, z) for _, y, z in reveal])
    for s in (-1, 1):
        m.box(GREEN, 9.541, s*.866, 1.089, .354, 1.09, .258, .077)
    m.box(GREEN, 9.541, 0, 1.136, .354, .644, .164, .045)
    m.box(SEAL, 9.721, 0, 1.076, .015, .146, .018)
    # Three repeats of a staggered halftone texture below the glass, clipped to the chin.
    for i in range(40):
        def point(k, top):
            y = (k-20)*.0674
            z = 2.02 if top else 1.335+max(0, abs(y)-1.204)**2*4.32
            return (9.781-.026*(y/1.45)**2, y, z), (k*3/40, .125+(z-1.335)*.62)
        verts, uv = zip(point(i, False), point(i+1, False), point(i+1, True), point(i, True))
        m.face(GREEN, verts, uv)
    m.box(SEAL, 9.769, 0, 1.316, .015, 2.35, .027)
    m.box(GREEN, 9.772, 0, 1.255, .055, 2.346, .078, .021)

    # Recessed rubber gasket, metal divider and the slightly curved screen.
    m.box(DARK, 9.769, 0, 3.185, .042, 2.703, .053)
    m.box(SEAL, 9.751, 0, 2.166, .061, 2.69, .067)
    m.box(DARK, 9.768, 0, 2.126, .049, 2.652, .023)
    for s, side in SIDES:
        m.box(DARK, 9.756, s*1.321, 2.666, .038, .04, 1.015)
        m.box(MASK, 9.766, s*.912, 3.348, .023, .149, .155, .011)
        for mat, kind, z in [(HEAD, "head", 3.375), (TAIL, "tail", 3.287)]:
            lamp = Mesh()
            for i in range(4):
                for j in (-1, 0, 1):
                    lamp.box(mat, 0, (i-1.5)*.029, j*.027, .009, .024, .023)
            lamp.emit(f"light_{kind}_{side}", root, (9.782, s*.912, z))
    # A dark fascia behind the glass keeps the view shallow without modelling a full cab.
    m.box(ROOF, 9.732, 0, 2.32, .012, 2.46, .228)
    m.box(STEEL, 9.739, .33, 2.446, .006, 1.58, .015)
    m.box(SEAL, 9.731, -.91, 2.654, .013, .427, .782)
    m.box(ROOF, 9.742, -.91, 2.678, .008, .37, .682)
    m.box(SEAL, 9.748, -.91, 2.744, .004, .337, .436)
    m.box(AC, 9.744, .41, 2.428, .007, 1.143, .013)
    for y in (-.18, .175, .796):
        m.box(SEAL, 9.747, y, 2.369, .007, .105, .036)
    for y in (-.588, .815):
        m.box(AC, 9.739, y, 2.717, .008, .026, .842)
    def glass(y, z):
        return (9.787-.019*y*y-.022*(z-2.64)**2, y, z)
    for i in range(16):
        for j in range(6):
            m.face(GLASS, [glass(-1.30+.1625*(i+u), 2.196+.16*(j+v))
                           for u, v in [(0, 0), (1, 0), (1, 1), (0, 1)]])
    for i in range(2):
        x = 9.797+i*.009
        y = .204+i*.635
        m.rod(SEAL, (x, y, 2.051), (x, y-.419, 2.29), .011)
        m.rod(MASK, (x+.009, y-.957, 2.31), (x+.009, y-.103, 2.285), .014)
        m.rod(DARK, (x-.049, y, 2.051), (x+.005, y, 2.051), .029, 12)
    m.rod(SEAL, (9.808, .851, 2.053), (9.808, 1.222, 2.639), .012)
    m.rod(MASK, (9.807, 1.222, 2.415), (9.807, 1.222, 2.89), .013)
    m.box(MASK, 9.746, 0, 3.346, .044, 1.327, .246)
    apron(m)
    m.emit("cab_front_assembly", root)
    sign = Mesh()
    sign.face(DEST, [(0, u, v) for u, v in rounded(1.26, .21, 0)],
              [(0, 0), (1, 0), (1, 1), (0, 1)])
    sign.emit("sign_dest_front", root, (9.776, 0, 3.344))


def exterior(lead):
    root = node("e235_lead_lod0" if lead else "e235_mid_lod0")
    carbody(root, lead)
    gear(root)
    hvac(root)
    gangway(root, -1)
    if lead:
        nose(root)
    else:
        gangway(root, 1)
        pantograph(root, True)
        pantograph(root, False)
    return root
