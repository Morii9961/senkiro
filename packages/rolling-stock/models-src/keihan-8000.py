"""Keihan 8000 Mc. Run with Blender --background --factory-startup --python-exit-code 1 --python <this file>."""
from math import cos, sin, pi
from pathlib import Path
import json
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
from train_mesh import (
    amber, black, box, dark, edge, face, finish, glass, gold, grey, iron, join,
    lamp, loop, rect, red, rod, roof, rubber, running_gear, shine, slab,
    steel, white, write_model,
)

SPEC = json.loads(Path(__file__).with_suffix(".json").read_text(encoding="utf8"))
length, width, height = [v / 1000 for v in SPEC["official"]["maxMm"]]
kw = SPEC["bogie"]
gauge = kw["gaugeMm"] / 1000
radius = kw["wheelDiameterMm"] / 2000
axle = kw["wheelbaseMm"] / 2000
door = SPEC["door"]["widthMm"] / 1000
side = width / 2 - .034
nose = length / 2 - .16
back = -length / 2 + .27

def front(mat, u, z, w, h, depth, r=0):
    slab(mat, [(nose+depth-.016, u+a, z+b) for a, b in rect(w, h, r)], (.016, 0, 0))


# Stacked cross-sections. Wider corner radii and a small setback towards the crown.
def shell():
    sections = [
        (.95, .04, .04, .16, dark), (1.01, 0, 0, .19, gold),
        (1.86, 0, 0, .19, gold), (1.904, 0, 0, .19, edge),
        (3.38, 0, 0, .19, red), (3.48, .014, .015, .20, red),
        (3.57, .055, .045, .22, red), (3.64, .12, .11, .23, red),
        (3.69, .23, .19, .24, red), (3.72, .36, .26, .24, roof),
        (3.75, .56, .32, .22, roof), (3.77, .89, .36, .16, roof)]
    prev = None
    for z, inset, dx, r, mat in sections:
        ring = loop([((nose+back)/2+x, y, z) for x, y in
                     rect(nose-back-2*dx, (side-inset)*2, r, 7)])
        if prev:
            join(mat, prev, ring, True)
        else:
            face(mat, ring[::-1])
        prev = ring
    face(roof, prev)


def cab():
    # Bowed apron below the three windscreens, constructed analytically.
    for i in range(24):
        u = (i-12)*.099
        v = u+.099
        floor = lambda y: 1.39 + .52*(y/1.19)**2
        face(black, loop([(nose+.006, y, z) for y,z in
                          [(u,floor(u)), (v,floor(v)), (v,2), (u,2)]]))
    front(black, 0, 2.712, 2.39, 1.60, .012, .125)
    # Quarter glass wraps around each front pillar.
    for s in (-1, 1):
        for i in range(9):
            def point(j, z):
                a = j*pi/18
                return (nose-.19+.20*cos(a), s*(side-.19+.20*sin(a)), z)
            for z0,z1,m in [(1.92,2,black),(2,3.075,glass),(3.075,3.16,black),
                            (3.16,3.37,glass),(3.37,3.425,black)]:
                pts = [point(i,z0),point(i+1,z0),point(i+1,z1),point(i,z1)]
                face(m, loop(pts if s==1 else pts[::-1]), True)
        u = .80*s
        front(rubber,u,2.535,.793,1.164,.022,.035)
        front(glass,u,2.535,.733,1.102,.029,.026)
        front(shine,u,3.011,.728,.093,.034,.018)
        front(black,u,3.061,.73,.038,.038)
        front(steel,u,1.96,.74,.017,.04)
        # Thin articulated wiper arms with pivots and a separate blade.
        for j in (0,.039):
            rod(iron,(nose+.052,u+s*(.075+j),1.91),
                (nose+.072,u-s*(.195-j),2.323),.012)
        rod(black,(nose+.079,u-s*.175,2.11),(nose+.079,u-s*.196,2.87),.018)
        rod(steel,(nose+.04,u+s*.08,1.91),(nose+.075,u+s*.08,1.91),.034)
        # Parked sun shades behind the glazing.
        front(iron,u,2.968,.725,.012,.04)
        front(steel,u-s*.314,2.549,.012,1.025,.041)
        front(iron,u-s*.283,2.538,.014,1.033,.041)
        # Paired high lamp wells, recessed amber marker lenses and silver surrounds.
        front(glass,s*.908,3.31,.534,.257,.022,.057)
        front(steel,s*.908,3.323,.258,.164,.036,.036)
        front(lamp,s*.908,3.321,.195,.102,.044,.02)
        front(rubber,s*.906,1.376,.416,.205,.02,.027)
        front(steel,s*.906,1.376,.391,.183,.048,.02)
        front(iron,s*.906,1.376,.327,.125,.055,.015)
        front(amber,s*.906,1.38,.293,.086,.06,.013)
        for j in (-1,1):
            front(white,s*.906+j*.12,1.38,.011,.076,.064)
        # Door gap and grab rails.
        front(black,s*.384,2.161,.019,1.966,.021)
        front(iron,s*.354,2.464,.022,1.235,.045)
        front(steel,s*.344,2.469,.009,1.208,.049)
    # Deliberately leave the central emblem plate blank.
    front(rubber,0,1.69,.561,.333,.041,.034)
    front(black,0,1.69,.53,.3,.047,.032)
    front(black,0,1.185,.784,.018,.025)
    front(black,0,2.23,.746,1.616,.032,.046)
    front(rubber,0,2.471,.631,1.151,.044,.042)
    front(glass,0,2.473,.576,1.105,.051,.032)
    front(shine,0,2.958,.565,.11,.057,.016)
    front(iron,0,3.12,2.38,.046,.05)
    front(black,0,3.31,1.185,.283,.045,.028)
    front(red,-.273,3.309,.386,.157,.05,.015)
    # Abstract destination pixels, no operator mark or copied signage.
    for x in (-.36,-.22,.14,.255,.37,.485):
        for z,w in [(3.342,.079),(3.307,.062),(3.272,.074)]:
            front(white,x,z,w,.014,.056)
    # Car number, geometric strokes.
    strokes = ('abcdefg','abcdef','abcdef','bc')
    for i,digit in enumerate(strokes):
        u=-.856+i*.091
        for letter,x,z,w,h in [('a',0,1,.061,.012),('b',1,.5,.012,.052),
                               ('c',1,-.5,.012,.052),('d',0,-1,.061,.012),
                               ('e',-1,-.5,.012,.052),('f',-1,.5,.012,.052),
                               ('g',0,0,.061,.012)]:
            if letter in digit:
                front(white,u+x*.026,1.783+z*.052,w,h,.021)
    # Split skirt and open coupler pocket.
    for s in (-1,1):
        box(grey,nose-.213,s*.91,.576,.36,.754,.755,.13)
        box(iron,nose-.218,s*.91,.201,.345,.731,.04,.12)
        box(dark,nose-.04,s*.541,.577,.065,.033,.73)
    front(dark,.78,.674,.246,.326,-.022,.02)
    box(grey,nose-.193,0,.375,.318,1.06,.371,.03)
    box(dark,nose-.421,0,.747,.084,1.088,.38)
    box(iron,nose-.124,0,.744,.415,.175,.168)
    box(grey,nose+.07,0,.744,.167,.236,.237,.028)
    front(dark,0,.744,.124,.11,.16,.014)
    for s in (-1,1):
        rod(iron,(nose-.17,s*.32,.79),(nose-.01,s*.2,.502),.026)
        rod(iron,(nose-.01,s*.2,.502),(nose+.06,0,.586),.026)

def flank(s):
    def panel(mat, x, z, w, h, depth, r=0):
        slab(mat, [(x+a, s*(side+depth-.009), z+b) for a,b in rect(w,h,r)],
             (0,s*.009,0))

    def window(x, z, w, h, depth):
        panel(black,x,z,w,h,depth,.065)
        panel(steel,x,z,w-.046,h-.05,depth+.004,.05)
        panel(glass,x,z,w-.079,h-.079,depth+.009,.042)
        panel(shine,x,z+h*.32,w-.084,h*.103,depth+.012,.021)
        panel(rubber,x,z-h*.38,w-.086,.034,depth+.014)

    panel(iron,.09,1.006,18.01,.039,.004)
    panel(steel,.09,3.481,17.94,.025,.002)
    panel(black,nose-.425,2.68,.477,1.511,.012,.024)
    panel(glass,nose-.416,2.546,.428,1.07,.018,.022)
    panel(iron,nose-.41,3.121,.46,.044,.022)
    # Driver door, then two single-leaf passenger doors.
    for x, w in ((8.204,.754),(6.019,door),(-6.198,door)):
        panel(rubber,x,2.158,w+.034,2.201,.007,.04)
        panel(gold,x,1.483,w-.018,.792,.013,.01)
        panel(edge,x,1.882,w-.018,.044,.015)
        panel(red,x,2.57,w-.018,1.332,.013,.014)
        window(x,2.515,w*.65,.937,.018)
        panel(steel,x,1.069,w,.038,.034)
        panel(iron,x-w*.39,1.752,.032,.197,.021)
        panel(steel,x-w*.39,1.766,.018,.169,.026)
        panel(edge,x,3.29,w+.134,.019,.013)
    window(7.20,2.514,.962,1.112,.009)
    for i in range(6):
        window(4.457-i*1.821,2.514,1.735,1.112,.009)
    for x in (-7.314,-8.414):
        window(x,2.514,.996,1.112,.009)
    panel(black,-5.08,3.267,.83,.199,.018,.028)
    panel(red,-4.858,3.267,.294,.109,.023)
    for i in range(4):
        panel(white,-5.082-i*.076,3.263,.045,.046,.024)
    # Small service panels, latch below the belt and step under the cab.
    panel(iron,8.195,.887,.706,.061,.021)
    for x in (7.954,8.436):
        panel(iron,x,.951,.052,.099,.021)
    for x in (4.896,-4.982):
        panel(edge,x,1.286,.342,.188,.008,.021)
        panel(gold,x,1.286,.316,.162,.014,.019)
        panel(iron,x,1.335,.054,.011,.018)


def rooftop():
    for s in (-1,1):
        rod(steel,(-8.951,s*.861,3.726),(8.77,s*.861,3.726),.031)
        for j in range(12):
            box(grey,-8.47+1.52*j,s*.844,3.704,.051,.296,.064)
    for x in (-3.08,0,3.08):
        box(iron,x,0,3.789,2.845,1.538,.101,.094)
        box(roof,x,0,3.926,2.902,1.612,.24,.107)
        for s in (-1,1):
            box(iron,x,s*.806,3.929,2.574,.018,.149)
            for i in range(17):
                box(steel,x-1.22+i*.1525,s*.822,3.929,.032,.021,.156)
            u=x+s*.683
            rod(iron,(u,0,4.043),(u,0,4.06),.536,24)
            rod(dark,(u,0,4.06),(u,0,4.07),.465,24)
            for j in range(-4,5):
                d=(.465**2-(j*.094)**2)**.5
                box(roof,u,j*.094,4.079,d*2,.028,.021)
    # Folded diamond frames with insulated bases.
    for x in (-6.72,6.43):
        for s in (-1,1):
            for k in (-1,1):
                u=x+k*.77
                for i in range(3):
                    z=3.765+i*.048
                    rod(white,(u,s*.49,z),(u,s*.49,z+.032),.089-i*.01)
                rod(iron,(x,s*.409,3.937),(x+k*1.029,s*.402,4.025),.033)
                rod(steel,(x+k*1.029,s*.402,4.025),(x,s*.377,4.165),.027)
            box(iron,x,s*.484,3.908,1.798,.092,.073)
            rod(iron,(x+s*1.029,-.437,4.025),(x+s*1.029,.437,4.025),.044)
            box(dark,x+s*.09,0,height-.022,.061,1.612,.044)
            for k in (-1,1):
                rod(iron,(x+s*.09,k*.801,height-.023),(x+s*.09,k*.979,height-.112),.017)
    box(grey,8.141,0,3.828,.364,.286,.143,.071)
    rod(iron,(8.141,0,3.889),(8.141,0,4.179),.035)


shell()
cab()
for sign in (-1,1):
    flank(sign)
running_gear(back, gauge, radius, axle)
rooftop()
obj = finish("Keihan 8000 Mc", SPEC["note"], SPEC["official"]["source"])
assert all(abs(a-b)<.001 for a,b in zip(obj.dimensions,(length,width,height))), obj.dimensions[:]
write_model("keihan-8000")
