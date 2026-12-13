"""E235-0 exterior. All dimensions relative to the coupler midpoint on top of rail."""
from math import pi, cos, sin
from geometry import (
    Mesh, CARS, SIDES, node, rounded, BODY, MATTE, GREEN, MASK, GLASS, ROOF,
    AC, SILVER, SEAL, DARK, STEEL, HEAD, TAIL, DEST
)


def pixels(mesh, x, y, bottom, w, h, sign, rows, reverse=False):
    cols = round(w/.057)
    for i in range(cols):
        for j in range(rows):
            density = (j+.5)/rows if reverse else 1-(j+.5)/rows
            noise = (i*13+j*17+i*j*3) % 23 / 23
            shade = max(.09, min(1, .38+1.5*density-noise*.78))
            mesh.side(GREEN, x+(i+.5-cols/2)*w/cols, y, bottom+(j+.5)*h/rows,
                      w/cols, h/rows, sign, tint=(shade,)*3)


def leaf(d):
    # Origin at the centre of the 36 mm section. Positive Y is outward.
    m = Mesh()
    m.box(SEAL, -d*.3125, 0, .925, .025, .036, 1.85)
    m.box(MATTE, d*.0125, 0, .425, .625, .036, .85)
    m.box(MATTE, d*.0125, 0, 1.81, .625, .036, .08)
    for k in (-1, 1):
        m.box(MATTE, d*.0125+k*.26375, 0, 1.31, .0975, .036, .92)
        m.side(GREEN, d*.0125+k*.26375, .0184, 1.31, .0975, .92, 1)
    m.pane(d*.0125, .018, 1.31, .43, .92, 1, GLASS, SEAL)
    pixels(m, d*.0125, .0184, .03, .625, .3, 1, 6, True)
    m.side(GREEN, d*.0125, .0184, .59, .625, .52, 1)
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
            pixels(m, x, s*1.475, 2.98, 1.30, .22, s, 4)
            m.box(STEEL, x, s*1.42, 1.115, 1.30, .11, .03)
            for d in (-1, 1):
                m.box(SEAL, x+d*.661, s*1.467, 2.055, .022, .016, 1.85)
            m.box(SEAL, x, s*1.463, 2.99, 1.30, .02, .02)
        for bay in template["windowBays"]:
            if bay["kind"] == "cab_and_crew_door":
                holes.append((7.91, 9.36))
                m.side(MATTE, 8.635, s*1.463, 2.165, 1.45, 2.07, s)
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
            m.side(BODY, x, s*1.475, 1.53, w, .8, s)
            m.side(MATTE, x, s*1.475, 3.055, w, .29, s)
            m.pane(x, s*1.475, 2.42, w, .98, s, GLASS, SEAL, .084)
            if bay["kind"].startswith("asymmetric"):
                m.box(MATTE, x+(.23 if x >= 0 else -.23), s*1.471, 2.42, .04, .008, .96)
                m.box(STEEL, x, s*1.473, 1.933, w-.12, .004, .014)
        cursor = start
        for a, b in sorted(holes)+[(end, end)]:
            if a-cursor > .0001:
                m.side(BODY, (a+cursor)/2, s*1.475, 2.165, a-cursor, 2.07, s)
            cursor = b


def carbody(root, lead):
    template = CARS["lead_tc_e235" if lead else "mid_standard"]
    a, b = -9.75, 9.36 if lead else 9.75
    center, length = (a+b)/2, b-a
    m = Mesh()
    m.box(MATTE, center, 0, 1.045, length, 2.79, .17)
    for s, _ in SIDES:
        m.face(MATTE, [(x, s*y, z) for x, y, z in
                       [(a, 1.395, .96), (a, 1.475, 1.13), (b, 1.475, 1.13), (b, 1.395, .96)]][::s])
        m.side(GREEN, center, s*1.475, 3.26, length, .12, s)
        m.box(ROOF, center, s*1.46, 3.335, length, .03, .03)
        for y in (1.14, 1.26):
            m.box(DARK, center, s*y, .91, length, .065, .10)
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
            m.box(ROOF, x, s*1.08, .66, 1.31, .03, .44)
            for j in range(6):
                m.box(DARK, x-.36 if i%2 else x+.36, s*1.105, .55+.047*j, .46, .025, .019)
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

def nose(root):
    m = Mesh()

    def rim(x, w, h, r):
        return [(x-(.033 if x > 9.36 else 0)*(v/1.24)**2, u, 2.235+v) for u, v in rounded(w, h, r, 7)]

    back = rim(9.36, 2.95, 2.77, .32)
    shoulder = rim(9.59, 2.94, 2.74, .34)
    lip = rim(9.737, 2.83, 2.62, .32)
    m.bridge(SILVER, back, shoulder)
    m.bridge(MATTE, shoulder, lip)
    # Pixel mosaic follows the curved bezel. More black is exposed near the LED.
    inner = rim(9.787, 2.46, 2.24, .235)
    for i, a in enumerate(lip):
        b, c, d = lip[i-1], inner[i-1], inner[i]
        cols = max(1, round(sum((v-w)**2 for v, w in zip(a, b))**.5/.049))

        def sample(u, v):
            return tuple((j*u+k*(1-u))*(1-v)+(l*u+p*(1-u))*v
                         for j, k, l, p in zip(a, b, d, c))

        for j in range(cols):
            for k in range(4):
                quad = [sample((j+u)/cols, (k+v)/4) for u, v in [(0, 0), (1, 0), (1, 1), (0, 1)]]
                shade = min(1, max(.04, 1.15-(quad[0][2]-1.35)*.39+
                                   ((j*31+k*7+i*11+j*k)%17-8)*.06))
                m.face(GREEN, quad, tint=(shade,)*3)
    m.face(MASK, [(9.736, y, z) for _, y, z in inner])
    m.bridge(MASK, inner, [(9.736, y, z) for _, y, z in inner])
    # Bow the windscreen in both axes, keep the wipers proud of the glass.
    def glass(y, z):
        return (9.82-.031*y*y-.026*(z-2.15)**2, y, z)

    for i in range(16):
        for j in range(6):
            m.face(GLASS, [glass(-1.156+.1445*(i+u), 1.48+.242*(j+v))
                           for u, v in [(0, 0), (1, 0), (1, 1), (0, 1)]])
    for s, side in SIDES:
        m.box(MASK, 9.777, s*.897, 3.12, .046, .536, .278)
        for mat, kind, z, height in [(HEAD, "head", 3.168, .103), (TAIL, "tail", 3.037, .039)]:
            lamp = Mesh()
            for i in range(6):
                lamp.box(mat, 0, (i-2.5)*.073, 0, .018, .063, height)
            lamp.emit(f"light_{kind}_{side}", root, (9.807, s*.897, z))
        m.rod(SEAL, (9.84, s*.95, 1.386), (9.85, s*.51, 2.09), .016)
        m.rod(MASK, (9.854, s*.28, 1.65), (9.854, s*.68, 2.49), .021)
        for j in range(2):
            m.box(DARK, 9.8, s*(.74+.16*j), 1.424, .056, .083, .061)
        # Faceted snowplough flares out from the coupler recess.
        for y0, y1, x0, x1 in [(.33, .98, 9.78, 9.72), (.98, 1.36, 9.72, 9.44)]:
            m.face(SILVER, [(x0-.11, s*y0, .215), (x1-.11, s*y1, .215),
                            (x1, s*y1, .957), (x0, s*y0, .957)][::s])
        m.face(SILVER, [(9.33, s*1.36, .215), (9.05, s*1.33, .37),
                        (9.05, s*1.33, .957), (9.44, s*1.36, .957)][::s])
        m.box(DARK, 9.27, s*.811, .74, .21, .93, .45)
        m.rod(SEAL, (9.76, .24*s, .71), (9.67, .21*s, .44), .037)
    m.box(DARK, 9.65, 0, .804, .54, .35, .27)
    m.box(STEEL, 9.944, 0, .804, .11, .425, .29, .031)
    m.box(SEAL, 9.994, .068, .804, .012, .157, .18)
    m.box(MATTE, 9.9, 0, .58, .16, .41, .1)
    m.emit("cab_front_assembly", root)
    sign = Mesh()
    sign.face(DEST, [(0, u, v) for u, v in rounded(1.095, .247, 0)],
              [(0, 0), (1, 0), (1, 1), (0, 1)])
    sign.emit("sign_dest_front", root, (9.798, 0, 3.119))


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
