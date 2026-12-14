"""Furniture and reserve-only sliding door unit."""
from math import sin, cos, pi
from parts import Part, material, panels
from signs import canvas, SIDES
import art


def paint(name,*args,**kwargs):
    return material("mat_stn_"+name,*args,**kwargs)


def shoe(p,metal,x,z,r):
    p.lathe(metal,(x,0,z),(0,1,0),[(0,r),(.02,r),(.029,r*.77),(.066,r*.47)],16)
    for t in SIDES:
        p.beam(metal,(x+t*r*.7,.02,z),(x+t*r*.7,.047,z),.022,sides=6)


def bench():
    p = Part()
    shell = art.weather("mat_stn_seat","347B86",.14,.39)
    dark = paint("frame","38434C",.48)
    alloy = paint("alloy","C1C6C5",.79,.24)
    for x in (-.83,.83):
        for s in SIDES:
            shoe(p,alloy,x,s*.189,.089)
            p.beam(dark,(x,.038,s*.19),(x,.336,s*.113),.089,.069,.019)
        p.box(alloy,x,.32,0,.116,.056,.45,.022)
    for z in (-.145,.145):
        p.box(dark,0,.353,z,2.23,.054,.069,.017)
    for x in (-.825,-.275,.275,.825):
        # Moulded seat pan with lateral camber and a rolled front lip.
        profile = [(.242,.381),(.261,.402),(.259,.425),(.233,.443),
                   (.145,.44),(.046,.425),(-.081,.417),(-.146,.43),
                   (-.184,.459),(-.202,.51),(-.233,.522),(-.234,.461),
                   (-.208,.415),(-.15,.387),(-.052,.379),(.152,.402)]
        vertices,faces = [],[]
        for j in range(13):
            u = (j-6)/6
            for z,y in profile:
                vertices.append((x+u*.245,y+.042*u**4,z-.019*u**6))
        n = len(profile)
        for j in range(12):
            for i in range(n):
                a,b = j*n+i,j*n+(i+1)%n
                faces.append((a,a+n,b+n,b))
        faces += [tuple(range(n)),tuple(reversed(range(n*12,n*13)))]
        p.smooth.update(range(len(p.faces),len(p.faces)+12*n))
        p.add(shell,vertices,faces)
        # Ventilated split back, recessed centre, rolled top and base.
        for j in range(11):
            u = (j-5)/5
            z = -.219+.047*u*u
            p.beam(shell,(x+.042*j-.21,.502,z),(x+.042*j-.21,.868,z-.084),.036,.036,.009)
        for y,z in [(.507,-.22),(.87,-.303)]:
            for j in range(-5,5):
                p.beam(shell,(x+j*.046,y,z+.047*(j/5)**2),
                       (x+(j+1)*.046,y,z+.047*((j+1)/5)**2),.06,.061,.013)
        for s in SIDES:
            xx=x+s*.17
            p.beam(alloy,(xx,.35,-.14),(xx,.55,-.255),.04,.045,.011)
            p.beam(alloy,(xx,.55,-.255),(xx,.862,-.307),.04,.045,.011)
            p.rivet(alloy,(xx,.851,-.33),(0,0,-1))
    for x in (-1.1,-.55,0,.55,1.1):
        for s in SIDES:
            p.beam(alloy,(x,.334,s*.15),(x,.565,s*.176),.038,sides=12)
            arc=[(x,.565+.069*sin(i*pi/16),s*(.107+.069*cos(i*pi/16))) for i in range(9)]
            p.tube(alloy,arc,.038,12)
        p.beam(alloy,(x,.634,-.111),(x,.634,.111),.038,sides=12)
        p.box(dark,x,.646,0,.053,.038,.224,.018)
    p.finish("bench_four")


def information():
    p = Part()
    dark = paint("frame","303941",.42)
    alloy = art.weather("mat_stn_alloy","C1C5C6",.74,.26)
    glass = paint("glazing","B4CCDA",.18,.13,alpha=.11)
    for s in SIDES:
        x = s*.416
        p.box(dark,x,.036,0,.164,.072,.484,.031)
        p.box(alloy,x,1.041,0,.083,2.016,.142,.02)
        for t in SIDES:
            p.lathe(alloy,(x,.068,t*.172),(0,1,0),[(0,.036),(.011,.036),(.012,.024),(.034,.024)],6)
            for y in (.752,1.822):
                p.box(dark,x,y,t*.079,.05,.101,.019,.004)
                p.rivet(alloy,(x,y,t*.089),(0,0,t),.01)
        p.box(glass,0,1.34,s*.068,.743,1.155,.005)
        for y in (.744,1.937):
            p.box(alloy,0,y,s*.071,.77,.036,.035,.006)
    p.box(dark,0,1.34,0,.79,1.318,.104,.024)
    p.box(alloy,0,2.024,0,.947,.067,.269,.018)
    p.box(dark,0,.224,0,.81,.065,.064,.013)
    p.finish("information_column")
    panels(canvas("info",art.diagram(),.1),"info",.742,1.15,1.34,.055)


def guard():
    p = Part()
    dark = paint("frame","4B565E",.52)
    metal = art.weather("mat_stn_alloy","C6CDCD",.78,.26)
    glass = paint("glazing","84A6B0",.09,.19,alpha=.31)
    for s in SIDES:
        z=s*1.1
        for x in (-1.8,-.6,.6,1.8):
            shoe(p,metal,x,z,.091)
            p.beam(metal,(x,.038,z),(x,1.096,z),.065,sides=16)
            for y in (.192,.844,1.066):
                p.beam(dark,(x,y-.036,z),(x,y+.036,z),.08,sides=12)
        for x in (-1.2,0,1.2):
            p.box(metal,x,.092,z,1.16,.162,.044,.01)
            p.box(glass,x,.541,z,1.137,.72,.017)
            for t in SIDES:
                for y in (.237,.819):
                    p.box(metal,x+t*.543,y,z,.098,.058,.046,.012)
                    p.rivet(dark,(x+t*.527,y,z+s*.023),(0,0,s),.012)
        p.beam(metal,(-1.8,1.096,z),(1.8,1.096,z),.072,sides=16)
        p.beam(dark,(-1.8,.923,z),(1.8,.923,z),.044,sides=12)
        p.tube(metal,[(-1.8-.089*sin(i*pi/14),1.007+.089*cos(i*pi/14),z)
                      for i in range(15)],.072,12)
    for y,d in [(1.096,.072),(.923,.044)]:
        p.beam(metal,(1.8,y,-1.1),(1.8,y,1.1),d,sides=16)
    p.box(metal,1.8,.092,0,.044,.162,2.19)
    for i in range(-9,10):
        p.beam(dark,(1.8,.154,i*.112),(1.8,.926,i*.112),.025,sides=8)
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
    "bench": bench,
    "information": information,
    "stair-guard": guard,
    "platform-door": door,
}
