"""Double-sided light boxes with removable faces, mounting shoes and conduits."""
from math import sin, cos, tau
import art
from parts import Part, material, panels

SIDES = (-1,1)


def canvas(name, im, power=.16):
    return art.textured("mat_stn_"+name+"_canvas", im, power, metal=0, rough=.31)


def sign(kind, okubo=False):
    p = Part()
    black = material("mat_stn_frame","202225",.49,.32)
    lip = material("mat_stn_reveal","45494A",.63,.33)
    metal = material("mat_stn_alloy","ADB0AE",.78,.29)
    w,h,d,drop = {"station":(2.44,.65,.062,.32), "guide":(2.23,.55,.074,.35),
                   "track":(2.21,.836,.129,.206)}[kind]
    y = -drop-h/2
    p.box(black,0,y,0,w,h,d*2,.016)
    for s in SIDES:
        x = s*w*.37
        p.box(lip,x,-.023,0,.17,.046,.16,.009)
        p.beam(metal,(x,-.04,0),(x,-drop,0),.037,sides=16)
        for dy in (-.057,-drop+.023):
            p.lathe(lip,(x,dy,0),(0,1,0),[(-.018,.034),(.002,.034),(.003,.048),(.013,.048)],16)
        p.box(lip,x,-drop+.008,0,.15,.024,1.55*d,.009)
        for t in SIDES:
            p.beam(metal,(x+t*.061,-.057,0),(x+t*.061,-.044,0),.024,sides=6)
            p.box(black,0,y+t*(h/2-.016),s*(d+.009),w-.008,.032,.024,.006)
            p.box(lip,0,y+t*(h/2-.035),s*(d+.007),w-.054,.006,.012)
            p.box(black,t*(w/2-.017),y,s*(d+.008),.034,h-.058,.022,.004)
            for k in (-.37,0,.37):
                p.rivet(metal,(t*(w/2-.016),y+k*h,s*(d+.018)),(0,0,s),.005)
        for i in range(10):
            p.box(lip,x+i*.018-.085,y-h/2-.002,0,.009,.005,.074)
    p.tube(black,[(w*.37+.02,-.06,0),(w*.37+.07,-.112,0),
                  (w*.37+.071,-drop+.045,0),(w*.37+.124,-drop,0)],.017)
    if kind=="station":
        mats = tuple(canvas(n,art.nameplate(okubo,back),.63)
                     for n,back in [("station",False),("station_reverse",True)])
        panels(mats,"station",w-.069,h-.069,y,d+.004)
    elif kind=="guide":
        panels(canvas("guide",art.directions()),"guide",w-.069,h-.069,y,d+.004)
    else:
        # Raised printed fascia and a recessed matrix behind a smoked shield.
        for s in SIDES:
            p.box(black,0,y+.073,s*(d+.022),w,.022,.048)
            p.box(lip,0,y-.383,s*(d+.021),w,.019,.042)
            for t in SIDES:
                p.box(black,t*(w/2-.021),y-.156,s*(d+.021),.042,.45,.05)
        panels(canvas("track",art.header(okubo)),"track",w-.086,.302,y+.231,d+.029)
        panels(canvas("led",art.display(okubo),1),"led",w-.089,.434,y-.156,d+.004)
        acrylic = material("mat_stn_acrylic","56616B",.11,.18,alpha=.085)
        for s in SIDES:
            p.box(acrylic,0,y-.155,s*(d+.025),w-.09,.437,.003)
        clock(p,w,y,black,lip,metal)
    p.finish(kind+"_housing")


def clock(p,w,y,black,lip,metal):
    x = -w/2-.354
    for dy in (-.152,.152):
        p.beam(metal,(x,y+dy,0),(-w/2,y+dy,0),.05,sides=12)
    p.box(lip,x,y,0,.557,.557,.176,.029)
    p.box(black,x,y,0,.542,.542,.192,.015)
    panels(canvas("clock",art.clock()),"clock",.504,.504,y,.097,x)
    # Fixed display sample, same apparent reading on both faces.
    for s in SIDES:
        for t in SIDES:
            p.box(metal,x,y+t*.26,s*.103,.535,.017,.023)
            p.box(metal,x+t*.26,y,s*.103,.017,.51,.023)
        for minute,length,thick,z in [(50.83,.143,.022,.104),(10,.21,.013,.113)]:
            a = minute*tau/60
            p.beam(black,(x,y,s*z),(x+s*sin(a)*length,y+cos(a)*length,s*z),.006,thick)
        p.beam(lip,(x,y,s*.097),(x,y,s*.124),.045,sides=16)


SIGNS = {
    "station-sign":lambda: sign("station"), "station-sign-jy16":lambda: sign("station",True),
    "track-sign":lambda: sign("track"), "track-sign-jy16":lambda: sign("track",True),
    "wayfinding":lambda: sign("guide"),
}
