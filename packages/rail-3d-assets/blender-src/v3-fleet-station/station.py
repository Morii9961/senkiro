"""Modular platform at walking surface zero, bridge at railhead zero."""
import sys
from pathlib import Path
sys.dont_write_bytecode=True
sys.path.insert(0,str(Path(__file__).parent))
from kit import *

PALETTE.update({
    "concrete":("a6a49e",.01,.84),"slate":("777a78",.01,.78),
    "paver":("bab7ad",0,.8),"clay":("afa99e",0,.78),"sand":("c5c0b7",0,.82),
    "tactile":("ffbf19",.03,.48),"rail_glass":("6cb3bf",.21,.15,.33),
    "enamel":("e4e2d7",.25,.39),"paint":("527776",.32,.46),
    "beam":("496675",.48,.5),"zinc":("9ea6a8",.69,.47),
    "barrier":("c3c9bf",.33,.58),"ballast":("615f5e",0,.91),
})


def deck(stair):
    paving,edge,guidance=Batch(),Batch(),Batch()
    # Complete rows stop exactly at the opening. No slab across the portal.
    for s in BOTH:
        z=s*2.55
        paving.box("concrete",0,-.282,z,12,.478,2.1,.018)
        paving.box("slate",0,-.766,s*2.934,12,.61,.391,.023)
        paving.box("graphite",0,-.502,s*3.552,12,.081,.096,.008)
        edge.box("enamel",0,-.083,s*3.568,12,.132,.064,.006)
        for i in range(20):
            x=-5.7+.6*i
            edge.box("ivory",x,-.023,s*3.449,.596,.046,.296,.0029)
            for j in range(6):
                edge.box("rubber",x,.0004,s*(3.332+.036*j),.587,.002,.009)
            edge.box("graphite",x,-.029,s*3.15,.6,.024,.299)
            for j in range(16):
                edge.box("zinc",x-.28125+j*.0375,-.009,s*3.15,.021,.018,.293,.003)
            for t in BOTH:
                edge.box("alloy",x,-.007,s*(3.15+t*.139),.599,.016,.017)
        # JIS T 9251 profile: 5 mm high, 12/22 mm truncated dots, 75 mm rib pitch.
        for i in range(40):
            x=-5.85+i*.3
            for z0 in (2.85,2.55):
                guidance.box("tactile",x,-.023,s*z0,.298,.046,.298,.0029)
            for j in range(5):
                for k in range(5):
                    u=x+(j-2)*.06
                    v=s*(2.85+(k-2)*.06)
                    guidance.rod("tactile",(u,0,v),(u,.005,v),.011,12,.006)
            for j in range(4):
                z=s*(2.55+(j-1.5)*.075)
                guidance.solid("tactile",*[[(x+u,h,z-v) for u,v in outline(w,d,d*.47,4)]
                    for h,w,d in ((0,.288,.027),(.005,.278,.017))])
    for a,b in ([(-6,-4.5),(3.3,6)] if stair else [(-6,6)]):
        paving.box("concrete",(a+b)/2,-.282,0,b-a,.478,3)
    for i in range(40):
        x=-5.85+i*.3
        for j in range(16):
            z=-2.25+j*.3
            if stair and -4.5<x<3.3 and abs(z)<1.5: continue
            k=("paver","clay","paver","sand","paver")[(i*7+j*j+i*j)%5]
            paving.box(k,x,-.023,z,.297,.046,.297,.0029,3)
    paving.emit("paving",bevelM=.0029)
    edge.emit("edge_grates")
    guidance.emit("tactile_tiles")


def canopy(stair):
    steel,roof,service,lamps=Batch(),Batch(),Batch(),Batch()
    for x in ([-5.22,4.89] if stair else [-3,3]):
        for axis in ((-1.762,1.762) if stair and x>0 else (0,)):
            steel.box("concrete",x,.121,axis,.515,.242,.514,.018)
            steel.box("paint",x,.263,axis,.463,.067,.447,.008)
            steel.box("enamel",x,1.966,axis,.286,3.411,.228,.014)
            steel.box("paint",x,3.63,axis,.432,.171,.447,.012)
            for s in BOTH:
                steel.box("enamel",x,1.971,axis+s*.126,.329,3.351,.024,.003)
                steel.box("paint",x,.504,axis+s*.141,.334,.422,.012)
                steel.box("paint",x,3.285,axis+s*.141,.334,.544,.012)
                for y in (.344,.48,.652,3.095,3.215,3.332,3.482):
                    for d in BOTH:
                        steel.rod("zinc",(x+d*.117,y,axis+s*.144),(x+d*.117,y,axis+s*.164),.019,8)
                for d in BOTH:
                    steel.rod("cast",(x+d*.177,.275,axis+s*.178),(x+d*.177,.324,axis+s*.178),.024,6)
                steel.rod("enamel",(x,2.996,axis+s*.112),(x,3.722,axis+s*1.353),.059,8)
        for s in BOTH:
            steel.box("paint",x,3.729,s*1.74,.219,.143,3.48,.006)
            for j in range(10):
                a=j*.345
                b=a+.345
                steel.rod("enamel",(x,3.754 if j%2 else 4.045+.11*a,s*a),
                          (x,3.754 if not j%2 else 4.045+.11*b,s*b),.036,8)
                steel.rod("zinc",(x-.128,3.728,s*b),(x+.128,3.728,s*b),.021,8)
    for s in BOTH:
        for j in range(8):
            z=.219+j*.4375
            roof.box("beam",0,4.038+z*.11,s*z,12,.127,.082,.006)
            roof.box("enamel",0,3.983+z*.11,s*z,12,.022,.159,.003)
        for j in range(80):
            x=-5.925+.15*j
            def strip(a,b,h):
                roof.face("zinc",[(x+a,4.12+h,0),(x+b,4.12+h,0),
                                  (x+b,4.508+h,s*3.52),(x+a,4.508+h,s*3.52)])
            strip(-.075,-.032,0)
            strip(-.032,-.018,.024)
            strip(-.018,.018,.042)
            strip(.018,.032,.024)
            strip(.032,.075,0)
            for a,h,b in ((-.032,0,.024),(-.018,.024,.042),(.018,.024,.042),(.032,0,.024)):
                roof.face("zinc",[(x+a,4.12+h,0),(x+a,4.12+b,0),(x+a,4.508+b,s*3.52),(x+a,4.508+h,s*3.52)])
        roof.box("paint",0,4.384,s*3.518,12,.337,.067,.009)
        roof.box("enamel",0,4.237,s*3.551,12,.041,.036,.005)
        for x in (-4.5,-1.5,1.5,4.5):
            z=s*2.386
            lamps.box("enamel",x,3.516,z,1.455,.078,.288,.009)
            for d in BOTH:
                lamps.rod("zinc",(x+.527*d,3.545,z),(x+.527*d,4.337,z),.013)
                lamps.rod("lamp",(x-.64,3.421,z+d*.064),(x+.64,3.421,z+d*.064),.017,16)
                lamps.box("ivory",x+d*.661,3.435,z,.047,.113,.229,.009)
            lamps.box("zinc",x,3.456,z,1.36,.018,.278,.007)
    # Longitudinal ladder, clipped cables and inspection pipes.
    for s in BOTH:
        service.box("zinc",0,3.795,-1.847+s*.248,12,.136,.024,.004)
        service.rod("zinc",(-6,3.857,1.88+.076*s),(6,3.857,1.88+.076*s),.033,16)
    for i in range(48):
        x=-5.875+i*.25
        service.box("zinc",x,3.747,-1.847,.047,.029,.488)
        if i%4==0:
            service.rod("zinc",(x,3.737,-1.619),(x,4.289,-1.619),.011)
            service.rod("zinc",(x,3.824,1.751),(x,3.824,2.023),.02)
    for j in range(9):
        z=-2.04+.048*j
        service.rod("rubber" if j%4 else "copper",(-6,3.785,z),(6,3.785,z),.02)
    for s in BOTH:
        x=2.562*s
        service.rod("zinc",(x,3.541,s*2.873),(x,4.436,s*2.873),.021)
        service.rod("cast",(x,3.534,s*2.862),(x,3.377,s*3.032),.068,24,.164)
        service.rod("rubber",(x,3.377,s*3.032),(x,3.372,s*3.038),.145,24)
    steel.emit("riveted_truss")
    roof.emit("standing_seam_roof")
    lamps.emit("twin_fluorescents")
    service.emit("cable_tray_pipes_pa")


def sockets():
    m=Batch()
    for z in (.864,-.842):
        m.box("enamel",0,3.632,z,12,.085,.111,.006)
        for x in (-5.6,-1.948,1.948,5.6):
            m.rod("zinc",(x,3.659,z),(x,4.206,z),.02)
    for key,x,z in (("atos",0,.864),("clock",1.902,.864),("timing",4.028,.864),
                    ("station_sign",0,-.842),("repeater",-4.061,.864)):
        node("socket_"+key,(x,3.5895,z))
    for key,pos in {"column_sign":(-3,2.18,.138),"telespi":(3,1.569,.138),
                    "stop_button":(-3,1.218,.138),"vending":(-4.587,0,0),
                    "bench":(0,0,0),"bins":(4.806,0,0),"rack":(-1,4.013,-1.221)}.items():
        node("socket_"+key,pos)
    m.emit("hanger_rails")


def stairs():
    well,steps,rail,esc=Batch(),Batch(),Batch(),Batch()
    for s in BOTH:
        well.box("slate",-.6,-2.155,s*1.569,7.8,4.31,.138)
        well.box("rubber",-.6,-4.224,0,7.8,.16,3)
        well.box("slate",-.6+s*3.958,-2.227,0,.116,4.045,3)
        rail.box("inox",-.6,.088,s*1.524,7.941,.176,.061,.011)
        rail.rod("inox",(-4.537,1.11,s*1.524),(3.355,1.11,s*1.524),.032,16)
        for i in range(9):
            x=-4.52+.98*i
            rail.rod("inox",(x,0,s*1.524),(x,1.11,s*1.524),.025,16)
            if i!=8:
                rail.box("rail_glass",x+.49,.583,s*1.524,.934,.889,.014,.005)
    for y in (.19,.608,1.11):
        rail.rod("inox",(-4.52,y,-1.525),(-4.52,y,1.525),.029,16)
    for z in (-1.484,1.484):
        well.box("enamel",-.61,-1.944,z,7.72,.054,.055)
        well.box("lamp",-.61,-1.968,z,7.68,.027,.05)
    for z in (-1.437,.142):
        rail.rod("inox",(3.298,.896,z),(-3.902,-2.944,z),.026,16)
        for i in range(7):
            rail.rod("inox",(3.298-i*1.2,-.14-i*.64,z),(3.298-i*1.2,.897-i*.64,z),.022)
    for j in range(24):
        x=3.15-.3*j
        y=-.16*(j+1)
        steps.box("paver",x,y-.094,-.65,.3,.188,1.7,.004)
        for i in range(3):
            steps.box("rubber",x-.121+.023*i,y+.001,-.65,.012,.003,1.685)
        steps.box("amber",x-.138,y-.005,-.65,.017,.013,1.694)
        esc.box("graphite",x,y-.1,.85,.3,.2,1.028,.004)
        esc.box("rubber",x+.151,y-.077,.85,.004,.15,1.009)
        esc.box("tactile",x+.146,y+.004,.85,.014,.012,1.016,.002)
        for i in range(36):
            esc.box("zinc",x-.006,y+.005,.381+i*.0268,.284,.01,.012)
            esc.box("cast",x+.155,y-.075,.381+i*.0268,.007,.138,.009)
        for s in BOTH:
            esc.box("tactile",x,y+.005,.85+s*.493,.298,.011,.023)
    steps.box("slate",-4.2,-3.905,0,.6,.13,3)
    for z in (.269,1.432):
        a=(3.296,0,z)
        b=(-3.9,-3.84,z)
        esc.rod("zinc",a,b,.087,8)
        esc.face("rail_glass",[a,b,(-3.9,-2.954,z),(3.296,.886,z)])
        # Tangent return around the newel, with a stainless guide and entry boot.
        arc=[(3.833+.365*cos(t),.521+.365*sin(t),z)
             for i in range(49) for t in [pi/2-i*pi/48]]
        esc.face("rail_glass",[(3.296,.886,z),(3.296,.156,z),*arc[::-1]])
        path=[(-4.12,-3.812,z),(-4.219,-3.383,z),(-4.186,-3.124,z),
              (-3.9,-2.954,z),(3.296,.886,z),*arc,(3.644,.156,z)]
        esc.tube("rubber",path,.046,24)
        esc.tube("inox",[(3.296,.83,z)]+[(3.833+.309*cos(t),.521+.309*sin(t),z)
                  for i in range(49) for t in [pi/2-i*pi/48]],.014,16)
        esc.box("inox",3.536,.119,z,.475,.238,.153,.047,6)
        esc.box("graphite",3.78,.151,z,.033,.134,.128,.015,5)
        esc.box("red",3.794,.064,z,.009,.023,.061,.004)
    esc.box("alloy",3.677,.006,.85,.75,.012,1.073)
    for i in range(48):
        esc.box("graphite",3.69,.013,.35+.021*i,.695,.004,.009)
        esc.box("amber",3.309,.019,.35+.021*i,.099,.009,.011)
    m=Batch()
    for s in BOTH:
        m.rod("inox",(3.656,3.07,s*.66),(3.656,4.189,s*.66),.022)
    m.box("graphite",3.656,2.802,0,.184,.543,2.062,.028)
    m.panel("exit",(3.749,2.802,0),(0,0,-1),(0,1,0),1.991,.482)
    m.emit("exit_lightbox")
    rail.emit("guardrails")
    steps.emit("stair_treads")
    esc.emit("escalator_comb")
    well.emit("occlusion_well")
    node("socket_station_explorer",(-4.164,-3.84,0))


def bridge():
    deck,steel,walls,gantry=Batch(),Batch(),Batch(),Batch()
    deck.box("concrete",0,-.608,0,24,.412,9.36,.038)
    deck.box("ballast",0,-.389,0,24,.053,7.384,.014)
    for s in BOTH:
        section=[(-.785,1.734),(-.785,4.272),(-1.812,3.811),(-1.812,2.123)]
        deck.solid("concrete",*[[(x,y,z*s) for y,z in section] for x in (-12,12)])
        steel.box("beam",0,-1.351,s*4.322,24,1.163,.068)
        for y in (-.839,-1.914):
            steel.box("beam",0,y,s*4.322,24,.078,.486,.008)
        for i in range(24):
            x=-11.5+i
            steel.box("beam",x,-1.352,s*4.337,.048,1.036,.348)
            for h in (-1.784,-.961):
                for d in BOTH:
                    steel.rod("zinc",(x+.092*d,h,s*4.349),(x+.092*d,h,s*4.382),.021,8)
            for y in (-.241,-.123):
                walls.rod("zinc",(x-.5,y,s*3.881),(x+.5,y,s*3.881),.053)
            walls.box("cast",x,-.191,s*3.882,.047,.308,.193)
        walls.box("zinc",0,-.021,s*3.894,24,.037,.41)
        walls.box("concrete",0,-.147,s*4.431,24,.627,.406,.02)
        for i in range(12):
            x=-11+i*2
            for j in range(5):
                walls.box("barrier",x,.326+j*.313,s*4.473,1.991,.309,.117,.008)
                walls.box("zinc",x,.19+j*.313,s*4.473,1.991,.028,.149)
            walls.box("rail_glass",x,1.978,s*4.473,1.992,.486,.044)
            walls.box("beam",x-.951,1.202,s*4.473,.093,2.16,.173,.007)
        walls.box("beam",0,2.251,s*4.473,24,.068,.171)
        for x in (-.169,.169):
            gantry.rod("zinc",(x,-.422,s*4.175),(x,6.746,s*4.175),.058)
        for i in range(15):
            gantry.rod("zinc",(-.167*(-1)**i,-.359+i*.469,s*4.175),(.167*(-1)**i,.11+i*.469,s*4.175),.026)
        gantry.box("cast",0,-.312,s*4.174,.538,.156,.253,.016)
        gantry.rod("zinc",(0,5.177,s*4.175),(0,6.365,s*3.12),.041)
        for y in (6.321,6.731):
            gantry.rod("zinc",(.168*s,y,-4.175),(.168*s,y,4.175),.047)
        for i in range(20):
            gantry.rod("zinc",(.168*s,6.322 if i%2 else 6.731,-4.175+i*.4175),
                       (.168*s,6.731 if i%2 else 6.322,-4.175+(i+1)*.4175),.022)
        for y,z in ((6.32,2.821),(6.32,1.531),(6.365,3.12)):
            gantry.rod("cast",(-.169,y,s*z),(.169,y,s*z),.048)
        for j in range(7):
            gantry.rod("ivory",(0,6.317-j*.051,s*2.821),(0,6.274-j*.051,s*2.821),.09 if j%2 else .054)
        gantry.rod("cast",(0,6.317,s*2.821),(0,5.341,s*2.821),.032)
        gantry.rod("cast",(0,5.345,s*2.821),(0,5.196,s*1.9),.016)
        gantry.rod("zinc",(0,5.856,s*2.821),(0,6.299,s*1.531),.027)
    for i in range(8):
        x=-10.5+3*i
        steel.box("beam",x,-1.217,0,.318,.613,4.396,.012)
        for d in BOTH:
            steel.rod("beam",(x-1.414,-1.64,1.924*d),(x+1.414,-1.64,-1.924*d),.082,8)
    deck.emit("concrete_box")
    steel.emit("steel_girders")
    walls.emit("acoustic_wall_and_ducts")
    gantry.emit("catenary_portal")
    node("socket_signal",(8,0,3.743))


if __name__=="__main__":
    assert bpy.app.version==(5,3,1)
    for kind in ("platform-bay","platform-stair-escalator","viaduct-truss"):
        bpy.ops.wm.read_factory_settings(use_empty=True)
        if kind=="viaduct-truss":
            bridge()
        else:
            stair=kind=="platform-stair-escalator"
            deck(stair)
            canopy(stair)
            if stair: stairs()
            else: sockets()
        export("v3-station","jp-"+kind+"-v3")
