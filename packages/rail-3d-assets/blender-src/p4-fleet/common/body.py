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
    crown = end - nose["blend"] if cap else end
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
        sign = car.get("sideSign")
        for x in (sign["x"][side] if sign else []):
            led = Batch()
            trim.side_sign(m, led, sign, x, s)
            led.emit("sign_dest_side_" + side)
        trim.sides(windows, car, s, side)
        if nose:
            {"flush": trim.crew, "recessed": trim.crew_recessed}[car["crewDoor"].get("type", "flush")](windows, car["crewDoor"], s)
    if parts and hasattr(parts, "body_extra"):
        parts.body_extra(car, m, windows)
    m.emit("body_shell")
    windows.emit("side_glazing")
    for d in ([-1] if nose else BOTH):
        gangway(car, d)


def gangway(car, d):
    """End bulkhead, bellows, drawgear. X values are measured from the body end."""
    g = car["gangway"]
    e = car["body"]["rear"] if d < 0 else car["body"]["front"]
    e = abs(e)
    m = Batch()
    y, h, z, w = g["bulkhead"]
    for s in BOTH:
        if "outer" in g:
            # Metal end sheet outside, saloon lining inside.
            m.box(g["lining"], (e - .055) * d, y, s * z, .05, h, w, .01)
            m.box(g["outer"], (e - .015) * d, y, s * z, .03, h, w, .012)
        else:
            m.box(g["lining"], (e - .04) * d, y, s * z, .08, h, w, .018)
        if g.get("frame"):
            # Corner posts cover the end of the skin and lining sandwich.
            low, top, out = 1.11, car["body"]["wall"][1], car["body"]["skin"]["z"]
            m.box(g["outer"], (e - .009) * d, (low + top) / 2, s * (out - .0565), .022, top - low, .112, .003)
        m.box("inox", (e - .098) * d, 2.175, s * .508, .056, 2.09, .044, .01)
    if g.get("frame"):
        low, half, top = y + h / 2 - .02, car["body"]["roofInner"][1], car["body"]["roofInner"][2] + .004
        m.box(g["outer"], (e - .009) * d, (low + top) / 2, 0, .022, top - low, half * 2, .003)
    for i in range(6):
        x = d * (e + .012 + i * .043)
        for s in BOTH:
            m.box("rubber", x, 2.17, s * .561, .041, 2.17, .14, .017)
        m.box("rubber", x, 3.22, 0, .041, .144, 1.18, .016)
    m.box("alloy", d * (e + .125), 1.105, 0, .25, .05, 1.09)
    m.box("cast", d * (e + .022), .768, 0, .456, .18, .22, .02)
    m.box("graphite", d * (e - .12), .844, 0, .223, .169, .364, .026)
    for fit in g.get("fittings", []):
        globals()["gangway_" + fit](m, car, d, e)
    m.emit("gangway_" + ("front" if d == 1 else "rear"))
