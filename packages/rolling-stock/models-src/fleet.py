"""Blender --background --factory-startup --python-exit-code 1 --python fleet.py -- <slug>"""
from math import cos, sin, pi
from pathlib import Path
import json
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
from train_mesh import (
    black, box, dark, face, finish, glass, gold, grey, iron, join,
    lamp, loop, paint, rect, rod, roof, rubber, running_gear, shine, slab,
    steel, white, write_model,
)


slug = sys.argv[sys.argv.index("--")+1]
spec = json.loads(Path(__file__).with_suffix(".json").read_text(encoding="utf8"))[slug]
half = (spec.get("bodyLengthMm") or spec.get("overallLengthMm")) / 2000
side = spec["widthMm"] / 2000
top = (spec.get("roofMm") or spec.get("heightMm")) / 1000
haruka = slug == "jr-west-281"
angled = slug == "jr-west-225"
bullet = slug == "shinkansen-n700s"
phoenix = slug == "kintetsu-80000"
back = -half + (.27 if haruka else 0)
nose = half - (.16 if haruka else 0)
porcelain = paint("Porcelain", "f4f6ff", .05, .24)
silver = paint("Satin aluminium", "d4d4d1", .28, .3)
navy = paint("Indigo", "253f85", .14, .3)
blue = paint("Cobalt", "154491", .09, .24)
bronze = paint("Sand", "98775d", .17)
wine = paint("Garnet", "95132b", .32, .21)
scarlet = paint("Crimson", "be2038", .21, .2)
skirt = paint("Skirt graphite", "363741", .14)
led = paint("LED", "ffac62", .15, .25, .7)


def panel(s, mat, x, z, w, h, layer, r=0):
    """Layered skins stay inside the measured width."""
    slab(mat, [(x+a, s*(side-.032+layer), z+b) for a,b in rect(w,h,r)], (0,s*.005,0))


def window(s, x, z, w, h, r, base=.009):
    panel(s,black,x,z,w,h,base,r)
    panel(s,steel,x,z,w-.042,h-.042,base+.003,r-.013)
    panel(s,glass,x,z,w-.079,h-.079,base+.006,r-.03)
    panel(s,shine,x,z+h*.318,w-.107,h*.078,base+.009,.015)


def side_door(s, x, w, body, double=False):
    z = 1.04 if phoenix else 1.09
    panel(s,rubber,x,(z+3.21)/2,w+.038,3.21-z,.013,.049)
    panel(s,body,x,(z+3.18)/2,w,3.18-z,.017,.039)
    panel(s,steel,x,z,w+.06,.044,.027)
    if double:
        panel(s,iron,x,2.141,.037,2.08,.022)
    for pos in ([-.25,.25] if double else [0]):
        window(s,x+pos*w,2.43,w*(.317 if double else .58),.922,.084,.018)
    if not double:
        panel(s,steel,x+w*.39,1.83,.034,.21,.025)


def aircon(x, z):
    box(iron,x,0,z+.026,3.06,1.64,.09,.086)
    box(roof,x,0,z+.171,3.17,1.75,.26,.106)
    for s in (-1,1):
        box(iron,x,s*.876,z+.163,2.86,.018,.13)
        for j in range(16):
            box(steel,x-1.35+j*.18,s*.894,z+.17,.036,.03,.146)
        u = x+s*.751
        rod(dark,(u,0,z+.29),(u,0,z+.32),.588,24)
        for j in range(-5,6):
            d = (.584**2-(j*.103)**2)**.5
            box(grey,u,j*.103,z+.327,2*d,.036,.016)
        rod(steel,(u,0,z+.319),(u,0,z+.352),.148,12)


def jr_roof():
    for s in (-1,1):
        rod(steel,(back+.25,s*.85,top-.04),(nose-1,s*.85,top-.04),.034)
        for i in range(15):
            box(grey,back+.75+i*1.217,s*.849,top-.055,.034,.173,.059)
    for x in (-3.57,3.02):
        aircon(x,top)
    box(steel,6.95,0,top+.054,.51,.24,.126,.063)
    rod(iron,(7,0,top+.109),(7,0,top+.351),.024)
    if haruka:
        return
    # Folded pickup behind the air-conditioning pods.
    for s in (-1,1):
        box(iron,-7.12,s*.491,top+.184,2.152,.082,.064)
        for k in (-1,1):
            x = -7.12+k*.856
            for i in range(4):
                z = top+.018+i*.039
                rod(white,(x,s*.49,z),(x,s*.49,z+.028),.093-i*.009)
            rod(iron,(x,s*.48,top+.197),(-7.12-k*1.11,s*.42,top+.316),.035)
            rod(steel,(-7.12-k*1.11,s*.42,top+.316),(-7.12,s*.353,top+.469),.029)
        box(dark,-7.12+s*.096,0,top+.465,.055,1.773,.046)
        rod(iron,(-7.12+s*1.11,-.446,top+.316),(-7.12+s*1.11,.446,top+.316),.035)


def jr_flank(s):
    if haruka:
        panel(s,navy,-.44,1.141,18.85,.219,.003)
        panel(s,grey,-.44,1.273,18.85,.038,.004)
        panel(s,black,-.321,2.445,14.23,.954,.005,.05)
        for i in range(8):
            window(s,-6.531+i*1.774,2.445,1.708,.914,.077)
        for x in (-8.743,7.677):
            side_door(s,x,.86,porcelain)
            panel(s,navy,x,1.162,.844,.176,.024)
        window(s,8.669,2.97,.753,.616,.091)
        return

    for x in (-7.812,-.801,6.21):
        side_door(s,x,1.302,silver,True)
    for x in (-4.305,2.706):
        for i in (-1,1):
            window(s,x+i*1.346,2.461,2.568,1.011,.061)
            panel(s,iron,x+i*1.346,2.46,.038,.961,.021)
    window(s,-8.995,2.46,.879,1.012,.064)
    window(s,7.305,2.46,.68,1.01,.057)
    side_door(s,8.142,.741,silver)
    window(s,8.916,2.62,.62,1.127,.067)
    for mat,z,h in ((bronze,1.52,.234),(white,1.695,.116),(blue,1.792,.065)):
        panel(s,mat,-.117,z,19.077,h,.024)
    for i in range(5):
        panel(s,steel,-.14,1.12+i*.041,19.08,.016,.006)
    for x in (-7.812,-.801,6.21):
        panel(s,rubber,x,1.613,.032,.45,.026)
        panel(s,black,x,3.286,.853,.185,.012,.025)
        for j in range(6):
            panel(s,led,x-.275+j*.111,3.292,.074,.043,.017)
        panel(s,iron,x,1.009,1.327,.069,.019)


def jr_shell():
    # The 225 lower cab projects past the windscreen. The 281 tapers into a deep round cap.
    w = side-.031
    body = porcelain if haruka else silver
    profile = [
        (.97,.12,.074,body), (1.04,.05,.034,body), (1.31,0,0,body),
        (1.66,0,0,body), (1.935,.071 if angled else 0,0,body),
        (3.29,.343 if angled else .032,0,body), (3.39,.381 if angled else .049,.038,body),
        (top-.123,.51 if angled else .16,.139,navy if haruka else body),
        (top-.051,.61 if angled else .31,.341,navy if haruka else roof),
        (top,.74,.75,navy if haruka else roof)]
    prev = None
    for z,dx,inset,mat in profile:
        ring = loop([((nose+back-dx)/2+x,y,z) for x,y in
                     rect(nose-back-dx,2*(w-inset),.49 if haruka else .206,8)])
        if prev:
            join(mat,prev,ring,True)
        else:
            face(dark,ring[::-1])
        prev = ring
    face(roof,prev)

    def height_x(z):
        for (a,d,_,_), (b,e,_,_) in zip(profile,profile[1:]):
            if z<=b:
                return nose-d-(e-d)*(z-a)/(b-a)
        return nose-.74

    def badge(m, path, layer):
        slab(m,[(height_x(z)+layer-.011,y,z) for y,z in path],(.011,0,0))

    def pane(m,y,z,w,h,layer,r=0):
        badge(m,[(y+a,z+b) for a,b in rect(w,h,r)],layer)

    if haruka:
        pane(navy,0,1.05,1.945,.096,.02,.033)
        pane(grey,0,2.193,.798,2.109,.023,.061)
        pane(porcelain,0,2.193,.771,2.086,.029,.05)
        pane(navy,0,3.029,2.042,.781,.042,.149)
        pane(glass,0,3.014,2.008,.693,.059,.128)
        pane(black,0,3.007,.72,.792,.074,.051)
        pane(glass,0,3.012,.637,.689,.078,.04)
        pane(steel,0,2.284,.477,.033,.044)
    else:
        pane(skirt if angled else grey,0,2.611,2.556,1.609,.027,.138)
        pane(black,0,2.473,.798,1.781,.044,.045)
        pane(rubber,0,2.369,.719,1.319,.049,.03)
        pane(glass,0,2.45,.606,1.031,.059,.022)
        pane(shine,0,2.839,.591,.106,.063)
        pane(blue,0,3.196,.641,.19,.054,.013)
        for j in range(5):
            pane(white,-.22+j*.109,3.2,.068,.036,.068)
        for m,z,h in ((bronze,1.518,.191),(white,1.661,.093),(blue,1.746,.051)):
            pane(m,0,z,2.357,h,.032)
        for y in (-.373,.373):
            pane(iron,y,1.531,.018,.806,.058)
        pane(iron,0,1.134,.753,.029,.06)
    for s in (-1,1):
        if haruka:
            pane(black,s*.704,1.529,.348,.166,.033,.079)
            pane(lamp,s*.704,1.53,.211,.128,.048,.059)
            # Lateral glass on the round cab shoulders.
            for i in range(12):
                pts=[]
                for j,z in [(i,2.711),(i+1,2.711),(i+1,3.311),(i,3.311)]:
                    t=j*pi/24
                    pts.append((height_x(z)-.49+.506*cos(t),s*(w-.49+.506*sin(t)),z+.049*j/12))
                face(glass,loop(pts if s>0 else pts[::-1]),True)
        else:
            u=s*.842
            pane(black,u,2.666,.832,1.349,.053,.067)
            pane(glass,u,2.655,.741,1.253,.066,.045)
            pane(shine,u,3.016,.723,.108,.071)
            if s>0:
                pane(black,u,3.189,.664,.189,.075,.021)
                for j in range(4):
                    pane(led,u-.208+j*.133,3.191,.091,.052,.081)
            if angled:
                badge(iron,[(s*y,z) for y,z in [(.57,1.812),(1.15,1.844),(1.215,2.358),
                                               (.67,1.997)]],.075)
                badge(black,[(s*y,z) for y,z in [(.628,1.85),(1.109,1.877),(1.139,2.229),
                                                (.71,1.968)]],.096)
                for y,z in ((.806,1.927),(1.005,2.003)):
                    pane(lamp,s*y,z,.123,.115,.109,.054)
            else:
                pane(iron,u,1.557,.664,.252,.069,.049)
                pane(black,u,1.558,.581,.218,.073,.041)
                for k in (-1,1):
                    pane(lamp if k>0 else led,u+k*.127,1.556,.174,.174,.082,.086)
            rod(silver,(nose+.018,s*1.145,1.114),(height_x(2.177)+.058,s*1.26,2.177),.077)
            pane(rubber,u,1.26,.305,.074,.039,.021)
        z = 2.657 if haruka else 1.966
        for off in (0,.036):
            rod(black,(height_x(z)+.102,s*(.931+off),z),
                (height_x(z+.421)+.102,s*(.631+off),z+.421),.013)
        rod(iron,(height_x(z+.206)+.116,s*.676,z+.206),
            (height_x(z+.676)+.116,s*.547,z+.676),.018)
        if haruka:
            box(iron,nose-.37,s*.913,.673,.472,.522,.578,.149)
            box(navy,nose-.371,s*.866,.346,.527,.781,.253,.159)
        else:
            box(steel,nose-.356,s*.918,.578,.601,.669,.696,.146)
        box(iron,nose-.06,s*.779,.665,.083,.169,.318,.035)
        box(dark,nose-.302,s*.486,.614,.102,.126,.677)
        rod(iron,(nose-.285,s*.352,.841),(nose-.057,s*.253,.474),.035)
    box(black,nose-.475,0,.607,.184,1.16,.693)
    box(iron,nose-.184,0,.753,.51,.267,.208)
    box(grey,nose+.074,0,.747,.172,.328,.257,.026)
    box(black,nose+.16,0,.751,.011,.164,.106)
    box(steel,nose-.113,0,.36,.215,.914,.116)


# Streamlined cars use longitudinal stations (x, half-width, floor, crown,
# shoulder rise, sidewall fraction). A single surface also locates the glazing.
def streamliner():
    w = side-.031
    if bullet:
        stations = [
            (back,w,.353,top,0,.79), (back+1,w,.35,top,0,.79),
            (-9,w,.35,3.5,0,.79),(1.93,w,.35,3.5,0,.79),
            (3.1,w,.35,3.453,0,.75),(4.7,1.615,.35,3.408,.009,.69),
            (5.76,1.571,.35,3.366,.035,.61),(6.3,1.552,.35,3.252,.053,.6),
            (7.1,1.527,.35,2.901,.106,.608),(7.78,1.52,.35,2.526,.196,.643),
            (8.87,1.517,.35,2.122,.258,.71),(9.85,1.504,.35,1.901,.216,.72),
            (10.66,1.479,.35,1.78,.133,.71),(11.62,1.406,.353,1.599,.069,.69),
            (12.53,1.267,.377,1.419,.024,.72),(13.11,1.014,.415,1.264,0,.68),
            (13.49,.637,.517,1.119,0,.631),(13.64,.286,.646,1.024,0,.56),
            (nose,.052,.781,.915,0,.5)]
    else:
        stations = [
            (back,w,.914,top,0,.898), (5.73,w,.914,top,0,.898),
            (6.493,w,.914,4.112,0,.888),(7.112,w,.914,4.039,0,.874),
            (7.761,w,.855,3.868,0,.841),(8.232,w,.647,3.668,0,.826),
            (8.819,1.329,.39,3.348,0,.81),(9.467,1.287,.33,2.889,0,.77),
            (10.161,1.206,.382,2.338,0,.69),(10.559,1.095,.619,1.986,0,.676),
            (10.757,.863,1.057,1.709,0,.633),(nose,.672,1.294,1.591,0,.5)]
    def section(x):
        for a,b in zip(stations,stations[1:]):
            if x <= b[0]:
                t=(x-a[0])/(b[0]-a[0])
                return [u+(v-u)*t for u,v in zip(a[1:],b[1:])]
        raise ValueError(x)

    def shell_point(x,t,offset=0):
        # t ranges from -1 to +1 across the upper arc. Raised twin shoulders
        # fade towards the very tip of the N700S fairing.
        b,low,high,rise,f = section(x)
        a=t*pi/2
        z=low+(high-low)*(f+(1-f)*cos(a))+rise*sin(2*a)**4
        return (x,(b+offset)*sin(a),z+offset*cos(a))

    previous=None
    xs=[back]+[b[0] for b in stations[1:]]
    for x in xs:
        b,low,high,rise,f=section(x)
        pts=[shell_point(x,j/20) for j in range(-20,21)]
        rim=min(.243,(high-low)*.34,b*.64)
        for s in (1,-1):
            for j in range(7):
                t=(j if s==1 else 6-j)*pi/12
                pts.append((x,s*(b-rim+rim*cos(t)),low+rim-rim*sin(t)))
        ring=loop(pts)
        if previous:
            for i in range(len(pts)):
                m=porcelain if bullet else wine
                if 43<=i<=52:
                    m=grey if bullet else skirt
                face(m,(previous[i-1],previous[i],ring[i],ring[i-1]),True)
        else:
            face(dark,ring[::-1])
        previous=ring
    face(porcelain if bullet else wine,previous)

    def patch(mat,x0,x1,t0,t1,layer,rounding=0):
        # Include every station boundary to avoid chords cutting through the hull.
        steps=sorted({x0,x1,*[x for x in xs if x0<x<x1],
                      *[x0+(x1-x0)*i/12 for i in range(1,12)]})
        prev=None
        for x in steps:
            q=(x-x0)/(x1-x0)
            a=t0(q) if callable(t0) else t0
            b=t1(q) if callable(t1) else t1
            inset=rounding*abs(q*2-1)**8
            ring=loop([shell_point(x,a+inset+(b-a-2*inset)*j/24,layer) for j in range(25)])
            if prev:
                for i in range(24):
                    face(mat,(prev[i],ring[i],ring[i+1],prev[i+1]),True)
            prev=ring

    if bullet:
        patch(navy,5.868,7.642,-.405,.405,.022,.089)
        patch(black,5.976,7.571,-.359,.359,.037,.073)
        patch(glass,6.054,7.49,-.333,.333,.054,.071)
        patch(shine,6.211,6.407,-.31,.31,.065)
        patch(iron,6.022,7.549,-.008,.008,.071)
    else:
        patch(skirt,back+.032,7.16,-.634,.634,.009)
        patch(black,7.14,10.535,-.83,.83,.025,.161)
        patch(glass,7.541,10.352,-.754,.754,.048,.151)
        patch(shine,7.658,7.865,-.633,.633,.058)
        patch(iron,7.315,10.449,-.009,.009,.067)
        for s in (-1,1):
            rod(black,shell_point(10.169,.395*s,.075),shell_point(9.278,.237*s,.08),.023)
            rod(black,shell_point(9.275,.237*s,.082),shell_point(8.409,.322*s,.086),.022)
    for s in (-1,1):
        if bullet:
            for m,layer,halfwidth,x0,x1 in ((iron,.021,.116,10.655,11.501),
                                              (black,.035,.096,10.699,11.466),
                                              (lamp,.058,.065,10.779,11.388)):
                patch(m,x0,x1,s*.559-halfwidth,s*.559+halfwidth,layer,halfwidth*.53)
            for z,h in ((1.518,.155),(1.753,.046)):
                panel(s,blue,-5.49,z,16.34,h,.004)
                path=[]
                for delta,seq in [(1,[2.68,3.1,4.7,5.76,6.3,7.1,7.78,8.87,9.85]),
                                  (-1,[9.85,8.87,7.78,7.1,6.3,5.76,4.7,3.1,2.68])]:
                    for x in seq:
                        q=(x-2.68)/7.17
                        path.append((x,s*(section(x)[0]+.01),z-.37*q**3+delta*h*.49*(1-.96*q)))
                slab(blue,path,(0,s*.005,0))
            for j in range(13):
                window(s,-10.387+j*1.034,2.185,.596,.649,.13)
            for x in (-12.154,3.49):
                panel(s,iron,x,1.834,.813,1.668,.013,.069)
                panel(s,porcelain,x,1.834,.775,1.628,.018,.054)
                window(s,x,2.16,.368,.538,.067,.018)
                panel(s,steel,x,1.026,.785,.042,.026)
                for z,h in ((1.518,.155),(1.753,.046)):
                    panel(s,blue,x,z,.813,h,.025)
            panel(s,black,-11.179,2.713,.625,.136,.012,.036)
            for j in range(15):
                panel(s,grey,-12.88+j*1.298,.892,1.286,.584,.004,.028)
                panel(s,silver,-12.88+j*1.298,.938,1.251,.467,.011,.032)
            for c in (-8.72,8.72):
                for k in (-1,1):
                    x=c+k*1.25
                    y=s*.7175
                    rod(iron,(x,y-.091,.43),(x,y+.091,.43),.43,24)
                box(dark,c,s*.97,.438,3.547,.564,.264,.13)
        else:
            patch(scarlet,6.531,10.452,s*.871-.033,s*.871+.033,.017)
            patch(black,8.308,10.476,s*.681-.077,s*.681+.077,.074,.068)
            patch(lamp,8.497,10.396,s*.68-.027,s*.68+.027,.092,.025)
            patch(lamp,10.337,10.441,s*.426-.221,s*.426+.221,.09,.039)
            patch(steel,10.46,10.51,s*.418-.301,s*.418+.301,.083,.017)
            panel(s,black,-1.991,2.763,16.917,1.422,.006,.097)
            for j in range(10):
                window(s,-9.527+j*1.467,2.794,1.379,1.231,.064)
            for j in range(6):
                panel(s,scarlet,-1.998,1.82+j*.046,16.967,.019,.007)
            panel(s,gold,-1.997,1.642,17.023,.053,.012)
            panel(s,skirt,-1.997,1.072,17.023,.082,.012)
            side_door(s,6.038,.692,wine)
            panel(s,gold,6.038,1.642,.69,.053,.026)
            panel(s,black,6.87,2.762,.727,1.415,.008,.078)
            panel(s,glass,6.87,2.794,.604,1.188,.015,.062)
            for a,b in zip(xs,xs[1:]):
                if a<6.49:
                    continue
                def stripe(x,dy):
                    q=(x-6.49)/4.31
                    return (x,s*(section(x)[0]+.012),1.642-.133*q+dy*(1-.91*q))
                slab(gold,[stripe(a,-.025),stripe(b,-.025),stripe(b,.025),stripe(a,.025)],(0,s*.006,0))
            for j in range(9):
                box(iron,-9.17+1.587*j,s*.752,top-.041,1.518,.213,.076,.044)
    if bullet:
        box(iron,back+.021,0,1.716,.042,1.061,2.502)
    if phoenix:
        running_gear(back,1.435,.43,1.05,(-7.21,6.55))


if bullet or phoenix:
    streamliner()
else:
    jr_shell()
    for sign in (-1,1):
        jr_flank(sign)
    running_gear(back,1.067,.43,1.05,(-6.763,6.763))
    jr_roof()

finish(slug,spec["note"],spec["source"])
write_model(slug)
