"""Closed-door LODs with baked colours. Keep one reusable mesh per rigid part."""
from geometry import (
    Mesh, node, CARS, SPEC, rounded, BODY, GREEN, GLASS, MASK, ROOF, DARK, STEEL,
    AC, SEAL, HEAD, TAIL
)
from exterior import apron, roof


def sides(m, template, a, b, far):
    for s in (-1, 1):
        for mm in template["doorCentersXMm"]:
            x = mm/1000
            if a < x < b:
                m.side(GREEN, x, s*1.465, 2.055, 1.30, 1.85, s)
                m.side(GREEN, x, s*1.469, 3.16, 1.30, .268, s)
                m.side(SEAL, x, s*1.469, 2.055, .036, 1.85, s)
                for d in (-1, 1):
                    if far:
                        m.side(GLASS, x+d*.325, s*1.469, 2.44, .43, .92, s)
                    else:
                        m.pane(x+d*.325, s*1.474, 2.44, .43, .92, s, GLASS, SEAL, steps=2)
        for bay in template["windowBays"]:
            if "xCenterMm" in bay:
                x, w = bay["xCenterMm"]/1000, bay["widthMm"]/1000
                if a < x < b:
                    if far:
                        m.side(GLASS, x, s*1.467, 2.42, w, .98, s)
                    else:
                        m.pane(x, s*1.474, 2.42, w, .98, s, GLASS, SEAL, steps=3)
                        if w > 1.5:
                            m.side(BODY, x+(.23 if x >= 0 else -.23), s*1.475, 2.42, .04, .98, s)
            else:
                for x, w in [(8.22, .42), (9, .62)]:
                    m.side(GLASS, x, s*1.467, 2.455, w, .91, s)


def simplified(m, lead, far, tail=False):
    end = 9.39 if lead else 9.75
    m.box(BODY, (end-9.75)/2, 0, 2.225, end+9.75, 2.92, 2.19)
    m.box(DARK, 0, 0, 1, 19.42, 2.75, .26)
    roof(m, -9.75, end, 8 if far else 16)
    for s in (-1, 1):
        m.side(ROOF, (end-9.75)/2, s*1.465, 3.16, end+9.75, .32, s)
        if not lead or s < 0:
            m.box(SEAL, s*9.875, 0, 2.08, .25, 1.26, 2.41)
        m.box(DARK, s*6.9, 0, .53, 2.54, 2.06, .49)
        for d in (-1, 1):
            x = s*6.9+d*1.05
            m.rod(DARK, (x, -.65, .43), (x, .65, .43), .43, 8 if far else 20)
            if not far:
                for k in (-1, 1):
                    m.rod(STEEL, (x, k*1.03, .43), (x, k*1.08, .43), .15, 12)
                    m.rod(DARK, (x, k*.51, .43), (x, k*.65, .43), .43, 16)
    m.box(AC, 0, 0, 3.802, 4.3, 1.96, .428, 0 if far else .125)
    for x in (-1.05, 1.05):
        m.rod(DARK, (x, 0, 4.015), (x, 0, 4.024), .63, 8 if far else 20)
    for i in range(6):
        m.box(DARK, (i-2.5)*1.76, 0, .65, 1.56, 2.19, .54, 0 if far else .056)
    if not lead:
        return
    def ring(x, w, h, r, z):
        return [(x, u, z+v) for u, v in rounded(w, h, r, 3 if far else 10)]
    edge = ring(9.77, 2.89, 2.526, .392, 2.345)
    inner = ring(9.792, 2.728, 2.323, .311, 2.39)
    m.bridge(GREEN, ring(9.39, 2.95, 2.66, .32, 2.29), edge)
    m.bridge(GREEN, edge, inner)
    m.face(MASK, inner)
    m.box(GREEN, 9.614, 0, 1.092, .302, 2.62, .22, .067)
    for i in range(10):
        z = 1.348+i*.066
        m.face(GREEN, [(9.801, u, z+v) for u, v in rounded(2.62 if i else 2.48, .066, 0)],
               tint=(1-i/10,)*3)
    m.face(GLASS, [(9.802, u, 2.677+v) for u,v in rounded(2.60, .96, 0)])
    apron(m, True)
    for s in (-1, 1):
        m.box(TAIL if tail else HEAD, 9.81, s*.912, 3.36, .02, .116, .108)
        if not far:
            for j in range(6):
                m.box(AC, s*1.05+(j-2.5)*.176, 0, 4.03, .033, .9, .012)
            m.rod(SEAL, (9.817, .204, 2.051), (9.817, -.215, 2.29), .013)
            m.rod(SEAL, (9.817, .85, 2.051), (9.817, 1.22, 2.64), .013)


def collector(m, reserve=False):
    x, h = (-6.65, 3.95) if reserve else (6.65, 5.18)
    m.box(DARK, x, 0, 3.695, 1.65, .97, .17)
    joint = (x+.86, 0, (h+3.78)/2)
    m.rod(DARK, (x-.64, 0, 3.78), joint, .051, 6)
    m.rod(DARK, joint, (x-.36, 0, h-.035), .04, 6)
    m.box(DARK, x-.36, 0, h-.035, .19, 1.38, .07)


def middle_distance(lead):
    root = node("e235_lead_lod1" if lead else "e235_mid_lod1")
    m = Mesh()
    simplified(m, lead, False)
    if lead:
        sides(m, CARS["lead_tc_e235"], -9.75, 9.75, False)
    else:
        sides(m, CARS["mid_standard"], -9.75, 3.12, False)
        for variant, key in [("standard", "mid_standard"), ("car10", "mid_t_car10")]:
            panel = Mesh()
            sides(panel, CARS[key], 3.12, 9.75, False)
            panel.emit("side_"+variant, root, batch=True)
        for reserve in (False, True):
            p = Mesh()
            collector(p, reserve)
            p.emit("pantograph_reserve" if reserve else "pantograph_main", root, batch=True)
    m.emit("body_shell", root, batch=True)
    return root


def distant():
    root = node("e235_consist_lod2")
    templates = {}
    for car in SPEC["yamanote11CarConsist"]["carsFrontToRearInnerLoop"]:
        number = car["carNumber"]
        template = car["templateId"]
        p = car["pantographs"]
        key = (template, p["main"], p["reserve"])
        at = (110+car["centerOffsetFromLeadCouplerMm"]/1000, 0, 0)
        name = f"car_{number}"
        if key not in templates:
            m = Mesh()
            simplified(m, number in (1, 11), True, number == 1)
            sides(m, CARS["lead_tc_e235" if number == 1 else template], -9.75, 9.75, True)
            if p["main"]:
                collector(m)
            if p["reserve"]:
                collector(m, True)
            obj = m.emit(name, root, at, batch=True)
            templates[key] = obj.data
        else:
            obj = node(name, root, at, templates[key])
        obj.rotation_euler.z = car["yawOffsetRad"]
    return root
