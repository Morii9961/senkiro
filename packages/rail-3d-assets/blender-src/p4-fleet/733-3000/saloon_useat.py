"""JR Hokkaido 733-3000 series Car 4 (Saha 733-3200) u-seat reserved saloon:
- 2+2 rotating reclining seats (11 rows, 43 seats, 1,030 mm pitch) reusing common/saloon_reclining seat geometry
- Deep royal-blue & crimson-red moquette upholstery with crisp white linen headrest covers
- Dark navy-charcoal speckled aisle carpet + blue-accented vestibule partitions & glazed draft screens
- Two large luggage storage racks beside the vestibules + continuous brushed stainless overhead luggage racks
- Open sliding gangway doors at both ends + conductor compartment bulkhead at +X (Car 3) end
"""
import kit
from kit import BOTH, SIDES, Batch, rounded
from saloon_reclining import seat_pair, stamp


def build_floor_and_ceiling(car, spec, floor):
    """Carpeted seating floor, vestibule deck slabs, ivory ceiling, and continuous warm LED light troughs."""
    fl = Batch()
    x0, x1 = car["body"]["rear"] + 0.08, spec.get("conductorX", 8.95)
    # Continuous dark speckled carpet across the saloon
    fl.face(
        "useat_carpet",
        [(x0, floor + 0.002, 1.32), (x1, floor + 0.002, 1.32), (x1, floor + 0.002, -1.32), (x0, floor + 0.002, -1.32)],
        [(x0 * 0.85, 1.32 * 0.85), (x1 * 0.85, 1.32 * 0.85), (x1 * 0.85, -1.32 * 0.85), (x0 * 0.85, -1.32 * 0.85)],
    )
    # Contrasting grey vestibule deck zones at each of the 3 doorways
    for dx in car["doors"]["x"]:
        fl.box("floor", dx, floor + 0.0035, 0.0, 1.46, 0.003, 2.56, 0.0)
        for s in BOTH:
            fl.box("amber", dx, floor + 0.0055, s * 1.21, 1.15, 0.002, 0.08, 0.0)
    fl.emit("saloon_floor")

    ceil = Batch()
    y_c = floor + 2.26
    cx = (x0 + x1) * 0.5
    clen = x1 - x0
    # Warm-ivory arched ceiling soffit & central flat diffuser panel
    ceil.box("ivory", cx, y_c + 0.04, 0.0, clen, 0.03, 1.50, 0.006)
    for s in BOTH:
        ceil.box("ivory", cx, y_c - 0.02, s * 1.04, clen, 0.03, 0.64, 0.008)
        # Continuous frosted LED ceiling light strips flanking center air duct
        ceil.box("lamp", cx, y_c + 0.015, s * 0.52, clen - 0.40, 0.018, 0.085, 0.004)
        # Linear HVAC slot grille beside light strips
        ceil.box("graphite", cx, y_c + 0.022, s * 0.24, clen - 0.50, 0.012, 0.055, 0.002)
    # Cross panel seam ribs along ceiling
    n_ribs = max(4, round(clen / 2.2))
    for i in range(1, n_ribs):
        rx = x0 + clen * i / n_ribs
        ceil.box("seam_light", rx, y_c + 0.022, 0.0, 0.016, 0.014, 1.48, 0.002)
    ceil.emit("saloon_ceiling")


def build_overhead_racks(spec, floor):
    """Continuous brushed-stainless open pipe luggage racks over each seating bay."""
    racks = Batch()
    y_r = floor + 1.76
    for x0, x1 in spec["rackZones"]:
        for s in BOTH:
            # Cantilever cast brackets every ~1.4 m
            n_br = max(2, round((x1 - x0) / 1.40) + 1)
            for i in range(n_br):
                bx = x0 + (x1 - x0) * i / (n_br - 1)
                racks.tube(
                    "alloy",
                    rounded([
                        (bx, y_r - 0.14, s * 1.355),
                        (bx, y_r - 0.01, s * 1.31),
                        (bx, y_r, s * 0.90),
                    ], 0.03, 4),
                    0.011,
                    10,
                )
            # Front handrail tube + 5 stainless luggage deck pipes
            racks.rod("inox", (x0, y_r + 0.008, s * 0.90), (x1, y_r + 0.008, s * 0.90), 0.014, 14)
            for j in range(5):
                rz = 0.97 + j * 0.082
                racks.rod("inox", (x0, y_r - 0.004, s * rz), (x1, y_r - 0.004, s * rz), 0.007, 10)
    racks.emit("luggage_racks")


def build_luggage_storage(spec, floor):
    """Large suitcase storage racks near vestibules (dark stainless frame + 2 shelves + guard rails)."""
    st = Batch()
    for r in spec["storage"]:
        s = -1 if r["side"] == "L" else 1
        x0, x1 = r["from"], r["to"]
        cx, w = (x0 + x1) * 0.5, x1 - x0
        z0, z1 = 0.54, 1.32
        top = 1.92
        # Vertical end walls & rear panel
        for ex in (x0 + 0.015, x1 - 0.015):
            st.box("useat_blue", ex, floor + top * 0.5, s * (z0 + z1) * 0.5, 0.028, top, z1 - z0, 0.005)
        st.box("graphite", cx, floor + top * 0.5, s * (z1 + 0.008), w, top, 0.018, 0.004)
        # Base deck + mid & upper stainless shelves with anti-slip guard bars
        for sy in (0.08, 0.82, 1.46):
            st.box("inox", cx, floor + sy, s * (z0 + z1) * 0.5, w - 0.05, 0.024, z1 - z0 - 0.02, 0.004)
            st.rod("inox", (x0 + 0.03, floor + sy + 0.09, s * (z0 + 0.03)), (x1 - 0.03, floor + sy + 0.09, s * (z0 + 0.03)), 0.011, 12)
        # Top cap frame
        st.box("alloy", cx, floor + top + 0.015, s * (z0 + z1) * 0.5, w, 0.03, z1 - z0, 0.005)
    st.emit("luggage_storage")


def build_screens_and_ends(car, spec, floor):
    """Cobalt-blue vestibule draft screens beside doorways, conductor bulkhead at +X, and open gangway doors."""
    fit = Batch()
    # Glazed draft screens flanking doorways (clear of |z| <= 0.44 walkway!)
    for sx in spec.get("screens", []):
        for s in BOTH:
            # Cobalt-blue lower panel (y = floor .. floor + 1.05) + stainless top frame + glazed upper insert
            fit.box("useat_blue", sx, floor + 0.52, s * 0.94, 0.036, 1.04, 0.84, 0.006)
            fit.box("inox", sx, floor + 1.94, s * 0.94, 0.036, 0.045, 0.84, 0.005)
            fit.rod("inox", (sx, floor + 0.04, s * 0.50), (sx, floor + 2.24, s * 0.50), 0.016, 14)
            fit.box("glass_door", sx, floor + 1.48, s * 0.94, 0.012, 0.84, 0.74, 0.002)
    # Continuous ivory dado + under-window heater casing along walls
    x0, x1 = car["body"]["rear"] + 0.12, spec.get("conductorX", 8.95) - 0.04
    for s in BOTH:
        fit.box("ivory", (x0 + x1) * 0.5, floor + 0.34, s * 1.36, x1 - x0, 0.68, 0.020, 0.004)
        fit.box("inox", (x0 + x1) * 0.5, floor + 0.10, s * 1.33, x1 - x0, 0.14, 0.050, 0.006)
    fit.emit("saloon_fittings")

    # Conductor's compartment partition at +X end (x = conductorX, behind front gangway door)
    cx_cond = spec.get("conductorX", 8.95)
    # Open gangway end walls & sliding gangway doors at both ends (matching common contract)
    for d, name in ((-1, "rear"), (1, "front")):
        end_x = car["body"]["rear"] + 0.10 if d < 0 else car["body"]["front"] - 0.10
        m = Batch()
        half = 0.42
        y1 = floor + 1.92
        for s in BOTH:
            m.box("ivory", end_x, floor + 1.12, s * (half + 1.34) * 0.5, 0.032, 2.24, 1.34 - half, 0.004)
            m.box("useat_blue", end_x - d * 0.018, floor + 1.12, s * (half + 1.32) * 0.5, 0.006, 2.20, 1.30 - half, 0.002)
            m.box("alloy", end_x, (floor + y1) * 0.5, s * (half + 0.012), 0.050, y1 - floor, 0.024, 0.004)
        m.box("ivory", end_x, floor + 2.09, 0.0, 0.032, 0.34, 2 * half, 0.004)
        m.box("alloy", end_x, y1 + 0.012, 0.0, 0.050, 0.024, 2 * half + 0.04, 0.004)
        if d > 0:
            # Conductor's compartment half-bulkhead on L side (leaving corridor open |z| <= 0.42 -> right side open)
            m.box("ivory", cx_cond, floor + 1.12, -0.92, 0.042, 2.24, 0.88, 0.006)
            m.box("useat_blue", cx_cond - 0.024, floor + 1.12, -0.92, 0.008, 2.20, 0.84, 0.003)
            m.box("ivory", (cx_cond + end_x) * 0.5, floor + 1.12, -0.49, end_x - cx_cond, 2.24, 0.036, 0.005)
        m.emit("saloon_end_" + name)

        # Open sliding gangway door leaf parked beside opening with slideZ extra
        leaf = Batch()
        w = 2 * half + 0.02
        c = d * (half + w * 0.5 + 0.015)
        xd = end_x - d * 0.036
        leaf.box("useat_blue", xd, floor + 0.96, c, 0.026, 1.88, w, 0.004)
        leaf.box("glass_door", xd, floor + 1.24, c, 0.030, 0.96, 0.34, 0.002)
        leaf.box("inox", xd, floor + 0.96, c - d * (w * 0.5 - 0.055), 0.036, 0.24, 0.024, 0.004)
        leaf.emit("gangway_door_" + name, (xd, floor, c), slideZ=-c)


def build(car):
    spec = car["saloon"]
    floor = spec["floorY"]
    seat = spec["seat"]
    with kit.plain():
        seats = Batch()
        pair = seat_pair(seat, floor, single=False)
        single = seat_pair(seat, floor, single=True)
        pair_w = 2 * seat["w"] + seat["gap"] + 2 * seat["arm"]
        single_w = seat["w"] + 2 * seat["arm"]
        inner = spec.get("wallInner", 1.365) - seat["wallGap"]

        for r in spec["rows"]:
            for s, side in SIDES:
                if side not in r.get("sides", "LR"):
                    continue
                is_single = r.get("singleSide") == side or r.get("single", False)
                if is_single:
                    stamp(seats, single, r["x"], s * (inner - single_w * 0.5), r["dir"])
                else:
                    stamp(seats, pair, r["x"], s * (inner - pair_w * 0.5), r["dir"])
        seats.emit("saloon_seats")

        build_floor_and_ceiling(car, spec, floor)
        build_overhead_racks(spec, floor)
        build_luggage_storage(spec, floor)
        build_screens_and_ends(car, spec, floor)
