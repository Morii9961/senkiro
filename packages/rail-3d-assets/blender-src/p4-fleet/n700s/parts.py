"""JR Central N700S 0-series custom geometry hooks.

Registers Shinkansen bogie (TDT207X/TTR7005X) and low-noise pantograph (+ acoustic barriers)
without modifying any file in common/. Builds aerodynamic lower body skirts with bogie cutouts,
full-wrap outer inter-car gangway fairings (全周ホロ), Dual Supreme Wing nose, and driving cab.
"""
import bogies
import kit
import nose
import panto
import roof
import underframe
from kit import BOTH, SIDES, Batch, rounded

# Register N700S bogie and pantograph dynamically so common/ stays 100% untouched.
underframe.BOGIES["shinkansen"] = bogies.bogie_shinkansen
roof.PANTO["shinkansen"] = panto.panto_shinkansen


def skirt_section_split():
    """Curved lower aerodynamic body-mount skirt split cleanly at V_APRON (Y = 0.780 m) to match nose.py."""
    # Upper white curve from v=0.78 (Y=1.240) to v=0.85 (Y=0.780)
    white_pts = [(y, z) for z, y in (nose.body_profile_pt(0.78 + (nose.V_APRON - 0.78) * k / 5.0) for k in range(6))]
    # Lower grey fairing curve from v=0.85 (Y=0.780) down to v=0.94 (Y=0.420)
    grey_pts = [(y, z) for z, y in (nose.body_profile_pt(nose.V_APRON + (0.94 - nose.V_APRON) * k / 6.0) for k in range(7))]
    return white_pts, grey_pts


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
                # Dark rubber bogie-skirt trim lip along the arch edge at Y = y_apron (~0.78 m)
                m.box("rubber", (x0 + x1) / 2.0, y_apron, s * (z_apron - 0.004), x1 - x0, 0.022, 0.028, 0.006)
        b0, b1 = bog_centers[0] + cut_half, bog_centers[1] - cut_half
        if b1 > b0 + 0.5:
            m.box("skirt_grey", (b0 + b1) / 2.0, 0.43, 0.0, b1 - b0, 0.06, 2.86, 0.02)


def add_roof_grey_band(m, car):
    """Light warm-grey roof center panel (characteristic N700S roof stripe between white shoulders)."""
    rear, front = car["body"]["rear"], car["body"]["front"]
    c = car["body"]["crown"]
    # Strip across Z in [-0.88, +0.88] sitting 3 mm proud of roof crown
    zs = [-0.88 + 1.76 * i / 12 for i in range(13)]
    r0 = [(rear, c["y"] - c["drop"] * (z / c["half"]) ** 2 + 0.003, z) for z in zs]
    r1 = [(front, c["y"] - c["drop"] * (z / c["half"]) ** 2 + 0.003, z) for z in zs]
    m.strip("roof_grey", r0, r1)


def body_extra(car, m, windows):
    """Hook called inside common/body.py before body_shell and side_glazing are emitted."""
    add_roof_grey_band(m, car)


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
    ring_half = [nose.body_profile_pt(j / 24.0) for j in range(25)]
    # Full closed loop from top -> +Z -> bottom -> -Z -> top
    full_loop = [(y, z) for z, y in ring_half] + [(y, -z) for z, y in ring_half[-2:0:-1]]

    for d, x_end in ends:
        gw = Batch()
        # Smooth dark-grey flexible rubber aerodynamic shroud extending 0.19 m beyond car body end
        x0 = x_end
        x1 = x_end + d * 0.19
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
        if car.get("nose"):
            n = car["nose"]
            wing = nose.DualSupremeWing(x_base=car["body"]["front"], x_tip=n["tipX"], bogie_x=car["bogies"]["centers"][1])
            nose.build_nose_shell(wing, car)
            nose.build_cab(wing, car)
