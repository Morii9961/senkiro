"""Local metre study. GLB +X east, +Y up, +Z south. Only horizontal offsets are sourced."""
import json
from math import pi, cos, sin, radians, atan2, hypot
from pathlib import Path
import sys

import bpy
from mathutils import Vector

HERE = Path(__file__).resolve().parent
PKG = Path(sys.argv[sys.argv.index("--")+1]) if "--" in sys.argv else HERE.parents[2]
sys.dont_write_bytecode = True
sys.path.insert(0, str(PKG / "blender-src/corridor-hero"))
from parts import Part, material, xyz

assert bpy.app.version == (5, 3, 1)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = 'METRIC'
scene.unit_settings.scale_length = 1
evidence = json.loads((HERE.parent / "anchors.odbl.json").read_text(encoding="utf8"))
city = evidence["city"]
out = HERE  # Historical study only. Keep legacy exports out of the runtime glob.
out.mkdir(parents=True, exist_ok=True)
glb = out / (city + ".glb")
hooks = {}


def anchor(key, pos, kind):
    obj = bpy.data.objects.new(key, None)
    scene.collection.objects.link(obj)
    obj.location = xyz(pos)
    obj["kind"] = kind
    obj["connected"] = False
    hooks[key] = pos


def at(key, height=0):
    x, z = evidence["references"][key]["xzM"]
    return (x, height, z)


for key in evidence["references"]:
    anchor(key, at(key), "horizontal_reference")

asphalt = material("asphalt", "454854", .03, .85)
paving = material("paving", "ADA795", .03, .74)
concrete = material("concrete", "887F74", .02, .81)
white = material("stripe", "EEE9D9", .06, .51)
iron = material("steel", "38424A", .54, .39)
black = material("gasket", "151C26", .15, .46)
silver = material("zinc", "AFB9B9", .65, .32)
glass = material("spandrel", "344D60", .48, .21)
yellow = material("tactile", "EEB43C", .08, .55)
lamp = material("lamp_diffuser", "FFDFAD", light=1.45)
sides = (-1, 1)

# Import each V1 module once, then instance the mesh across the assembly.
def repeat(asset, points):
    path = PKG / "assets/glb/corridor-hero" / (asset + ".glb")
    bpy.ops.import_scene.gltf(filepath=str(path))
    for template in list(bpy.context.selected_objects):
        for i, pos in enumerate(points):
            obj = template if not i else template.copy()
            if i:
                scene.collection.objects.link(obj)
            obj["module"] = path.name
            obj.location = xyz(pos)
            obj.rotation_mode = 'XYZ'
            obj.rotation_euler.z = -pi/2


# R1. The police section is at the west stop line. Its continuation and
# the skew are visual fits. No running geometry or surveyed elevations.
from random import Random
rng = Random(6012)
web = material("bridge_paint", "397456", .36, .59)
rib = material("bridge_edge", "86AB87", .45, .44)
walk_light = material("walk_diffuser", "EDFFFA", light=26)
red = material("lantern", "E54028", light=.45)
wood = material("cedar", "753D27", .04, .68)
jade = material("portal", "07805E", light=.6)
paper = material("paper", "FFCB7C", light=.85)
blue = material("enamel_blue", "1E4584", .2, .31)
brick = material("brick", "925649", .05, .8)
bus = material("red_surfacing", "804D4C", .01, .91)
shade = material("tinted", "223341", .48, .23)
cream = material("enamel", "D9D4BF", .2, .42)
warm = material("warm_window", "E6C58D", light=.3)
cool = material("cool_window", "ADCDDB", light=.24)
gold = material("gold_sign", "FFB924", light=.55)
# Small original seamless mottling tile. No photographic content.
import numpy as np
def weathered(mat, strength):
    base=mat.node_tree.nodes.get("Principled BSDF").inputs
    tex=mat.node_tree.nodes.new("ShaderNodeTexImage")
    tex.name="Patina"
    im=bpy.data.images.new(mat.name+"_grain",width=256,height=256,alpha=False)
    noise=np.random.default_rng(6012)
    rgb=np.array(base["Base Color"].default_value[:3])**(1/2.2)
    tile=noise.normal(size=(256,256))*.38
    for n in (4,16,64):
        grid=noise.normal(size=(n,n))
        axis=np.arange(256)*n/256
        i=axis.astype(int)
        t=axis-i
        row=grid[:,i]*(1-t)+grid[:,(i+1)%n]*t
        tile+=((1-t[:,None])*row[i]+t[:,None]*row[(i+1)%n])*.41
    rgba=np.ones((256,256,4),dtype=np.float32)
    rgba[:,:,:3]=np.clip(rgb*(1+tile[:,:,None]*strength),0,1)
    im.pixels.foreach_set(rgba.ravel())
    im.update()
    im.pack()
    tex.image=im
    mat.node_tree.links.new(tex.outputs["Color"],base["Base Color"])

for mat,strength in ((asphalt,.18),(concrete,.12),(web,.12),(paving,.075),(brick,.09)):
    weathered(mat,strength)
skew = 16.078/89.996
def bridge_part(p, name):
    # Shear the mesh in plan. Support lines stay parallel to the roadway.
    p.vertices = [(x-skew*y,y,h) for x,y,h in p.vertices]
    p.finish(name)

anchor("span_datum", (0, 5.7, 0), "structure")
p = Part()
p.box(asphalt,-6,-.16,1.95,142,.32,35.9)
# Outer lane, separator, two central groups, separator, outer group.
groups = [(-16, (3.5,3,2.8)), (-5.5,(3.1,3.1)),
          (1.3,(3,3)), (8.3,(3.4,3.3,4.9))]
for z, widths in groups:
    for i,w in enumerate(widths):
        if i:
            for x in range(-40,64,6):
                p.box(white,x,.006,z,2.96,.012,.14)
        z += w
for z in (-15.73,-6.83,-5.36,.58,1.42,7.16,8.44,19.61):
    p.box(white,10.5,.007,z,108,.014,.105)
for z,w in [(-14.26,3.28),(17.44,4.6)]:
    p.box(bus,10.5,.002,z,108,.005,w)
for z,w in [(-6.1,1.2),(1,.6),(7.8,1)]:
    p.box(concrete,1,.14,z,45,.28,w,.15)
    for x in (-34,35):
        for i in range(11):
            a=x+i-5
            p.beam(white,(a-.31,.012,z-w*.45),(a+.31,.012,z+w*.45),.15,.008)
# Enlarged west crossing with recessed kerbs, drains and tactile approach.
for i in range(40):
    p.box(white,-52,.009,-15.58+i*.9,12,.016,.45)
p.box(white,-44.2,.01,10.7,.43,.02,18.1)
p.box(white,-60,.01,-7.55,.43,.02,16.2)
for s,z in [(-1,-16),(1,19.9)]:
    depth = 8.6 if s<0 else 4.2
    p.box(concrete,-6,-.085,z+s*depth/2,142,.4,depth)
    for i in range(142):
        x = i-76.5
        y = .025 if -58<x<-46 else .145
        p.box(concrete,x,y-.15,z+s*.115,.994,.3,.23,.02)
        if i%7==0:
            p.box(black,x,.006,z-s*.12,.54,.008,.215)
            for j in range(8):
                p.box(iron,x-.22+j*.063,.012,z-s*.12,.021,.008,.21)
        for j in range(round(depth)):
            p.box((paving,concrete,cream,paving)[(i//3+j)%4] if j==0 else paving,
                  x,.128,z+s*(.24+(j+.5)*(depth-.24)/round(depth)),
                  .987,.026,(depth-.24)/round(depth)-.012)
    p.box(yellow,-6,.146,z+s*2.7,142,.012,.29)
    for x in (-56,-48):
        p.box(yellow,x,.147,z+s*1.36,.41,.01,2.38)
    # Black pedestrian rail with breaks at the crossing.
    for i in range(51):
        x=-43.8+2*i
        p.beam(iron,(x,.14,z+s*.31),(x,1.18,z+s*.31),.092,sides=8)
        p.box(black,x,.25,z+s*.31,.137,.23,.137,.017)
        if i==50: break
        for h in (.32,1.08):
            p.box(iron,x+1,h,z+s*.31,2,.052,.052)
        for j in range(1,12):
            p.box(iron,x+j/6,.7,z+s*.31,.024,.76,.024)
    for x in (-40,-30,-20,-10,0,10,20,30,40):
        p.beam(iron,(x,.14,z+s*.58),(x,3.53,z+s*.58),.092,sides=10)
        p.box(iron,x,3.52,z+s*.58,.36,.54,.36,.035)
        p.box(walk_light,x,3.52,z+s*.58,.375,.41,.375,.024)
p.finish("Ome_underpass")
anchor("lamp_socket",(-30,3.52,20.48),"service")

# Three plate-girder openings on two narrow lines of piers. The skewed
# reference spans are adapted to the division of lanes at the stop line.
bounds = [-21.5,-6.1,7.8,25.52]
p = Part()
for z in bounds[:-1]:
    for i in range(9):
        x=(i-4)*4.4
        p.box(concrete,x,2.05,z,3.65,3.94,.88,.19)
        p.box(paving,x,.61,z,3.9,.66,.96,.16)
        p.box(concrete,x,4.03,z,4.39,.59,1.05,.062)
        for s in sides:
            p.beam(concrete,(x+s*1.53,3.32,z),(x+s*2,3.91,z),.78,.35)
            p.box(iron,x+s*1.88,4.415,z,.61,.18,.9,.027)
    if z==bounds[0]: continue
    for s in sides:
        x=s*19.46
        p.box(black,x,2,z,.09,3.4,.884)
        for j in range(8):
            p.beam(yellow,(x+s*.056,.41+j*.38,z-.431),
                   (x+s*.056,.78+j*.38,z+.431),.028,.185)
# Concrete pedestrian bay at north end, and panelled return walls.
p.box(concrete,0,4.97,-23.05,39.6,.94,3.7)
for z in (-24.55,24.85):
    s=1 if z>0 else -1
    p.box(concrete,0,2.3,z,39.6,4.6,1.1)
    if s>0:
        p.box(concrete,0,2.15,25.62,39.6,4.3,1.13)
        p.box(iron,0,4.37,25.52,39.6,.26,.88)
    for i in range(33):
        x=-19.2+1.2*i
        p.box(cream,x,1.92,z-s*.604,1.187,3.69,.1)
        p.box(silver,x-.58,1.9,z-s*.673,.034,3.6,.057)
    for h in (.33,3.8,4.24):
        p.box(iron,0,h,z-s*.68,39.6,.062,.09)
    for x in range(-19,20,2):
        p.beam(iron,(x,3.84,z-s*.72),(x,4.46,z-s*1.23),.059)
bridge_part(p,"Pier_lines_and_returns")

p=Part()
for i in range(9):
    x=(i-4)*4.4
    for a,b in zip(bounds,bounds[1:]):
        d=b-a-.058
        z=(a+b)/2
        p.box(iron,x,5.12,z,4.39,.18,d)
        for s in sides:
            u=x+s*1.89
            p.box(web,u,5.41,z,.105,1.82,d)
            for h in (4.54,5.95,6.29):
                p.box(rib,u,h,z,.34,.076,d)
            for j in range(13):
                v=z+(j-6)*(d-.31)/12
                p.box(rib,u,5.41,v,.31,1.72,.074)
                p.box(iron,u,4.67,v,.32,.18,.213)
                if abs(u)>19:
                    p.beam(rib,(u+s*.09,4.67,v),(u+s*.37,5.87,v),.057,.084)
                    for k in range(7):
                        p.stud(silver,(u+s*.155,4.83+k*.209,v),(s,0,0),.028)
            if abs(u)>19:
                for h in (5.75,6.55,6.94,7.32):
                    p.box(silver,u+s*.23,h,z,.054,.054,d)
                for j in range(11):
                    p.box(iron,u+s*.23,6.89,z+(j-5)*d/10,.058,.99,.058)
                for j in range(3):
                    p.box(blue,u+s*.27,6.82,z+(j-1)*d/3, .065,.49,1.24)
        for j in range(10):
            v=z+(j-4.5)*d/10
            p.box(web,x,4.84,v,3.78,.41,.085)
            p.box(rib,x,4.63,v,3.85,.045,.19)
            p.beam(iron,(x-1.87,4.91,v-d/20),(x+1.87,4.91,v+d/20),.078,.056)
    for j in range(72):
        p.box(wood,x,5.29,-21.28+j*.65,2.7,.16,.22)
    for s in sides:
        p.box(iron,x+s*.535,5.47,2.01,.092,.216,46.99)
        p.box(silver,x+s*.535,5.59,2.01,.12,.052,46.99)
    for z in (-13,-3,4.7,14,21.9):
        p.box(black,x,4.56,z,1.44,.106,.36)
        p.box(walk_light,x,4.494,z,1.22,.045,.278)
bridge_part(p,"Skew_plate_spans")
# Catenary silhouette only. Disconnected from all route data.
p=Part()
for z in (-20,-6.1,22.7):
    for x in (-20.1,20.1):
        p.box(concrete,x,5.92,z,.63,1.54,.74)
        for t in sides:
            p.box(iron,x+t*.24,9.57,z,.095,7.85,.147)
            for i in range(8):
                p.beam(silver,(x+t*.24,6.49+i*.86,z),(x-t*.24,7.35+i*.86,z),.045)
    for h in (12.36,13.28):
        p.box(iron,0,h,z,40.8,.15,.34)
    for j in range(40):
        p.beam(iron,(j-20,12.36+.92*(j%2),z),(j-19,13.28-.92*(j%2),z),.08)
    for i in range(-4,5):
        x=i*4.4
        p.box(silver,x,11.85,z,.09,1.1,.09)
        for j in range(4):
            p.box(cream,x,12.17-j*.11,z,.22,.051,.22)
for i in range(-4,5):
    for h in (10.87,11.32):
        p.box(black,i*4.4,h,2.01,.042,.042,47)
bridge_part(p,"Overhead_steel")

# Northern portal set back behind the footway. Shop depths and sign
# positions are illustrative, with a clear service lane against the railway.
p=Part()
lane_x,_,lane_z=at("SJ-06")
lane_z=24.35
p.box(concrete,0,.019,16,22,.222,32.5)
for i in range(48):
    p.box(paving,0,.132,.32+i*.66,2.8,.022,.645)
    for s in sides:
        p.box(iron,s*.92,.147,.32+i*.66,.093,.018,.648)
        for j in range(6):
            p.box(black,s*.92,.158,.07+i*.66+j*.1,.079,.005,.031)
for s in sides:
    z=.05 if s<0 else .32
    for i,d in enumerate((3.1,3.8,2.9,3.55,4.2,3.12,4.7,3.75) if s<0 else
                         (4.1,2.42,3.19,4.42,2.86,4.08,3.71,3.74)):
        u=z+d/2
        setback=rng.uniform(1.22,1.53)
        width=(6.5 if s>0 else 5.8)-setback
        h=rng.uniform(5.8,8.7)
        m=(concrete,wood,cream,brick)[(i+s)%4]
        p.box(m,s*(setback+width/2),h/2+1.45,u,width,h-2.9,d-.035)
        p.box(black,s*(setback+width-.2),1.5,u,.38,3,d)
        p.box(iron,s*3.55,h,u,6,.17,d)
        for v in (z+.09,z+d-.09):
            p.box(wood,s*3.55,1.54,v,4.89,3,.156)
            p.box(iron,s*setback,1.53,v,.105,3,.1)
        for k in range(4):
            v=z+d*(k+.5)/4
            p.box(iron,s*setback,4.19,v,.12,1.56,d*.237)
            p.box(glass,s*(setback-.075),4.19,v,.06,1.41,d*.215)
            p.box(paper,s*(setback+1.85),2.36,v,.18,.38,.74)
            if (i+s)%3:
                p.box(wood,s*(setback-.03),1.38,v,.135,2.48,d*.232)
                p.box(warm,s*(setback-.116),1.57,v,.043,1.43,d*.21)
                for k2 in range(3):
                    p.box(wood,s*(setback-.149),1.57,v+(k2-1)*.17,.055,1.46,.032)
            else:
                p.beam(iron,(s*(setback+.2),.14,v),(s*(setback+.2),.77,v),.066,sides=8)
                p.lathe(wood,(s*(setback+.2),.77,v),(0,1,0),[(0,.185),(.074,.185)])
        p.box(wood,s*(setback+.64),1.01,u,1.13,.124,d-.18)
        p.box(iron,s*setback,2.75,u,.34,.45,d)
        p.beam((red,iron,jade,wood)[(i+s)%4],(s*setback,2.98,u),(s*.81,2.59,u),d-.09,.085)
        p.box(black,s*.83,2.53,u,.095,.138,d-.06)
        p.box(silver,s*setback,4.95,u,.21,.13,d)
        p.box(iron,s*1.08,3.68,z+.32,.69,1.42,.2)
        for t in sides:
            p.box((red,paper,cool)[i%3],s*1.08,3.68,z+.32+t*.104,.57,1.3,.018)
        p.beam(silver,(s*1.14,.16,z+.08),(s*1.14,h,z+.08),.09,sides=8)
        if i%2:
            p.box(concrete,s*1.08,5.29,u,.49,.68,.98)
            for j in range(10):
                p.box(iron,s*.822,5.04+j*.053,u,.036,.024,.86)
        for j in range(1+i%3):
            v=z+.69+j*.73
            p.beam(black,(s*.92,2.28,v),(s*.92,2.78,v),.029)
            p.lathe(red if i%3 else paper,(s*.92,1.94,v),(0,1,0),
                    [(0,.097),(.07,.151),(.25,.167),(.4,.142),(.45,.096)])
            for y in (1.95,2.4):
                p.box(black,s*.92,y,v,.196,.042,.19)
        z+=d
    for y in (4.95,5.13,5.25):
        p.tube(black,[(s*1.02,y-.29*(i%2),i*3.65) for i in range(9)],.037)
# Round lanterns suspended down the centre, vending cabinets on the right.
for i in range(10):
    z=i*2.9+1.44
    p.tube(black,[(-1.45,4.36,z),(0,4.05,z),(1.45,4.36,z)],.034)
    p.lathe(lamp,(0,3.55,z),(0,1,0),[(0,.09),(.09,.2),(.23,.24),(.37,.2),(.46,.09)])
    for h in (3.59,3.97):
        p.lathe(jade,(0,h,z),(0,1,0),[(0,.174),(.053,.168)])
for i in range(2):
    v=.94+1.07*i
    p.box(blue,-1.21,1.07,v,.57,1.86,1.04,.044)
    p.box(cool,-.917,1.53,v,.04,.75,.93)
    p.box(black,-.913,.41,v,.053,.22,.7)
    for j in range(8):
        for k in range(3):
            p.box((red,blue,jade,gold)[(j+k)%4],-.887,1.3+.23*k,v-.39+.112*j,.051,.149,.068)
# Asymmetric counters, noren panels, bottle shelves and loose service runs.
for s in sides:
    for j in range(4):
        h=3.52+j*.11
        p.tube(black,[(s*.94,h,0),(s*.85,h-.24,3.19),(s*1.09,h,7.2),
                      (s*.83,h-.23,10.21),(s*1.12,h,15)],.026)
    for i in range(3):
        z=3.43+6.89*i+(1.46 if s==1 else 0)
        p.box(wood,s*1.15,1,z,.68,.098,1.89)
        p.box(wood,s*1.25,.54,z,.19,.89,1.82)
        p.box(lamp,s*1.02,2.51,z,.106,.06,1.76)
        for j in range(5):
            v=z-.72+j*.355
            p.box((wood,blue,red)[(i+s)%3],s*.863,2.26,v,.035,.484,.332)
            p.lathe(cream,(s*.86,2.29,v),(-s,0,0),[(0,.092),(.027,.092)])
            for k in range(2):
                p.lathe((jade,wood,iron)[(j+k)%3],(s*1.04,1.06,v+.12*k),(0,1,0),
                        [(0,.049),(.177,.049),(.22,.022),(.29,.022)],8)
                p.box(paper,s*1.04,1.174,v+.12*k,.105,.081,.079)
        for v in (z-.7,z,z+.7):
            p.beam(iron,(s*.81,.15,v),(s*.81,.66,v),.067,sides=8)
            p.lathe(red,(s*.81,.66,v),(0,1,0),[(0,.157),(.067,.162)],10)
    for i in range(5):
        v=2.39+4.5*i+s*.63
        p.box(iron,s*1.13,1.69,v,.072,.92,.526)
        p.box(paper,s*1.08,1.69,v,.044,.84,.458)
        for j in range(7):
            p.box(red if j==0 else wood,s*1.05,2.03-j*.102,v,.019,.054,.32-.024*(j%3))
    for j in range(5):
        z=30.9+j*3.49
        p.box(brick,s*3.7,3.45,z,4.93,6.9,3.47)
        p.box(paper,s*1.18,1.97,z,.163,1.65,2.48)
        p.box(iron,s*1.07,3.18,z,.81,.3,3.47)
p.box(paving,0,.022,40,13,.221,17)
p.finish("Omoide_lane",(lane_x,0,lane_z)).rotation_euler.z=atan2(skew,1)

p=Part()
# Glazed low frontage, fascia and illuminated soffit continuous over portal.
for a,b in [(-49,-26.53),(-23.87,-18.89)]:
    x=(a+b)/2
    width=b-a
    p.box(iron,x,1.93,24.36,width,3.68,.36)
    n=round(width/.92)
    for j in range(n):
        u=a+(j+.5)*width/n
        p.box(warm if j%3 else glass,u,1.44,24.15,width/n-.047,2.46,.085)
        for k in range(4):
            p.box((cool,paper,white)[(k+j)%3],u,.7+.34*k,24.09,width/n-.18,.28,.04)
    p.box(gold,x,3.12,24.08,width-.06,.73,.23)
    for j in range(round(width/3)):
        p.box(blue,a+1.48+3*j,3.13,23.946,2.16,.41,.06)
    if a<-30:
        p.box(concrete,-40,3.1,30.7,17.98,6.2,12.58)
p.box(cream,-33.9,4.53,22.34,30.3,.25,4.5)
p.box(silver,-33.9,4.33,20.14,30.3,.53,.22)
for j in range(7):
    x=(-48,-43.4,-38.8,-34.2,-29.6,-23.1,-19.6)[j]
    p.box(silver,x,2.27,20.59,.175,4.34,.175,.024)
    p.box(black,x,1.06,20.59,.205,1.84,.205)
    for k in range(5):
        p.beam(yellow,(x-.102,.57+.195*k,20.478),(x+.102,.77+.195*k,20.478),.016,.096)
    p.box(cream,x,4.22,22.44,.114,.21,4.25)
    p.beam(silver,(x,3.34,20.59),(x,4.23,21.61),.136)
for i in range(61):
    x=-48.86+.49*i
    p.box(iron,x,4.33,22.43,.025,.031,4.18)
    for j in range(10):
        y=rng.uniform(3.87,4.29)
        z=20.44+.413*j
        p.box(iron,x,(y+4.33)/2,z,.009,4.33-y,.009)
        p.box(lamp,x,y,z,.052,.075,.052)
p.box(black,lane_x,3.12,24.02,2.81,.92,.25)
p.box(jade,lane_x,3.12,23.874,2.33,.79,.055)
for s in sides:
    p.box(iron,lane_x+s*1.36,1.87,24.03,.123,3.54,.26)
    for j in range(3):
        p.box(lamp,lane_x+s*1.254,2.92+j*.19,23.877,.095,.11,.04)
for j in range(19):
    p.box(lamp,lane_x-1.17+j*.13,2.64,23.92,.061,.068,.079)
# North entrance seen across the crossing and beneath the arcade.
# Lintel structure, electrical cabinets, wall lights and recessed poster cases.
for s in sides:
    x=lane_x+1.55*s
    p.box(iron,x,3.63,23.98,.09,1.79,.19)
    for j in range(3):
        p.box(concrete if s<0 else iron,x,2.96+.49*j,23.81,.41,.433,.27,.045)
        p.box(silver,x,2.96+.49*j,23.662,.335,.367,.035)
        p.box(black,x+.108,2.96+.49*j,23.63,.028,.086,.039)
    p.tube(black,[(x,3.85,23.77),(x,4.05,23.79),(x+s*.47,4.13,23.84),
                  (x+s*1.46,4.08,23.83),(x+s*1.86,4.23,23.95)],.042)
    for h in (3.77,4.08):
        p.box(wood,lane_x,h,24.05,2.81,.105,.17)
    for j in range(3):
        u=lane_x+s*(.21+.364*j)
        p.box(iron,u,3.92,24.06,.083,.75,.16)
        p.beam(iron,(u,3.55,24.04),(u,4.37,24.67),.061)
    for j in range(9):
        p.box(lamp,lane_x+s*1.1,2.81+.075*j,23.831,.026,.032,.031)
for j in range(3):
    x=-23.13+j*1.5
    p.box(black,x,1.78,23.78,1.41,3.13,.23)
    p.box((red,blue,wood)[j],x,2.93,23.64,1.32,.62,.12)
    p.box(glass,x,1.46,23.62,1.24,2.14,.075)
    for k in range(4):
        u=x-.467+.31*k
        p.box(cream,u,2.92,23.565,.18,.29,.039)
        for h in (.48,1.49,2.45):
            p.box(silver,u,h,23.54,.316,.064,.118)
    p.box(iron,x,3.53,23.55,1.53,.13,.62)
    for k in range(2):
        p.box(walk_light,x-.42+.84*k,3.453,23.38,.14,.042,.155)
    for k in range(3):
        p.box((gold,red,white)[k],x-.415+k*.404,1.97,23.551,.36,.81,.037)
        for l in range(4):
            p.box(wood,x-.415+k*.404,2.21-.097*l,23.527,.246,.042,.024)
# The upper corner building rises immediately above the low canopy.
for x,w,h,m in [(-21.35,4.94,16,iron),(-38.9,14.1,22,concrete)]:
    p.box(m,x,(h+5)/2,29,w,h-5,8.1)
    for k in range(3):
        y=8.4+2.93*k
        p.box(shade,x,y,24.63,w-.18,2.48,.83)
        p.box(silver,x,y-1.23,24.14,w,.1,.26)
        for j in range(round(w)):
            p.box(iron,x-w/2+.49+j,y,24.16,.089,2.49,.13)
    for j in range(2):
        p.box(iron,x+(-.35+.7*j)*w,h+1.2,26,.21,2.5,.23)
    p.box(black,x,h+4.74,28,w+.5,6.1,6)
    p.box(blue,x,h+4.74,24.95,w+.22,5.75,.17)
    for j in range(3):
        p.box(cream,x,h+3.31+j*.87,24.81,w*(.38+j*.13),.34,.18)
p.finish("North_arcade")
# Hand-drawn location lettering, no copied shop marks or fonts.
p=Part()
glyphs=[
    ["1171751511","4145","1373","2719","37395978","4657","7789"],
    ["12153748","637488"],
    ["12157572","4048","06088886"],
    ["2029","0343","2346","2317","4191","5053","8083","3494","6467","4585874745","4686","5849","7889"],
    ["0191","515849"]]
for i,paths in enumerate(glyphs):
    for path in paths:
        pts=[(lane_x-.371*(i-2)-.035*(int(a)-4.5),3.34-.042*int(b),23.832)
             for a,b in zip(path[::2],path[1::2])]
        for a,b in zip(pts,pts[1:]):
            p.beam(gold,a,b,.022,.038)
p.finish("Omoide_place_name")

# Context shells for occlusion and scale, not PLATEAU parcels.
p=Part()
def block(x,z,w,d,floors,face,finish):
    h=3.24*floors
    p.box(finish,x,h/2,z,w,h,d,.16)
    p.box(iron,x,h,z,w+.27,.29,d+.27)
    for j in range(3):
        p.box(concrete,x-w*.3+j*.22*w,h+.8,z,w*.165,1.55,d*.48)
    # Return windows turn the corner; the front faces the east-west street.
    for level in range(floors):
        y=level*3.24+1.64
        for side,length,depth in [(0,w,d),(1,d,w)]:
            n=round(length/1.91)
            pitch=length/n
            for i in range(n):
                m=rng.choice((shade,glass,glass,shade,glass,cool if level<4 else shade))
                u=(i+.5)*pitch-length/2
                offset=depth/2+.048
                if side:
                    p.box(m,x-offset,y,z+u,.105,2.04,pitch-.27)
                    p.box(silver,x-offset-.061,y-1.01,z+u,.174,.087,pitch-.15)
                else:
                    p.box(m,x+u,y,z+face*offset,pitch-.27,2.04,.105)
                    p.box(silver,x+u,y-1.01,z+face*(offset+.061),pitch-.15,.087,.174)
        if level%3==0:
            p.box(cream,x,y+1.45,z,w+.3,.11,d+.27)
    p.box(iron,x-w/2-.18,5.36,z+face*(d/2-.5),.41,10.29,1.38)
    for j in range(5):
        p.box((red,cool,gold,blue,white)[j],x-w/2-.405,1.42+1.93*j,z+face*(d/2-.5),.09,1.81,1.2)

block(-38,-33.8,21,18,8,1,cream)
block(-39,43,18,12,6,-1,concrete)
block(45,-38,32,26,18,1,brick)
block(41,36,25,23,9,-1,iron)
block(64,35,20,20,7,-1,cream)
for j in range(6):
    x=92+abs(j-2)*3
    z=-24+j*10.9
    h=(21,28,23,33,19,26)[j]
    p.box(concrete,x,h/2,z,13,h,10.8)
    for level in range(int(h/3)):
        p.box(glass,x-6.53,1.55+3*level,z,.19,1.89,10.51)
    p.box(iron,x-6.77,h-1,z,.45,8.34,9.8)
    p.box((gold,blue,cool,red,white,jade)[j],x-7.04,h-1,z,.11,7.94,9.39)
    for k in range(5):
        p.box(cream,x-7.14,h-3.4+k*1.2,z,.1,.39,7.5-k*.74)
    for k in range(3):
        p.box(red if k%2 else blue,x-6.85,4.8+k*3,z,.44,2.39,7.86)
# A curved stack of advertising bands at the south-east corner.
for i in range(16):
    a=i*pi/32
    b=(i+1)*pi/32
    for y,h,m in [(9,7,shade),(14,2,cool),(18,5,cream),(22,2.9,iron),(24,1,blue)]:
        p.beam(m,(37-9*cos(a),y,33-9*sin(a)),(37-9*cos(b),y,33-9*sin(b)),.34,h)
p.box(asphalt,80,-.25,0,40,.44,101)
p.box(concrete,-5,-.65,0,163,.91,121)
# Western street edge behind the crossing. Leave the cross street clear.
block(-91,-32,19,25,10,1,cream)
block(-95,32,25,24,9,-1,concrete)
block(-119,-22,26,25,13,1,iron)
block(-134,24,29,24,14,-1,brick)
p.box(asphalt,-107,-.065,1,60,.13,36)
p.box(asphalt,-65,-.115,0,23,.15,109)
p.box(concrete,-105,-.65,0,72,.9,112)
for x in (-81,-106):
    for z in (-16,18):
        p.box(paving,x-3,.015,z,25,.19,4)
# Hanging dark signal housings, no simulated traffic state.
for x,z,s in [(-45.5,-16.9,1),(-45.5,20.81,-1),(-59,20.86,-1)]:
    p.beam(iron,(x,.1,z),(x,7.52,z),.181,sides=12)
    p.beam(iron,(x,6.74,z),(x,6.74,z+s*5.25),.137,sides=10)
    p.beam(iron,(x,7.46,z),(x,6.74,z+s*2.76),.072)
    p.box(iron,x,6.43,z+s*4.55,.285,.58,1.61,.064)
    for j in range(3):
        v=z+s*(4.04+.51*j)
        p.lathe(black,(x-.135,6.43,v),(-1,0,0),[(0,.217),(.13,.194)])
        p.lathe(shade,(x-.269,6.43,v),(-1,0,0),[(0,.166),(.04,.147)])
        p.box(black,x-.298,6.65,v,.37,.039,.41)
    p.box(silver,x,2.78,z,.35,.79,.31,.045)

# Unbranded corner displays and deep frames on the low street wall.
for a,b in [(-31,-26.55),(-23.86,-19.15)]:
    x=(a+b)/2
    width=b-a
    p.box(iron,x,5.91,24.18,width,2.79,.375)
    for j in range(5):
        u=a+width*(j+.5)/5
        p.box(glass,u,5.98,23.966,width/5-.074,1.85,.09)
        p.box(cream,u,6.85,23.855,width/5-.06,.105,.23)
        p.box(silver,u,5.12,23.789,width/5-.07,.086,.38)
    p.box(concrete,x,7.36,24.74,width+.14,.18,1.94)
for j in range(10):
    x=-47.7+j*1.98
    p.box(black,x,3.11,23.87,1.87,.61,.085)
    p.box((blue,wood,jade,red)[j%4],x,3.11,23.81,1.81,.56,.045)
    for k in range(4):
        u=x+.39*(k-1.5)
        p.box(cream,u,3.19,23.78,.31,.23,.023)
        p.box(gold,u,2.997,23.78,.26,.058,.023)
    p.box(iron,x-.88,1.48,23.91,.083,2.64,.12)
    for h in (.34,1.57,2.64):
        p.box(iron,x,h,23.925,1.98,.057,.109)
p.finish("Street_context")


# Two 6 m bays plus a third for occlusion. No door or track alignment.
x0, y0, z0 = at("CP-08", 6.8)
repeat("canopy", [(x0,y0,z0+i) for i in (3,9,15)])
p = Part()
p.box(concrete,0,-.78,9,7.14,1.22,18)
for i in range(18):
    p.box(paving,0,-.091,i+.5,5.56,.182,.988)
    for s in sides:
        p.box(white,s*3.45,-.09,i+.5,.72,.18,.987,.015)
        p.box(black,s*3.67,.003,i+.5,.14,.009,.98)
        for j in range(3):
            z = i+(j+.5)/3
            p.box(yellow,s*2.934,-.087,z,.303,.18,.324)
            for k in range(4):
                p.box(yellow,s*(2.825+.072*k),.006,z,.034,.009,.29)
p.finish("Platform14", (x0,y0,z0))
anchor("platform_bay", (x0,y0,z0), "structure")
anchor("rack_end", (x0-.744,y0+3.728,z0), "service")
anchor("luminaire", (x0-2.3,y0+3.42,z0+6), "service")
green = material("clock_enamel", "A8C943", .29, .31)
led = material("ATOS_window_off", "10191B")
timing = material("timing_window_off", "281C13")
p = Part()
for x in (-2.65,-1.03):
    p.beam(silver,(x,3.12,0),(x,3.85,0),.046,sides=12)
    p.box(iron,x,3.41,0,.13,.07,.16)
p.box(silver,-1.8,3.14,0,2.99,.085,.142)
p.box(iron,-1.64,2.748,0,2.18,.713,.22,.038)
p.box(black,-1.64,2.748,-.115,2.135,.665,.018)
for y in (2.62,2.84):
    p.box(led,-1.64,y,-.126,1.982,.184,.009)
for x in (-2.66,-.62):
    for y in (2.45,3.04):
        p.rivet(silver,(x,y,-.126),(0,0,-1),.013)
p.box(green,-3.033,2.813,0,.571,.57,.197,.026)
p.box(white,-3.033,2.813,-.101,.491,.491,.014)
for i in range(60):
    a = i*pi/30
    p.beam(black,(-3.033+.23*sin(a),2.813+.23*cos(a),-.112),
           (-3.033+.19*sin(a),2.813+.19*cos(a),-.112),.012 if i%5==0 else .004,.006)
p.lathe(iron,(-3.033,2.813,-.115),(0,0,-1),[(0,.021),(.019,.019)])
p.finish("Service_yoke", (x0,y0,z0+6))
p = Part()
for x in (-.89,-.51):
    p.box(silver,x,2.37,0,.025,.777,.066)
    p.beam(black,(x,2.2,0),(x,2.2,-.17),.037,sides=8)
p.box(silver,-.7,1.98,0,.41,.033,.066)
p.box(iron,-.7,2.203,0,.341,.355,.232,.026)
p.box(timing,-.7,2.203,-.12,.258,.258,.016)
p.beam(iron,(-.7,2.394,-.083),(-.7,2.365,-.29),.391,.029)
for x in (-.78,-.62):
    p.beam(silver,(x,1.945,0),(x,2.04,0),.045,sides=8)
    p.tube(black,[(x,1.95,0),(x,1.9,.06),(x,1.95,.18),(x,2.52,.18),(x,2.61,.1)],.016)
p.box(iron,-.7,2.71,.16,.42,.053,.44)
p.box(iron,-1.15,2.71,.31,1.31,.058,.09)
p.finish("Timing_bracket", (x0+.43,y0+.435,z0+5.69))
for key, x, y, z in [("ATOS", -1.64,2.73,-.132),("timing",-.27,2.638,-.441),
                     ("hour",-3.033,2.813,-.14),("minute",-3.033,2.813,-.15),
                     ("second",-3.033,2.813,-.16)]:
    anchor(key,(x0+x,y0+y,z0+6+z),"service")
required = {"ATOS_window_off","timing_window_off","lamp_diffuser","clock_enamel"}
# Local cross bracing and longitudinal duct; no inferred door coordinates.
p=Part()
for s in sides:
    for z in range(0,18,3):
        for a,b in ((.4,1.95),(1.95,.4)):
            p.beam(cream,(s*a,3.72+.134*a,z),(s*b,3.72+.134*b,z+3),.073,.036)
    p.beam(silver,(s*1.76,3.73,0),(s*1.76,3.73,18),.162,sides=12)
    for z in range(1,18,2):
        p.lathe(iron,(s*1.76,3.73,z),(0,0,1),[(0,.09),(.06,.09)])
        p.box(iron,s*1.76,3.91,z,.037,.34,.04)
p.finish("Platform14_cross_bracing",(x0,y0,z0))

shots = [
    ("walk",(11,1.72,-17.4),(-15,1.65,-17.7),23),
    ("arcade",(-22.0,1.73,16.75),(-26,2.45,20.2),20),
    ("west",(-55,1.7,-4),(-15,4,0),28),
    ("near",(-46,2.25,1),(-19,3.38,6.8),29),
    ("platform",(x0-1.29,y0+1.53,z0+2.22),(x0-1.67,y0+2.54,z0+6),31),
    ("lane",(-25.95,1.67,9.2),(-24,2.07,21.5),24),
    ("inside",(-25.08,1.64,24.51),(-23.72,2.17,32.15),19),
    ("aerial",(-65,71,-49),(-8,1,6),32),
]

# Save the editable assembly separately. Cameras and lights below are proof fixtures only.
bpy.context.view_layer.update()
assert not bpy.data.libraries
for img in bpy.data.images:
    if img.source == 'FILE':
        assert img.packed_file and img.size[0], img.name
bpy.context.preferences.filepaths.save_version = 0
bpy.context.preferences.filepaths.file_preview_type = 'NONE'
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type == 'VIEW_3D':
            space = area.spaces.active
            space.clip_end = 1500
            space.region_3d.view_location = xyz(shots[-1][2])
            space.region_3d.view_distance = 100
            space.shading.color_type = 'MATERIAL'
bpy.ops.wm.save_as_mainfile(filepath=str(HERE / (city + ".blend")), compress=True)
bpy.ops.export_scene.gltf(filepath=str(glb), export_format='GLB', export_yup=True,
    export_extras=True, export_draco_mesh_compression_enable=True,
    export_draco_mesh_compression_level=8, export_draco_position_quantization=16)
data = glb.read_bytes()
assert data[:4] == b"glTF" and int.from_bytes(data[8:12], 'little') == len(data)
doc = json.loads(data[20:20 + int.from_bytes(data[12:16], 'little')])
assert doc["asset"]["version"] == "2.0" and "animations" not in doc
assert not any("uri" in v for k in ("buffers", "images") for v in doc.get(k, []))
assert all("bufferView" in i for i in doc.get("images", []))
names = {n["name"]: n for n in doc["nodes"]}
assert all("scale" not in n and "matrix" not in n for n in names.values())
for key, pos in hooks.items():
    node = names[key]
    assert not node["extras"]["connected"]
    assert (Vector(node.get("translation", [0]*3))-Vector(pos)).length < .0001, key
assert required <= {m["name"] for m in doc["materials"]}
def faces(mesh):
    total = 0
    for p in mesh["primitives"]:
        assert p.get("mode", 4) == 4 and "material" in p
        assert "KHR_draco_mesh_compression" in p["extensions"]
        total += doc["accessors"][p["indices"]]["count"] // 3
    return total

counts = [faces(m) for m in doc["meshes"]]
tris = sum(counts[n["mesh"]] for n in doc["nodes"] if "mesh" in n)
print("AUDIT", city, "bytes", len(data), "uniqueTris", sum(counts), "placedTris", tris,
      "meshes", len(counts), "nodes", len(names), "hooks", len(hooks),
      "materials", len(doc["materials"]), "images", len(doc.get("images", [])))
# Local review ceiling only. No V2 production budget is implied.
assert len(data) <= 2621440
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(glb))
scene = bpy.context.scene
assert not bpy.data.libraries
assert sum(len(o.data.loop_triangles) for o in scene.objects if o.type == 'MESH') == tris
assert all(i.packed_file and i.size[0] for i in bpy.data.images if i.source == 'FILE')
for key, pos in hooks.items():
    assert (scene.objects[key].location - Vector(xyz(pos))).length < .0001
scene.render.engine = 'CYCLES'
scene.cycles.samples = 6
scene.cycles.max_bounces = 3
scene.cycles.use_denoising = True
scene.render.resolution_x, scene.render.resolution_y = 1280, 800
scene.render.resolution_percentage = 100
scene.world = bpy.data.worlds.new("Overcast")
sky = scene.world.node_tree.nodes.get("Background").inputs
sky["Color"].default_value = (.62, .74, .92, 1)
sky["Strength"].default_value = .75
scene.view_settings.look = 'AgX - Medium High Contrast'
scene.view_settings.exposure = .35
bpy.ops.object.light_add(type='SUN', rotation=(radians(38), radians(-25), radians(-28)))
sun = bpy.context.object.data
sun.angle, sun.energy, sun.color = .13, 3.6, (1, .84, .65)
bpy.ops.object.camera_add()
cam = scene.camera = bpy.context.object
cam.data.clip_end = 1200
for view, eye, aim, lens in shots:
    cam.location = xyz(eye)
    cam.rotation_euler = (Vector(xyz(aim))-cam.location).to_track_quat('-Z','Y').to_euler()
    cam.data.lens = lens
    scene.render.filepath = str(HERE / (view + ".png"))
    bpy.ops.render.render(write_still=True)
print("PROOFS OK", city)
