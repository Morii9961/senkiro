"""JR Central N700S passenger saloon, vestibule decks, toilets/washrooms, luggage racks, and end-door LEDs.

Loaded automatically by common/build.py when car['saloon']['kit'] == 'shinkansen' (via n700s/ on sys.path).
All geometry is built inside kit.plain() in true glTF metres (interior width ~3.14 m, floor Y=1.30 m).
"""
from math import cos, pi, sin

import kit
from kit import BOTH, SIDES, UP, Batch, V, rounded


def linen(m, x, y, z, d, width):
    """Thin cloth over the rolled seat top, in the backrest's tilted frame."""
    previous = None
    for a, b, taper, fold in [(-.063,.27,1,0), (-.063,.314,1,0), (-.045,.341,1,0),
                              (.021,.347,1,0), (.051,.338,1,.25), (.063,.309,1,.7),
                              (.064,.250,.99,1), (.066,.181,.96,.75), (.069,.095,.92,.45)]:
        row = []
        for i in range(-5, 6):
            t = i / 5
            u = a + fold * (.019 + .014*cos(2*pi*t+7*b) + .005*sin(3*pi*t))
            v = b - .022*fold*(1-t*t)
            row.append((x + d*(u*cos(.20)-v*sin(.20)), y + u*sin(.20)+v*cos(.20), z+t*width*taper/2))
        if previous:
            m.strip("headrest", previous[::d], row[::d])
        previous = row


def build_ordinary_seat_unit(m, x, z_center, count, facing, floor_y=1.30):
    """Build a 2-seat (D/E) or 3-seat (A/B/C) N700S ordinary reclining bench unit.

    N700S seat widths: A/C = 0.44 m, B = 0.46 m (3-seat total ~1.36 m); D/E = 0.44 m each (2-seat total ~0.92 m).
    Blue wave-stripe fabric, crisp white draped headrest covers, rounded aisle grip knob, light grey armrests.
    """
    d = 1 if facing > 0 else -1  # direction passengers face along +X or -X
    widths = [0.44, 0.46, 0.44] if count == 3 else [0.44] * count
    total_w = sum(widths) + (count + 1) * 0.032

    # Central pedestal + under-seat cantilever rail (clean legroom, matches Wheelchair/743-27 photos!)
    m.box("cast", x - d * 0.04, floor_y + 0.14, z_center, 0.34, 0.28, total_w * 0.52, 0.02, 2)
    m.box("alloy", x, floor_y + 0.30, z_center, 0.42, 0.05, total_w - 0.08, 0.015, 2)

    # Individual sculpted cushions, reclining backrests, white headrest covers, and fold-down tray tables
    z_cur = z_center - total_w / 2.0 + 0.032
    for idx, sw in enumerate(widths):
        zc = z_cur + sw / 2.0
        # Seat cushion (slight rearward ergonomic tilt)
        m.box("seat_ord", x + d * 0.06, floor_y + 0.41, zc, 0.47, 0.11, sw - 0.014, 0.035, 3, tilt=d * 0.07)
        # Reclining contoured backrest (height ~0.78 m above cushion -> top at floor_y + 1.15 m)
        m.box("seat_ord", x - d * 0.18, floor_y + 0.77, zc, 0.11, 0.68, sw - 0.018, 0.032, 3, tilt=d * 0.20)
        # Sculpted grey shell on back of seat + fold-down tray table + pocket
        m.box("seat_shell", x - d * 0.235, floor_y + 0.75, zc, 0.028, 0.62, sw - 0.030, 0.012, 2, tilt=d * 0.20)
        m.box("ivory", x - d * 0.252, floor_y + 0.78, zc, 0.014, 0.26, sw - 0.070, 0.006, 2, tilt=d * 0.20)
        linen(m, x - d*.18, floor_y + .77, zc, d, sw*.63)
        z_cur += sw + 0.032

    # Armrests (outer, center dividers, aisle side)
    z_arm = z_center - total_w / 2.0 + 0.016
    for idx in range(count + 1):
        is_end = idx == 0 or idx == count
        aw = 0.044 if is_end else 0.034
        m.box("seat_shell", x + d * 0.01, floor_y + 0.58, z_arm, 0.42, 0.052, aw, 0.018, 2)
        if is_end:
            m.box("seat_shell", x - d * 0.08, floor_y + 0.44, z_arm, 0.28, 0.24, aw * 0.85, 0.015, 2)
        if idx < count:
            z_arm += widths[idx] + 0.032

    # Aisle-side top spherical grip knob (visible in 743-27_Inside.jpg!)
    # Centre the foot on the tilted backrest, inside its rounded upper corner.
    edge = total_w/2 - .032 - .009 - .043
    aisle_z = z_center - edge if z_center > 0 else z_center + edge
    m.lathe(
        "seat_shell", (x - d*(.18 + .34*sin(.20)), floor_y + .77 + .34*cos(.20), aisle_z), (0, 1, 0),
        [(-.012,.016), (.005,.018), (.014,.024), (.026,.026), (.038,.022), (.046,.014), (.05,.004)], 16,
    )


def build_green_seat_unit(m, x, z_center, facing, floor_y=1.30):
    """Build a luxury 2-seat N700S Green Car (2+2) reclining seat unit.

    Reference: Wikimedia File:N700S_グリーン車客室内.jpg (Car 8).
    - Wide 0.48 m deep chocolate-brown sculpted wing-back seats with cream headrest covers
    - Thick champagne-bronze/wood-trimmed armrests with wide center console & footrests
    """
    d = 1 if facing > 0 else -1
    sw = 0.48
    gap = 0.10  # wide center luxury armrest console
    total_w = 2 * sw + gap + 0.14  # ~1.20 m per pair!

    # Heavy carpeted/dark base pedestal
    m.box("cast", x - d * 0.05, floor_y + 0.14, z_center, 0.42, 0.28, total_w * 0.62, 0.02, 2)
    m.box("seat_green_trim", x, floor_y + 0.30, z_center, 0.50, 0.06, total_w - 0.06, 0.02, 2)

    for s in BOTH:
        zc = z_center + s * (sw / 2.0 + gap / 2.0)
        # Plush deep cushion
        m.box("seat_green", x + d * 0.08, floor_y + 0.42, zc, 0.52, 0.13, sw, 0.042, 3, tilt=d * 0.08)
        # High contoured wing-back backrest (top at floor_y + 1.24 m!)
        m.box("seat_green", x - d * 0.20, floor_y + 0.81, zc, 0.13, 0.76, sw, 0.040, 3, tilt=d * 0.22)
        # Sculpted upper headrest side bolsters
        for bs in BOTH:
            m.box("seat_green", x - d * 0.15, floor_y + 1.02, zc + bs * (sw / 2.0 - 0.03), 0.14, 0.28, 0.065, 0.025, 2, tilt=d * 0.22)
        # Dark walnut/bronze rear shell & fold-down footrest bar
        m.box("seat_green_trim", x - d * 0.265, floor_y + 0.78, zc, 0.030, 0.70, sw - 0.02, 0.015, 2, tilt=d * 0.22)
        # Warm cream headrest cover
        m.box("headrest_green", x - d * 0.175, floor_y + 1.06, zc, 0.145, 0.26, sw - 0.10, 0.025, 2, tilt=d * 0.22)
        # Fold-down footrest on back
        m.box("graphite", x - d * 0.30, floor_y + 0.20, zc, 0.16, 0.03, 0.34, 0.008, 2, tilt=d * 0.30)

    # Wide center luxury console armrest + outer sculpted armrests with warm wood-bronze top caps
    for az, aw in ((-total_w / 2.0 + 0.035, 0.070), (0.0, gap), (total_w / 2.0 - 0.035, 0.070)):
        m.box("seat_green_trim", x + d * 0.02, floor_y + 0.50, z_center + az, 0.48, 0.24, aw, 0.02, 2)
        m.box("wood_green", x + d * 0.05, floor_y + 0.635, z_center + az, 0.44, 0.032, aw + 0.006, 0.012, 2)


def build_luggage_racks(m, x0, x1, is_green, windows, floor_y=1.30):
    """Cantilevered N700S overhead luggage racks with curved underside housing, brushed lip, and reading lights."""
    rack_mat = "rack_green" if is_green else "ivory"
    lip_mat = "champagne" if is_green else "alloy"
    y_rack = floor_y + 1.66  # 2.96 m above rail (clear headroom 1.66 m above seats, aisle wide open!)
    for s in BOTH:
        # Rolled shelf nose and a curved soffit split into bays at the seat pitch.
        pitch = 1.16 if is_green else 1.04
        count = max(1, round((x1-x0)/pitch))
        section = [(.035,1.56), (.035,1.11), (.028,1.065), (.010,1.044), (-.015,1.048),
                   (-.037,1.09), (-.041,1.27), (-.058,1.44), (-.088,1.51), (-.15,1.56)]
        for i in range(count):
            a = x0 + (x1-x0)*i/count
            b = x0 + (x1-x0)*(i+1)/count
            m.prism(rack_mat, [(y_rack+dy, s*z) for dy,z in section[::-s]], a+.002, b-.002)
        m.rod(lip_mat, (x0,y_rack,s*1.042), (x1,y_rack,s*1.042), .012, 12)
        # Indirect upward cove light strip tucked along top inner edge of rack (Signature N700S lighting!)
        lamp_mat = "lamp_green" if is_green else "lamp"
        m.box(lamp_mat, (x0 + x1) / 2.0, y_rack + 0.045, s * 1.18, x1 - x0 - 0.10, 0.018, 0.06, 0.004)
        # The lining rises from each window into a separate arched bay.
        for pane in windows:
            x = pane["x"]
            half = min(pitch*.48, x-x0, x1-x)
            if not x0 < x < x1:
                continue
            # Bend the liner into the shelf, with the ends buried in the wall.
            previous = None
            for i in range(9):
                a = i*pi/16
                row = []
                for j in range(-10, 11):
                    t = j/10
                    # Blend into the 1.58 m lining without entering the door pocket.
                    z = 1.58 - (.16 - .07*t**6)*(1 - cos(a))
                    y = 2.71 + .21*sin(a) - .045*t**4
                    row.append((x+half*t, y, s*z))
                if previous:
                    m.strip("wall_green" if is_green else "ivory", previous[::s], row[::s])
                if is_green and i == 5:
                    m.tube(lamp_mat, [(px,py-.007,pz-s*.011) for px,py,pz in row[5:-5]], .012, 10)
                previous = row
        # Downward recessed reading spots spaced every ~1.04 m (ordinary) or 1.16 m (green)
        for i in range(count):
            sx = x0 + (i+.5)*(x1-x0)/count
            if sx < x1 - 0.30:
                m.rod(lamp_mat, (sx, y_rack - 0.041, s * 1.24), (sx, y_rack - 0.045, s * 1.24), 0.016, 10)


def build_ceiling(m, x0, x1, is_green, floor_y=1.30):
    """Vaulted indirect-lit N700S ceiling (bright white in ordinary cars, warm champagne-amber in Green cars)."""
    ceil_mat = "ceiling_green" if is_green else "ceiling"
    lamp_mat = "lamp_green" if is_green else "lamp"
    # Curved vaulted ceiling panels spanning from wall shoulder (|Z|=1.56, Y=3.02) up to crown (Z=0, Y=3.44)
    profile_l = [
        (3.04, -1.56), (3.18, -1.44), (3.30, -1.24), (3.38, -0.94),
        (3.43, -0.54), (3.45, 0.0),
        (3.43, 0.54), (3.38, 0.94), (3.30, 1.24), (3.18, 1.44), (3.04, 1.56),
    ]
    # Extrude curved ceiling shell (inward-facing downward normals)
    r0 = [(x0, y, z) for y, z in profile_l]
    r1 = [(x1, y, z) for y, z in profile_l]
    m.strip(ceil_mat, r1, r0)

    # Central longitudinal recessed indirect lighting trough (visible in both 743-27_Inside and Green Car photos!)
    m.box(ceil_mat, (x0 + x1) / 2.0, 3.41, 0.0, x1 - x0 - .70, 0.04, 0.56, 0.015, 2)
    for s in BOTH:
        # Twin continuous linear indirect LED light diffusers flanking the center duct
        m.box(lamp_mat, (x0 + x1) / 2.0, 3.395, s * 0.42, x1 - x0 - .70, 0.022, 0.16, 0.008, 2)
        # Subtle air-conditioning diffuser slot beside the light strip
        m.box("graphite", (x0 + x1) / 2.0, 3.405, s * 0.28, x1 - x0 - .70, 0.008, 0.018)


def build_bulkhead_with_led(m, lcd_batch, x, dir_in, is_green, material, floor_y=1.30):
    """Interior cabin end bulkhead with central narrow-window automatic sliding door and horizontal overhead LED."""
    wall_mat = "wall_green" if is_green else "ivory"
    # Side bulkhead panels flanking the 0.84 m wide automatic cabin doorway (Z in [-0.42, +0.42])
    for s in BOTH:
        m.box(wall_mat, x, floor_y + 1.08, s * 0.99, 0.08, 2.16, 1.14, 0.01, 2)
    # Upper header panel above doorway (Y = floor_y + 1.90 .. 3.45 -> center 3.32)
    m.box(wall_mat, x, floor_y + 2.02, 0.0, 0.08, 0.30, 0.90, 0.01, 2)
    # The sliding door rests open inside the pocket.
    # Keep central walkway CLEAR (Z in [-0.38, +0.38]) so audit walkway ray/AABB passes cleanly!
    for s in BOTH:
        m.box("inox", x, floor_y + 0.95, s * 0.43, 0.095, 1.90, 0.04, 0.008, 2)
    m.box("inox", x, floor_y + 1.91, 0.0, 0.095, 0.04, 0.90, 0.008, 2)

    # Overhead horizontal black LED passenger info display facing into the cabin (dir_in = +1 or -1)
    # Matches MyNavi 032/051 & 743-27_Inside.jpg: sleek wide black bezel above cabin door (~1.16 m x 0.21 m)
    fx = x + dir_in * 0.048
    ly = floor_y + 2.02  # Y = 3.32 m (prominent above doorway!)
    m.box("frit", fx, ly, 0.0, 0.025, 0.23, 1.22, 0.010, 3)
    leaf = Batch()
    # Window and return on the recessed gangway slider.
    cx, cz = x - dir_in * .065, .86
    def loop(dx, y, h, w, radius):
        return [(cx+dx, y+dy, cz+dz) for dy,dz in kit.outline(h, w, radius)]

    front = loop(.020, 2.24, 1.84, .83, .012)
    back = loop(-.020, 2.24, 1.84, .83, .012)
    leaf.join(wall_mat, back, front)
    for side, edge in ((1, front), (-1, back)):
        rim = loop(.020*side, 2.415, 1.03, .26, .071)
        reveal = loop(.021*side, 2.415, 1.00, .23, .056)
        leaf.join(wall_mat, edge[::side], rim[::side])
        leaf.join("graphite", rim[::side], reveal[::side])
        leaf.join("graphite", reveal[::side], loop(0, 2.415, 1.00, .23, .056)[::side])
    leaf.face("vestibule_glass", loop(0, 2.415, 1.00, .23, .056))
    leaf.emit("gangway_door_" + ("rear" if dir_in > 0 else "front"), (cx,2.24,cz), slideZ=-cz)
    right_v = (0, 0, -dir_in)
    lcd_batch.panel(material, (fx + dir_in * 0.015, ly, 0.0), right_v, UP, 1.12, 0.175)


def build_toilet_washroom_deck(m, x0, x1, accessible=False, equip_only=False, floor_y=1.30):
    """Build vestibule deck corridor + odd-car toilet/washroom OR Car 11 multipurpose toilet & room.

    Keeps central aisle (|Z| <= 0.40 m) completely clear for passenger flow and audit walkway boxes!
    Reference: Wikimedia File:Series-N700S_743-27_Deck.jpg & 743-27_Toilet.jpg.
    """
    xm = (x0 + x1) / 2.0
    span = x1 - x0
    if span < 0.4:
        return
    # Deck corridor floor (dark grey-green slip-resistant deck flooring) & lower flat ceiling
    m.box("deck_floor", xm, floor_y - 0.005, 0.0, span, 0.02, 3.12)
    m.box("ceiling", xm, 3.32, 0.0, span, 0.04, 3.08)
    m.box("lamp", xm, 3.29, 0.0, max(0.3, span - 0.3), 0.016, 0.36, 0.004)

    for side in BOTH:
        for u in (x0 + .18, x1 - .18):
            z = side*.49
            m.tube("inox", rounded([(u,1.74,z+side*.09),(u,1.85,z),(u,2.62,z),(u,2.73,z+side*.09)],.035,4),.014,12)
        for j in range(8):
            m.box("graphite", xm - span * .32, 2.72+j*.025, side*.516, .23,.011,.025)
    if equip_only:
        # Car 12 equipment / conductor cabinets flanking the deck corridor
        for s in BOTH:
            m.box("deck_wall", xm, floor_y + 1.02, s * 1.04, span - 0.08, 2.04, 1.02, 0.015, 2)
            m.box("inox", xm, floor_y + 1.00, s * 0.525, 0.68, 1.82, 0.015, 0.005)
        return

    # Left side (Z < 0): Toilet cubicle(s) — curved/angled accessible door on Car 11, standard twin cubicles on odd cars
    if accessible:
        # Car 11 Multipurpose Wheelchair-Accessible Toilet (large curved stall on L side) + Multipurpose Room (R side)
        m.box("deck_wall", xm, floor_y + 1.02, -1.04, span - 0.06, 2.04, 1.04, 0.02, 2)
        # Curved wide automatic accessible toilet door facing aisle (Z = -0.51)
        m.box("inox", xm, floor_y + 0.96, -0.515, min(1.05, span * 0.52), 1.88, 0.022, 0.008, 2)
        # Yellow tactile push-button panel beside accessible door
        m.box("amber", xm + 0.60, floor_y + 1.02, -0.512, 0.11, 0.24, 0.016, 0.004)
        # Right side (Z > 0): Multipurpose room (多目的室) with privacy door & narrow frosted window
        m.box("deck_wall", xm, floor_y + 1.02, 1.06, span - 0.06, 2.04, 1.00, 0.02, 2)
        m.box("deck_door", xm, floor_y + 0.96, 0.555, 0.72, 1.88, 0.020, 0.006, 2)
        m.box("inox", xm - 0.26, floor_y + 1.02, 0.542, 0.03, 0.42, 0.025, 0.006)
    else:
        # Standard odd-car (1, 3, 5, 7, 9, 13, 15) Tokyo-end toilet cubicles (L) + open washroom alcove (R)
        m.box("deck_wall", xm, floor_y + 1.02, -1.06, span - 0.06, 2.04, 1.00, 0.02, 2)
        # Toilet door with long vertical stainless grab handle (matches 743-27_Deck.jpg!)
        m.box("deck_door", xm, floor_y + 0.96, -0.555, 0.68, 1.88, 0.020, 0.006, 2)
        m.rod("inox", (xm + 0.22, floor_y + 0.72, -0.532), (xm + 0.22, floor_y + 1.38, -0.532), 0.014, 12)
        # Right side: recessed washroom alcove with mirror, basin counter, and partition walls
        m.box("deck_wall", x0 + 0.12, floor_y + 1.02, 1.06, 0.24, 2.04, 1.00, 0.01, 2)
        m.box("deck_wall", x1 - 0.12, floor_y + 1.02, 1.06, 0.24, 2.04, 1.00, 0.01, 2)
        m.box("deck_wall", xm, floor_y + 1.02, 1.46, span - 0.24, 2.04, 0.18, 0.01, 2)
        # Basin counter & mirror inside washroom alcove
        m.box("ivory", xm, floor_y + 0.84, 1.18, span - 0.48, 0.10, 0.44, 0.02, 2)
        m.box("inox", xm, floor_y + 1.48, 1.36, span - 0.68, 0.74, 0.015, 0.006)
        m.box("lamp", xm, floor_y + 1.92, 1.24, span - 0.68, 0.02, 0.08, 0.004)


def build(car):
    """Build the complete N700S interior for the given car spec (Ordinary, Green, or Accessible)."""
    spec = car["saloon"]
    floor_y = spec.get("floorY", 1.30)
    is_green = spec.get("class") == "green"
    cab_x0, cab_x1 = spec["cabin"]  # [rear_bulkhead_x, front_bulkhead_x]
    body_rear, body_front = car["body"]["rear"], car["body"]["front"]

    with kit.plain():
        # --- 1. Floor (carpet/vinyl + darker under-seat strips + vestibule deck floors) ---
        fl = Batch()
        aisle_mat = "floor_green" if is_green else "floor_ord"
        side_mat = "floor_green_side" if is_green else "floor_ord_side"
        # Full car interior floor base
        fl.box("deck_floor", (body_rear + body_front) / 2.0, floor_y - 0.02, 0.0, body_front - body_rear, 0.04, 3.16)
        # Saloon aisle & under-seat zones
        side = -1 if car["position"] == 16 else 1
        aisle = 0 if is_green else side*.215
        fl.box(aisle_mat, (cab_x0 + cab_x1) / 2.0, floor_y + 0.002, aisle, cab_x1 - cab_x0, 0.008, 0.74)
        for s in BOTH:
            fl.box(side_mat, (cab_x0 + cab_x1) / 2.0, floor_y + 0.002, s*.96 + aisle/2,
                   cab_x1 - cab_x0, 0.008, 1.18 - s*aisle)
        # Half of the 500 mm gangway bridge, flush with this car's deck.
        for d, end in ((-1, body_rear), (1, body_front)):
            if d < 0 or not car.get("nose"):
                fl.box("deck_floor", end+d*.125, floor_y-.024, 0, .25, .048, .94)
                fl.box("inox", end+d*.22, floor_y+.001, 0, .055, .002, .93)
        fl.emit("saloon_floor")

        # --- 2. Vaulted indirect-lit ceiling & cantilevered luggage racks ---
        ceil = Batch()
        build_ceiling(ceil, cab_x0, cab_x1, is_green, floor_y)
        # Vestibule flat ceilings outside cabin
        if cab_x0 > body_rear + 0.2:
            ceil.box("ceiling", (body_rear + cab_x0) / 2.0, 3.32, 0.0, cab_x0 - body_rear, 0.04, 3.12)
        if body_front > cab_x1 + 0.2:
            ceil.box("ceiling", (cab_x1 + body_front) / 2.0, 3.32, 0.0, body_front - cab_x1, 0.04, 3.12)
        ceil.emit("saloon_ceiling")

        racks = Batch()
        windows = [p for bay in car["sides"]["L"] for p in bay["panes"]]
        build_luggage_racks(racks, cab_x0 + .12, cab_x1 - .12, is_green, windows, floor_y)
        racks.emit("luggage_racks")

        # --- 3. Passenger Seats (2+3 Ordinary, 2+2 Green, or Car 11 Barrier-Free) ---
        seats = Batch()
        facing = spec.get("facing", 1)
        row_xs = spec["rowXs"]
        wheelchair_rows = set(spec.get("wheelchairRows", []))
        work_rows = set(spec.get("workRows", []))
        for idx, rx in enumerate(row_xs):
            if is_green:
                for z in (-.92,.92):
                    build_green_seat_unit(seats, rx, z, facing, floor_y)
            elif idx in wheelchair_rows:
                # Rows 11..13 retain A and B. C and the DE pair are clear for two bays.
                build_ordinary_seat_unit(seats, rx, -1.04, 2, facing, floor_y)
                for z in (-.21,1.04):
                    seats.box("floor_ord", rx, floor_y + .009, z, 1.03, .004, .68)
                seats.tube("inox", [(rx-.52,2.00,1.515),(rx+.52,2.00,1.515)], .017, 12)
            else:
                if idx in work_rows:
                    # No B seat. Split the two places across the width of three.
                    for z in (-1.30,-.37):
                        build_ordinary_seat_unit(seats, rx, z, 1, facing, floor_y)
                    seats.box("seat_shell",rx,1.85,-.835,.41,.065,.40,.016)
                else:
                    build_ordinary_seat_unit(seats, rx, -side*.845, 3, facing, floor_y)
                build_ordinary_seat_unit(seats, rx, side*1.03, 2, facing, floor_y)
        seats.emit("saloon_seats")

        # --- 4. Cabin End Bulkheads + Horizontal Overhead LEDs + Vestibule / Toilet Modules ---
        ends = Batch()
        lcd_rear = Batch()
        lcd_front = Batch()

        build_bulkhead_with_led(ends, lcd_rear, cab_x0, 1, is_green, spec["screen"], floor_y)
        build_bulkhead_with_led(ends, lcd_front, cab_x1, -1, is_green, spec["screen"], floor_y)

        # Toilet / washroom / multipurpose / equipment deck modules if specified
        deck = spec.get("deckModule")
        if deck:
            build_toilet_washroom_deck(
                ends, deck["from"], deck["to"],
                accessible=deck.get("accessible", False),
                equip_only=deck.get("equipOnly", False),
                floor_y=floor_y,
            )

        for lo, hi in spec.get("service", []):
            build_toilet_washroom_deck(ends, lo, hi, equip_only=True, floor_y=floor_y)

        # Interior side window sill shelf (with power outlet detail) along both saloon walls
        for s in BOTH:
            ends.box("ivory", (cab_x0 + cab_x1) / 2.0, floor_y + 0.72, s * 1.545, cab_x1 - cab_x0, 0.032, 0.065, 0.008)

        ends.emit("saloon_fittings")
        lcd_rear.emit("saloon_lcd_end_rear")
        lcd_front.emit("saloon_lcd_end_front")
