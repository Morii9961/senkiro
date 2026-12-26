"""E235-000 front mask, skirt, coupler and cab, as accepted in v3 R2."""
from kit import BOTH, SIDES, UP, Batch, sin, cos
import body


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


def apron(m):
    # One folded plate, lowered through the coupler throat (exterior.py:215).
    # Separate planar strips at every crease to avoid diagonal triangulation
    # across a non-planar, concave cap.
    stations=[(-1.255,.635,.269),(-1.143,.635,.163),(-.699,.635,.163),
              (-.52,.451,.163),(0,.451,.163),(.52,.451,.163),
              (.699,.635,.163),(1.143,.635,.163),(1.255,.635,.269)]
    def fold(z):
        return 9.732-.348*max(abs(z)-.699,0)-.036*abs(z)
    coupler(m,fold)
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


def cab(car):
    m=Batch()
    # Rounded lip and reveal. No opaque face across the windscreen.
    def rim(x,y,w,h,r):
        return body.rim(car["nose"],x,y,w,h,r)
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
    display.plate((9.783,2.109,1.085),(0,0,-1),.174,.087,(1024,1280,512,256))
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


def build(car):
    if car.get("nose"):
        cab(car)
