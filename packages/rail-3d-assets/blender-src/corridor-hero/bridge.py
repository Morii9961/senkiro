"""Schematic railway structures. X along line, Y=0 at rail head, Z right."""
from parts import Part, material
from math import cos, sin, pi

SIDES = (-1, 1)


def paint(name, *args, **kwargs):
    return material("mat_bridge_" + name, *args, **kwargs)


def span(oguard):
    # Through plate girders keep depth above the soffit without filling the track bed.
    length, bottom, top, bays = (16, -1.2, .72, 12) if oguard else (12, -1, .26, 10)
    web = paint("web" if oguard else "okubo_web", "477D72" if oguard else "6C828D", .34)
    rib = paint("flange" if oguard else "okubo_flange", "74A392" if oguard else "99ABB2", .4)
    steel = paint("steel", "45545D", .56)
    yellow = paint("ochre", "DCA945", .18)
    p = Part()
    p.box(steel, 0,-.5,0, length,.14,3.78)
    pitch = length/bays
    for s in SIDES:
        z = s*1.88
        p.box(web, 0,(top+bottom)/2,z, length,top-bottom-.08,.075)
        for y in (top-.04,bottom+.04):
            p.box(rib, 0,y,z, length,.08,.36)
        p.box(rib, 0,top-.37,z, length,.042,.175)
        # Splice plates, pairs of bolt lines and stiffener feet.
        for i in range(bays+1):
            x = (i-bays/2)*(length-.28)/bays
            p.box(rib, x,(top+bottom)/2,z, .062,top-bottom-.14,.302)
            p.box(steel, x,bottom+.135,z, .222,.106,.286)
            if i%3 == 0:
                p.box(web, x,(top+bottom)/2,z+s*.047, .27,top-bottom-.18,.034)
                for j in range(6):
                    y = bottom+.26+j*(top-bottom-.49)/5
                    for t in SIDES:
                        xx = x+t*.094
                        p.beam(rib, (xx,y,z+s*.062), (xx,y,z+s*.09), .05, sides=6)
        # Outside service conduit, saddles and alternating warning plates.
        p.beam(steel, (-length/2,top-.22,z+s*.218), (length/2,top-.22,z+s*.218),
               .094, sides=10)
        for i in range(bays):
            x = (i-(bays-1)/2)*pitch
            p.box(rib, x,top-.233,z+s*.135, .068,.099,.207)
            p.box(steel, x,bottom+.105,z+s*.207, pitch-.015,.21,.052)
            for j in (-1,0,1):
                xx = x+j*pitch/3
                p.beam(yellow, (xx-.062,bottom+.029,z+s*.238),
                       (xx+.062,bottom+.181,z+s*.238), .017,.083)
    for i in range(bays):
        x = (i-bays/2)*pitch
        p.box(steel, x+pitch/2,bottom+.216,0, .075,.238,3.65)
        p.box(rib, x+pitch/2,bottom+.106,0, .224,.047,3.65)
        for s in SIDES:
            p.beam(steel, (x+.055,bottom+.37,-1.805*s), (x+pitch-.055,bottom+.37,1.805*s), .102,.066)
    p.finish("oguard_girder" if oguard else "okubo_girder")


def pier():
    # One support beneath each O-Guard end, at X=±7.60 relative to midspan.
    concrete = paint("concrete", "AAA69B", 0,.86)
    stone = paint("plinth", "757978", .04,.78)
    steel = paint("steel", "45545D", .56)
    p = Part()
    p.box(stone, 0,-7.55,0, 1.6,.9,4.2,.2)
    p.box(concrete, 0,-4.76,0, 1.04,4.98,3.18,.23)
    for y in (-6.9,-5.6,-4.3,-3):
        p.box(stone, 0,y,0, 1.058,.042,3.198,.232)
    for s in SIDES:
        p.beam(concrete, (0,-3,s*1.15), (0,-2.12,s*2.03), .96,.496,.09)
        p.box(steel, 0,-1.25,s*1.88, .61,.1,.51,.035)
        p.box(stone, 0,-1.366,s*1.88, .71,.132,.61,.04)
        p.box(steel, 0,-1.47,s*1.88, .775,.076,.66,.025)
    p.box(concrete, 0,-1.91,0, 1.26,.812,4.72,.14)
    p.box(stone, 0,-2.253,0, 1.314,.112,4.76,.145)
    p.finish("oguard_pier")


def portal():
    p = Part()
    zinc = paint("zinc", "A3ADB1", .64)
    steel = paint("steel", "45545D", .56)
    porcelain = paint("insulator", "C4C5B7", .06,.28)
    for s in SIDES:
        z = s*4.2
        p.box(steel, 0,.14,z, .72,.28,.72,.055)
        p.beam(zinc, (0,.26,z), (0,7.99,z), .356, sides=12)
        for y in (.36,6.95,7.76):
            p.beam(steel, (0,y-.076,z), (0,y+.076,z), .435, sides=12)
        p.beam(steel, (0,5.72,z), (0,6.98,s*3), .114,.128)
        # Two faces of the Warren truss.
        for y in (6.95,7.76):
            p.box(zinc, s*.21,y,0, .088,.117,8.85)
        for i in range(12):
            a = (i-6)*.7
            y, h = (6.95,7.76) if i%2 else (7.76,6.95)
            p.beam(steel, (s*.21,y,a), (s*.21,h,a+.7), .06,.08)
            p.box(zinc, 0,y,a, .45,.076,.096)
        # Suspension hardware only. W2-S1 owns the continuous wire.
        p.beam(steel, (0,6,s*.42), (0,6.98,s*.42), .067, sides=8)
        for i in range(6):
            y = 6.23+.091*i
            p.beam(porcelain, (0,y,s*.42), (0,y+.052,s*.42), .208, sides=12)
    p.box(zinc, 0,6.02,0, .16,.1,1.02)
    p.box(steel, 0,5.94,0, .11,.1,.13)
    p.finish("catenary_portal")


def signal():
    p = Part()
    zinc = paint("zinc", "A3ADB1", .64)
    black = paint("hood", "30363C", .22)
    lens = paint("lens_unlit", "4B626B", .19,.16)
    z = 2.72
    p.box(black, 0,.17,z, .61,.34,.61,.05)
    p.beam(zinc, (0,.3,z), (0,4.97,z), .166, sides=12)
    p.box(black, -.15,4.28,z, .22,1.49,.52,.074)
    for y in (3.535,5.025):
        p.beam(black, (-.26,y,z), (-.04,y,z), .52, sides=20)
    for y in (3.69,4.28,4.87):
        p.beam(zinc, (-.31,y,z), (-.255,y,z), .395, sides=20)
        p.beam(lens, (-.324,y,z), (-.3,y,z), .342, sides=20)
        # Open half-round shades facing approaching trains (-X).
        for i in range(12):
            def edge(j):
                a = (j-6)*pi/12
                return (-.427,y+.212*cos(a),z+.212*sin(a))
            p.beam(black, edge(i), edge(i+1), .334,.021)
    for t in SIDES:
        p.box(zinc, .29,2.4,z+t*.18, .042,4.64,.042)
        for y in (.45,2.13,3.98):
            p.beam(black, (0,y,z), (.29,y,z+t*.18), .045)
    for i in range(14):
        p.box(zinc, .29,.4+i*.305,z, .035,.036,.37)
    p.finish("signal_unlit")


def marker():
    p = Part()
    black = paint("hood", "30363C", .22)
    white = paint("ceramic", "E4E4DA")
    z = -2.5
    p.box(black, 0,.086,z, .37,.172,.37,.035)
    p.beam(black, (0,.16,z), (0,1.89,z), .09, sides=8)
    for mat, x, r in [(black,-.06,.62), (white,-.084,.53), (black,-.102,.29)]:
        p.beam(mat, (x-.014,1.81,z), (x+.014,1.81,z), r, sides=4)
    p.finish("stop_marker_schematic")


BRIDGE = {
    "oguard": lambda: span(True),
    "okubo": lambda: span(False),
    "pier": pier,
    "portal": portal,
    "signal": signal,
    "stop-marker": marker,
}
