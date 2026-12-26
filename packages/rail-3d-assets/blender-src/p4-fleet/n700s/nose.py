"""J27 lead-car shell. Dimensions estimated from the views in p4-fleet-n700s.md."""
from math import cos, pi, sin

from kit import BOTH, Batch, V
from section_loft import Loft


def profile(x, z, y, lower):
    # Controls 3..5 shape the cab return, 6..8 the wing, 12 the apron.
    return x, list(zip(z, y, strict=True)) + lower


WALL = [(1.68, 1.24), (1.665, .96), (1.61, .67), (1.475, .42), (1.23, .38), (.62, .38), (0, .38)]
CROWN = [0, .28, .55, .77, .91, 1.01, 1.14, 1.33, 1.55, 1.68, 1.68]
BODY = [3.602, 3.595, 3.575, 3.552, 3.533, 3.516, 3.493, 3.46, 3.39, 3.255, 2.43]
CAB = [0, .27, .5, .67, .79, .90, 1.02, 1.21, 1.50, 1.675, 1.68]
HOOD = [0, .17, .37, .54, .68, .80, .97, 1.19, 1.43, 1.615, 1.65]


def shell(base, tip):
    return Loft([
        profile(base, CROWN, BODY, WALL),
        profile(5.95, CROWN, BODY, WALL),
        profile(6.95, CAB, [3.571, 3.565, 3.52, 3.45, 3.32, 3.23, 3.22, 3.18, 3.06, 2.85, 2.25], WALL),
        profile(7.99, CAB, [3.43, 3.42, 3.37, 3.28, 3.09, 2.94, 2.89, 2.83, 2.68, 2.46, 2.09], WALL),
        profile(8.91, CAB, [3.05, 3.04, 3.01, 2.94, 2.81, 2.68, 2.61, 2.48, 2.35, 2.22, 2.02], WALL),
        profile(9.65, HOOD, [2.59, 2.58, 2.55, 2.51, 2.43, 2.33, 2.24, 2.18, 2.12, 2.05, 1.91], WALL),
        profile(10.32, HOOD, [2.27, 2.26, 2.20, 2.14, 2.05, 2.01, 2.02, 2.035, 2.00, 1.91, 1.78], WALL),
        profile(11.08, HOOD, [2.02, 2.01, 1.95, 1.89, 1.845, 1.84, 1.88, 1.90, 1.87, 1.79, 1.65], WALL),
        profile(11.78, [0, .15, .32, .49, .63, .78, .96, 1.16, 1.36, 1.51, 1.58],
                [1.87, 1.86, 1.81, 1.755, 1.72, 1.71, 1.75, 1.79, 1.77, 1.70, 1.56],
                [(1.6,1.23), (1.59,.96), (1.54,.67), (1.42,.44), (1.20,.38), (.62,.38), (0,.38)]),
        profile(12.50, [0, .14, .30, .45, .58, .72, .91, 1.09, 1.27, 1.385, 1.49],
                [1.76, 1.75, 1.70, 1.655, 1.64, 1.64, 1.655, 1.67, 1.645, 1.59, 1.46],
                [(1.52,1.20), (1.52,.97), (1.48,.68), (1.33,.47), (1.10,.40), (.56,.38), (0,.38)]),
        profile(13.16, [0, .135, .27, .40, .535, .66, .795, .95, 1.095, 1.19, 1.26],
                [1.645, 1.64, 1.60, 1.555, 1.525, 1.51, 1.495, 1.47, 1.425, 1.36, 1.26],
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
    wind = [(3.02,0,1.93), (3.12,0,2.00), (4.20,0,2.08), (4.32,0,1.94), (4.40,0,1.45), (4.44,0,.30)]
    side = [(2.02,3.97,4.25), (2.12,3.17,4.71), (2.25,2.54,4.91), (2.49,2.24,4.72),
            (2.86,2.16,4.32), (3.53,2.21,3.64), (4.10,2.29,2.91), (4.27,2.32,2.45)]
    pod = [(8.03,6.58,7.24), (8.18,5.99,7.88), (8.45,5.68,8.04), (8.85,5.60,7.81),
           (9.14,5.55,7.25), (9.38,5.56,6.51), (9.56,5.63,5.73)]
    roof = [(0,3.80,3.80), (.6,3.70,3.70), (1.05,2.65,2.65), (1.38,.15,.15)]
    cuts = [trim(wind, (windows,"cab_glass")), trim(side, (windows,"side_glass")),
            trim(pod, (windows,"lamp_glass")),
            (0,1.38,lambda u: (0, limits(roof)(u)[1]), (skin, "roof_grey")),
            (0,5.01,lambda u: (12.,17.), None),
            (5.01,12.,lambda u: (12. - min(1., (u-5.01)/5.)**2,17.), (skin,"skirt_grey"))]
    wing.skin((skin, "paint_white"), cuts, steps=18)
    wing.emit(skin, "cab_front_assembly")
    wing.emit(windows, "cab_windscreen")
    for s in BOTH:
        for points, mat, radius in [(wind,"mask",.028), (side,"mask",.030), (pod,"frit",.009)]:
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
        for start, end in [(9.75,10.16),(10.82,11.05)]:
            wing.seam(trim_parts, "seam", [(start+(end-start)*(i/60)**4, i*.20) for i in range(61)], s, .0027)
        wing.seam(trim_parts, "rubber", [(5.01*i/42, 12) for i in range(43)], s, .010)
        # Fixed cover above the recessed bogie opening.
        lip = [wing.point(5.01*i/50, 12, s) for i in range(51)]
        edge = [V((p.x, .545 + .12 * (abs(i/25-1)**14), p.z-s*.045)) for i,p in enumerate(lip)]
        trim_parts.strip("skirt_grey", lip, edge)
        lamps(wing, trim_parts, pod, s)
        stripes(wing, trim_parts, s)
    trim_parts.emit("cab_trim")
    wiper = Batch()
    for path, r in [([(4.50,0), (3.74,1.44)], .012), ([(4.22,1.40),(3.41,1.43)], .016)]:
        (a,b),(c,d) = path
        wiper.tube("graphite", [wing.point(a+(c-a)*i/16, b+(d-b)*i/16,-1)
                               + V((.025,.029,0)) for i in range(17)], r, 10)
    wiper.emit("cab_wiper_center")


def lamps(wing, m, pod, s):
    head, tail = Batch(), Batch()
    f = limits(pod)
    lines = []
    for j in range(33):
        u = pod[0][0] + (pod[-1][0]-pod[0][0])*j/32
        a,b = f(u)
        rim = [wing.point(u, a+(b-a)*i/12, s) for i in range(13)]
        bowl = [p - V((.024,.158,0)) for p in rim]
        if lines:
            m.strip("lamp_dish", lines[-1], bowl)
        for i in (0,-1):
            if lines:
                m.face("lamp_dish", [lines[-1][i], last[i], rim[i], bowl[i]])
        if j in (0,32):
            m.strip("lamp_dish", rim, bowl)
        lines.append(bowl)
        last = rim
    axis = V((1,.10,0)).normalized()
    for v in (6.35, 7.22):
        center = wing.point(8.42,v,s) - V((0,.060,0))
        m.lathe("inox",center,axis,[(-.076,.067),(.02,.067),(.026,.060),(.012,.057)],32)
        m.lathe("lens_dark",center,axis,[(-.025,.056),(.010,.056)],28)
        for i in range(6):
            angle = pi*i/3
            p = center + axis*.015 + V((0,.039*cos(angle),.039*sin(angle)))
            head.lathe("head",p,axis,[(0,.015),(.012,.014),(.015,.006)],16)
        tail.lathe("tail",center+axis*.020,axis,[(0,.023),(.014,.021),(.016,.01)],20)
    label = "L" if s < 0 else "R"
    head.emit("light_head_" + label)
    tail.emit("light_tail_" + label)


def stripes(wing, m, s):
    root = [(4.60, 2.10, s*1.682), (5.40, 2.31, s*1.682), (5.40, 2.10, s*1.682)]
    m.face("paint_blue", root if s < 0 else root[::-1])
    # A split spear above the two body stripes below the crew door.
    for points in [[(0,1.8,2.04),(.48,1.90,2.04),(.96,2.036,2.04)],
                   [(0,1.64,1.74),(.33,1.73,1.74)],
                   [(0,2.10,2.31),(.65,2.10,2.34),(2.1,2.08,2.23),(3.83,2.042,2.047)]]:
        a,b,span,_ = trim(points,None)
        rows = []
        for i in range(49):
            u = a+(b-a)*i/48
            row = []
            for y in span(u):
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
