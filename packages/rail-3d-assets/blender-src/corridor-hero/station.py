"""Original station fittings. Dimensions are schematic, in metres."""
from parts import Part, material, panels

SIDES = (-1, 1)


def paint(name, *args, **kwargs):
    return material("mat_stn_" + name, *args, **kwargs)


def canopy():
    enamel = paint("enamel", "C8CCC5", .24)
    steel = paint("steel", "697781", .55)
    roof = paint("roof", "91A0A9", .38)
    lamp = paint("light_emissive", "E8DFC8", light=.35)
    p = Part()
    # Flanged column, anchor bolts and rainwater downpipe.
    p.box(steel, 0,.055,0, .58,.11,.62,.055)
    p.box(enamel, 0,1.8,0, .048,3.4,.32)
    for s in SIDES:
        p.box(enamel, 0,1.8,s*.16, .32,3.4,.032)
        for t in SIDES:
            x, z = s*.222, t*.24
            p.beam(steel, (x,.11,z), (x,.16,z), .072, sides=6)
    p.beam(steel, (.14,.1,0), (.14,3.83,0), .105, sides=12)
    for y in (.3, 1.7, 3.18):
        p.box(enamel, .115,y,0, .175,.052,.135,.02)
    p.box(steel, 0,3.48,0, .38,.12,7.1)
    p.box(enamel, 0,3.56,0, .23,.06,7.1)
    for s in SIDES:
        # Butterfly roof. Raised seams run across the slope.
        def slope(mat, y, w, h, x=0):
            p.beam(mat, (x,y,0), (x,y+.50,s*3.75), w,h)

        slope(roof, 3.98, 6,.09)
        for i in range(12):
            slope(enamel, 4.04,.035,.044, i*.5-2.75)
        slope(enamel, 3.87,.22,.13)
        p.box(enamel, 0,4.39,s*3.735, 6,.235,.064)
        p.box(steel, 0,4.265,s*3.73, 6,.035,.078)
        p.beam(enamel, (0,2.75,s*.15), (0,3.43,s*1.32), .135,.14)
        for i in range(5):
            a, b = i*.7, (i+1)*.7
            low, high = (a,b) if i%2 else (b,a)
            p.beam(steel, (0,3.56,s*low), (0,3.89+high/7.5,s*high), .09)
            p.box(enamel, 0,3.59,s*b, .205,.16,.16)
        for z in (.5,1.4,2.3,3.2):
            p.box(steel, 0,3.835+z/7.5,s*z, 6,.165,.105)
        # Longitudinal lower channel carries the signs at Y=3.42.
        p.box(steel, 0,3.48,s*2.3, 6,.12,.16)
        for x in (-2.72,-.52,.52,2.72):
            p.beam(steel, (x,3.51,s*2.3), (x,4.12,s*2.3), .045)
            p.beam(steel, (x,3.28,s*1.4), (x,4.02,s*1.4), .036, sides=8)
        for x in (-1.62,1.62):
            p.box(enamel, x,3.27,s*1.4, 2.64,.115,.28,.025)
            p.box(steel, x,3.2,s*1.4, 2.58,.04,.245)
            for dz in (-.055,.055):
                p.beam(lamp, (x-1.25,3.175,s*1.4+dz), (x+1.25,3.175,s*1.4+dz),
                       .073, sides=10)
    p.finish("canopy_bay")


def sign(name, w, h, drop):
    frame = paint("frame", "394855", .48)
    rim = paint("alloy", "B9C2CA", .68)
    screen = paint(name+"_canvas", "E5E7DC")
    p = Part()
    y = -drop-h/2
    p.box(frame, 0,y,0, w,h,.16,.026)
    for s in SIDES:
        x = s*w*.37
        p.box(rim, x,-.024,0, .13,.048,.15,.012)
        p.beam(rim, (x,0,0), (x,-drop,0), .047, sides=10)
        p.box(frame, x,-drop,0, .105,.09,.104)
        p.box(rim, 0,y+s*(h/2-.018),0, w-.02,.028,.18)
        p.box(rim, s*(w/2-.019),y,0, .028,h-.065,.18)
    p.finish(name+"_housing")
    panels(screen, name, w-.08,h-.08,y,.083)


def bench():
    p = Part()
    shell = paint("seat", "337C83", .09)
    steel = paint("frame", "394855", .5)
    alloy = paint("alloy", "B9C2CA", .66)
    for x in (-.83,.83):
        p.box(steel, x,.03,0, .21,.06,.55,.04)
        p.box(steel, x,.18,0, .125,.26,.16,.025)
        p.box(alloy, x,.307,0, .12,.072,.48,.02)
    for z in (-.145,.145):
        p.box(steel, 0,.348,z, 2.14,.075,.064)
    for x in (-.825,-.275,.275,.825):
        # Four pressed shells, turned-up nose and reclined back.
        p.beam(shell, (x,.444,.258), (x,.416,-.165), .515,.08,.028)
        p.beam(shell, (x,.414,-.15), (x,.5,-.226), .51,.079,.027)
        p.beam(shell, (x,.49,-.22), (x,.87,-.307), .505,.072,.03)
        p.beam(steel, (x,.35,-.15), (x,.728,-.325), .085,.053)
        p.beam(alloy, (x-.225,.87,-.309), (x+.225,.87,-.309), .074, sides=10)
    for x in (-1.1,-.55,0,.55,1.1):
        p.beam(alloy, (x,.33,.14), (x,.635,.14), .04, sides=10)
        p.beam(alloy, (x,.33,-.15), (x,.635,-.19), .04, sides=10)
        p.box(steel, x,.64,-.025, .059,.046,.395,.02)
    p.finish("bench_four")


def information():
    p = Part()
    frame = paint("frame", "394855", .48)
    alloy = paint("alloy", "B9C2CA", .68)
    p.box(frame, 0,.055,0, .9,.11,.43,.05)
    p.box(alloy, 0,1.1,0, .73,2,.197,.038)
    p.box(frame, 0,1.35,0, .65,1.27,.22)
    for y in (.22,.28,.34,.4):
        p.box(frame, 0,y,0, .44,.018,.203)
    p.box(frame, 0,2.06,0, .75,.13,.215,.035)
    p.finish("information_column")
    panels(paint("info_canvas", "D4DAD4"), "info", .58,1.18,1.35,.113)


def guard():
    p = Part()
    steel = paint("frame", "394855", .48)
    rail = paint("alloy", "B9C2CA", .68)
    for s in SIDES:
        z = s*1.1
        for x in (-1.8,-.6,.6,1.8):
            p.box(steel, x,.033,z, .16,.066,.16,.025)
            p.box(rail, x,.56,z, .066,1.08,.066,.01)
        for y in (.16,.89,1.09):
            p.beam(rail, (-1.84,y,z), (1.84,y,z), .07, sides=10)
        for i in range(1,30):
            if i%10:
                p.box(steel, -1.8+i*.12,.52,z, .024,.74,.024)
    for y in (.16,.89,1.09):
        p.beam(rail, (1.8,y,-1.1), (1.8,y,1.1), .07, sides=10)
    for i in range(-9,10):
        p.box(steel, 1.8,.52,i*.11, .024,.74,.024)
    p.finish("stair_guard_open_minus_x")


def door():
    frame = paint("frame", "394855", .48)
    alloy = paint("alloy", "B9C2CA", .68)
    accent = paint("safety", "E9AF37")
    glass = paint("glass", "73ACB8", .06,.17, alpha=.29)
    p = Part()
    for s, side in [(-1,"left"), (1,"right")]:
        # Open-sided pockets, clear gap |z| < 0.056 m for sliding leaves.
        x = s*1.56
        for t in SIDES:
            p.box(alloy, x,.625,t*.097, 1.12,1.15,.082,.016)
            p.box(frame, x,.15,t*.14, 1.04,.116,.015)
            p.box(accent, x,1.07,t*.14, 1.09,.048,.015)
            p.box(frame, x+s*.38,.65,t*.14, .024,.72,.015)
        p.box(frame, s*2.086,.643,0, .07,1.16,.26)
        p.box(frame, x,1.254,0, 1.14,.108,.29,.025)
        p.box(alloy, x,1.315,0, 1.13,.026,.265,.02)
        p.box(frame, x,.034,0, 1.14,.068,.3,.03)
        leaf = Part()
        for t in SIDES:
            leaf.box(frame, t*.461,.625,0, .07,1.05,.072,.008)
        leaf.box(alloy, 0,.23,0, .864,.26,.064)
        leaf.box(accent, 0,1.107,0, .868,.086,.06)
        leaf.box(glass, 0,.71,0, .864,.72,.018)
        leaf.finish("door_"+side, (s*.5,0,0))["slideX"] = s
    p.finish("door_pockets")


STATION = {
    "canopy": canopy,
    "station-sign": lambda: sign("station", 2.56,.7,.31),
    "track-sign": lambda: sign("track", .82,.82,.23),
    "wayfinding": lambda: sign("guide", 2.08,.51,.39),
    "bench": bench,
    "information": information,
    "stair-guard": guard,
    "platform-door": door,
}
