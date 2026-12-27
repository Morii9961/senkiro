"""JR Central N700S 0-series custom geometry hooks.

Registers Shinkansen bogie (TDT207X/TTR7005X) and low-noise pantograph (+ acoustic barriers)
without modifying any file in common/. Builds aerodynamic lower body skirts with bogie cutouts,
full-wrap outer inter-car gangway fairings (全周ホロ), Dual Supreme Wing nose, and driving cab.
"""
from high_speed_bogie import high_speed_bogie
import kit
import nose
import panto
import roof
import underframe
from kit import BOTH, Batch

# Register N700S bogie and pantograph dynamically so common/ stays 100% untouched.
underframe.BOGIES["shinkansen"] = high_speed_bogie
roof.PANTO["shinkansen"] = panto.panto_shinkansen


def skirt_section_split():
    surface = nose.shell(5.4, 13.675)

    def edge(i):
        p = surface.point(0,i)
        return p.y, p.z

    return ([(1.24, 1.68), edge(11.4), edge(12)],
            [edge(12 + k / 5) for k in range(11)])


def add_aero_skirts(m, car):
    """Add N700S curved lower aerodynamic body skirts & underbody fairing covers with bogie cutouts."""
    rear, front = car["body"]["rear"], car["body"]["front"]
    bog_centers = car["bogies"]["centers"]
    cut_half = 1.82

    cuts = sorted((c - cut_half, c + cut_half) for c in bog_centers)
    spans = []
    cur = rear
    for c0, c1 in cuts:
        c0c, c1c = max(rear, c0), min(front, c1)
        if c0c > cur + 0.05:
            spans.append((cur, c0c, True))
        if c1c > c0c + 0.05:
            spans.append((c0c, c1c, False))
        cur = max(cur, c1c)
    if front > cur + 0.05:
        spans.append((cur, front, True))

    white_pts, grey_pts = skirt_section_split()
    y_apron, z_apron = white_pts[-1]

    for s in BOTH:
        for x0, x1, full in spans:
            r0_w = [(x0, y, s * z) for y, z in white_pts]
            r1_w = [(x1, y, s * z) for y, z in white_pts]
            if s > 0:
                m.strip("paint_white", r0_w, r1_w)
            else:
                m.strip("paint_white", r1_w, r0_w)
            if full:
                r0_g = [(x0, y, s * z) for y, z in grey_pts]
                r1_g = [(x1, y, s * z) for y, z in grey_pts]
                if s > 0:
                    m.strip("skirt_grey", r0_g, r1_g)
                else:
                    m.strip("skirt_grey", r1_g, r0_g)
                m.box("skirt_grey", (x0 + x1) / 2.0, 0.415, s * 1.05, x1 - x0, 0.04, 0.82)
                n_pan = max(1, int((x1 - x0) / 2.1))
                for i in range(1, n_pan):
                    sx = x0 + (x1 - x0) * i / n_pan
                    m.box("seam", sx, 0.60, s * 1.590, 0.008, 0.34, 0.015)
            else:
                lip = [(x0 + (x1-x0)*k/32, .545 + .15*abs(k/16-1)**12, s*(z_apron-.045)) for k in range(33)]
                m.strip("skirt_grey", [(x,y_apron,s*z_apron) for x,_,_ in lip], lip)
                # Dark rubber bogie-skirt trim lip along the arch edge at Y = y_apron (~0.96 m)
                m.box("rubber", (x0 + x1) / 2.0, y_apron, s * (z_apron - 0.004), x1 - x0, 0.022, 0.028, 0.006)
        b0, b1 = bog_centers[0] + cut_half, bog_centers[1] - cut_half
        if s > 0 and b1 > b0 + 0.5:
            m.box("skirt_grey", (b0 + b1) / 2.0, 0.43, 0.0, b1 - b0, 0.06, 2.86, 0.02)


def build_roof_skin(car, wing):
    """Continue the cab's first ring and derivative down the straight car.

    The grey band ends at v=4. The cubic at v=9 has height
    (3.40 + 4*3.25 + 2.56)/6 = 3.16 and meets the vertical side at Z=±1.68.
    Use the same six intervals per span as the nose on both sides of the split.
    """
    skin = Batch()
    for side in BOTH:
        previous = None
        for j in range(9 * 6 + 1):
            v = j / 6
            point = wing.point(0, v, side)
            normal = kit.xyz(wing.normal(0, v, side))
            pair = []
            for end in ("rear", "front"):
                p = kit.V((car["body"][end], point.y, point.z))
                wing.normals[kit.xyz(p)] = normal
                pair.append(p)
            if previous:
                quad = [previous[0], pair[0], pair[1], previous[1]]
                skin.face("roof_grey" if v <= 4 else "paint_white", quad if side > 0 else quad[::-1])
            previous = pair
    wing.emit(skin, "roof_skin")


def build_aero_skirts_node(car):
    """Emit curved lower aerodynamic body skirts & underbelly fairings in true coordinates."""
    m = Batch()
    add_aero_skirts(m, car)
    m.emit("aero_skirts")


def build_full_wrap_gangway(car):
    """N700S full-circumference outer inter-car aerodynamic diaphragm (全周ホロ).

    Closes the outer body perimeter smoothly at non-nose car ends (rear on lead cars, both ends on mid cars).
    """
    is_lead = bool(car.get("nose"))
    ends = [(-1, car["body"]["rear"])] if is_lead else [(-1, car["body"]["rear"]), (1, car["body"]["front"])]
    surface = nose.shell(5.4, 13.675)
    ring_half = [(p.z,p.y) for p in (surface.point(0, j / 4) for j in range(69))]
    # Full closed loop from top -> +Z -> bottom -> -Z -> top
    full_loop = [(y, z) for z, y in ring_half] + [(y, -z) for z, y in ring_half[-2:0:-1]]

    for d, x_end in ends:
        gw = Batch()
        # Smooth dark-grey flexible rubber aerodynamic shroud extending 0.25 m beyond car body end
        x0 = x_end
        x1 = x_end + d * 0.25
        # Slightly inset (0.992) so it sits flush with outer paint shoulder without exceeding body width!
        outer0 = [(x0, y, z * 0.994) for y, z in full_loop]
        outer1 = [(x1, y, z * 0.990) for y, z in full_loop]
        inner0 = [(x0, max(1.10, min(3.38, y * 0.96 + 0.08)), z * 0.92) for y, z in full_loop]
        inner1 = [(x1, max(1.10, min(3.38, y * 0.96 + 0.08)), z * 0.92) for y, z in full_loop]
        if d > 0:
            gw.join("gangway_wrap", outer0, outer1)
            gw.join("gangway_wrap", outer1, inner1)
        else:
            gw.join("gangway_wrap", outer1, outer0)
            gw.join("gangway_wrap", inner1, outer1)
        # Inter-car yaw damper bars at lower corners (visible in MyNavi 059!)
        for s in BOTH:
            gw.rod("cast", (x_end - d * 0.10, 0.72, s * 1.24), (x_end + d * 0.18, 0.72, s * 1.24), 0.036, 14)
        gw.emit("gangway_wrap_" + ("front" if d > 0 else "rear"), (x_end, 0.0, 0.0))


def build(car):
    """Hook called at the end of common/build.py to emit N700S bespoke assemblies."""
    with kit.plain():
        build_aero_skirts_node(car)
        build_full_wrap_gangway(car)
        wing = nose.shell(car["body"]["front"], car["nose"]["tipX"]) if car.get("nose") else nose.shell(5.4, 13.675)
        build_roof_skin(car, wing)
        if car.get("nose"):
            nose.build_nose_shell(wing, car)
            nose.build_cab(wing, car)
