"""Rebuild the three integrated cars from rail-top coordinates."""
import sys
from pathlib import Path
sys.dont_write_bytecode=True
sys.path.insert(0,str(Path(__file__).parent))
from kit import *
import steel
import trim

UP=(0,1,0)
SIDES=((-1,"L"),(1,"R"))


def side_window(m,x,s,w,depth=1.465,h=.98,y=2.42,leaf=False):
    # Only the gasket bridges the lining to the steel skin. No backing plate.
    def ring(a,b,r,z):
        return [(x+s*u,y+v,s*z) for u,v in outline(a,b,r)]
    edge=ring(w,h,.064,depth)
    inner=ring(w-.046,h-.046,.044,depth-.007)
    for i,(a,b,c) in enumerate(edge):
        if i%9:
            m.face("rubber",[edge[i-1],edge[i],(x+(w/2 if a>x else -w/2),y+(h/2 if b>y else -h/2),c)])
    m.join("rubber",edge,inner)
    m.join("alloy",inner,ring(w-.046,h-.046,.044,1.418 if leaf else 1.365))
    pane=ring(w-.078,h-.078,.038,depth-.007)
    m.join("frit",inner,pane)
    m.join("inox",ring(w-.01,h-.01,.06,depth+.001),ring(w-.02,h-.02,.055,depth+.002))
    m.face("train_glass",pane)


def doors(xs):
    frames=Batch()
    screens=[Batch(),Batch()]
    for s,side in SIDES:
        for i,x in enumerate(xs,1):
            for d,letter in ((1,"a"),(-1,"b")):
                m=Batch()
                c=x+d*.325
                for a,b,y,h in ((.013,.637,1.558,.844),(.013,.637,2.937,.074),
                                (.013,.11,2.44,.92),(.54,.637,2.44,.92)):
                    m.box("alloy",x+d*(a+b)/2,y,s*1.435,b-a,h,.034,.002)
                    m.face("door",[(x+d*u,v,s*1.453) for u,v in ((a,y-h/2),(b,y-h/2),(b,y+h/2),(a,y+h/2))],
                           [(u/.65,(v-1.13)/1.85) for u,v in ((a,y-h/2),(b,y-h/2),(b,y+h/2),(a,y+h/2))])
                for a in (.0065,.6435):
                    m.box("rubber",x+d*a,2.055,s*1.435,.013,1.838,.036,.002)
                side_window(m,c,s,.43,1.452,.92,2.44,True)
                trim.leaf(m,c,d,s)
                m.emit(f"door_{side}{i}_{letter}",(c,1.13,s*1.435),strokeX=d*.65,castShadow=True)
            frames.box("rubber",x,2.987,s*1.467,1.296,.021,.012,.003)
            frames.box("alloy",x,3.122,s*1.47,1.296,.246,.008,.003,4)
            frames.face("header",[(x+s*u,y,s*1.475) for u,y in
                        ((-.648,2.999),(.648,2.999),(.648,3.245),(-.648,3.245))],
                        [(.005,.024),(.995,.024),(.995,.976),(.005,.976)])
            frames.box("ivory",x,3.118,s*1.404,1.30,.266,.127)
            frames.box("graphite",x,3.128,s*1.325,1.23,.283,.06,.018)
            for j in range(2):
                screens[j].panel(("lcd","print")[j],(x+s*(.30-.60*j),3.13,s*1.292),(-s,0,0),UP,.56,.245)
            frames.box("amber",x,2.989,s*1.32,.2,.012,.04)
            frames.box("inox",x,1.13,s*1.39,1.3,.008,.164,.002)
            for t in range(5):
                frames.box("graphite",x,1.134,s*(1.33+.027*t),1.29,.001,.004)
            frames.box("amber",x,1.131,s*1.241,1.32,.002,.13)
            for d in BOTH:
                for z in (1.387,1.467):
                    frames.box("rubber",x+d*.657,2.055,s*z,.014,1.85,.014)
                frames.box("inox",x+d*.71,2.08,s*1.342,.026,1.24,.036,.01)
    frames.emit("door_headers_and_sills")
    for m,side in zip(screens,("left","right")):
        m.emit("saloon_lcd_"+side)


def shell(kind,xs):
    end=9.59 if kind=="lead" else 9.75
    length=end+9.75
    mid=end-length/2
    m=Batch()
    m.box("graphite",mid,1.004,0,length,.22,2.76,.039)
    m.box("grip",mid,1.122,0,length,.016,2.74)
    m.box("ivory",mid,3.344,0,length,.075,2.84,.032)
    # Continuous arched metal roof, tangent eaves and recessed lower sill.
    section=[(3.25,1.475),(3.33,1.455),(3.417,1.382),(3.483,1.23)]
    section += [(3.62-.137*(i/16)**2,i*1.23/16) for i in range(15,-17,-1)]
    section += [(h,-z) for h,z in section[:3][::-1]]
    section += [(3.25,-1.36),(3.376,-1.36),(3.376,1.36),(3.25,1.36)]
    lead=kind=="lead"
    crown=end-.56 if lead else end
    m.solid("roof",*[[(x,y,z) for y,z in section] for x in (-9.75,crown)])
    if lead:
        # Loft from the steel roof arc to the exact back edge of the green cap.
        def bridge(y,z):
            if y<3.4:
                return end,y,z
            curve=max(0,abs(z)-1.08)
            return (end-.026*(max(0,abs(z)-1.06)/.415)**2,
                    3.225+max(0,.395**2-curve**2)**.5,z)
        m.join("roof",[(crown,y,z) for y,z in section],[bridge(y,z) for y,z in section])
    trim.roof(m,lead)
    windows=Batch()
    for s,side in SIDES:
        m.box("brushed",mid,3.31,s*1.44,length,.12,.06,.009)
        m.box("inox",mid,3.395,s*1.407,length,.029,.037,.008)
        for l,r in ([(-9.75,8.08),(8.656,9.28)] if lead else [(-9.75,end)]):
            m.box("dull",(l+r)/2,1.021,s*(1.32 if l>8 else 1.396),r-l,.19,.119,.036,4)
            m.box("graphite",(l+r)/2,.924,s*1.376,r-l,.038,.074,.014)
        if lead:
            m.solid("graphite",*[[(x,y,s*z) for y,z in
                   ((1.12,1.38-t),(.94,1.38-t),(.94,1.268-t),(1.12,1.268-t))]
                   for x,t in ((9.28,0),(9.59,.234))])
        def wall(a,b,low=1.13,high=3.25):
            if b<=a: return
            m.box("ivory",(a+b)/2,(low+high)/2,s*1.385,b-a,high-low,.04)
            for k,bottom,top in (("dull",1.13,1.898),("brushed",1.898,3.25)):
                l,h=max(low,bottom),min(high,top)
                if h<=l: continue
                # Split the finishes at the rolled waist bead. Both skins
                # clear the same 1.457 m swept limit inside the door pockets.
                m.box(k,(a+b)/2,(l+h)/2,s*1.467,b-a,h-l,.005)
        def bay(a,b,panes):
            trim.bay_trim(m,a,b,s,panes)
            p=a
            for x,w in panes:
                l,r=x-w/2,x+w/2
                wall(p,l)
                wall(l,r,1.13,1.93)
                wall(l,r,2.91,3.25)
                side_window(windows,x,s,w,1.471)
                windows.box("inox",x,1.924,s*1.357,w,.027,.042,.007)
                p=r
            wall(p,b)
        bay(-9.75,-8.06,[(-9.204,.948)])
        for i,(a,b) in enumerate(zip(xs,xs[1:])):
            x=(a+b)/2
            w=1.56 if a-b<4.5 else 2.06
            u=(w-.04)*.6
            bay(b+.65,a-.65,[(x-w/2+u/2,u),(x+(u+.04)/2,w-u-.04)])
            if i==1:
                led=Batch()
                led.panel("side_led",(x,3.091,s*1.475),(s,0,0),UP,.63,.158)
                led.emit("sign_dest_side_"+side)
        panes={"lead":[(8.367,.51),(9.106,.76)],"car10":[(8.444,.74),(9.364,.74)],
               "mid":[(9.204,.948)]}[kind]
        bay(xs[0]+.65,end,panes)
        trim.sides(windows,s,kind,xs)
        if lead:
            trim.crew(windows,s)
    m.emit("body_shell")
    windows.emit("side_glazing")
    for d in ([-1] if kind=="lead" else BOTH):
        m=Batch()
        for s in BOTH:
            m.box("ivory",9.71*d,2.196,s*.963,.08,2.14,.932,.018)
            m.box("inox",9.652*d,2.175,s*.508,.056,2.09,.044,.01)
        for i in range(6):
            x=d*(9.762+i*.043)
            for s in BOTH:
                m.box("rubber",x,2.17,s*.561,.041,2.17,.14,.017)
            m.box("rubber",x,3.22,0,.041,.144,1.18,.016)
        m.box("alloy",d*9.875,1.105,0,.25,.05,1.09)
        m.box("cast",d*9.772,.768,0,.456,.18,.22,.02)
        m.box("graphite",d*9.63,.844,0,.223,.169,.364,.026)
        m.emit("gangway_"+("front" if d==1 else "rear"))


def saloon(xs,lead):
    seat,rack,strap,ceiling=Batch(),Batch(),Batch(),Batch()
    bays=[(-8.915,3)]+[((a+b)/2,6 if a-b<4.5 else 7) for a,b in zip(xs,xs[1:])]
    if not lead: bays.append((8.84,3))
    for s in BOTH:
        for x,count in bays:
            w=count*.46
            seat.box("alloy",x,1.362,s*1.169,w,.279,.37,.048)
            seat.box("graphite",x,1.27,s*1.244,w-.09,.19,.202,.032)
            for j in range(count):
                u=x-w/2+.23+.46*j
                seat.box("pad",u,1.515,s*1.071,.457,.118,.521,.053,5)
                seat.box("moquette",u,1.754,s*1.294,.457,.394,.118,.052,5)
                seat.box("strap",u,1.575,s*.919,.013,.002,.11)
            for d in BOTH:
                u=x+d*(w/2+.022)
                seat.box("ivory",u,1.636,s*1.085,.042,.851,.521,.02,4)
                seat.box("strap",u,2.056,s*1.085,.045,.031,.491,.013)
                seat.tube("inox",[(u,y,s*z) for y,z in [(1.61,.841),(1.98,.823),(2.08,.804),
                    (2.18,.739),(2.24,.721),(2.71,.721),(2.77,.739),(2.83,.804),(3.23,.804)]],.017)
            for j in range(2,count,3):
                u=x-w/2+.46*j
                seat.tube("inox",[(u,y,s*z) for y,z in [(1.56,.864),(1.749,.802),(1.82,.779),
                    (2.64,.779),(2.74,.823),(2.81,.90),(2.901,.91)]],.016)
            for j in range(9):
                z=s*(.848+.058*j)
                rack.rod("inox",(x-w/2,2.942,z),(x+w/2,2.942,z),.009)
            for u in (x-w/2,x,x+w/2):
                rack.tube("alloy",[(u,3.1,s*1.363),(u,2.935,s*1.313),(u,2.925,s*.831),(u,3.31,s*.831)],.017)
                rack.rod("inox",(u,2.935,s*.847),(u,2.96,s*.693),.015)
            rack.rod("inox",(x-w/2,2.96,s*.693),(x+w/2,2.96,s*.693),.017)
            for j in range(count+3):
                u=x-w/2+w*(j+.5)/(count+3)
                y=2.731 if j%3 else 2.68
                strap.box("strap",u,(2.96+y)/2,s*.693,.035,2.96-y,.009,.003)
                strap.rod("graphite",(u-.023,2.96,s*.693),(u+.023,2.96,s*.693),.023)
                path=[(u+du,y+dy,s*.693) for du,dy in [(0,0),(-.013,-.009),(-.061,-.121),
                      (-.057,-.134),(-.047,-.137),(.047,-.137),(.057,-.134),(.061,-.121),(.013,-.009),(0,0)]]
                strap.tube("strap",path,.011,8)
                strap.box("alloy",u,y+.019,s*.693,.04,.019,.014,.004)
        for j in range(9):
            x=-8.62+j*2.03
            ceiling.box("alloy",x,3.267,s*.56,2.014,.093,.212,.014)
            ceiling.box("lamp",x,3.209,s*.56,1.97,.024,.146,.011)
            ceiling.box("ivory",x,3.257,s*.956,2.02,.11,.426,.015)
            for i in range(5):
                ceiling.box("cast",x,3.201,s*(.868+i*.041),1.832,.005,.013)
    for x in (-6.22,-2.2,2.12,6.03):
        ceiling.box("inox",x,3.144,0,.027,.342,.75,.009)
        for d in BOTH:
            ceiling.panel("print",(x+d*.014,3.118,0),(0,0,-d),UP,.728,.27)
    seat.emit("saloon_benches")
    rack.emit("luggage_racks")
    strap.emit("tsurikawa")
    ceiling.emit("saloon_ceiling")

def apron(m):
    # One folded plate, lowered through the coupler throat (exterior.py:215).
    # Separate planar strips at every crease to avoid diagonal triangulation
    # across a non-planar, concave cap.
    stations=[(-1.255,.635,.269),(-1.143,.635,.163),(-.699,.635,.163),
              (-.52,.451,.163),(0,.451,.163),(.52,.451,.163),
              (.699,.635,.163),(1.143,.635,.163),(1.255,.635,.269)]
    def fold(z):
        return 9.732-.348*max(abs(z)-.699,0)-.036*abs(z)
    trim.coupler(m,fold)
    rings=[[(fold(z)-t,y,z) for t,y in ((0,b),(0,h),(.402,h),(.402,b))]
           for z,h,b in stations]
    for a,b in zip(rings,rings[1:]):
        m.join("apron",a,b)
    m.face("apron",rings[0][::-1])
    m.face("apron",rings[-1])
    m.box("rubber",9.29,.812,0,.345,.52,2.283,.033,4)
    m.box("graphite",9.586,.776,0,.591,.255,.315,.021,4)
    m.box("cast",9.911,.776,0,.104,.223,.307,.019,5)
    m.box("rubber",9.976,.776,.069,.048,.148,.124,.012)
    m.rod("rubber",(9.962,.782,-.069),(9.98,.782,-.069),.057,32)
    m.rod("inox",(9.98,.782,-.069),(9.995,.782,-.069),.021,24)
    m.box("cast",9.762,.615,0,.281,.055,.483,.011)
    for s in BOTH:
        m.box("graphite",9.536,.738,s*.408,.419,.285,.093,.017)
        m.box("cast",9.753,.747,s*.408,.038,.19,.104,.009)
        m.rod("rubber",(9.769,.771,s*.408),(9.79,.771,s*.408),.032,20)
        m.rod("apron",(9.533,.572,s*.586),(9.42,1.02,s*.716),.056,20)
        for z in (.756,1.167):
            for y in (.268,.533):
                m.rod("cast",(fold(z)-.003,y,s*z),(fold(z)+.007,y,s*z),.012,6)
        for j in range(3):
            z=s*(.201+j*.047)
            m.tube("rubber",[(9.56,.903,z),(9.725,.88,z),(9.81,.794,z),
                             (9.81,.665,z),(9.737,.591,z),(9.53,.567,z)],.016)


def cab():
    m=Batch()
    # Rounded lip and reveal. No opaque face across the windscreen.
    def rim(x,y,w,h,r):
        return [(x-.026*(max(0,abs(u)-1.06)/.415)**2,y+v,-u) for u,v in outline(w,h,r,32)]
    back=rim(9.59,2.29,2.95,2.66,.395)
    shoulder=rim(9.69,2.29,2.932,2.647,.406)
    lip=rim(9.82,2.345,2.89,2.526,.392)
    inner=rim(9.807,2.39,2.728,2.323,.311)
    reveal=rim(9.754,2.401,2.706,2.283,.298)
    for a,b in ((back,shoulder),(shoulder,lip),(lip,inner)):
        m.join("green",a,b)
    m.join("mask",inner,reveal)
    opening=rim(9.75,2.676,2.6,.96,.032)
    m.join("mask",reveal,opening)
    glass=Batch()
    glass.face("cab_glass",opening)
    glass.emit("cab_windscreen")
    # The dot field stops at the sill. Clip each row against the lower corner radius.
    chin=Batch()
    for i in range(80):
        def point(j,top):
            z=(j-40)*.03354
            y=2.038 if top else 1.259+max(0,abs(z)-1.058)**2*2.75
            return (9.779-.012*z*z,y,z),((1.35+z)/2.7,.01+.98*(y-1.259)/.779)
        verts,uv=zip(point(i,False),point(i+1,False),point(i+1,True),point(i,True))
        chin.face("front",verts,uv)
    chin.emit("cab_chin")
    m.box("graphite",9.752,3.189,0,.029,.041,2.653,.008)
    m.box("rubber",9.752,2.167,0,.043,.058,2.666,.012)
    m.box("cast",9.766,2.128,0,.029,.014,2.639,.005)
    m.box("mask",9.655,1.622,0,.145,1.111,2.54,.063,6)
    m.box("mask",9.67,3.286,0,.139,.25,2.467,.035,5)
    m.box("roof",9.628,3.439,0,.15,.136,2.359,.043)
    for s,side in SIDES:
        m.box("mask",9.632,2.628,s*1.342,.118,1.216,.085,.024,5)
        m.box("green",9.622,1.059,s*.818,.237,.21,1.028,.086,6)
        # Wrap the lower corner over the recessed end of the stainless sill.
        m.solid("green",*[[(x,y,s*z) for z,y in
                ((1.2,.956),(1.371,.956),(1.414,.992),(1.454,1.117),
                 (1.454,1.198),(1.372,1.198),(1.2,1.112))] for x in (9.471,9.592)])
        # Recessed rounded-rectangle optics (early set 01: inboard vertical red
        # LED taillight column beside outboard 2x2 circular white headlights).
        z=s*.945
        m.box("mask",9.761,3.358,z,.028,.184,.214,.016,6)
        m.box("graphite",9.774,3.358,z,.008,.156,.186,.010,4)
        m.box("mask",9.776,3.358,s*.900,.007,.150,.008,.002)
        head,tail=Batch(),Batch()
        zt=s*.876
        tail.box("tail",9.777,3.358,zt,.004,.138,.026,.003)
        for row in range(5):
            tail.box("tail",9.780,3.358+(row-2)*.027,zt,.004,.023,.022,.003)
        for col in BOTH:
            for row in BOTH:
                ly=3.358+row*.033
                lz=s*(.969+col*.031)
                m.rod("inox",(9.7755,ly,lz),(9.780,ly,lz),.0255,24)
                m.rod("mask",(9.7765,ly,lz),(9.7805,ly,lz),.0235,24)
                head.rod("head",(9.7775,ly,lz),(9.782,ly,lz),.0215,24,.019)
        head.emit("light_head_"+side)
        tail.emit("light_tail_"+side)
    for side,z in (("left",-.817),("right",.058)):
        w=Batch()
        pivot=(9.797,2.049,z)
        w.rod("cast",(9.736,2.049,z),pivot,.029,24)
        for dz in (0,.028):
            w.rod("rubber",(9.797,2.049,z+dz),(9.799,2.282,z+.408+dz),.01)
        w.rod("mask",(9.804,2.278,z+.087),(9.804,2.331,z+.908),.014,16)
        w.emit("cab_wiper_"+side,pivot)
    aux=Batch()
    aux.rod("cast",(9.724,2.046,-.898),(9.798,2.046,-.898),.024,24)
    aux.rod("rubber",(9.798,2.046,-.898),(9.799,2.611,-1.208),.011)
    aux.rod("mask",(9.806,2.376,-1.208),(9.806,2.887,-1.208),.012)
    aux.emit("cab_wiper_aux_right",(9.798,2.046,-.898))
    apron(m)
    m.emit("cab_front_assembly")
    display=Batch()
    display.box("mask",9.76,3.358,0,.02,.268,1.452,.009,4)
    display.panel("destination",(9.772,3.358,0),(0,0,-1),UP,1.408,.234)
    display.box("mask",9.757,3.012,.991,.021,.141,.473,.01,5)
    display.panel("service_id",(9.769,3.012,.991),(0,0,-1),UP,.445,.111)
    trim.print_plate(display,(9.783,2.109,1.085),(0,0,-1),.174,.087,(1024,1280,512,256))
    display.emit("sign_dest_front")
    desk=Batch()
    desk.box("console",9.44,1.545,0,.529,.81,2.631,.065,4)
    desk.box("graphite",9.31,1.945,0,.67,.11,2.594,.041,4)
    desk.box("console",9.36,2.117,-.51,.277,.322,1.322,.045,4,-.27)
    for j,side in enumerate(("left","right")):
        z=-.789+.551*j
        desk.box("rubber",9.207,2.161,z,.063,.344,.531,.023,4,-.27)
        screen=Batch()
        screen.panel(("speed","monitor")[j],(9.173,2.171,z),(0,0,1),(sin(.27),cos(.27),0),.409,.289)
        screen.emit("cab_mfd_"+side)
        for a in BOTH:
            for b in range(6):
                desk.box("cast",9.14+.012*b,2.054+.043*b,z+a*.231,.018,.025,.027,.004,2,-.27)
    # Flush switch banks sit below the windscreen sill.
    for count,x,start,pitch in ((6,9.043,-.61,.068),(10,9.221,.248,.075)):
        desk.box("cast",x,2.001,start+pitch*(count-1)/2,.103,.008,pitch*count,.003)
        for j in range(count):
            z=start+j*pitch
            desk.box("rubber",x,2.006,z,.054,.007,.041,.003)
            desk.box("switch",x,2.012,z,.041,.009,.03,.003,3,.087)
            desk.box("cyan" if j%3 else "amber",x+.013,2.018,z,.004,.002,.019)
            desk.box("ivory",x-.038,2.006,z,.009,.001,.028)
    pivot=(8.86,1.898,-1.064)
    desk.box("console",8.907,1.818,-1.05,.423,.128,.365,.032,5)
    desk.box("graphite",9.132,1.811,-1.05,.154,.14,.318,.012)
    desk.box("rubber",8.876,1.886,-1.059,.292,.026,.22,.01,4)
    desk.box("mask",8.874,1.9,-1.064,.246,.004,.038)
    for i in range(11):
        desk.box("white",8.761+i*.021,1.901,-.981,.004,.002,.026)
    stick=Batch()
    stick.rod("inox",pivot,(8.817,2.006,-1.064),.016,20)
    stick.rod("rubber",(8.817,2.006,-1.151),(8.817,2.006,-.989),.026,32)
    stick.rod("red",(8.817,2.006,-.989),(8.817,2.006,-.981),.016)
    stick.emit("cab_master_controller",pivot,axis="Z")
    desk.rod("graphite",(8.542,1.13,-.548),(8.542,1.593,-.548),.076)
    desk.box("console",8.544,1.612,-.548,.492,.139,.527,.061,5)
    desk.box("console",8.309,1.973,-.548,.132,.756,.51,.06,5,.11)
    desk.box("pad",8.267,2.354,-.548,.134,.207,.402,.049,4)
    desk.rod("rubber",(9.535,3.138,-1.205),(9.535,3.138,1.205),.031)
    desk.box("graphite",9.545,3.091,0,.01,.111,2.386)
    desk.emit("cab_partition_desk_seat")
    wall=Batch()
    wall.box("ivory",7.681,3.077,0,.083,.464,2.73)
    wall.box("alloy",7.625,2.877,0,.041,.064,2.716,.009)
    for z,w in ((-.818,1.094),(.948,.834)):
        wall.box("ivory",7.684,1.557,z,.081,.854,w)
        wall.box("inox",7.631,1.197,z,.021,.134,w)
        wall.box("graphite",7.672,2.015,z,.104,.062,w,.009)
        wall.box("rubber",7.672,2.817,z,.095,.058,w,.009)
        for t in BOTH:
            wall.box("graphite",7.672,2.415,z+t*(w/2-.036),.095,.834,.072,.011)
        wall.panel("cab_glass",(7.671,2.415,z),(0,0,1),UP,w-.144,.746)
        wall.rod("inox",(7.606,2.134,z-w/2+.03),(7.606,2.134,z+w/2-.03),.013,16)
    wall.emit("cab_partition")
    door=Batch()
    door.box("alloy",7.749,1.554,.13,.046,.844,.819,.011)
    door.box("alloy",7.749,2.799,.13,.046,.134,.819,.009)
    for s in BOTH:
        door.box("alloy",7.749,2.354,.13+s*.328,.046,.766,.164,.01)
        door.box("rubber",7.748,2.354,.13+s*.245,.039,.758,.029,.005)
        door.box("rubber",7.748,2.354+s*.37,.13,.039,.023,.482,.005)
    door.panel("cab_glass",(7.748,2.354,.13),(0,0,1),UP,.464,.718)
    door.box("graphite",7.719,1.914,.444,.021,.227,.082,.009)
    door.rod("inox",(7.703,1.832,.444),(7.703,1.994,.444),.014)
    door.emit("cab_sliding_door",(7.749,1.13,.13),strokeZ=-.803)



def equipment(motor):
    for sign,label in SIDES:
        x=sign*6.9
        m=Batch()
        m.box("cast",x,.522,0,.542,.25,2.11,.036)
        for s in BOTH:
            m.box("cast",x,.57,s*.864,2.49,.212,.202,.047)
            m.box("graphite",x,.486,s*.974,1.479,.128,.057,.022)
            for y,r in ((.683,.243),(.74,.251),(.799,.239),(.851,.253)):
                m.rod("rubber" if y!=.851 else "cast",(x,y-.032,s*.88),(x,y+.032,s*.88),r,32)
            for d in BOTH:
                u=x+1.05*d
                m.box("cast",u,.431,s*.838,.342,.287,.289,.045,4)
                m.rod("graphite",(u,.43,s*.954),(u,.43,s*1.027),.118,32)
                for i in range(8):
                    a=i*pi/4
                    m.rod("alloy",(u+.084*cos(a),.43+.084*sin(a),s*1.025),
                          (u+.084*cos(a),.43+.084*sin(a),s*1.046),.012,6)
                for t in BOTH:
                    m.tube("graphite",[(u+t*.232+.064*cos(i*pi/8),.426+.005*i,s*.868+.064*sin(i*pi/8))
                                        for i in range(81)],.016,8)
                    m.rod("cast",(u+t*.232,.811,s*.868),(u+t*.232,.85,s*.868),.087,20)
                    m.rod("cast",(u+t*.232,.387,s*.868),(u+t*.232,.433,s*.868),.086,20)
                    m.box("cast",u+t*.191,.415,s*.869,.132,.056,.128,.012)
                m.box("cast",u,.852,s*.868,.625,.054,.147,.023)
                for v,y in ((u-.194*d,.445),(u-.452*d,.745)):
                    m.rod("cast",(v,y,s*.846),(v,y,s*1.05),.046,16)
                    m.rod("alloy",(v,y,s*1.05),(v,y,s*1.063),.024,6)
                    m.rod("cast",(v,.585,s*.902),(v,y,s*.902),.048)
                m.rod("cast",(u+.176*d,.721,s*.865),(u-.176*d,.721,s*.865),.067)
                m.rod("alloy",(u-.194*d,.445,s*1.01),(u-.452*d,.745,s*1.014),.028)
                m.rod("graphite",(u-.322*d,.592,s*1.01),(u-.458*d,.757,s*1.014),.047)
                m.box("cast",u-.364*d,.448,s*.575,.145,.247,.198,.029)
        pivot=m.emit("bogie_"+("rear" if sign<0 else "front"),(x,0,0))
        for d in BOTH:
            w=Batch()
            u=x+d*1.05
            w.rod("graphite",(u,.43,-.904),(u,.43,.904),.098,32)
            for s in BOTH:
                for a,b,r,k in ((.461,.598,.43,"inox"),(.598,.615,.381,"cast"),
                                (.615,.629,.325,"graphite"),(.629,.657,.301,"alloy"),
                                (.657,.689,.188,"cast"),(.266,.326,.278,"alloy")):
                    w.rod(k,(u,.43,s*a),(u,.43,s*b),r,64)
                for i in range(12):
                    a=i*pi/6
                    w.rod("graphite",(u+.237*cos(a),.43+.237*sin(a),s*.656),
                          (u+.237*cos(a),.43+.237*sin(a),s*.662),.014,10)
            w.emit("wheelset_"+label+str(d+2),(u,.43,0),pivot)
    m=Batch()
    # Each side has its own mounting rails, access height and cabinet pitch.
    # Centre X, width, height, outer Z, cover bays, louvre orientation.
    banks=(
        [(-3.75,2.33,.586,1.033,3,"vertical"),(-1.62,1.53,.44,.981,2,"sealed"),
         (.782,2.87,.62,1.084,3,"horizontal"),(3.63,2.098,.498,.953,2,"sealed")],
        [(-4.26,1.19,.491,.965,1,"sealed"),(-2.106,2.68,.609,1.102,3,"horizontal"),
         (.273,1.39,.457,.929,2,"sealed"),(2.094,1.611,.537,1.023,2,"vertical")])
    for s,bank in zip(BOTH,banks):
        for x,w,h,z,n,vent in bank:
            y=.874-h/2
            m.box("service",x,y,s*(z-.341),w,h,.682,.029,4)
            for d in BOTH:
                m.box("cast",x+d*(w/2-.093),.876,s*(z-.34),.077,.067,.808,.011)
            pitch=(w-.048)/n
            for i in range(n):
                u=x+(i-(n-1)/2)*pitch
                m.box("rubber",u,y,s*(z+.003),pitch-.014,h-.048,.014,.006)
                m.box("service",u,y,s*(z+.014),pitch-.031,h-.063,.019,.008)
                if vent!="sealed" and (i!=2 or vent=="vertical"):
                    m.box("rubber",u,y,s*(z+.025),pitch-.19,h-.186,.009)
                    if vent=="horizontal":
                        for j in range(11):
                            m.box("cast",u,y+(j-5)*(h-.204)/10,s*(z+.04),pitch-.18,.016,.031,.005)
                    else:
                        for j in range(16):
                            m.box("graphite",u+(j-7.5)*(pitch-.208)/15,y,s*(z+.046),.018,h-.175,.05,.004)
                else:
                    m.box("graphite",u,y+.057,s*(z+.03),.157,.037,.026,.006)
                    m.box("alloy",u,y+.057,s*(z+.046),.126,.012,.008)
                for d in BOTH:
                    m.box("cast",u+d*(pitch/2-.049),y,s*(z+.037),.023,.091,.029,.005)
                m.box("amber",u+.167,.81,s*(z+.026),.061,.031,.004)
            m.tube("rubber",[(x-w/2,.701,s*(z-.226)),(x-w/2-.066,.421,s*(z-.212)),
                              (x-w/2+.19,.854-h,s*(z-.124)),(x+.29,.854-h,s*(z-.115)),
                              (x+.4,y,s*(z-.115))],.021)
        m.rod("graphite",(-5,.806,s*.234),(5,.806,s*.234),.042)
    for z in (.487,.918):
        m.rod("graphite",(3.203,.567,z),(4.866,.567,z),.201,40)
        for x in (3.387,4.683):
            m.rod("cast",(x,.567,z),(x+.063,.567,z),.214,40)
            m.box("cast",x,.736,z,.064,.351,.15)
        m.tube("copper",[(4.86,.567,z),(4.96,.567,z),(4.996,.612,z),(4.996,.875,z)],.021)
    m.emit("underfloor_equipment")
    m=Batch()
    # AU737 underside follows the transverse roof camber.
    profile=[(3.53,1),(3.79,1),(3.837,.97),(3.864,.924),(3.87,.86),
             (3.87,-.86),(3.864,-.924),(3.837,-.97),(3.79,-1),(3.53,-1)]
    profile.extend((3.619-.089*(i/16)**2,i/16) for i in range(-15,16))
    m.solid("alloy",*[[(x,y,z) for y,z in profile] for x in (-2.19,2.19)])
    for s in BOTH:
        for x in (-1.49,0,1.49):
            m.box("graphite",x,3.691,s*1.001,1.265,.153,.006)
            for i in range(31):
                m.box("roof",x-.6+i*.04,3.691,s*1.007,.014,.155,.012,.003)
        m.box("roof",0,3.873,s*.42,1.472,.007,.815,.003)
        for z in (-.422,.422):
            u=s*1.449
            m.rod("graphite",(u,3.869,z),(u,3.873,z),.377,64)
            for i in range(23):
                dz=(i-11)*.032
                h=(.377**2-dz*dz)**.5
                m.rod("roof",(u-h,3.879,z+dz),(u+h,3.879,z+dz),.006)
            m.rod("alloy",(u,3.873,z),(u,3.889,z),.082,32)
    m.emit("hvac_au737_center")
    if motor:
        m=Batch()
        for s in BOTH:
            for x in (5.8,7.6):
                for i in range(6):
                    m.rod("ivory",(x,3.58+i*.038,s*.511),(x,3.607+i*.038,s*.511),.09 if i%2 else .062)
            m.rod("cast",(5.655,3.822,s*.511),(7.74,3.822,s*.511),.049)
            m.rod("cast",(7.452,3.821,s*.49),(6.18,4.452,s*.065),.049)
            m.rod("cast",(6.18,4.452,s*.065),(7.34,5.047,s*.17),.031)
            m.rod("cast",(6.78,4.155,s*.265),(6.78,4.155,s*.459),.045,24)
            m.rod("inox",(5.88,3.831,s*.511),(6.78,4.155,s*.423),.024,20)
            m.rod("graphite",(7.19,5.145,s*.704),(7.49,5.145,s*.704),.021)
            m.box("graphite",7.34+s*.15,5.155,0,.065,.05,1.493,.011)
            for x in (7.19,7.49):
                m.tube("copper",[(x,5.151,s*.7),(x,5.131,s*.844),(x,5.062,s*.959),(x,4.982,s*1.012)],.016)
        for x,y,z in ((7.45,3.824,.564),(6.18,4.452,.149),(7.34,5.052,.483)):
            m.rod("cast",(x,y,-z),(x,y,z),.061,24)
        for x in (7.19,7.49):
            m.rod("alloy",(7.34,5.05,0),(x,5.142,0),.024)
        m.emit("pantograph_main",(6.7,3.58,0))


if __name__=="__main__":
    assert bpy.app.version==(5,3,1)
    steel.generate(ART)
    for kind in ("lead","mid","car10"):
        bpy.ops.wm.read_factory_settings(use_empty=True)
        xs=[7.41 if kind=="mid" else 6.72,2.47,-2.47,-7.41]
        shell(kind,xs)
        doors(xs)
        saloon(xs,kind=="lead")
        equipment(kind=="mid")
        if kind=="lead": cab()
        export("v3-fleet","e235-v3-"+kind)
