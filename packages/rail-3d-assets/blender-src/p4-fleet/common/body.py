"""Integral body: roof loft, side walls with real openings, sills and gangways.

Every number that belongs to a train comes from car["body"], car["sides"] and
car["doors"]; see README.md for the field list.
"""
from kit import BOTH, SIDES, UP, Batch, cos, outline, pi, sin
import roof
import trim


def rim(nose, x, y, w, h, r, n=32):
    """Closed ring of the cab cap, swept back towards the body sides."""
    return [(x - nose["sag"] * (max(0, abs(u) - nose["sagFrom"]) / nose["sagSpan"]) ** 2, y + v, -u)
            for u, v in outline(w, h, r, n)]


def side_window(m, x, s, w, depth=1.465, h=.98, y=2.42, r=.064, lining=1.365,
                corner="rubber", tint="train_glass"):
    """Glazing in a w x h cut-out. Only the gasket bridges lining and skin: no backing plate."""
    def ring(a, b, rad, z):
        return [(x + s * u, y + v, s * z) for u, v in outline(a, b, rad)]
    edge = ring(w, h, r, depth)
    inner = ring(w - .046, h - .046, r - .02, depth - .007)
    # Metal corners sit clear of the gasket, or smoothing would tilt their normals away from the wall.
    metal = edge if corner == "rubber" else ring(w, h, r, depth + .0008)
    for i, (a, b, c) in enumerate(metal):
        if i % 9:
            start = len(m.faces)
            m.face(corner, [metal[i - 1], metal[i],
                            (x + (w / 2 if a > x else -w / 2), y + (h / 2 if b > y else -h / 2), c)])
            m.face_out(start, s)
    m.join("rubber", edge, inner)
    m.join("alloy", inner, ring(w - .046, h - .046, r - .02, lining))
    pane = ring(w - .078, h - .078, r - .026, depth - .007)
    m.join("frit", inner, pane)
    m.join("inox", ring(w - .01, h - .01, r - .004, depth + .001), ring(w - .02, h - .02, r - .009, depth + .002))
    m.face(tint, pane)


def framed_window(m, x, s, w, depth, h, y, r, lining, spec, tint="train_glass"):
    """Glazing behind a raised rounded frame, as on painted cars. w x h is the cut-out covered by the frame."""
    def ring(g, z):
        return [(x + s * u, y + v, s * z) for u, v in outline(w - 2 * g, h - 2 * g, max(.004, r - g))]
    k, a, t = spec["material"], spec["w"], spec["t"]
    rows = [(-.004, 0), (-.004, t * .6), (-.001, t), (a - .003, t), (a, t * .6), (a, -.006)]
    rings = [ring(g, depth + d) for g, d in rows]
    for p, q in zip(rings, rings[1:]):
        m.join(k, p, q)
    deep = spec.get("recess")
    if deep:
        # Glass set back behind the frame.
        rings.append(ring(a, depth - deep + .002))
        m.join(k, rings[-2], rings[-1])
    back = (deep - .002, deep) if deep else (.006, .008)
    seal, pane = ring(a + spec.get("seal", .008), depth - back[0]), ring(a + spec.get("seal", .008) + .004, depth - back[1])
    m.join("rubber", rings[-1], seal)
    m.join("rubber", seal, pane)
    m.join(spec.get("inner", "alloy"), ring(a, depth - (deep + .002 if deep else .010)), ring(a, lining))
    m.face(tint, pane)


def flush_window(m, x, s, w, depth, h, y, r, lining, spec, corner="rubber", tint="train_glass"):
    """Glazing level with the sheet, held by a hairline seal only. spec: seal width, recess of the pane."""
    def ring(g, z):
        return [(x + s * u, y + v, s * z) for u, v in outline(w - 2 * g, h - 2 * g, max(.004, r - g), 12)]
    edge = ring(0, depth)
    for i, (a, b, c) in enumerate(edge):
        if i % 13:
            start = len(m.faces)
            m.face(corner, [edge[i - 1], edge[i], (x + (w / 2 if a > x else -w / 2), y + (h / 2 if b > y else -h / 2), c)])
            m.face_out(start, s)
    g, d = spec["seal"], spec.get("recess", .002)
    m.join("rubber", edge, ring(g, depth - d))
    m.join(spec.get("inner", "alloy"), ring(g, depth - d - .003), ring(g, lining))
    m.face(tint, ring(g, depth - d))


def reveal(m, x, s, w, h, y, r, k):
    """Moulded inner surround: fills the lining corners and rounds off towards the saloon."""
    def ring(a, b, rad, z):
        return [(x + s * u, y + v, s * z) for u, v in outline(a, b, rad)]
    rows = [ring(w - .04, h - .04, r - .02, 1.40), ring(w - .03, h - .03, r - .015, 1.366),
            ring(w + .012, h + .012, r + .006, 1.3585), ring(w + .05, h + .05, r + .025, 1.3585), ring(w + .066, h + .066, r + .033, 1.3645)]
    for a, b in zip(rows, rows[1:]):
        m.join(k, a, b)


def columns(panes):
    """Group panes that share one vertical strip of wall."""
    strips = {}
    for p in panes:
        strips.setdefault((p["x"], p["w"]), []).append(p)
    return [(x, w, sorted(ps, key=lambda p: p["y"])) for (x, w), ps in sorted(strips.items())]


def wall(m, body, s, a, b, low, high, finish, spec=None):
    if b <= a:
        return
    k = body["lining"]
    base = max(low, k.get("low", low))
    if high > base:
        m.box((spec or {}).get("lining", k["material"]), (a + b) / 2, (base + high) / 2, s * k["z"], b - a, high - base, k["t"])
    # Finishes split at the rolled beads. The skin clears the swept limit of the door pockets.
    for mat, bottom, top in body["finishes"][finish]:
        l, h = max(low, bottom), min(high, top)
        if h > l:
            m.box(mat, (a + b) / 2, (l + h) / 2, s * body["skin"]["z"], b - a, h - l, body["skin"]["t"])


def wall_corners(m, windows, body, s, x, w, p, finish, spec):
    """Skin behind the rounded corners of a framed window, outside and on the lining."""
    y, h = p["y"], p["h"]
    skin = next(k for k, a, b in body["finishes"][finish] if a <= y < b)
    lining = body["lining"]
    for k, z, r, side in ((skin, body["skin"]["z"] + body["skin"]["t"] / 2, p["r"], s),
                          (spec.get("lining") or lining["material"], lining["z"] - lining["t"] / 2, p["r"], -s)):
        ring = [(x + u, y + v, s * z) for u, v in outline(w, h, r)]
        for i, (a, b, c) in enumerate(ring):
            if i % 9:
                tri = [ring[i - 1], ring[i], (x + (w / 2 if a > x else -w / 2), y + (h / 2 if b > y else -h / 2), c)]
                windows.face(k, tri[::-1] if side > 0 else tri)


def bay(m, windows, car, s, spec):
    body, a, b = car["body"], spec["from"], spec["to"]
    low, high, finish = spec.get("low", body["wall"][0]), spec.get("high", body["wall"][1]), spec.get("finish", "main")
    trim.bay_trim(m, a, b, s, spec, body)
    edge = a
    for x, w, panes in columns(spec["panes"]):
        l, r = x - w / 2, x + w / 2
        wall(m, body, s, edge, l, low, high, finish, spec)
        y = low
        for p in panes:
            wall(m, body, s, l, r, y, p["y"] - p["h"] / 2, finish, spec)
            y = p["y"] + p["h"] / 2
            if p.get("open"):
                continue
            if p.get("flush"):
                flush_window(windows, x, s, w, body["glazing"]["z"], p["h"], p["y"], p["r"], body["lining"]["z"] - body["lining"]["t"] / 2,
                             p["flush"], p.get("corner", "rubber"), p.get("tint", "train_glass"))
                continue
            frame = body["glazing"].get("frame")
            if frame:
                framed_window(windows, x, s, w, body["glazing"]["z"], p["h"], p["y"], p["r"], body["lining"]["z"] - body["lining"]["t"] / 2,
                              frame, p.get("tint", "train_glass"))
                trim.window_bars(windows, x, s, p)
                wall_corners(m, windows, body, s, x, w, p, finish, spec)
                if frame.get("reveal") and p.get("reveal"):
                    # Moulded inner surround drawn in to the clear opening of the frame.
                    g = 2 * frame["w"] - .046
                    reveal(windows, x, s, w - g, p["h"] - g, p["y"], max(.04, p["r"] - g / 2), spec.get("lining", body["lining"]["material"]))
                    windows.box("inox", x, p["y"] - (p["h"] - g) / 2 - .006, s * 1.357, w - g, .027, .042, .007)
                continue
            side_window(windows, x, s, w, body["glazing"]["z"], p["h"], p["y"], p["r"],
                        corner=p.get("corner", "rubber"), tint=p.get("tint", "train_glass"))
            if p.get("reveal"):
                reveal(windows, x, s, w, p["h"], p["y"], p["r"], spec.get("lining", body["lining"]["material"]))
            t = p["h"] / 2 + .006
            windows.box("inox", x, p["y"] - t, s * 1.357, w, .027, .042, .007)
        wall(m, body, s, l, r, y, high, finish, spec)
        edge = r
    wall(m, body, s, edge, b, low, high, finish, spec)


def section(body):
    """Outer roof polyline and inner return as (y, z), right eave to left eave and back."""
    eave, crown, inner = body["eave"], body["crown"], body["roofInner"]
    pts = [tuple(p) for p in eave]
    pts += [(crown["y"] - crown["drop"] * (i / 16) ** 2, i * crown["half"] / 16) for i in range(15, -17, -1)]
    pts += [(h, -z) for h, z in eave[:-1][::-1]]
    if isinstance(inner[0], (list, tuple)):
        # Headlining cavity as a polyline from the wall to the crown, for roofs with a low shoulder.
        side = [tuple(p) for p in inner]
        return pts + [(y, -z) for y, z in side] + side[::-1]
    y, z, top = inner
    return pts + [(y, -z), (top, -z), (top, z), (y, z)]


def shell(car, parts=None):
    body = car["body"]
    rear, end = body["rear"], body["front"]
    nose = car.get("nose")
    m = Batch()
    # A split body lists the X spans of its roof, floor slabs and rails.
    spans = body.get("spans") or [[rear, end]]
    for k, y, h, w, r in body["slabs"]:
        for a, b in spans:
            m.box(k, (a + b) / 2, y, 0, b - a, h, w, r)
    ring = section(body)
    # A front without a cap ring takes the plain roof section and builds its own hood.
    cap = nose.get("cap") if nose else None
    crown = end - nose["blend"] if cap else nose.get("roofEnd", end) if nose else end
    for a, b in body.get("spans") or [[rear, crown]]:
        m.solid("roof", *[[(x, y, z) for y, z in ring] for x in (a, b)])
    if body.get("eaveSkin"):
        # Side sheet carried on round the roof shoulder.
        for s in BOTH:
            start = len(m.faces)
            pts = [(y + .0008, s * (z + .0014)) for y, z in body["eave"]]
            for a, b in body.get("spans") or [[rear, crown]]:
                m.strip(body["eaveSkin"], *[[(x, y, z) for y, z in pts] for x in (a, b)])
            m.face_out(start, s)
    if cap:
        # Loft from the roof arc to the exact back edge of the cab cap.
        half, r = cap["w"] / 2 - cap["r"], cap["r"]
        base = cap["y"] + cap["h"] / 2 - r

        def bridge(y, z):
            if y < nose["springY"]:
                return end, y, z
            curve = max(0, abs(z) - half)
            return (end - nose["sag"] * (max(0, abs(z) - nose["sagFrom"]) / nose["sagSpan"]) ** 2,
                    base + max(0, r ** 2 - curve ** 2) ** .5, z)
        m.join("roof", [(crown, y, z) for y, z in ring], [bridge(y, z) for y, z in ring])
    roof.walkways(m, car)
    roof.gutter(m, car)
    roof.fittings(m, car)
    windows = Batch()
    for s, side in SIDES:
        for k, y, z, h, d, r in body["rails"]:
            for a, b in spans:
                m.box(k, (a + b) / 2, y, s * z, b - a, h, d, r)
        for l, r, z, *rad in body["sills"]:
            m.box("dull", (l + r) / 2, 1.021, s * z, r - l, .19, .119, rad[0] if rad else .036, 4)
            m.box("graphite", (l + r) / 2, .924, s * 1.376, r - l, .038, .074, .014)
        if nose:
            for x0, x1, t in nose.get("cheeks", []):
                m.solid("graphite", *[[(x, y, s * z) for y, z in
                                      ((1.12, 1.38 - u), (.94, 1.38 - u), (.94, 1.268 - u), (1.12, 1.268 - u))]
                                      for x, u in ((x0, 0), (x1, t))])
        for spec in car["sides"][side]:
            bay(m, windows, car, s, spec)
        signs = car.get("sideSign") or []
        for sign in signs if isinstance(signs, list) else [signs]:
            for x in sign["x"][side]:
                led = Batch()
                trim.side_sign(m, led, sign, x, s)
                led.emit(sign.get("node", "sign_dest_side_") + side)
        trim.sides(windows, car, s, side)
        if nose:
            {"flush": trim.crew, "recessed": trim.crew_recessed, "painted": trim.crew_painted}[car["crewDoor"].get("type", "flush")](windows, car["crewDoor"], s)
    if parts and hasattr(parts, "body_extra"):
        parts.body_extra(car, m, windows)
    m.emit("body_shell")
    windows.emit("side_glazing")
    for d in ([-1] if nose else BOTH):
        gangway(car, d)


def end_window(m, g, d, e, s):
    """End wall beside the gangway with a rounded window through both sheets."""
    y, h, z, w = g["bulkhead"]
    q = g["window"]
    y0, y1, z0, z1 = q["y"] - q["h"] / 2, q["y"] + q["h"] / 2, q["z"] - q["w"] / 2, q["z"] + q["w"] / 2
    for k, x, t in ((g["lining"], e - .055, .05), (g["outer"], e - .015, .03)):
        for a, b, lo, hi in ((z - w / 2, z + w / 2, y - h / 2, y0), (z - w / 2, z + w / 2, y1, y + h / 2), (z - w / 2, z0, y0, y1), (z1, z + w / 2, y0, y1)):
            m.box(k, x * d, (lo + hi) / 2, s * (a + b) / 2, t, hi - lo, b - a, .001)

    def ring(r, x):
        return [(d * x, q["y"] + v, s * q["z"] + u) for u, v in outline(q["w"] - 2 * r, q["h"] - 2 * r, max(.01, q["r"] - r))]
    rows = [ring(-.022, e), ring(-.020, e + .006), ring(.002, e + .006), ring(.004, e - .006), ring(.016, e - .008)]
    for a, b in zip(rows, rows[1:]):
        m.join(q["frame"], a, b)
    m.face("cab_glass", rows[-1])
    corner = ring(0, e + .0004)
    for i, (_, b, c) in enumerate(corner):
        if i % 9:
            m.face(g["outer"], [corner[i - 1], corner[i], (corner[i][0], y1 if b > q["y"] else y0, s * q["z"] + (q["w"] / 2 if c > s * q["z"] else -q["w"] / 2))])


def gangway(car, d):
    """End bulkhead, bellows, drawgear. X values are measured from the body end."""
    g = car["gangway"]
    e = car["body"]["rear"] if d < 0 else car["body"]["front"]
    e = abs(e)
    m = Batch()
    y, h, z, w = g["bulkhead"]
    for s in BOTH:
        if g.get("window"):
            end_window(m, g, d, e, s)
        elif "outer" in g:
            # Metal end sheet outside, saloon lining inside.
            m.box(g["lining"], (e - .055) * d, y, s * z, .05, h, w, .01)
            m.box(g["outer"], (e - .015) * d, y, s * z, .03, h, w, .012)
        else:
            m.box(g["lining"], (e - .04) * d, y, s * z, .08, h, w, .018)
        if g.get("frame"):
            # Corner posts cover the end of the skin and lining sandwich.
            low, top, out = 1.11, car["body"]["wall"][1], car["body"]["skin"]["z"]
            wide = g.get("post", .112)
            m.box(g["outer"], (e - .009) * d, (low + top) / 2, s * (out - .0005 - wide / 2), .022, top - low, wide, .003)
        m.box("inox", (e - .098) * d, 2.175, s * .508, .056, 2.09, .044, .01)
    if g.get("endPlate"):
        # Painted end sheet up to the roof line, behind the end of the headlining.
        b = car["body"]
        arch = section({**b, "roofInner": [b["eave"][0][0], 1, b["eave"][0][0]]})[:-4]
        m.solid(g["endPlate"], *[[(d * q, y - .001, z * .9995) for y, z in arch] for q in ((e - .03, e + .0015) if d > 0 else (e + .0015, e - .03))])
    if g.get("frame"):
        low, half, top = g["lintel"] if "lintel" in g else (y + h / 2 - .02, car["body"]["roofInner"][1], car["body"]["roofInner"][2] + .004)
        m.box(g["outer"], (e - .009) * d, (low + top) / 2, 0, .022, top - low, half * 2, .003)
    cloth = g.get("bellows", "rubber")
    for i in range(6):
        x = d * (e + .012 + i * .043)
        for s in BOTH:
            m.box(cloth, x, 2.17, s * .561, .041, 2.17, .14, .017)
        m.box(cloth, x, 3.22, 0, .041, .144, 1.18, .016)
    guard = g.get("guard")
    if guard:
        # Upright flaps at the body side that keep people out of the gap between two cars.
        y0, y1 = guard["y"]
        for s in BOTH:
            m.box(guard["material"], d * (e + guard["w"] / 2), (y0 + y1) / 2, s * guard["z"], guard["w"], y1 - y0, guard.get("t", .03), .010, 3)
            for v in (y0 + .12, (y0 + y1) / 2, y1 - .12):
                m.box("cast", d * (e + .02), v, s * (guard["z"] - guard.get("t", .03) / 2 - .008), .04, .06, .016, .003)
    m.box("alloy", d * (e + .125), 1.105, 0, .25, .05, 1.09)
    m.box("cast", d * (e + .022), .768, 0, .456, .18, .22, .02)
    m.box("graphite", d * (e - .12), .844, 0, .223, .169, .364, .026)
    for fit in g.get("fittings", []):
        globals()["gangway_" + fit](m, car, d, e)
    m.emit("gangway_" + ("front" if d == 1 else "rear"))
