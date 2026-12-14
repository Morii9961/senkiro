"""Rolled sections, knee braces and services for a six-metre bay."""
from math import sin, cos, pi
import art
from parts import Part, material, panels
from signs import canvas, SIDES


def canopy():
    p = Part()
    white = art.weather("mat_stn_enamel","D4CDBE",.19)
    steel = art.weather("mat_stn_steel","898885",.51)
    roof = art.weather("mat_stn_roof","958D80",.28,.76)
    zinc = material("mat_stn_zinc","B4B6B4",.75,.35)
    cable = material("mat_stn_conduit","393737",.15)
    seal = material("mat_stn_cctv","202633",.39,.15)
    lamp = material("mat_stn_light_emissive","FFF4D7",light=1)
    # H section, plinth, conduit drops, splice collars and bolt shoes.
    p.box(steel,0,.082,0,.575,.164,.59,.049)
    p.box(white,0,.188,0,.515,.05,.533,.022)
    p.box(white,0,1.891,0,.034,3.424,.363)
    for s in SIDES:
        p.box(white,0,1.9,s*.18,.34,3.442,.025)
        p.beam(zinc,(s*.123,.19,.072),(s*.123,3.63,.072),.064,sides=12)
        p.beam(cable,(s*.08,.19,-.01),(s*.08,3.61,-.01),.032,sides=10)
        for y in (.34,1.12,2.07,2.46):
            p.box(steel,s*.102,y,.016,.178,.036,.21,.009)
        for t in SIDES:
            p.lathe(zinc,(s*.208,.208,t*.202),(0,1,0),
                    [(0,.039),(.012,.039),(.012,.029),(.049,.029)],6)
            p.box(white,s*.068,.407,t*.14,.083,.4,.031)
            for y in (.29,.4,.51):
                p.rivet(white,(s*.07,y,t*.192),(0,0,t),.025)
    # Flanged knee with riveted haunch on each exposed web.
    for s in SIDES:
        for t in SIDES:
            x = .068*t
            pts = [(.154,2.37),(.494,2.858),(.916,3.205),(1.435,3.48),(.154,3.48)]
            points = [(x,y,s*z) for z,y in pts]
            face = list(range(5)) if s*t>0 else list(reversed(range(5)))
            p.add(white,points,[face])
            for i in range(7):
                p.rivet(white,(x,2.60+.128*i,s*.246),(t,0,0),.024)
            for i in range(9):
                p.rivet(white,(x,3.412,s*(.345+.11*i)),(t,0,0),.022)
        path = [(0,2.37,s*.154),(0,2.858,s*.494),(0,3.205,s*.916),(0,3.48,s*1.435)]
        p.tube(white,path,.033)
        for a,b in zip(path,path[1:]):
            p.beam(white,a,b,.227,.035)
            for t in SIDES:
                for j in (.16,.49,.82):
                    z = a[2]+(b[2]-a[2])*j
                    y = a[1]+(b[1]-a[1])*j+.087
                    p.rivet(white,(t*.068,y,z),(t,0,0),.025)
        for i in range(6):
            z = s*(i*.58+.176)
            h = 3.817+abs(z)*.135
            p.beam(white,(0,3.593,z),(0,h,z),.074,.067)
            p.beam(white,(0,h,z),(0,3.556,z+s*.571),.072,.045)
            p.box(white,0,3.57,z,.128,.185,.145)
            for t in SIDES:
                for off in (-.047,.047):
                    p.rivet(white,(t*.064,3.595+off,z),(t,0,0),.018)
        # Pressed trough sheet, folded seams, rolled longitudinal purlins.
        def slope(m,x,y,w,h):
            p.beam(m,(x,y,0),(x,y+.5,s*3.75),w,h)
        slope(roof,0,3.998,6,.033)
        for i in range(24):
            x = -2.875+i*.25
            slope(roof,x,3.963,.106,.05)
            slope(steel,x,3.94,.067,.014)
        slope(white,0,3.865,.195,.122)
        p.box(white,0,4.361,s*3.724,6,.236,.06)
        p.box(zinc,0,4.234,s*3.726,6,.032,.08)
        for z in (.48,1.34,2.26,3.19,3.65):
            y = 3.84+z/7.5
            p.box(steel,0,y,s*z,6,.186,.027)
            p.box(white,0,y-.083,s*z,6,.023,.114)
        p.box(white,0,3.466,s*2.3,6,.092,.168)
        for x in (-2.67,-.51,.51,2.67):
            p.box(white,x,3.78,s*2.3,.033,.632,.073)
        # Ladder racks with separate longitudinal conductors and steel piping.
        for i in range(8):
            z = s*(.568+.05*i)
            p.beam(cable if i%3 else steel,(-3,3.726,z),(3,3.726,z),.046,sides=8)
        for z in (.515,.971):
            p.box(zinc,0,3.728,z*s,6,.122,.026)
        for i in range(28):
            p.box(zinc,(i-13.5)*.21,3.69,s*.744,.035,.033,.47)
        for i in range(3):
            z = s*(2.74+i*.078)
            p.beam(zinc,(-3,3.722,z),(3,3.722,z),.06,sides=10)
        for x in (-2.4,-.8,.8,2.4):
            for z in (.515,.971,2.668,2.984):
                p.beam(steel,(x,3.664,s*z),(x,3.934+z/7.5,s*z),.018,sides=8)
            p.box(steel,x,3.67,s*2.83,.044,.035,.426)
        # Twin T8 tubes with crimped caps, clips and hanging shoes.
        for x in (-1.54,1.54):
            z = s*1.57
            p.box(white,x,3.276,z,2.51,.087,.235,.018)
            p.box(zinc,x,3.234,z,2.54,.021,.284,.009)
            for t in SIDES:
                xx = x+t*.92
                p.beam(steel,(xx,3.3,z),(xx,4.135,z),.022,sides=8)
                p.box(steel,xx,3.336,z,.066,.045,.156)
                zz = z+t*.066
                p.beam(lamp,(x-1.19,3.182,zz),(x+1.19,3.182,zz),.056,sides=16)
                for side in SIDES:
                    p.lathe(white,(x+side*1.185,3.182,zz),(side,0,0),
                            [(0,.031),(.034,.031),(.037,.041),(.069,.041)],12)
                    p.box(white,x+side*1.238,3.209,zz,.051,.103,.085,.01)
    for y in (3.461,3.625):
        p.box(white,0,y,0,.282,.031,7.28)
    p.box(white,0,3.542,0,.062,.153,7.26)
    # Bell speaker, perforation rings and a smoked downward dome.
    for x,sign in [(-1.6,1),(1.6,-1)]:
        z = sign*.78
        p.beam(steel,(x,3.38,z),(x,3.706,z),.032,sides=10)
        down = (0,-1,0)
        if x<0:
            p.lathe(white,(x,3.44,z),down,[(0,.074),(.083,.08),(.154,.178),(.168,.18)],32)
            p.lathe(cable,(x,3.27,z),down,[(0,.156),(.009,.155)],32)
            for r in (.056,.091,.125):
                p.lathe(steel,(x,3.26,z),down,[(0,r),(.008,r),(.01,r-.009),(0,r-.01)],32)
            p.beam(white,(x,3.27,z),(x,3.212,z),.069,sides=16)
        else:
            p.lathe(white,(x,3.415,z),down,[(0,.072),(.036,.118),(.108,.12),(.129,.102)],24)
            p.lathe(seal,(x,3.286,z),down,[(.093*sin(i*pi/14),.096*cos(i*pi/14))
                                            for i in range(7)],24)
    p.finish("canopy_bay")


def column(okubo):
    p = Part()
    zinc = material("mat_stn_alloy","A2A5A4",.69)
    red = material("mat_stn_stop_red","D12013",.16,.29)
    yellow = material("mat_stn_stop_yellow","FFC123",.18)
    seal = material("mat_stn_frame","292C30")
    for s in SIDES:
        p.box(zinc,0,1.507,s*.205,.216,1.272,.024,.009)
    panels(canvas("vertical",art.vertical(okubo)),"vertical",.19,1.206,1.507,.219)
    for s in SIDES:
        p.box(zinc,0,2.245,s*.217,.321,.207,.063,.01)
        x = .306
        p.box(zinc,x,1.27,s*.108,.245,.413,.175,.02)
        p.box(yellow,x,1.27,s*.209,.231,.405,.101,.019)
        p.lathe(seal,(x,1.224,s*.259),(0,0,s),[(0,.084),(.023,.084),(.027,.071)],24)
        p.lathe(red,(x,1.224,s*.28),(0,0,s),[(0,.043),(.037,.065),(.054,.063),(.062,.052)],24)
        p.lathe(red,(x,1.47,s*.193),(0,1,0),[(0,.049),(.06,.047),(.085,.036)],16)
        for t in SIDES:
            for y in (1.087,1.452):
                p.rivet(zinc,(x+t*.093,y,s*.26),(0,0,s),.007)
    p.box(zinc,x,1.27,0,.175,.224,.102,.019)
    p.beam(zinc,(x,1.33,0),(x,2.245,0),.032,sides=10)
    p.box(zinc,.19,2.245,0,.3,.061,.041)
    panels(canvas("stop",art.notice(True)),"emergency",.207,.123,1.386,.261,x)
    panels(canvas("car",art.notice(False)),"boarding",.304,.183,2.245,.251)
    p.finish("column_fittings")


SHELTER = {"canopy": canopy, "column":lambda: column(False), "column-jy16":lambda: column(True)}
