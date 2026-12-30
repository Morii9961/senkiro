"""Meitetsu 2000 series uSKY 2+2 reclining saloon fitted strictly to the 2.700 m body envelope.

Reuses read-only common/saloon_reclining.py seat_pair & stamp for sculpted 2+2 turning reclining seats
at 1,000 mm seat pitch, with ocean-teal moquette, crisp white headrest covers, blue-accented overhead
luggage racks, indirect ceiling lighting, car-end luggage bays and 22-inch end bulkhead LCDs.
"""
import kit
from kit import BOTH, SIDES, UP, Batch, V, rounded
from saloon_reclining import seat_pair, stamp


def _windows_lining(m, car, spec, floor):
    """Interior side wall panels, window sills and dado strictly inside z = 1.242 m (body width 2.700 m)."""
    a, b = spec["zone"]
    z_in = 1.240
    for s in BOTH:
        # Lower dado and heater grille
        m.box("panel_grain", (a + b) / 2, floor + 0.34, s * (z_in - 0.006), b - a, 0.68, 0.012, 0.002)
        m.box("alloy", (a + b) / 2, floor + 0.08, s * (z_in - 0.022), b - a, 0.14, 0.036, 0.006)
        m.box("inox", (a + b) / 2, floor + 0.695, s * (z_in - 0.012), b - a, 0.022, 0.044, 0.004)
        # Upper frieze above panoramic window band
        m.box("panel", (a + b) / 2, floor + 1.82, s * (z_in - 0.006), b - a, 0.36, 0.012, 0.002)


def _overhead_and_ceiling(m, spec, floor):
    """Coved indirect-lit ceiling (saloon height 2.240 m) and blue-edged overhead luggage racks."""
    a, b = spec["zone"]
    cx, span = (a + b) / 2, b - a
    ceil_y = floor + 2.240
    # Central indirect lighting cove + warm-white linear lamps
    m.box("panel", cx, ceil_y + 0.015, 0, span, 0.024, 0.92, 0.004)
    m.box("ceiling_glow", cx, ceil_y - 0.004, 0, span, 0.010, 0.56, 0.002)
    for s in BOTH:
        # Side ceiling coves curving down to wall top (z = 1.23)
        cove_pts = [
            (ceil_y - 0.01, s * 0.46),
            (ceil_y - 0.04, s * 0.72),
            (ceil_y - 0.11, s * 0.96),
            (ceil_y - 0.22, s * 1.14),
            (ceil_y - 0.34, s * 1.235),
        ]
        m.strip("panel", *[[(x, y, z) for y, z in cove_pts] for x in ((b, a) if s > 0 else (a, b))])
        # Linear saloon lamp line in cove
        m.box("lamp", cx, ceil_y - 0.028, s * 0.48, span - 0.10, 0.016, 0.032, 0.004)
        # Overhead luggage rack shelf with signature translucent blue edge strip (ref_cabin)
        ry = floor + 1.66
        m.box("panel", cx, ry, s * 1.02, span - 0.14, 0.028, 0.42, 0.008, 3)
        m.box("rack_blue", cx, ry + 0.004, s * 0.805, span - 0.14, 0.026, 0.016, 0.004)
        # Rack support brackets
        n_br = max(3, round(span / 1.5))
        for i in range(n_br + 1):
            bx = a + 0.18 + (span - 0.36) * i / n_br
            m.box("alloy", bx, ry - 0.03, s * 1.14, 0.024, 0.06, 0.18, 0.004)


def _floors(m, spec, floor):
    a, b = spec["zone"]
    z = 1.21
    m.face(
        "floor_saloon",
        [(a, floor + 0.002, z), (b, floor + 0.002, z), (b, floor + 0.002, -z), (a, floor + 0.002, -z)],
        [(a * 0.7, z * 0.7), (b * 0.7, z * 0.7), (b * 0.7, -z * 0.7), (a * 0.7, -z * 0.7)],
    )
    for d in spec.get("decks", []):
        x0, x1 = d["from"], d["to"]
        m.box("deck_floor", (x0 + x1) / 2, floor - 0.004, 0, x1 - x0, 0.012, 2.38, 0)


def _partitions_and_lcds(spec, floor):
    """End partitions separating saloon from entry decks, with 22-inch bulkhead LCD above sliding door."""
    half = 0.44
    top_door = floor + 1.92
    ceil_y = floor + 2.24
    for i, p in enumerate(spec.get("partitions", [])):
        x, f = p["x"], p["face"]
        m = Batch()
        for s in BOTH:
            m.box("panel", x, (floor + ceil_y) / 2, s * (half + 1.23) / 2, 0.036, ceil_y - floor, 1.23 - half, 0.004)
            m.box("alloy", x, (floor + top_door) / 2, s * (half + 0.012), 0.056, top_door - floor, 0.024, 0.004)
        m.box("panel", x, (top_door + ceil_y) / 2, 0, 0.036, ceil_y - top_door, 2 * half, 0.002)
        m.box("alloy", x, top_door + 0.010, 0, 0.056, 0.022, 2 * half + 0.04, 0.004)
        # 22-inch LCD bezel centered above the saloon end door facing into saloon
        lcd_y = top_door + 0.165
        m.box("bezel", x + f * 0.024, lcd_y, 0, 0.024, 0.255, 0.44, 0.008, 3)
        m.emit(f"saloon_partition_{i + 1}")

        lcd = Batch()
        lcd.panel("lcd", (x + f * 0.0375, lcd_y, 0), (0, 0, -f), UP, 0.40, 0.225)
        lcd.emit(p["lcdNode"])

        # Sliding clear-glass partition door leaves (rest open in pockets)
        for s, name in SIDES:
            leaf = Batch()
            w = half + 0.010
            c = s * (half + w / 2 + 0.015)
            xd = x - f * 0.034
            leaf.box("glass_door", xd, (floor + top_door) / 2, c, 0.012, top_door - floor - 0.08, w - 0.05, 0.002)
            for z in BOTH:
                leaf.box("alloy", xd, (floor + top_door) / 2, c + z * (w / 2 - 0.014), 0.024, top_door - floor - 0.02, 0.028, 0.004)
            leaf.emit(f"saloon_door_{i + 1}_{name}", (xd, floor, c), slideZ=-s * (w + 0.012))


def _luggage_racks(m, spec, floor):
    """Airport-express luggage racks inside saloon ends (strictly clear of doorway sweeps & walkway)."""
    for r in spec.get("storage", []):
        s = -1 if r["side"] == "L" else 1
        x0, x1 = r["from"], r["to"]
        z0, z1 = 0.46, 1.19
        c, w = (x0 + x1) / 2, x1 - x0
        for e, x in ((-1, x0), (1, x1)):
            m.box("panel_grain", x - e * 0.012, floor + 0.96, s * (z0 + z1) / 2, 0.024, 1.92, z1 - z0, 0.004)
        for y in (0.08, 0.78, 1.44):
            m.box("inox", c, floor + y, s * (z0 + z1) / 2, w - 0.04, 0.018, z1 - z0 - 0.02, 0.004)
            m.rod("inox", (x0 + 0.02, floor + y + 0.05, s * (z0 + 0.025)), (x1 - 0.02, floor + y + 0.05, s * (z0 + 0.025)), 0.012, 12)


def _toilet_module(m, spec, floor):
    """Car 2 accessible toilet (-Z) & washroom (+Z) module tucked strictly behind rear door sweep, keeping walkway clear."""
    t = spec.get("toilet")
    if not t:
        return
    x0, x1 = t["from"], t["to"]
    cx, lx = (x0 + x1) / 2, x1 - x0
    h = 2.18
    cy = floor + h / 2
    # Accessible toilet cabin on -Z (z in [-1.22, -0.44]), washroom counter on +Z (z in [0.46, 1.22])
    m.box("deck_wall", cx, cy, -0.83, lx, h, 0.78, 0.015, 3)
    m.box("panel", cx, floor + 0.92, -0.435, 0.76, 1.84, 0.024, 0.008, 2)
    m.plate((x1 + 0.004, floor + 1.50, -0.82), (0, 0, -1), 0.30, 0.15, [0, 0, 1024, 512], UP, k="labels")
    # Washroom recess on +Z
    m.box("deck_wall", x0 + 0.06, cy, 0.84, 0.12, h, 0.76, 0.006)
    m.box("deck_wall", x1 - 0.06, cy, 0.84, 0.12, h, 0.76, 0.006)
    m.box("panel", cx, floor + 0.82, 0.94, lx - 0.24, 0.10, 0.52, 0.012, 2)
    m.box("inox", cx, floor + 1.38, 1.18, lx - 0.36, 0.68, 0.02, 0.008, 2)


def _gangway_end_doors(spec, car, floor):
    """Car-end gangway walls & sliding doors (rest open, slideZ closes)."""
    for d in spec.get("endDoors", []):
        e = abs(car["body"]["rear"] if d < 0 else car["body"]["front"])
        x, half, y1 = d * (e - 0.12), 0.39, floor + 1.90
        name = "front" if d > 0 else "rear"
        m = Batch()
        for s in BOTH:
            m.box("deck_wall", x, floor + 1.05, s * (half + 1.18) / 2, 0.022, 2.10, 1.18 - half, 0.002)
            m.box("alloy", x, floor + 0.95, s * (half + 0.010), 0.040, 1.90, 0.022, 0.004)
        m.box("deck_wall", x, floor + 2.00, 0, 0.022, 0.20, 2 * half, 0.001)
        m.emit("saloon_end_" + name)
        leaf = Batch()
        w = 2 * half + 0.02
        c, xd = d * (half + w / 2 + 0.012), x + d * 0.030
        leaf.box("panel", xd, floor + 0.95, c, 0.026, 1.88, w, 0.003)
        leaf.box("glass_door", xd, floor + 1.12, c, 0.030, 1.10, 0.22, 0.002)
        leaf.emit("gangway_door_" + name, (xd, floor, c), slideZ=-c)


def build(car):
    spec = car["saloon"]
    floor = spec["floorY"]
    seat = spec["seat"]
    with kit.plain():
        seats_b = Batch()
        pair = seat_pair(seat, floor)
        width = 2 * seat["w"] + seat["gap"] + 2 * seat["arm"]
        inner = 1.224 - seat["wallGap"]
        for r in spec["rows"]:
            for s, side in SIDES:
                if side not in r.get("sides", "LR"):
                    continue
                stamp(seats_b, pair, r["x"], s * (inner - width / 2), r["dir"])
        if seats_b.faces:
            seats_b.emit("saloon_seats")

        fit = Batch()
        _windows_lining(fit, car, spec, floor)
        _overhead_and_ceiling(fit, spec, floor)
        _floors(fit, spec, floor)
        _luggage_racks(fit, spec, floor)
        _toilet_module(fit, spec, floor)
        fit.emit("saloon_fittings")

        _partitions_and_lcds(spec, floor)
        _gangway_end_doors(spec, car, floor)
