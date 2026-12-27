"""Lower-frame-crossing diamond pantograph (PT4805-style, 下枠交差形) for Keihan 8000.

Cars 1 (8001) and 7 (8151) carry two pantographs each at x = ±6.10 m, contact height 5.10 m.
"""

from kit import BOTH, Batch, V, rounded, spline
from roof import camber


def build_one(car, cx, node_name, contact=5.10):
    m = Batch()
    roof_y = camber(car, 0.56)
    base_y = roof_y + 0.17
    knee_y = (base_y + contact - 0.14) / 2
    head_y = contact - 0.12
    # Four corrugated porcelain insulators + longitudinal base frame rails
    for dx in (-0.54, 0.54):
        for s in BOTH:
            x, z = cx + dx, s * 0.56
            m.box("cast", x, camber(car, 0.56) + 0.008, z, 0.18, 0.022, 0.18, 0.006)
            m.lathe(
                "insulator",
                (x, camber(car, 0.56) + 0.018, z),
                (0, 1, 0),
                [(0, 0.055)]
                + [
                    (0.018 + 0.024 * i + t, r)
                    for i in range(5)
                    for t, r in ((0, 0.048), (0.006, 0.078), (0.012, 0.078), (0.019, 0.050))
                ]
                + [(0.155, 0.045)],
                24,
            )
    for s in BOTH:
        z = s * 0.56
        m.rod("cast", (cx - 0.62, base_y, z), (cx + 0.62, base_y, z), 0.032, 16)
    for dx in (-0.54, 0.0, 0.54):
        m.rod("cast", (cx + dx, base_y, -0.56), (cx + dx, base_y, 0.56), 0.028, 16)
    # Central operating spring cylinder + damper bar
    m.rod("graphite", (cx - 0.30, base_y + 0.04, 0.0), (cx + 0.30, base_y + 0.04, 0.0), 0.044, 18)
    m.box("cast", cx, base_y + 0.03, 0.22, 0.34, 0.07, 0.18, 0.01, 2)

    # Lower crossed X-frame (signature 下枠交差形 silhouette)
    # Left lower arm goes from base (-0.30) to right knee (+0.82); right crosses from (+0.30) to left knee (-0.82).
    for s in BOTH:
        z_arm = s * 0.32
        z_off = 0.045 * s  # slight offset so crossing bars clear cleanly
        m.rod("cast", (cx - 0.28, base_y + 0.02, z_arm + z_off), (cx + 0.80, knee_y, z_arm * 0.62), 0.028, 16)
        m.rod("cast", (cx + 0.28, base_y + 0.02, z_arm - z_off), (cx - 0.80, knee_y, z_arm * 0.62), 0.028, 16)
        # Parallel stabilizer link rods flanking the crossing arms
        m.rod("inox", (cx - 0.42, base_y + 0.02, z_arm * 0.85), (cx + 0.64, knee_y, z_arm * 0.48), 0.013, 12)
        m.rod("inox", (cx + 0.42, base_y + 0.02, z_arm * 0.85), (cx - 0.64, knee_y, z_arm * 0.48), 0.013, 12)
        # Upper arms converging from both knees back to the collector head
        m.rod("cast", (cx - 0.80, knee_y, z_arm * 0.62), (cx, head_y, s * 0.28), 0.022, 14)
        m.rod("cast", (cx + 0.80, knee_y, z_arm * 0.62), (cx, head_y, s * 0.28), 0.022, 14)
    # Knee cross shafts and head cradle shaft
    for x_k, y_k, z_k in ((cx - 0.80, knee_y, 0.26), (cx + 0.80, knee_y, 0.26), (cx, head_y, 0.42)):
        m.rod("cast", (x_k, y_k, -z_k), (x_k, y_k, z_k), 0.026, 16)
    # Collector pan: twin graphite contact strips + down-curved copper horns
    for s in BOTH:
        m.box("cast", cx, head_y + 0.026, s * 0.40, 0.34, 0.028, 0.048, 0.008)
        for dx in (-0.13, 0.13):
            m.rod("cast", (cx + dx, head_y + 0.032, s * 0.40), (cx + dx, contact - 0.032, s * 0.40), 0.016, 12)
    for dx in (-0.13, 0.13):
        m.box("graphite", cx + dx, contact - 0.010, 0.0, 0.040, 0.020, 1.12, 0.005, 2)
        m.box("alloy", cx + dx, contact - 0.028, 0.0, 0.046, 0.018, 1.18, 0.005, 2)
        for s in BOTH:
            m.tube(
                "copper",
                spline(
                    [
                        (cx + dx, contact - 0.026, s * 0.56),
                        (cx + dx, contact - 0.032, s * 0.68),
                        (cx + dx, contact - 0.088, s * 0.81),
                        (cx + dx, contact - 0.185, s * 0.90),
                    ],
                    5,
                ),
                0.012,
                10,
            )
    m.emit(node_name, (cx, roof_y, 0.0))


def build(car):
    spec = car.get("keihanPanto")
    if not spec:
        return
    centers = spec["centers"]
    contact = spec.get("contact", 5.10)
    build_one(car, centers[0], "pantograph_main", contact)
    if len(centers) > 1:
        build_one(car, centers[1], "pantograph_second", contact)
    # High-voltage roof bus pipe connecting the two pantographs
    m = Batch()
    ry = camber(car, 0.72) + 0.05
    m.tube("rubber", rounded([(centers[0] - 0.35, ry, 0.72), (centers[1] + 0.35, ry, 0.72)], 0.04, 4), 0.016, 10)
    for x in (-4.8, -2.0, 0.0, 2.0, 4.8):
        m.box("cast", x, ry - 0.025, 0.72, 0.06, 0.05, 0.08, 0.008)
    m.emit("roof_bus_cable")
