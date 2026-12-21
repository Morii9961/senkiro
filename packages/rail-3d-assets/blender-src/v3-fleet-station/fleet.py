"""Rebuild the three integrated cars from rail-top coordinates."""
import sys
from pathlib import Path
sys.dont_write_bytecode=True
sys.path.insert(0,str(Path(__file__).parent))
from kit import *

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
    m.face("train_glass",inner)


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
                for z in (1.417,1.453):
                    m.box("amber",x+d*.041,1.85,s*z,.019,1.23,.001)
                    m.box("ivory",c,1.875,s*z,.21,.074,.001)
                    for j in range(3):
                        m.box("red",c-.07+.07*j,1.875,s*(z+(.0008 if z>1.43 else -.0008)),.04,.009,.0004)
                m.emit(f"door_{side}{i}_{letter}",(c,1.13,s*1.435),strokeX=d*.65,castShadow=True)
            frames.panel("door",(x,3.117,s*1.475),(s,0,0),UP,1.3,.27)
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
                for z in (1.387,1.465):
                    frames.box("rubber",x+d*.657,2.055,s*z,.014,1.85,.017)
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
    m.solid("roof",*[[(x,y,z) for y,z in section] for x in (-9.75,end)])
    windows=Batch()
    for s,side in SIDES:
        m.box("green",mid,3.31,s*1.444,length,.12,.06,.009)
        m.box("inox",mid,3.395,s*1.407,length,.029,.037,.008)
        m.box("alloy",mid,1.021,s*1.40,length,.19,.119,.036,4)
        m.box("graphite",mid,.924,s*1.376,length,.038,.074,.014)
        def wall(a,b,low=1.13,high=3.25):
            if b<=a: return
            for k,z,t in (("brushed",1.47,.01),("ivory",1.385,.04)):
                # Leave 1 mm for flush displays and the cab door beads.
                if k=="brushed" and (high>2.91 or a>=8):
                    z-=.0005
                    t-=.001
                m.box(k,(a+b)/2,(low+high)/2,s*z,b-a,high-low,t)
        def bay(a,b,panes):
            p=a
            for x,w in panes:
                l,r=x-w/2,x+w/2
                wall(p,l)
                wall(l,r,1.13,1.93)
                wall(l,r,2.91,3.25)
                side_window(windows,x,s,w,1.474)
                windows.box("inox",x,1.924,s*1.357,w,.027,.042,.007)
                p=r
            wall(p,b)
        bay(-9.75,-8.06,[(-9.204,.948)])
        for i,(a,b) in enumerate(zip(xs,xs[1:])):
            x=(a+b)/2
            w=1.56 if a-b<4.5 else 2.06
            u=(w-.04)*.6
            bay(b+.65,a-.65,[(x-w/2+u/2,u),(x+(u+.04)/2,w-u-.04)])
            m.panel("destination",(x,3.099,s*1.475),(s,0,0),UP,.63,.155)
        panes={"lead":[(8.367,.51),(9.106,.76)],"car10":[(8.444,.74),(9.364,.74)],
               "mid":[(9.204,.948)]}[kind]
        bay(xs[0]+.65,end,panes)
        if kind=="lead":
            for x in (8.064,8.674):
                m.box("rubber",x,2.121,s*1.4745,.012,1.964,.001)
            m.box("inox",8.195,1.817,s*1.474,.144,.033,.002)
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
                path=[(u+.064*cos(i*pi/16),y-.061+.064*sin(i*pi/16),s*.693) for i in range(-1,34)]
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

def cab():
    m=Batch()
    # Rounded face loft. One wrap-around border surrounds an open windscreen.
    def profile(x,y,w,h,r):
        return [(x,y+v,-u) for u,v in outline(w,h,r,14)]
    a=profile(9.59,2.257,2.95,2.68,.288)
    b=profile(9.742,2.257,2.922,2.68,.295)
    c=profile(9.811,2.257,2.83,2.61,.284)
    d=profile(9.82,2.334,2.439,2.083,.167)
    e=profile(9.816,2.358,2.321,1.167,.096)
    m.join("brushed",a,b)
    for p,q in ((b,c),(c,d)):
        for j in range(len(p)):
            pts=[p[j-1],p[j],q[j],q[j-1]]
            m.face("front",pts,[((1.5-z)/1.5,(y-.911)/2.69) for x,y,z in pts])
    m.join("mask",d,e)
    m.join("mask",e,profile(9.777,2.358,2.321,1.167,.096))
    m.face("train_glass",profile(9.777,2.358,2.321,1.167,.096))
    # Side returns, desk fascia and canopy stop the view leaking around the mask.
    for s,side in SIDES:
        m.box("mask",9.668,2.32,s*1.259,.159,2.197,.36,.078,5)
        for name,y in (("head",3.154),("tail",3.045)):
            bank=Batch()
            for j in range(5):
                z=s*(.762+j*.071)
                bank.rod("alloy",(9.81,y,z),(9.818,y,z),.033,24)
                bank.rod(name,(9.818,y,z),(9.82,y,z),.026,24)
            bank.emit(f"light_{name}_{side}")
        m.box("mask",9.811,3.107,s*.902,.012,.243,.418,.005)
        m.box("mask",9.77,2.361,s*1.083,.034,1.19,.035,.009)
        w=Batch()
        p=(9.789,1.733,s*.833)
        w.rod("cast",(9.746,p[1],p[2]),p,.041)
        for offset in (0,.025):
            w.rod("graphite",(p[0],p[1]+offset,p[2]),(9.795,1.896+offset,s*.396),.009)
        w.rod("rubber",(9.799,1.852,s*.036),(9.799,1.938,s*.91),.014)
        w.emit("cab_wiper_"+("left" if s<0 else "right"),p)
        # Angled skirt with removable access covers and grab irons.
        m.solid("alloy",*[[(x,y,s*z) for x,z in [(9.22,.344),(9.765,.344),(9.758,1.07),(9.49,1.368),(9.22,1.37)]]
                          for y in (.327,.944)])
        for u in (.426,.969):
            for h in (.471,.812):
                m.rod("cast",(9.769,h,s*u),(9.782,h,s*u),.016,8)
        m.box("roof",9.767,.642,s*.695,.012,.431,.58,.005)
        for y in (.49,.77):
            m.rod("graphite",(9.771,y,s*.555),(9.771,y,s*.845),.016)
        m.box("rubber",9.548,.306,s*.792,.449,.049,.889,.021)
        m.box("cast",9.611,.814,s*.234,.29,.143,.102,.02)
        m.tube("rubber",[(9.61,.78,s*.231),(9.707,.546,s*.217),(9.577,.376,s*.21),(9.471,.404,s*.146)],.028)
    m.rod("cast",(9.18,.746,0),(9.853,.746,0),.116,24)
    m.box("cast",9.893,.746,0,.17,.245,.321,.029)
    m.box("rubber",9.98,.746,0,.009,.138,.143,.004)
    m.rod("inox",(9.965,.69,.105),(10,.69,.105),.036)
    m.box("mask",9.692,1.428,0,.172,.694,2.5,.053)
    m.box("mask",9.679,3.179,0,.18,.488,2.481,.057)
    m.box("roof",9.63,3.415,0,.24,.091,2.427,.035)
    m.box("green",9.66,1.027,0,.19,.24,2.35,.04)
    m.emit("cab_front_assembly")
    display=Batch()
    display.panel("destination",(9.819,3.158,0),(0,0,-1),UP,1.292,.332)
    display.emit("sign_dest_front")
    desk=Batch()
    desk.box("console",9.44,1.571,0,.529,.862,2.631,.065,4)
    desk.box("graphite",9.31,1.988,0,.67,.11,2.594,.041,4)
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
    for j in range(10):
        z=.244+j*.092
        desk.box("mask",9.221,2.074,z,.169,.07,.082,.012)
        desk.box(["cyan","amber","green","white"][j%4],9.19,2.115,z,.047,.023,.055,.006)
        desk.rod("graphite",(9.25,2.101,z),(9.25,2.142,z),.019)
    for j in range(6):
        desk.box("cast",9.034,2.043,-.55+.094*j,.08,.034,.081,.009)
        desk.box(["white","red","amber"][j%3],9.034,2.071,-.55+.094*j,.055,.021,.062,.007)
    pivot=(9.02,2.061,-1.029)
    desk.box("rubber",9.045,2.03,-.973,.283,.124,.321,.028)
    for i in range(11):
        desk.box("white",8.944+i*.021,2.094,-.854,.005,.004,.042)
    stick=Batch()
    stick.rod("inox",pivot,(8.944,2.18,-1.029),.021)
    stick.rod("rubber",(8.944,2.18,-1.122),(8.944,2.18,-.936),.034,24)
    stick.rod("red",(8.944,2.18,-.937),(8.944,2.18,-.924),.024)
    stick.emit("cab_master_controller",pivot,axis="Z")
    desk.rod("graphite",(8.542,1.13,-.548),(8.542,1.593,-.548),.076)
    desk.box("console",8.544,1.612,-.548,.492,.139,.527,.061,5)
    desk.box("console",8.309,1.973,-.548,.132,.756,.51,.06,5,.11)
    desk.box("pad",8.267,2.354,-.548,.134,.207,.402,.049,4)
    desk.rod("rubber",(9.535,2.935,-1.105),(9.535,2.935,1.105),.039)
    desk.box("graphite",9.545,2.884,0,.01,.125,2.183)
    for z,w in ((-.796,1.135),(1.013,.694),(.212,.81)):
        for y,h in ((1.541,.822),(3.085,.339)):
            desk.box("ivory",7.669,y,z,.075,h,w)
        desk.box("graphite",7.669,2.435,z+w/2,.086,.966,.058,.012)
        desk.panel("train_glass",(7.67,2.435,z),(0,0,1),UP,w,.966)
    desk.box("inox",7.608,1.85,.515,.053,.19,.027,.012)
    desk.emit("cab_partition_desk_seat")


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
    for s in BOTH:
        for i in range(5):
            u=-4.16+2.08*i
            m.box("cast",u,.612,s*.816,1.97,.556,.826,.042)
            for t in BOTH:
                v=u+t*.484
                m.box("graphite",v,.599,s*1.233,.933,.483,.023,.01)
                m.box("roof",v,.599,s*1.25,.892,.451,.02,.007)
                if i in (1,3):
                    m.box("cast",v,.601,s*1.261,.677,.301,.009,.004)
                    for j in range(12):
                        m.box("alloy",v-.296+j*.054,.604,s*1.278,.012,.288,.029,.005)
                for j in range(9 if i not in (1,3) else 0):
                    m.box("graphite",v,.461+.034*j,s*1.264,.658,.014,.017)
                m.box("amber",v+.366,.769,s*1.262,.065,.042,.005)
                m.rod("inox",(v-.364,.513,s*1.271),(v-.364,.691,s*1.271),.012)
            m.tube("rubber",[(u-.92,.74,s*1.206),(u-.98,.392,s*1.256),(u-.73,.278,s*1.259),
                             (u+.78,.279,s*1.257),(u+.941,.482,s*1.21)],.019)
        m.rod("graphite",(-5,.806,s*.304),(5,.806,s*.304),.042)
    m.emit("underfloor_equipment")
    m=Batch()
    m.box("graphite",0,3.645,0,4.082,.155,1.862,.056)
    m.box("alloy",0,3.816,0,3.99,.377,1.789,.102,5)
    for s in BOTH:
        for i in range(64):
            m.box("graphite",-1.811+.0575*i,3.838,s*.891,.033,.178,.019,.007)
        for x in (.578,1.435):
            u=s*x
            m.rod("graphite",(u,3.997,0),(u,4.009,0),.372,48)
            for i in range(19):
                z=(i-9)*.038
                h=(.372**2-z*z)**.5
                m.rod("roof",(u-h,4.018,z),(u+h,4.018,z),.009)
            m.rod("alloy",(u,4.006,0),(u,4.036,0),.087,24)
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
            m.rod("inox",(5.88,3.831,s*.452),(6.78,4.168,s*.232),.024)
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
    for kind in ("lead","mid","car10"):
        bpy.ops.wm.read_factory_settings(use_empty=True)
        xs=[7.41 if kind=="mid" else 6.72,2.47,-2.47,-7.41]
        shell(kind,xs)
        doors(xs)
        saloon(xs,kind=="lead")
        equipment(kind=="mid")
        if kind=="lead": cab()
        export("v3-fleet","e235-v3-"+kind)
