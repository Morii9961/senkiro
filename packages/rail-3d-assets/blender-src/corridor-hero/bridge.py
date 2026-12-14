"""Schematic railway structures. X along line, Y=0 at rail head, Z right."""
from art import weather
from parts import Part, material
from math import cos, sin, pi

SIDES = (-1, 1)


def paint(name, *args, **kwargs):
    return material("mat_bridge_" + name, *args, **kwargs)


def span(oguard):
    # Through plate girders keep depth above the soffit without filling the track bed.
    length, bottom, top, bays = (16, -1.2, .72, 12) if oguard else (12, -1, .26, 10)
    web = weather("mat_bridge_web" if oguard else "mat_bridge_okubo_web", "477C71" if oguard else "627886", .34,.61)
    rib = weather("mat_bridge_flange" if oguard else "mat_bridge_okubo_flange", "76A28F" if oguard else "899FAB", .46,.45)
    rust = paint("oxide","895033",.21,.91)
    nut = paint("galvanised","989988",.73,.31)
    steel = paint("steel", "45545D", .56)
    yellow = paint("ochre", "DCA945", .18)
    p = Part()
    heads = Part()
    cap = paint("rivet","6B9281" if oguard else "83959B",.54,.39)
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
            # Flange angle, button-head seams and knee brackets.
            p.box(rib,x,(top+bottom)/2,z+s*.049,.19,top-bottom-.17,.026)
            p.beam(rib,(x,bottom+.14,z-s*.24),(x,bottom+.77,z-s*.08),.079,.065)
            for j in range(9):
                y = bottom+.21+j*(top-bottom-.39)/8
                heads.stud(cap,(x,y,z+s*.15),(0,0,s),.021)
                if i%3:
                    for t in SIDES:
                        heads.stud(cap,(x+.066*t,y,z+s*.062),(0,0,s),.017)
            if i%3 == 0:
                p.box(web, x,(top+bottom)/2,z+s*.073, .272,top-bottom-.18,.031)
                for j in range(6):
                    y = bottom+.26+j*(top-bottom-.49)/5
                    for t in SIDES:
                        xx = x+t*.094
                        p.lathe(rust if j%4==0 else steel,(xx,y,z+s*.087),(0,0,s),
                                [(0,.034),(.009,.034),(.011,.029)],10)
                        p.lathe(nut,(xx,y,z+s*.097),(0,0,s),
                                [(0,.026),(.021,.026),(.024,.02)],6)
                        if (i+j)%4==0:
                            p.beam(rust,(xx,y-.026,z+s*.089),(xx-.006,y-.102,z+s*.089),
                                   .009,.004)
        # Water pans terminate at a downpipe, clear of the roadway envelope.
        p.box(steel,0,top-.084,z+s*.178,length,.042,.154)
        p.tube(steel,[(length/2-.55,top-.087,z+s*.237),
                      (length/2-.55,bottom+.36,z+s*.237),
                      (length/2-.35,bottom+.194,z+s*.237)],.101,12)
        for j in range(bays*7):
            x = (j+.5)*pitch/7-length/2
            heads.stud(cap,(x,top-.042,z+s*.179),(0,0,s),.018)
            heads.stud(cap,(x,bottom+.039,z+s*.234),(0,0,s),.016)
        for k in range(1,bays,2):
            x = k*pitch-length/2
            p.box(web,x,top-.367,z+s*.095,.438,.129,.032)
            for offset in (-.167,-.09,.09,.167):
                heads.stud(cap,(x+offset,top-.367,z+s*.111),(0,0,s),.019)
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
    heads.finish("girder_rivets")
    p.finish("oguard_girder" if oguard else "okubo_girder")


def pier():
    # One support beneath each O-Guard end, at X=±7.60 relative to midspan.
    concrete = weather("mat_bridge_concrete", "AAA69B", 0,.86)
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
    bolts = paint("bearing","8D887C",.66,.31)
    for s in SIDES:
        for t in SIDES:
            for u in SIDES:
                p.lathe(bolts,(t*.331,-1.437,s*1.88+u*.274),(0,1,0),
                        [(0,.043),(.018,.043),(.02,.032),(.063,.032),(.065,.02),(.09,.02)],6)
        for j in range(12):
            p.rivet(bolts,(s*.632,-1.68,(j-5.5)*.346),(s,0,0),.028)
        p.box(steel,0,-1.37,s*2.2,.592,.085,.027)
        p.box(steel,0,-2.009,s*2.37,.95,.258,.025,.008)
        for t in SIDES:
            for j in range(4):
                p.rivet(bolts,(j*.23-.345,-2.01+t*.08,s*2.382),(0,0,s),.027)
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
            p.lathe(porcelain,(0,y,s*.42),(0,1,0),
                    [(0,.101),(.015,.113),(.028,.108),(.053,.061),(.078,.041)],16)
        p.beam(steel,(0,6.039,s*.43),(0,7.73,s*3.91),.023,sides=8)
        p.beam(zinc,(0,6.48,s*1.34),(0,6.65,s*1.69),.065,sides=8)
        for y in (6.09,6.87):
            p.box(zinc,0,y,s*.42,.151,.102,.174,.025)
        for t in SIDES:
            for u in SIDES:
                p.lathe(zinc,(t*.231,.277,z+.231*u),(0,1,0),[(0,.052),(.028,.052),(.093,.033)],6)
        for i in range(13):
            a = (i-6)*.7
            y = 6.95 if i%2 else 7.76
            p.box(zinc,s*.266,y,a,.025,.196,.183,.008)
            for t in SIDES:
                p.rivet(steel,(s*.278,y,a+t*.05),(s,0,0),.021)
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
    conduit = paint("rubber","37393B",.13,.7)
    p.box(zinc,0,1.39,z+.192,.306,.494,.211,.027)
    p.box(black,-.159,1.39,z+.192,.022,.447,.196,.01)
    for s in SIDES:
        p.tube(conduit,[(0,1.598,z+.198+.045*s),(0,1.741,z+.198+.045*s),
                        (0,1.918,z+.111+.021*s),(0,3.445,z+.111+.021*s),
                        (-.122,3.712,z+.111+.021*s)],.033)
        for y in (1.203,1.577):
            p.rivet(zinc,(-.17,y,z+.19+s*.068),(-1,0,0),.015)
    for y in (3.69,4.28,4.87):
        p.lathe(black,(-.287,y,z),(-1,0,0),
                [(0,.206),(.055,.202),(.059,.169),(.026,.166)],32)
        p.lathe(lens,(-.317,y,z),(-1,0,0),
                [(0,.164),(.018,.152),(.026,.11),(.029,.047)],32)
        for i in range(8):
            a = (i+.5)*pi/4
            p.rivet(zinc,(-.346,y+.184*cos(a),z+.184*sin(a)),(-1,0,0),.01)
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
    zinc = paint("zinc","A3ADB1",.64)
    for s in SIDES:
        p.beam(zinc,(0,1.81+s*.114,z),(0,1.81+s*.159,z),.123,sides=12)
        p.rivet(zinc,(-.102,1.81+s*.194,z),(-1,0,0),.012)
        for t in SIDES:
            p.beam(zinc,(s*.133,.166,z+t*.133),(s*.133,.214,z+t*.133),.049,sides=6)
    p.finish("stop_marker_schematic")


BRIDGE = {
    "oguard": lambda: span(True),
    "okubo": lambda: span(False),
    "pier": pier,
    "portal": portal,
    "signal": signal,
    "stop-marker": marker,
}
