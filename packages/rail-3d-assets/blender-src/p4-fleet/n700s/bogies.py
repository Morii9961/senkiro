"""JR Central N700S high-speed bolsterless bogies (TDT207X / TTR7005X) and underfloor equipment.

Standard gauge 1,435 mm, wheelbase 2,500 mm, wheel diameter 860 mm (flange 27 mm below rail top).
Registered into common/underframe.BOGIES['shinkansen'] at import time without modifying common/.
"""
from math import cos, pi, sin

from kit import BOTH, Batch, rounded


def bogie_shinkansen(car, sign, label):
    """High-speed Shinkansen bolsterless bogie (TDT207X motor / TTR7005X trailer).

    Features:
    - Pressed H-frame with twin tubular crossbeams and light-grey anti-corrosion paint
    - Twin primary coil springs + vertical dampers at each axle box (wheelbase 2,500 mm)
    - Large twin diaphragm air springs + horizontal yaw dampers + active lateral actuator
    - Disc brake calipers (wheel-mounted on M, axle-mounted twin discs on T)
    - Traction motors & gearboxes on powered bogies (motors: true)
    """
    spec = car["bogies"]
    x = spec["centers"][0 if sign < 0 else 1]
    b = spec["wheelbase"] / 2.0  # 1.250 m (2,500 mm wheelbase)
    r = spec["wheel"] / 2.0      # 0.430 m (860 mm wheel diameter)
    zf = spec.get("frameZ", 1.04)
    is_motor = spec.get("motors", True)

    m = Batch()
    # Twin heavy tubular crossbeams + center traction link & lateral damper
    for d in BOTH:
        m.rod("bogie", (x + d * 0.32, 0.56, -zf), (x + d * 0.32, 0.56, zf), 0.088, 28)
    m.box("bogie", x, 0.56, 0.0, 0.62, 0.18, 0.72, 0.03, 3)
    # Center pin / bolsterless traction anchor
    m.rod("graphite", (x, 0.56, 0.0), (x, 0.86, 0.0), 0.13, 24)
    # Active lateral suspension actuator across center (N700S full-active damping!)
    m.rod("bogie_light", (x - 0.14, 0.72, -0.58), (x - 0.14, 0.72, 0.42), 0.055, 20)
    m.rod("inox", (x - 0.14, 0.72, 0.38), (x - 0.14, 0.72, 0.66), 0.026, 16)

    for s in BOTH:
        z = s * zf
        # Sleek dropped-center Shinkansen side frame spanning 2.50 m wheelbase
        half = [
            (0.0, 0.64), (0.44, 0.64), (0.68, 0.71), (b - 0.24, 0.78),
            (b + 0.24, 0.78), (b + 0.30, 0.73), (b + 0.30, 0.64),
            (b + 0.20, 0.61), (b - 0.22, 0.60), (0.64, 0.48), (0.44, 0.44), (0.0, 0.44),
        ]
        pts = half + [(-u, y) for u, y in half[::-1][1:-1]]
        loop = rounded([(x + u, y, 0) for u, y in pts] + [(x + pts[0][0], pts[0][1], 0)], 0.05, 4)[:-1]
        rows = [[(p[0], p[1], z + s * t) for p in loop] for t in (-0.082, 0.082)]
        m.join("bogie", rows[0], rows[1])
        m.face("bogie", rows[0][::-1])
        m.face("bogie", rows[1])

        # Large Shinkansen air spring (diaphragm + upper bolster plate)
        m.lathe(
            "rubber", (x, 0.64, z), (0, 1, 0),
            [(0.0, 0.20), (0.015, 0.255), (0.055, 0.285), (0.115, 0.290),
             (0.160, 0.265), (0.185, 0.225), (0.195, 0.225)], 40,
        )
        m.lathe("bogie_light", (x, 0.835, z), (0, 1, 0), [(0.0, 0.29), (0.02, 0.29), (0.024, 0.24), (0.06, 0.24)], 36)

        # Horizontal high-speed yaw damper (signature Shinkansen external hydraulic damper!)
        zq = s * (zf + 0.16)
        m.rod("bogie_light", (x - 0.46, 0.56, zq), (x + 0.06, 0.56, zq), 0.052, 20)
        m.rod("inox", (x + 0.04, 0.56, zq), (x + 0.48, 0.56, zq), 0.026, 16)
        for u in (x - 0.46, x + 0.48):
            m.rod("rubber", (u, 0.56, zq - 0.04), (u, 0.56, zq + 0.04), 0.052, 18)
            m.rod("cast", (u, 0.56, z), (u, 0.56, zq), 0.038, 16)

        # Axle boxes, twin primary coil springs, axle-beam guidance arms, and disc brake calipers
        for d in BOTH:
            u = x + b * d
            # Heavy cylindrical axle box + bolted bearing cover
            m.rod("bogie", (u, r, z - s * 0.13), (u, r, z + s * 0.12), 0.155, 32)
            m.rod("bogie_light", (u, r, z + s * 0.12), (u, r, z + s * 0.165), 0.140, 32, 0.122)
            for k in range(6):
                a = k * pi / 3.0
                m.rod("alloy", (u + 0.105 * cos(a), r + 0.105 * sin(a), z + s * 0.155),
                      (u + 0.105 * cos(a), r + 0.105 * sin(a), z + s * 0.175), 0.011, 6)
            # Twin helical primary coil springs flanking the axle box
            for t in BOTH:
                cx = u + t * 0.185
                m.rod("bogie", (cx, 0.50, z), (cx, 0.535, z), 0.088, 20)
                m.rod("bogie", (cx, 0.74, z), (cx, 0.775, z), 0.088, 20)
                m.tube(
                    "graphite",
                    [(cx + 0.068 * cos(i * pi / 6), 0.535 + 0.0042 * i, z + 0.068 * sin(i * pi / 6))
                     for i in range(49)],
                    0.016, 8,
                )
            # Primary vertical damper outside axle box
            vx = u + d * 0.22
            m.rod("bogie_light", (vx, 0.38, z + s * 0.10), (vx, 0.56, z + s * 0.10), 0.030, 14)
            m.rod("inox", (vx, 0.54, z + s * 0.10), (vx, 0.72, z + s * 0.10), 0.017, 12)
            # Axle-beam trailing arm pivoting inboard
            arm = [(u - d * 0.10, r + 0.06), (u - d * 0.56, 0.54), (u - d * 0.60, 0.47),
                   (u - d * 0.56, 0.41), (u - d * 0.10, r - 0.07)]
            m.solid("bogie", *[[(px, py, z + s * t) for px, py in arm] for t in (-0.048, 0.048)])
            m.rod("rubber", (u - d * 0.56, 0.48, z - s * 0.07), (u - d * 0.56, 0.48, z + s * 0.07), 0.062, 20)

            # High-speed disc brake caliper mounted on crossbeam acting on wheel/axle disc
            cal_x = u - d * 0.34
            m.box("cast", cal_x, r + 0.06, s * 0.72, 0.18, 0.24, 0.16, 0.025, 3)
            m.box("graphite", cal_x, r + 0.06, s * 0.66, 0.14, 0.18, 0.05, 0.01, 2)

            # Brake discs (visualized on axle/wheel inboard)
            if not is_motor:
                # Trailer bogie TTR7005X: twin axle-mounted ventilated brake discs
                for zd in (-0.34, 0.34):
                    m.rod("alloy", (u, r, zd - 0.032), (u, r, zd + 0.032), 0.305, 36)
                    m.rod("graphite", (u, r, zd - 0.012), (u, r, zd + 0.012), 0.310, 36)

    # Traction motors & parallel-cardan gearboxes on motor bogies (TDT207X)
    if is_motor:
        for d in BOTH:
            u = x + d * (b - 0.42)
            m.rod("bogie_light", (u, 0.46, -0.44), (u, 0.46, 0.30), 0.235, 32)
            for i in range(8):
                m.rod("graphite", (u, 0.46, -0.38 + i * 0.08), (u, 0.46, -0.355 + i * 0.08), 0.245, 32)
            # Gearbox enclosing axle & pinion
            m.rod("bogie", (x + d * b, r, 0.34), (x + d * b, r, 0.50), 0.24, 28)
            m.rod("bogie", (u, 0.46, 0.34), (u, 0.46, 0.50), 0.15, 24)

    return x, b, m.emit("bogie_" + ("rear" if sign < 0 else "front"), (x, 0, 0))
