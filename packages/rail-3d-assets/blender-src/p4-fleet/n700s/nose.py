"""J27 lead-car shell. Dimensions estimated from the views in p4-fleet-n700s.md."""
from math import cos, pi, sin

from kit import BOTH, Batch, V
from section_loft import Loft


def profile(x, z, y, lower):
    # Controls 3..5 shape the cab return, 6..8 the wing, 12 the apron.
    return x, list(zip(z, y, strict=True)) + lower


WALL = [(1.68, 1.24), (1.665, .96), (1.61, .67), (1.475, .42), (1.23, .38), (.62, .38), (0, .38)]
CROWN = [0, .28, .55, .77, .91, 1.01, 1.14, 1.36, 1.68, 1.68, 1.68]
BODY = [3.602, 3.595, 3.575, 3.552, 3.533, 3.516, 3.493, 3.46, 3.40, 3.25, 2.56]
# Turn the roof edge back under the cab, then roll out over the lamp housings.
CAB = [0, .28, .53, .72, .84, 1.14, 1.35, 1.39, 1.28, 1.34, 1.63]
HOOD = [0, .10, .19, .26, .34, .385, .51, .85, 1.32, 1.54, 1.65]


def shell(base, tip):
    return Loft([
        profile(base, CROWN, BODY, WALL),
        profile(5.95, CROWN, BODY, WALL),
        profile(6.95, [0, .28, .53, .72, .87, 1.00, 1.19, 1.50, 1.66, 1.44, 1.68],
                [3.60, 3.59, 3.54, 3.46, 3.33, 3.29, 3.31, 3.31, 3.22, 2.70, 2.21], WALL),
        profile(7.99, CAB, [3.47, 3.46, 3.42, 3.34, 3.16, 3.04, 3.04, 2.98, 2.14, 2.09, 1.96], WALL),
        profile(8.91, [0, .27, .51, .67, .76, .93, 1.025, 1.06, 1.07, 1.43, 1.63],
                [3.07, 3.06, 3.04, 2.96, 2.82, 2.76, 2.73, 2.65, 2.08, 2.04, 1.98], WALL),
        profile(9.65, [0, .15, .31, .45, .55, .66, .717, .76, .89, 1.44, 1.63],
                [2.58, 2.57, 2.54, 2.49, 2.47, 2.46, 2.44, 2.36, 2.02, 2.11, 2.03], WALL),
        profile(10.32, [0, .11, .20, .28, .35, .425, .465, .50, .73, 1.43, 1.64],
                [2.29, 2.28, 2.25, 2.23, 2.21, 2.20, 2.17, 2.08, 1.97, 2.18, 2.02], WALL),
        profile(11.08, HOOD, [2.09, 2.08, 2.07, 2.05, 2.03, 1.96, 1.90, 1.95, 2.10, 2.02, 1.82], WALL),
        profile(11.78, [0, .15, .28, .39, .55, .76, 1.06, 1.24, 1.39, 1.51, 1.58],
                [1.98, 1.97, 1.94, 1.83, 1.81, 1.78, 1.85, 1.97, 1.97, 1.89, 1.69],
                [(1.6,1.23), (1.59,.96), (1.54,.67), (1.42,.44), (1.20,.38), (.62,.38), (0,.38)]),
        profile(12.50, [0, .14, .30, .45, .58, .72, .91, 1.09, 1.27, 1.385, 1.49],
                [1.87, 1.86, 1.81, 1.75, 1.71, 1.68, 1.68, 1.69, 1.69, 1.64, 1.54],
                [(1.52,1.20), (1.52,.97), (1.48,.68), (1.33,.47), (1.10,.40), (.56,.38), (0,.38)]),
        profile(13.16, [0, .135, .27, .40, .535, .66, .795, .95, 1.095, 1.19, 1.26],
                [1.72, 1.71, 1.66, 1.61, 1.59, 1.58, 1.575, 1.555, 1.52, 1.46, 1.32],
                [(1.29,1.14), (1.29,.99), (1.24,.77), (1.085,.57), (.85,.455), (.44,.43), (0,.425)]),
        profile(tip, [0, .10, .20, .295, .38, .46, .54, .61, .67, .715, .75],
                [1.475, 1.47, 1.455, 1.43, 1.398, 1.365, 1.33, 1.285, 1.24, 1.19, 1.15],
                [(.77,1.10), (.76,1.05), (.72,.94), (.63,.80), (.46,.695), (.24,.64), (0,.635)]),
        (tip, [(0, 1.15)] * 18),
    ])


def limits(points):
    """Piecewise cubic, using measured boundaries at each station."""
    def curve(u):
        for i, (p, q) in enumerate(zip(points, points[1:])):
            if u <= q[0]:
                t = (u - p[0]) / (q[0] - p[0])
                a, b = points[max(0, i-1)], points[min(len(points)-1, i+2)]
                return tuple(p[j] + t*t*(3-2*t)*(q[j]-p[j]) + t*(1-t)*(q[0]-p[0])*(
                    (1-t)*(q[j]-a[j])/(q[0]-a[0]) - t*(b[j]-p[j])/(b[0]-p[0]))
                    for j in (1, 2))
    return curve


def trim(points, finish):
    return points[0][0], points[-1][0], limits(points), finish


def build_nose_shell(wing, car):
    skin, windows, trim_parts = Batch(), Batch(), Batch()
    wind = [(3.54,0,1.98), (3.59,0,2.04), (4.40,0,2.10), (4.55,0,2.02), (4.60,0,1.64), (4.63,0,.24)]
    side = [(3.04,3.14,3.34), (3.12,2.58,3.77), (3.24,2.29,4.01), (3.43,2.18,4.18),
            (3.83,2.19,4.29), (4.17,2.22,3.90), (4.44,2.23,3.08), (4.56,2.19,2.36)]
    # Compensate for the taper so the inner edge stays near |Z| = .96 m.
    pod = [(7.97,7.62,7.94), (8.03,7.03,8.47), (8.16,6.28,8.74), (8.30,6.01,8.78),
           (8.52,5.99,8.72), (8.76,6.06,8.44), (8.99,6.23,7.84),
           (9.16,6.40,7.07), (9.22,6.48,6.61)]
    roof = [(0,4.,4.), (.6,3.70,3.70), (1.05,2.65,2.65), (1.38,.15,.15)]
    # Follow the shallow skirt line in physical height as the tip folds under.
    apron = limits([(5.01,12.,17.), (6.,11.93,17.), (7.,11.70,17.), (8.,11.46,17.),
                    (9.,11.38,17.), (10.,11.29,17.), (10.43,11.29,17.), (10.65,11.32,17.),
                    (10.94,11.46,17.), (11.2,11.75,17.), (11.4,12.14,17.), (11.6,12.75,17.),
                    (11.7,13.26,17.), (11.8,14.26,17.), (11.84,15.31,17.), (11.85,15.98,17.),
                    (11.854,17.,17.)])

    def slot(u):
        t = (u-10.43)/.22
        return 14.51-.46*t, 14.78-.46*t

    grey = (skin, "skirt_grey")
    cuts = [trim(wind, (windows,"cab_glass")), trim(side, (windows,"side_glass")),
            trim(pod, (windows,"lamp_glass")),
            (0,1.38,lambda u: (0, limits(roof)(u)[1]), (skin, "roof_grey")),
            (0,5.01,lambda u: (12.,17.), None),
            (5.01,10.43,apron, grey),
            (10.43,10.65,lambda u: (apron(u)[0],slot(u)[0]), grey),
            (10.43,10.65,slot,(skin,"apron")),
            (10.43,10.65,lambda u: (slot(u)[1],17.), grey),
            (10.65,11.854,apron, grey)]
    wing.skin((skin, "paint_white"), cuts, steps=18)
    wing.emit(skin, "cab_front_assembly")
    wing.emit(windows, "cab_windscreen")
    for s in BOTH:
        for points, mat, radius in [(wind,"mask",.016), (side,"mask",.017), (pod,"frit",.005)]:
            a, b, span, _ = trim(points, None)
            us = [a + (b-a)*i/64 for i in range(64)] + [b]
            path = [(u,span(u)[1]) for u in us]
            if points is not wind:
                path += [(u,span(u)[0]) for u in us[::-1]]
            else:
                path.append((b,0))
                wing.seam(trim_parts, mat, [(a,i*span(a)[1]/16) for i in range(17)], s, radius)
            if points is not wind:
                path.append(path[0])
            wing.seam(trim_parts, mat, path, s, radius)
        # Removable coupling cover wraps round the front. Keep seams on the same surface.
        for start, end in [(9.48,10.11),(10.62,10.92)]:
            wing.seam(trim_parts, "seam", [(start+(end-start)*(i/60)**4, i*.185) for i in range(61)], s, .0027)
        wing.seam(trim_parts, "rubber", [(5.01*i/42, 12) for i in range(43)], s, .010)
        # Fixed cover above the recessed bogie opening.
        lip = [wing.point(5.01*i/50, 12, s) for i in range(51)]
        edge = [V((p.x, .545 + .12 * (abs(i/25-1)**14), p.z-s*.045)) for i,p in enumerate(lip)]
        trim_parts.strip("skirt_grey", lip, edge)
        lamps(wing, trim_parts, pod, s)
        stripes(wing, trim_parts, s)
    trim_parts.emit("cab_trim")
    wiper = Batch()
    for path, r in [([(4.67,0), (4.20,1.47)], .012), ([(4.54,.30),(3.98,1.67)], .016)]:
        (a,b),(c,d) = path
        wiper.tube("graphite", [wing.point(a+(c-a)*i/16, b+(d-b)*i/16,1)
                               + V((.025,.029,0)) for i in range(17)], r, 10)
    wiper.emit("cab_wiper_center")


def reflector_cup(m, center, axis):
    # Batch.lathe caps both ends. Keep the mouth open above the six LEDs and tail lens.
    u = axis.orthogonal().normalized()
    v = axis.cross(u)
    circle = [u*cos(pi*i/24) + v*sin(pi*i/24) for i in range(48)]
    profile = [("lamp_dish", .043, .089), ("lamp_dish", .054, .085),
               ("reflector", .060, .081), ("reflector", .060, .078),
               ("lamp_dish", .055, .077)]
    profile.extend(("lamp_mirror", r*r/.112 + .004, r) for r in (.075,.071,.067,.063,.059))
    profile.append(("lamp_dish", .010, .059))
    ring = [center - axis*.091 + p*.089 for p in circle]
    for material, depth, radius in profile:
        inner = [center + axis*depth + p*radius for p in circle]
        m.join(material, ring, inner)
        ring = inner


def lamps(wing, m, pod, s):
    head, tail = Batch(), Batch()
    f = limits(pod)
    lines = []
    for j in range(33):
        u = pod[0][0] + (pod[-1][0]-pod[0][0])*j/32
        a,b = f(u)
        rim = [wing.point(u, a+(b-a)*i/12, s) for i in range(13)]
        bowl = [p - V((.102,.234,0)) for p in rim]
        if lines:
            m.strip("reflector", lines[-1], bowl)
        for i in (0,-1):
            if lines:
                m.face("reflector", [lines[-1][i], last[i], rim[i], bowl[i]])
        if j in (0,32):
            m.strip("reflector", rim, bowl)
        lines.append(bowl)
        last = rim
    axis = V((1,.07,0)).normalized()
    # Two forward-facing stepped reflectors per side, six emitters per reflector.
    centers = [wing.point(8.30,v,s) - V((.074,.078,0)) for v in (6.77, 7.81)]
    for center in centers:
        reflector_cup(m, center, axis)
        m.lathe("lamp_dish",center,axis,[(.007,.059),(.010,.059)],32)
        for i in range(6):
            angle = pi*i/3
            p = center + axis*.011 + V((0,.039*cos(angle),.039*sin(angle)))
            m.lathe("reflector",p,axis,[(0,.019),(.012,.019),(.014,.016),(.007,.011)],24)
            head.lathe("head",p,axis,[(.006,.009),(.015,.007),(.018,.004)],20)
        tail.lathe("tail",center+axis*.012,axis,[(0,.023),(.021,.024),(.030,.020),(.034,.011)],32)
    # The lower reflector spans the cavity. Return light from the two lenses
    # with a pair of shallow, adjoining parabolic troughs under the cover.
    previous = None
    for j in range(33):
        u = 8.31 + (pod[-1][0]-8.31)*j/32
        a, b = f(u)
        row = []
        for i in range(33):
            p = wing.point(u, a+(b-a)*i/32, s)
            c = min(centers, key=lambda center: abs(center.z-p.z))
            x = p.x-c.x
            sag = (.132*(x-.012) - min(.086, abs(p.z-c.z))**2)**.5
            y = min(p.y-.012, c.y+.14*x-sag)
            row.append((p.x, y, p.z))
        if previous:
            m.strip("lamp_mirror", previous[::s], row[::s])
        previous = row
    label = "L" if s < 0 else "R"
    head.emit("light_head_" + label)
    tail.emit("light_tail_" + label)


def stripes(wing, m, s):
    root = [(4.60, 2.10, s*1.682), (5.40, 2.31, s*1.682), (5.40, 2.10, s*1.682)]
    m.face("paint_blue", root if s < 0 else root[::-1])
    # A split spear above the two body stripes below the crew door.
    for points in [[(0,1.8,2.04),(.48,1.90,2.04),(.96,2.036,2.04)],
                   [(0,1.64,1.74),(.33,1.73,1.74)],
                   [(0,2.10,2.31),(.65,2.10,2.34),(2.1,2.10,2.30),(3.85,2.155,2.160)]]:
        a,b,span,_ = trim(points,None)
        rows = []
        for i in range(49):
            u = a+(b-a)*i/48
            row = []
            low, high = span(u)
            for j in range(7):
                y = low + (high-low)*j/6
                lo, hi = 7, 12
                for _ in range(15):
                    v = (lo+hi)*.5
                    if wing.point(u,v).y > y:
                        lo = v
                    else:
                        hi = v
                row.append(wing.point(u,v,s)+wing.normal(u,v,s)*.002)
            if rows:
                m.strip("paint_blue", rows[-1], row)
            rows.append(row)


def build_cab(wing, car):
    """N700S driving cab based on MyNavi 2018-03-10 confirmation test train photos (014-018)."""
    xb = car["body"]["front"]
    floor_y = 1.92
    cab = Batch()
    cab.box("cab_floor", xb + 1.45, floor_y - 0.03, 0.0, 2.70, 0.06, 2.20, 0.01)

    part = Batch()
    for s in BOTH:
        part.box("cab_wall", xb + 0.04, 2.66, s * 0.90, 0.07, 1.48, 0.90, 0.01)
    part.box("cab_wall", xb + 0.04, 3.28, 0.0, 0.07, 0.24, 0.92, 0.01)
    door_b = Batch()
    door_b.box("cab_wall", xb + 0.04, 2.54, 0.0, 0.05, 1.24, 0.68, 0.008)
    door_b.box("inox", xb + 0.07, 2.52, -0.24, 0.02, 0.16, 0.04, 0.005)
    door_b.emit("cab_partition_door", (xb + 0.04, 2.54, 0.34), hinge="Y")
    part.emit("cab_partition")

    dx = xb + 2.20  # 7.60
    cab.box("cab_desk", dx, 2.26, 0.0, 0.72, 0.68, 1.72, 0.03, 3)
    cab.box("cab_desk", dx + 0.12, 2.62, 0.0, 0.62, 0.16, 1.66, 0.025, 3, tilt=0.22)
    cab.box("console", dx + 0.02, 2.73, 0.0, 0.34, 0.09, 1.54, 0.015, 3, tilt=0.55)
    for s in BOTH:
        cab.box("cab_desk", dx - 0.50, 2.38, s * 0.82, 0.85, 0.42, 0.28, 0.02, 3)
    cab.box("ivory", dx - 0.45, 2.61, -0.82, 0.20, 0.05, 0.07, 0.015, 3)
    for dz in (0.48, 0.64):
        cab.rod("graphite", (dx - 0.12, 2.62, dz), (dx - 0.18, 2.74, dz), 0.012, 12)
        cab.rod("rubber", (dx - 0.18, 2.74, dz - 0.04), (dx - 0.18, 2.74, dz + 0.04), 0.018, 14)

    cab.emit("cab_interior")

    mc = Batch()
    mc_pos = (dx - 0.30, 2.52, -0.58)
    mc.box("graphite", mc_pos[0], mc_pos[1] - 0.03, mc_pos[2], 0.20, 0.06, 0.18, 0.01)
    mc.rod("inox", (mc_pos[0], mc_pos[1], mc_pos[2] - 0.05), (mc_pos[0] - 0.06, mc_pos[1] + 0.09, mc_pos[2] - 0.05), 0.011, 12)
    mc.rod("inox", (mc_pos[0], mc_pos[1], mc_pos[2] + 0.05), (mc_pos[0] - 0.06, mc_pos[1] + 0.09, mc_pos[2] + 0.05), 0.011, 12)
    mc.rod("inox", (mc_pos[0] - 0.06, mc_pos[1] + 0.09, mc_pos[2] - 0.09), (mc_pos[0] - 0.06, mc_pos[1] + 0.09, mc_pos[2] + 0.09), 0.016, 16)
    mc.emit("cab_master_controller", mc_pos)

    seat = Batch()
    sx, sz = dx - 0.85, -0.12
    seat.rod("cast", (sx, floor_y, sz), (sx, floor_y + 0.36, sz), 0.07, 20)
    seat.box("cast", sx, floor_y + 0.02, sz, 0.42, 0.04, 0.42, 0.01)
    seat.box("cab_seat_cloth", sx + 0.04, floor_y + 0.42, sz, 0.48, 0.11, 0.50, 0.035, 3)
    seat.box("cab_seat_cloth", sx - 0.18, floor_y + 0.80, sz, 0.12, 0.68, 0.48, 0.035, 3, tilt=0.14)
    seat.box("cab_seat_cloth", sx - 0.24, floor_y + 1.18, sz, 0.09, 0.18, 0.28, 0.03, 3, tilt=0.10)
    for s in BOTH:
        seat.box("graphite", sx + 0.02, floor_y + 0.62, sz + s * 0.27, 0.34, 0.05, 0.06, 0.015, 2)
    seat.emit("cab_seat", (sx, floor_y, sz))

    ang = 0.62
    up_v = V((sin(ang), cos(ang), 0.0))
    n_v = V((-cos(ang), sin(ang), 0.0))

    mfd_l = Batch()
    c_l = V((dx - 0.12, 2.79, -0.34))
    mfd_l.panel("cab_aux", c_l + n_v * 0.012, (0, 0, 1), up_v, 0.28, 0.18)
    mfd_l.emit("cab_mfd_left")

    mfd_c = Batch()
    c_c = V((dx - 0.12, 2.79, 0.02))
    mfd_c.panel("cab_aux", c_c + n_v * 0.012, (0, 0, 1), up_v, 0.26, 0.20)
    mfd_c.emit("cab_mfd_center")

    mfd_r = Batch()
    c_r = V((dx - 0.14, 2.78, 0.38))
    mfd_r.panel("cab_aux", c_r + n_v * 0.012, (-0.18, 0, 0.98), up_v, 0.34, 0.20)
    mfd_r.emit("cab_mfd_right")
