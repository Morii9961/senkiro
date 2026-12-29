"""Sliding doors. One moving node per leaf, with strokeX in its extras."""
from kit import BOTH, SIDES, UP, Batch, V, cos, outline, rounded, sin
from body import flush_window, framed_window, side_window


def leaf_trim(m, spec, c, d, s):
    w, h, y = spec["leaf"], spec["height"], spec["centerY"]
    k = w / .65
    for side in BOTH:
        z = 1.455 if side > 0 else 1.415
        for label in spec["leafLabels"]:
            if label.get("face", "both") in ("both", "out" if side > 0 else "in"):
                m.plate((c + d * label.get("dx", 0), label["y"], s * z), (s * side, 0, 0),
                        label["w"], label["h"], label["rect"], k=label.get("material", "labels"))
    for k, dx, v, a, b in spec.get("strips", []):
        # Colour strips on the outer sheet, dx towards the meeting edge.
        m.box(k, c - d * dx, v, s * 1.4538, a, b, .0014)
    if spec.get("trim") is False:
        return
    bare = spec.get("trim") == "bare"  # smooth sheet without beads and screws; meeting seal and edge strip stay
    # Keep all moving trim inside the pocket between the two fixed seals.
    for a in () if bare else (-.304 * k, .304 * k):
        m.box("inox", c + a, y, s * 1.454, .009, h - .017, .004, .0016, 3)
    for v in () if bare else (y - .905, y + .906):
        m.box("inox", c, v, s * 1.454, .601 * k, .012, .004, .0015, 3)
    if spec["kind"] == "double":
        m.box("frit", c - d * .318 * k, y, s * 1.454, .013, h - .008, .005, .002, 4)
    edge = spec.get("edgeStrip")
    if edge:
        m.box(edge["material"], c - d * edge["x"], edge["y"], s * edge.get("z", 1.454),
              edge["w"], edge["h"], .002)
    for u in () if bare else (-.27 * k, .27 * k):
        for v in (y - .875, y + .882):
            m.rod("seam", (c + u, v, s * 1.453), (c + u, v, s * 1.456), .006, 12)


def leaf(m, spec, x, c, d, s):
    """Four frame members around the glazing; x is the meeting edge, d the opening direction."""
    w, h, y, g = spec["leaf"], spec["height"], spec["centerY"], spec["glass"]
    low, top = y - h / 2, y + h / 2
    a0, a1 = .013, w - .013
    g0, g1 = w / 2 - g["w"] / 2, w / 2 + g["w"] / 2
    gy0, gy1 = g["y"] - g["h"] / 2, g["y"] + g["h"] / 2
    out = spec["skin"]
    for a, b, y0, y1 in ((a0, a1, low, gy0), (a0, a1, gy1, top), (a0, g0, gy0, gy1), (g1, a1, gy0, gy1)):
        cy, dy = (y0 + y1) / 2, y1 - y0
        m.box(spec.get("core", "alloy"), x + d * (a + b) / 2, cy, s * 1.435, b - a, dy, .034, .002)
        quad = ((a, y0), (b, y0), (b, y1), (a, y1))
        uv = [(u / w, (v - 1.13) / 1.85) for u, v in quad] if out["uv"] == "leaf" else None
        start = len(m.faces)
        m.face(out["material"], [(x + d * u, v, s * 1.453) for u, v in quad], uv)
        m.face_out(start, s)
        if spec.get("inner"):
            m.face(spec["inner"], [(x + d * u, v, s * 1.4165) for u, v in quad[::-1]])
        for k, v0, v1 in spec.get("bands", []):
            # Colour film on the outer sheet, clipped to this frame member.
            v0, v1 = max(v0, y0), min(v1, y1)
            if v1 > v0:
                m.face(k, [(x + d * u, v, s * 1.4534) for u, v in ((a, v0), (b, v0), (b, v1), (a, v1))])
        kick = spec.get("kick")
        if kick and y0 < kick["y1"]:
            m.face(kick["material"], [(x + d * u, v, s * 1.4161) for u, v in ((a, y0 + .004), (a, kick["y1"]), (b, kick["y1"]), (b, y0 + .004))])
    for a in (.0065, w - .0065):
        m.box("rubber", x + d * a, y, s * 1.435, .013, h, .036, .002)
    if g.get("frame"):
        framed_window(m, c, s, g["w"], 1.453, g["h"], g["y"], g["r"], 1.418, g["frame"])
        for k, z, side in ((out["material"], 1.453, s), (spec.get("inner") or "alloy", 1.4165, -s)):
            ring = [(c + a, g["y"] + b, s * z) for a, b in outline(g["w"], g["h"], g["r"])]
            for i, (a, b, _) in enumerate(ring):
                if i % 9:
                    tri = [ring[i - 1], ring[i], (c + (g["w"] / 2 if a > c else -g["w"] / 2), g["y"] + (g["h"] / 2 if b > g["y"] else -g["h"] / 2), s * z)]
                    m.face(k, tri[::-1] if side > 0 else tri)
        band = g.get("inside")
        if band:
            # Trim ring round the glass on the saloon side.
            rows = [[(c + a, g["y"] + b, s * z) for a, b in outline(g["w"] - 2 * q, g["h"] - 2 * q, max(.004, g["r"] - q))]
                    for q, z in ((-band["w"], 1.4165), (-band["w"] + .003, 1.4135), (-.002, 1.4135), (0, 1.418))]
            for a, b in zip(rows, rows[1:]):
                m.join(band["material"], a, b)
    elif g.get("flush"):
        flush_window(m, c, s, g["w"], 1.453, g["h"], g["y"], g["r"], 1.418, g["flush"], spec.get("corner", "rubber"), g.get("tint", "train_glass"))
    else:
        side_window(m, c, s, g["w"], 1.452, g["h"], g["y"], g["r"], 1.418, spec.get("corner", "rubber"))
    leaf_trim(m, spec, c, d, s)
    if spec.get("recess"):
        # Leaf set deeper in the wall than the flush default.
        m.verts = [(a, b + s * spec["recess"], e) for a, b, e in m.verts]  # Blender axes: +Z of the model is -Y


def door_at(spec, index):
    """Resolve one doorway without changing the shared defaults or the next door."""
    if "perDoor" not in spec:
        return spec
    entries = spec["perDoor"]
    if len(entries) != len(spec["x"]):
        raise ValueError("doors.perDoor must match doors.x")
    entry = entries[index]
    result = {**spec, "leaf": entry.get("leaf", spec["leaf"])}
    if "opening" in entry:
        result["opening"] = entry["opening"]
        # Keep the same overhang at each end of the painted sill and header.
        if "opening" in spec:
            delta = 2 * (entry["opening"][0] - spec["opening"][0])
            for key in ("sill", "header"):
                if key in spec and "w" in spec[key]:
                    result[key] = {**spec[key], "w": spec[key]["w"] + delta}
    return result


def doors(car):
    base = car["doors"]
    for s, side in SIDES:
        for i, x in enumerate(base["x"], 1):
            spec = door_at(base, i - 1)
            w = spec["leaf"]
            if spec["kind"] == "double":
                for d, letter in ((1, "a"), (-1, "b")):
                    m = Batch()
                    c = x + d * w / 2
                    leaf(m, spec, x, c, d, s)
                    m.emit(f"door_{side}{i}_{letter}", (c, 1.13, s * 1.435), strokeX=d * w, castShadow=True)
            else:
                d = spec["slide"][i - 1]
                m = Batch()
                leaf(m, spec, x - d * w / 2, x, d, s)
                m.emit(f"door_{side}{i}_a", (x, 1.13, s * 1.435), strokeX=d * w, castShadow=True)
    {"double": portals, "single": portals_single, "plain": portals_plain}[base.get("portal", base["kind"])](car)


def portals_single(car):
    """Header, sill and seals of a single-leaf doorway. The leaf runs into the wall on one side."""
    spec = car["doors"]
    m = Batch()
    top = spec["centerY"] + spec["height"] / 2
    for s, _ in SIDES:
        for i, (x, d) in enumerate(zip(spec["x"], spec["slide"])):
            w = door_at(spec, i)["leaf"]
            m.box("rubber", x, top + .013, s * 1.467, w - .004, .021, .012, .003)
            m.box("ivory", x, 3.118, s * 1.404, w, .266, .127)
            m.box("ivory", x, 3.11, s * 1.31, w + .10, .25, .07, .015, 3)
            m.box("inox", x, 1.13, s * 1.39, w, .008, .164, .002)
            for t in range(5):
                m.box("graphite", x, 1.1345, s * (1.33 + .027 * t), w - .01, .001, .004)
            m.box("amber", x, 1.1315, s * 1.27, w + .02, .003, .09)
            for e in BOTH:
                for z in (1.387, 1.467):
                    m.box("rubber", x + e * (w / 2 + .007), 2.055, s * z, .014, 1.85, .014)
                m.box("inox", x + e * (w / 2 + .03), 2.055, s * 1.352, .05, 1.85, .018, .004)
            m.tube("amber", [(x - d * (w / 2 + .09), 1.75, s * 1.30), (x - d * (w / 2 + .09), 2.55, s * 1.30)], .016, 12)
    m.emit("door_headers_and_sills")


def header_extras(m, head, x, s):
    """Cover boxes and printed plates on the leaning face of a door header."""
    (y0, z0), (y1, z1) = head["slope"]
    up = V((0, y1 - y0, s * (z1 - z0))).normalized()
    n = V((0, z1 - z0, -s * (y1 - y0))).normalized()
    for item in head.get("extras", []):
        c = V((x + s * item["dx"], y0 + (y1 - y0) * item["t"], s * (z0 + (z1 - z0) * item["t"])))
        w, h = item["w"], item["h"]
        if item.get("rect"):
            m.plate(c + n * item.get("lift", .0015), (-s, 0, 0), w, h, item["rect"], up=up, k=item.get("k", "labels"))
            continue
        rows = [[c + n * d + V((u, 0, 0)) + up * v for u, v in outline(w - g, h - g, .018, 5)] for d, g in ((0, 0), (item["d"] * .6, 0), (item["d"] * .92, .014), (item["d"], .034))]
        for a, b in zip(rows, rows[1:]):
            m.join(item["material"], a, b)
        m.face(item["material"], rows[-1])


def portals_plain(car):
    """Doorway of a painted car: rubber pocket seals, steel threshold, wood posts and a moulded header with screen housings.

    header: section [[y, z], ...] of the cornice, w its width; housings [{node, material, dx, sides, w, h, y, z, tilt, frame}].
    """
    spec = car["doors"]
    floor, r = spec.get("floor", 1.13), spec.get("recess", 0)
    top = spec["centerY"] + spec["height"] / 2
    m, nodes = Batch(), {}
    for s, side in SIDES:
        for i, x in enumerate(spec["x"]):
            door = door_at(spec, i)
            half, head = door["opening"][0], door["header"]
            m.box("rubber", x, top + .013, s * (1.455 - r), 2 * half - .004, .020, .010, .002)
            for d in BOTH:
                for z in (1.4085 - r, 1.4640 - r):
                    m.box("rubber", x + d * (half + .008), spec["centerY"], s * z, .014, spec["height"], .008, .002)
            z0, z1 = spec["threshold"]
            m.box("inox", x, floor, s * (z0 + z1) / 2, 2 * half - .01, .010, z1 - z0, .002)
            for t in range(6):
                m.box("graphite", x, floor + .0052, s * (z0 + .016 + (z1 - z0 - .032) * t / 5), 2 * half - .03, .0012, .004)
            strip = spec.get("warning")
            if strip:
                m.box(strip["material"], x, floor + .002, s * strip["z"], 2 * half - .01, .003, strip["w"], .001)
            post = spec["post"]
            for d in BOTH:
                # Full-height door pocket post with a kick plate of steel.
                u, w = x + d * (half + post["w"] / 2 + .012), post["w"]
                m.box(post["material"], u, (floor + head["bottom"]) / 2, s * post["z"], w, head["bottom"] - floor, post["d"], post.get("r", .012), 3)
                m.box("inox", u, floor + .06, s * (post["z"] - post["d"] / 2 - .001), w - .004, .11, .004, .001)
            w = head["w"]
            m.prism(head["material"], [(y, s * z) for y, z in head["section"]], x - w / 2, x + w / 2)
            for k, y, z, h, t in head.get("strips", []):
                m.box(k, x, y, s * z, w - .01, h, t, .003)
            for item in head.get("housings", []):
                if side not in item.get("sides", "LR") or i not in item.get("doors", range(len(spec["x"]))):
                    continue
                # Screen set back in its own moulded surround; tilt leans the face down towards the saloon.
                a, b, lip, deep = item["w"], item["h"], item["frame"], item["depth"]
                c = V((x + s * item["dx"], item["y"], s * item["z"]))
                n = V((0, -sin(item["tilt"]), -s * cos(item["tilt"])))
                up = V((0, cos(item["tilt"]), -s * sin(item["tilt"])))
                rings = [[c + n * q + V((u, 0, 0)) + up * v for u, v in outline(a + 2 * g, b + 2 * g, e, 5)] for q, g, e in
                         ((-item["back"], lip, .022), (-.006, lip, .022), (0, lip - .006, .018), (0, .004, .010), (-.004, .001, .008), (-deep, 0, .006))]
                for p, q in zip(rings, rings[1:]):
                    m.join(item["shell"], p, q)
                m.face("frit", rings[-1])
                pane = Batch()
                pane.panel(item["material"], c + n * (.002 - deep), (-s, 0, 0), up, a - .012, b - .012)
                nodes.setdefault(item["node"], []).append(pane)
    m.emit("door_headers_and_sills")
    combine(nodes)


def portals(car):
    """Fixed parts at each doorway: header, displays, pocket seals, sill, warning strip."""
    spec = car["doors"]
    frames = Batch()
    screens = [Batch() for _ in spec["displays"]]
    head = spec["header"]
    for s, _ in SIDES:
        for x in spec["x"]:
            frames.box("rubber", x, 2.987, s * 1.467, 1.296, .021, .012, .003)
            if head.get("texture"):
                frames.box("alloy", x, 3.122, s * 1.47, 1.296, .246, .008, .003, 4)
                frames.face(head["texture"], [(x + s * u, y, s * 1.475) for u, y in
                                              ((-.648, 2.999), (.648, 2.999), (.648, 3.245), (-.648, 3.245))],
                            [(.005, .024), (.995, .024), (.995, .976), (.005, .976)])
            frames.box("ivory", x, 3.118, s * 1.404, 1.30, .266, .127)
            slope = head.get("slope")
            if slope and head.get("box"):
                frames.prism(head["inner"], [(v, s * z) for v, z in head["box"]["section"]], x - head["box"]["w"] / 2, x + head["box"]["w"] / 2)
                header_extras(frames, head, x, s)
            if slope:
                # Displays lie on the sloped cornice given as two (y, z) points.
                bezel = head.get("bezel", .03)
                (y0, z0), (y1, z1) = slope
                up = V((0, y1 - y0, s * (z1 - z0))).normalized()
                n = V((0, z1 - z0, -s * (y1 - y0))).normalized()
                for m, (_, k, dx, t, a, b) in zip(screens, spec["displays"]):
                    c = V((x + s * dx, y0 + (y1 - y0) * t, s * (z0 + (z1 - z0) * t)))
                    rows = [[c + n * d + V((u, 0, 0)) + up * v for u, v in outline(a + g, b + g, .01, 3)] for d, g in ((0, bezel), (.010, bezel), (.012, bezel - .008))]
                    for p, q in zip(rows, rows[1:]):
                        frames.join("frit", p, q)
                    frames.face("frit", rows[-1])
                    m.panel(k, c + n * .013, (-s, 0, 0), up, a, b)
            else:
                frames.box(head["inner"], x, 3.128, s * 1.325, 1.23, .283, .06, .018)
                for m, (_, k, dx, y, a, b) in zip(screens, spec["displays"]):
                    m.panel(k, (x + s * dx, y, s * 1.292), (-s, 0, 0), UP, a, b)
            if head.get("indicator", True):
                frames.box("amber", x, 2.989, s * 1.32, .2, .012, .04)
            frames.box("inox", x, 1.13, s * 1.39, 1.3, .008, .164, .002)
            for t in range(5):
                frames.box("graphite", x, 1.134, s * (1.33 + .027 * t), 1.29, .001, .004)
            y0, y1 = spec.get("threshold", (1.241, .13))
            frames.box("amber", x, 1.131, s * y0, 1.32, .002, y1)
            for d in BOTH:
                for z in (1.387, 1.467):
                    frames.box("rubber", x + d * .657, 2.055, s * z, .014, 1.85, .014)
                foot = spec.get("post")
                if foot:
                    # Moulded post between doorway and seat screen, on a steel foot.
                    top = head["slope"][0][0] if slope else 2.985
                    frames.box(foot["material"], x + d * foot["x"], (foot["foot"] + top) / 2, s * foot["z"], foot["w"], top - foot["foot"], foot["d"], .018, 4)
                    frames.box("inox", x + d * foot["x"], (1.133 + foot["foot"]) / 2, s * foot["z"], foot["w"] + .004, foot["foot"] - 1.133, foot["d"] + .004, .018, 4)
                rail = spec.get("grab")
                if rail and not (rail.get("only") == "outer" and d * x < 0):
                    if rail.get("shortY1") and spec.get("controls") and d == (-s if spec["controls"]["side"] == "right" else s):
                        rail = {**rail, "y1": rail["shortY1"]}  # stops below the button plate
                    u, f = x + d * rail["x"], rail.get("face", 1.362)
                    frames.tube(rail.get("material", "inox"), rounded([(u, rail["y0"], s * f), (u, rail["y0"], s * rail["z"]), (u, rail["y1"], s * rail["z"]), (u, rail["y1"], s * f)], .055, 7), rail.get("r", .0145), 14)
                    for v in (rail["y0"], rail["y1"]):
                        frames.rod("inox", (u, v, s * (f - .012)), (u, v, s * (f + .004)), .026, 18)
                panel = spec.get("controls")
                if panel and d == (-s if panel["side"] == "right" else s):
                    # Inside push buttons, on the passenger's right or left of the doorway.
                    u, f = x + d * panel["x"], panel.get("face", 1.362)
                    frames.box(panel.get("material", "bracket"), u, panel["y"], s * (f - .004), panel.get("w", .06), panel.get("h", .175), .012, .005, 3)
                    for v in (.040, -.040):
                        frames.rod("inox", (u, panel["y"] + v, s * (f - .010)), (u, panel["y"] + v, s * (f - .014)), .021, 28)
                        frames.rod("frit", (u, panel["y"] + v, s * (f - .014)), (u, panel["y"] + v, s * (f - .0155)), .016, 28)
                        for e in BOTH:
                            # Open and close arrows.
                            q = e if v > 0 else -e
                            frames.face("white", [(u + e * .003 + q * .005, panel["y"] + v, s * (f - .0162)), (u + e * .0055 - q * .001, panel["y"] + v + .006, s * (f - .0162)), (u + e * .0055 - q * .001, panel["y"] + v - .006, s * (f - .0162))])
                post = spec.get("jamb")
                if post:
                    frames.box(post["material"], x + d * post["x"], 2.08, s * post["z"],
                               post["w"], 1.24, .036, .01)
    frames.emit("door_headers_and_sills")
    nodes = {}
    for m, (name, *_) in zip(screens, spec["displays"]):
        nodes.setdefault(name, []).append(m)
    combine(nodes)


def combine(nodes):
    """One mesh per screen node, however many doors show it."""
    for name, batches in nodes.items():
        first = batches[0]
        for other in batches[1:]:
            offset = len(first.verts)
            first.verts += other.verts
            first.faces += [range(f.start + offset, f.stop + offset) for f in other.faces]
            for index, uv in other.attrs:
                k = other.slots[index]
                if k not in first.slots:
                    first.slots.append(k)
                first.attrs.append((first.slots.index(k), uv))
        first.emit(name)
