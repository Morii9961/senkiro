"""Exterior fittings. Print coordinates refer to the original 2048 px atlas in art.ps1."""
from kit import BOTH, Batch, V, cos, sin, pi


def print_plate(m,center,right,w,h,rect):
    x,y,a,b=rect
    m.face("labels",[V(center)+V(right)*((u-.5)*w)+V((0,(v-.5)*h,0))
                     for u,v in ((0,0),(1,0),(1,1),(0,1))],
           [((x+3+(a-6)*u)/2048,1-(y+3+(b-6)*(1-v))/2048)
            for u,v in ((0,0),(1,0),(1,1),(0,1))])


def leaf(m,c,d,s):
    for side in BOTH:
        z=1.455 if side>0 else 1.415
        print_plate(m,(c,1.863,s*z),(s*side,0,0),.242,.061,(0,1280,1024,256))
    # Keep all moving trim inside the pocket between the two fixed seals.
    for a in (-.304,.304):
        m.box("inox",c+a,2.055,s*1.454,.009,1.823,.004,.0016,3)
    for y in (1.15,2.961):
        m.box("inox",c,y,s*1.454,.601,.012,.004,.0015,3)
    m.box("frit",c-d*.318,2.055,s*1.454,.013,1.832,.005,.002,4)
    m.box("amber",c-d*.284,2.335,s*1.454,.012,1.195,.002)
    for u in (-.27,.27):
        for y in (1.18,2.937):
            m.rod("seam",(c+u,y,s*1.453),(c+u,y,s*1.456),.006,12)


def bay_trim(m,a,b,s,panes):
    # Beaded weld, waist break and rolled lower flange stop at each doorway.
    u=(a+b)/2
    for k,y,z,h,d in (("seam",1.898,1.47,.007,.002),
                      ("inox",1.887,1.471,.015,.007),
                      ("seam",1.872,1.47,.004,.002),
                      ("inox",1.154,1.471,.009,.006),
                      ("seam",2.961,1.47,.005,.002)):
        m.box(k,u,y,s*z,b-a,h,d,min(h,d)*.44,4)
    for x,w in panes:
        for t in BOTH:
            m.box("seam",x+t*(w/2+.004),1.507,s*1.47,.003,.687,.002,.0008)
    if len(panes)==2:
        x=panes[0][0]+panes[0][1]/2+.02
        m.box("inox",x,2.42,s*1.47,.024,.972,.01,.003,4)
        for d in BOTH:
            m.box("rubber",x+d*.015,2.42,s*1.47,.005,.962,.006,.002)
        for y in (1.96,2.88):
            m.rod("cast",(x,y,s*1.472),(x,y,s*1.475),.005,10)


def sides(m,s,kind,xs):
    row={"lead":0,"mid":1,"car10":2}[kind]*256
    def label(x,y,z,w,h,rect):
        print_plate(m,(x,y,s*z),(s,0,0),w,h,rect)
    label(-3.92,1.438,1.472,.706,.141,(0,row,1280,256))
    for i,x in enumerate(xs):
        for d in BOTH:
            m.box("brushed",x+d*.679,2.053,s*1.471,.027,1.846,.007,.0025,4)
            m.box("inox",x+d*.663,2.051,s*1.472,.006,1.841,.005,.002,4)
        m.box("inox",x,2.985,s*1.473,1.302,.011,.004,.0018)
        for j in range(3):
            m.box("inox",x,1.133,s*(1.409+.024*j),1.302,.004,.011,.001)
        label(x+.783,2.993,1.473,.111,.111,(256*i,768,256,256))
        if kind=="car10":
            label(x,3.109,1.477,.399,.099,(1024,768,1024,256))
        if i in (0,3):
            # Recessed double lens, retaining ring, ribs and fixing screws.
            u=x+(-1 if i==0 else 1)*1.047
            m.box("frit",u,3.104,s*1.471,.209,.085,.004,.0018)
            m.box("inox",u,3.104,s*1.473,.196,.078,.003,.001)
            for j,k in enumerate(("red","amber")):
                v=u+(j-.5)*.079
                m.box("rubber",v,3.104,s*1.475,.078,.064,.003,.001)
                m.box(k,v,3.104,s*1.479,.069,.053,.011,.005,5)
                for t in range(7):
                    m.box(k,v-.024+.008*t,3.104,s*1.485,.002,.043,.002,.0008)
            for d in BOTH:
                m.rod("cast",(u+d*.089,3.104,s*1.474),(u+d*.089,3.104,s*1.476),.004,10)
        if i in (1,2):
            u=x-.906
            m.box("seam",u,1.44,s*1.471,.218,.178,.003,.001)
            m.box("alloy",u,1.44,s*1.473,.207,.168,.003,.001)
            m.box("rubber",u,1.402,s*1.475,.079,.029,.002)
            m.box("red",u,1.402,s*1.477,.055,.013,.005,.002)
            label(u,1.475,1.476,.191,.048,(1024,1024,1024,256))
    for x in (xs[-1]-.928,xs[0]-.937):
        label(x,2.746,1.472,.299,.10,(1280,row,768,256))
    access=xs[-1]-.929 if kind=="lead" else xs[0]+.937
    label(access,2.59,1.472,.246,.123,(0,1536,1024,512))
    label(-9.204 if kind=="lead" else (8.444 if kind=="car10" else 9.204),
          2.717,1.469,.358,.09,(0,1024,1024,256))


def crew(m,s):
    for x in (8.064,8.674):
        m.box("rubber",x,2.12,s*1.471,.012,1.963,.004)
        u=x+(.041 if x>8.4 else -.021)
        m.tube("inox",[(u,y,s*z) for y,z in ((1.295,1.468),(1.295,1.499),
            (1.301,1.516),(1.322,1.522),(2.242,1.522),(2.263,1.516),
            (2.269,1.499),(2.269,1.468))],.012,20)
        for y in (1.295,2.269):
            m.rod("inox",(u,y,s*1.468),(u,y,s*1.481),.028,24)
    m.box("frit",8.37,3.099,s*1.471,.617,.012,.004)
    m.box("inox",8.189,1.771,s*1.473,.109,.164,.008,.003)
    m.box("graphite",8.189,1.817,s*1.479,.084,.026,.008,.003)
    m.rod("inox",(8.189,1.743,s*1.477),(8.189,1.743,s*1.484),.021,24)
    m.box("rubber",8.189,1.743,s*1.485,.004,.022,.004)
    m.box("cast",8.368,1.002,s*1.394,.575,.189,.03,.009)
    for y in (.916,1.094):
        m.box("inox",8.368,y,s*1.429,.575,.022,.09,.005)
    for i in range(22):
        m.box("graphite",8.111+i*.0245,.93,s*1.431,.01,.007,.077,.002)
    for y in (2.014,2.826):
        m.box("inox",9.106,y,s*1.47,.684,.019,.008,.004)
    m.box("rubber",9.052,2.42,s*1.47,.049,.813,.007,.003)
    m.box("inox",9.052,2.42,s*1.475,.029,.81,.006,.002)
    m.box("graphite",9.1,1.581,s*1.472,.51,.239,.006,.002)
    for i in range(8):
        m.box("alloy",9.1,1.485+i*.027,s*1.479,.491,.012,.023,.004,4)


def roof(m,lead):
    for s in BOTH:
        for x in (-1.942,-.742,.742,1.942):
            m.box("seam",x,3.566,s*.999,.182,.056,.146,.008,4)
            m.box("inox",x,3.589,s*1.042,.143,.012,.13,.004)
            for d in BOTH:
                m.rod("cast",(x+d*.048,3.595,s*1.08),(x+d*.048,3.612,s*1.08),.015,6)
        # Walking strips sit on the roof camber, away from the pantograph feet.
        for x in (-8.6,-7.3,-6,-4.7,-3.4,3.4,4.7,6,7.3,8.6):
            def rib(k,u,w,z,h):
                m.solid(k,*[[(a,3.62-.09*b*b+t,s*b) for b,t in
                              ((z-.112,0),(z+.112,0),(z+.112,h),(z-.112,h))]
                            for a in (u-w/2,u+w/2)])
            rib("seam",x,1.28,.932,.013)
            for i in range(31):
                rib("roof",x-.60+i*.04,.019,.932,.018)
        m.box("seam",-.12,3.394,s*1.41,19.18,.018,.059,.006)
        m.box("inox",-.12,3.407,s*1.433,19.18,.034,.012,.004)
        for i in range(27):
            u=-9.48+i*.71
            m.box("alloy",u,3.383,s*1.423,.048,.039,.032,.005)
            m.rod("cast",(u,3.38,s*1.435),(u,3.38,s*1.443),.008,6)
    if not lead: return
    for x in (5.21,8.35):
        m.box("graphite",x,3.622,0,.531,.042,.354,.018,4)
        m.box("alloy",x,3.661,0,.482,.057,.307,.017,4)
        for s in BOTH:
            for d in BOTH:
                m.rod("cast",(x+s*.19,3.686,d*.11),(x+s*.19,3.702,d*.11),.014,6)
        m.rod("ivory",(x,3.68,0),(x,3.802,0),.108,32,.059)
        m.box("ivory",x,3.893,0,.105,.268,.082,.026,6)
        m.box("ivory",x-.147,4.029,0,.399,.081,.084,.031,8)
        m.box("seam",x-.171,3.985,0,.263,.009,.066,.003)
        m.tube("graphite",[(x+.09,3.688,0),(x+.27,3.679,0),(x+.32,3.626,0)],.013)
    m.box("graphite",6.654,3.62,0,.903,.049,.577,.021)
    m.box("ivory",6.654,3.683,0,.872,.132,.548,.061,8)
    m.box("ivory",6.654,3.738,0,.737,.078,.442,.038,8)
    for s in BOTH:
        m.rod("alloy",(4.964,3.602,s*.475),(8.612,3.602,s*.475),.016,16)
        for x in (5.1,6.14,7.37,8.46):
            m.box("inox",x,3.606,s*.475,.03,.041,.086,.009)


def coupler(m,fold):
    m.box("graphite",9.774,.521,0,.249,.124,.404,.013,5)
    m.box("seam",9.906,.518,0,.025,.107,.374,.01)
    for i in range(11):
        z=-.154+i*.0308
        m.rod("rubber",(9.915,.526,z),(9.928,.526,z),.012,16)
        m.rod("copper",(9.928,.526,z),(9.932,.526,z),.006,12)
    for s in BOTH:
        # Recessed lids on sloping skirt wings, with folded top and lower edges.
        for h,z0,z1,y in ((.251,.744,1.193,.409),(.031,.723,1.22,.589),
                          (.022,.733,1.131,.221)):
            m.solid("apron",*[[(fold(z)+t,v,s*z) for z,v in
                         ((z0,y-h/2),(z1,y-h/2),(z1,y+h/2),(z0,y+h/2))]
                        for t in (.001,.016)])
            for z in (z0,z1):
                m.rod("cast",(fold(z),y-h/2,s*z),(fold(z),y+h/2,s*z),.009)
            for d in BOTH:
                v=y+d*h/2
                m.rod("seam",(fold(z0)+.015,v,s*z0),(fold(z1)+.015,v,s*z1),.006,16)
        for z in (.779,1.158):
            for y in (.313,.51):
                m.rod("graphite",(fold(z)+.01,y,s*z),(fold(z)+.024,y,s*z),.021,24)
                m.rod("alloy",(fold(z)+.023,y,s*z),(fold(z)+.034,y,s*z),.013,6)
        for y in (.229,.385):
            m.rod("cast",(9.718,y,s*.624),(9.744,y,0),.012,16)
        m.tube("rubber",[(9.757,.761,s*.406),(9.807,.707,s*.42),
                          (9.817,.591,s*.448),(9.792,.526,s*.493),
                          (9.73,.538,s*.533),(9.615,.662,s*.538)],.026,16)
        m.rod("alloy",(9.794,.676,s*.43),(9.846,.676,s*.43),.041,8)
        m.rod("red",(9.848,.676,s*.43),(9.848,.772,s*.47),.014,12)
        m.rod("inox",(9.617,.662,s*.538),(9.617,.795,s*.538),.043,8)
