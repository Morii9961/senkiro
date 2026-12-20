"""Rebuild R2 from metre-space geometry, shared fixtures and a baked lettering atlas."""
import json
from math import pi, atan2
from pathlib import Path
from random import Random
import sys

import bpy
import numpy as np
from mathutils import Vector

HERE = Path(__file__).resolve().parent
PKG = HERE.parents[2]
proofs = Path(sys.argv[sys.argv.index("--")+1]).resolve()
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
out = proofs if "--preview" in sys.argv else PKG / "assets/glb/v2-hero-shinjuku"
glb = out / "shinjuku-hero.glb"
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


# Export only the datum. The reference table stays in the offline source tree.
anchor("SJ-08", at("SJ-08"), "origin")

asphalt = material("asphalt", "454854", .03, .85)
paving = material("paving", "858585", .03, .74)
concrete = material("concrete", "887F74", .02, .81)
white = material("stripe", "EEE9D9", .06, .51)
iron = material("steel", "38424A", .54, .39)
black = material("gasket", "151C26", .15, .46)
silver = material("zinc", "AFB9B9", .65, .32)
glass = material("spandrel", "344D60", .48, .21)
yellow = material("tactile", "EEB43C", .08, .55)
# Approximate 2700 K paper and 5000 K fluorescent appearance, adapted
# for mixed-light white balance. No photometric or CCT measurement.
lamp = material("lamp_diffuser", "FFAA59", light=2.5)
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


# The stop-line section and skew are visual fits, not running geometry.
rng = Random(6012)
web = material("bridge_paint", "397456", .36, .59)
rib = material("bridge_edge", "86AB87", .45, .44)
walk_light = material("walk_diffuser", "F4F8FF", light=3.2)
red = material("lantern", "C53E20", light=.62)
wood = material("cedar", "77412E", .04, .68)
jade = material("portal", "07805E", light=.6)
paper = material("paper", "FFCB7C", light=.85)
blue = material("enamel_blue", "1E4584", .2, .31)
brick = material("brick", "925649", .05, .8)
bus = material("red_surfacing", "804D4C", .01, .91)
shade = material("tinted", "223341", .48, .23)
cream = material("enamel", "D9D4BF", .2, .42)
warm = material("warm_window", "F29149", light=.43)
cool = material("cool_window", "ADCDDB", light=.24)
gold = material("gold_sign", "B17E38", .55, .46)
# Small original seamless mottling tile. No photographic content.
def weathered(mat, strength):
    size = 128
    base=mat.node_tree.nodes.get("Principled BSDF").inputs
    tex=mat.node_tree.nodes.new("ShaderNodeTexImage")
    tex.name="Patina"
    im=bpy.data.images.new(mat.name+"_grain",width=size,height=size,alpha=False)
    noise=np.random.default_rng(6012)
    rgb=np.array(base["Base Color"].default_value[:3])**(1/2.2)
    tile=noise.normal(size=(size,size))*.38
    for n in (4,16,64):
        grid=noise.normal(size=(n,n))
        axis=np.arange(size)*n/size
        i=axis.astype(int)
        t=axis-i
        row=grid[:,i]*(1-t)+grid[:,(i+1)%n]*t
        tile+=((1-t[:,None])*row[i]+t[:,None]*row[(i+1)%n])*.41
    if mat == wood:
        tile += noise.normal(size=(1,size))*.51
    rgba=np.ones((size,size,4),dtype=np.float32)
    rgba[:,:,:3]=np.clip(rgb*(1+tile[:,:,None]*strength),0,1)
    im.pixels.foreach_set(rgba.ravel())
    im.update()
    im.pack()
    tex.image=im
    mat.node_tree.links.new(tex.outputs["Color"],base["Base Color"])

    if mat == wood:
        # Vary gloss with the grain. glTF uses the green roughness channel.
        rough = bpy.data.images.new("cedar_roughness", width=size, height=size, alpha=False)
        rough.colorspace_settings.name = 'Non-Color'
        rgba[:,:,:3] = np.clip(.67+tile[:,:,None]*.17, .34, .94)
        rough.pixels.foreach_set(rgba.ravel())
        rough.update()
        rough.pack()
        node = mat.node_tree.nodes.new("ShaderNodeTexImage")
        node.image = rough
        channels = mat.node_tree.nodes.new("ShaderNodeSeparateColor")
        mat.node_tree.links.new(node.outputs["Color"], channels.inputs[0])
        mat.node_tree.links.new(channels.outputs["Green"], base["Roughness"])


for mat,strength in ((asphalt,.18),(concrete,.12),(web,.12),(paving,.075),(brick,.09),(wood,.26)):
    weathered(mat,strength)

lettering = material("street_lettering", "FFFFFF", rough=.52, light=.68)
tex = lettering.node_tree.nodes.new("ShaderNodeTexImage")
tex.image = bpy.data.images.load(str(proofs / "plates.png"))
tex.image.pack()
shader = lettering.node_tree.nodes.get("Principled BSDF").inputs
for channel in ("Base Color", "Emission Color"):
    lettering.node_tree.links.new(tex.outputs["Color"], shader[channel])


class Plates(Part):
    def __init__(self):
        super().__init__()
        self.uvs = []

    def sign(self, rect, x, y, z, w, h, nx=0, nz=-1):
        u,v,tw,th = rect
        corners = [(0,0),(1,0),(1,1),(0,1)]
        self.add(lettering, [(x+(i-.5)*w*nz, y+(j-.5)*h, z-(i-.5)*w*nx)
                             for i,j in corners], [(0,1,2,3)])
        self.uvs.extend([((u+2+i*(tw-4))/1024, 1-(v+2+(1-j)*(th-4))/1024)
                         for i,j in corners])

    def bake(self, name, pos=(0,0,0)):
        obj = self.finish(name, pos)
        uv = obj.data.uv_layers.new()
        for loop, pair in zip(uv.data, self.uvs, strict=True):
            loop.uv = pair
        return obj


def fascia(i):
    return (i%4*256, i%8//4*96, 256, 96)


def menu(i):
    return (256+i%4*128,764,128,260)


street = Plates()
lane = Plates()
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
        v = z+s*.58
        p.lathe(iron,(x,.14,v),(0,1,0),[(0,.105),(.19,.105),(.25,.066),(3.18,.047)])
        p.tube(iron,[(x,3.28,v),(x,3.46,v),(x,3.55,v+s*.09),(x,3.55,v+s*.55)],.083)
        v += s*.66
        p.lathe(iron,(x,3.55,v),(0,-1,0),[(0,.082),(.047,.143),(.096,.243),(.123,.238)],16)
        p.lathe(walk_light,(x,3.423,v),(0,-1,0),[(0,.184),(.043,.149),(.058,.062)],16)
        for j in range(3):
            p.box(black,x+.086*(j-1),3.38,v,.009,.039,.27)
# Broad louvred strips light the footways without overdriving the bulbs.
for z in (-18.92,22.7):
    for i in range(11):
        x = skew*z+(i-5)*3.48
        p.box(iron,x,4.27,z,3.46,.204,.69)
        p.box(walk_light,x,4.153,z,3.32,.052,.55)
        for side in sides:
            p.box(silver,x,4.14,z+side*.309,3.46,.106,.054)
            p.box(iron,x+side*1.37,4.435,z,.039,.19,.23)
        for j in range(6):
            p.box(iron,x+(.57*j-1.425),4.106,z,.019,.081,.59)
p.finish("Ome_underpass")
anchor("lamp_socket",(-30,3.55,21.14),"service")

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
                    v = z+(j-1)*d/3
                    p.box(blue,u+s*.27,6.82,v,.065,.49,1.24)
                    # Shear plate and carrier together.
                    street.sign((j*256,480,256,104),u+s*.316,6.82,v,1.23,.48,s,0)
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
# Continuous ballast tray covers the expansion breaks above the girder ends.
p.box(iron,0,5.19,2,39.59,.07,47.1)
bridge_part(p,"Skew_plate_spans")
street.vertices = [(x-skew*y,y,h) for x,y,h in street.vertices]
street.bake("Bridge_enamel")
street = Plates()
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
p.box(asphalt,0,.019,16,12,.222,32.5)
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
            lane.sign((((i+2*s)%8)*128,192,128,288),s*1.08,3.68,z+.32+t*.104,.57,1.3,0,t)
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
    for n in range(7):
        a = (n-3)*.05
        r = .242-1.74*a*a
        p.lathe(wood,(0,3.78+a,z),(0,1,0),[(0,r),(.009,r)],16)
# Recessed drink case with brushed rails, cylindrical stock and return flap.
for i in range(2):
    v=.94+1.07*i
    p.box(iron if i else cream,-1.21,1.07,v,.57,1.86,1.04,.044)
    p.box(black,-.916,1.52,v,.04,.81,.956)
    p.box(black,-.912,.413,v,.053,.225,.7,.016)
    p.box(iron,-.878,.427,v,.027,.163,.63)
    p.box(silver,-.892,.871,v+.21,.079,.32,.22,.024)
    p.lathe(black,(-.846,.919,v+.21),(1,0,0),[(0,.054),(.019,.054)])
    p.box(black,-.847,.81,v+.21,.01,.024,.119)
    for j in range(7):
        p.box(iron,-.921,.19+j*.014,v,.024,.006,.8)
    for k in range(3):
        h=1.173+.255*k
        p.box(silver,-.845,h,v,.138,.049,.902)
        p.box(walk_light,-.847,h+.204,v,.064,.019,.89)
        for j in range(7):
            t=v-.379+.126*j
            m=(brick,cream,jade,glass,gold)[(j//2+2*k+i)%5]
            p.lathe(m,(-.841,h+.025,t),(0,1,0),[(0,.043),(.128,.043),(.146,.029)],8)
            p.lathe(cream,(-.841,h+.072,t),(0,1,0),[(0,.044),(.03,.044)],8)
            p.box(black,-.774,h,t,.019,.03,.087,.007)
            p.box(lamp,-.762,h,t,.005,.009,.036)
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
            p.box((wood,blue,brick)[(i+s)%3],s*.863,2.26,v,.035,.484,.332)
            p.lathe(cream,(s*.86,2.29,v),(-s,0,0),[(0,.092),(.027,.092)])
            for k in range(2):
                p.lathe((jade,wood,iron)[(j+k)%3],(s*1.04,1.06,v+.12*k),(0,1,0),
                        [(0,.049),(.177,.049),(.22,.022),(.29,.022)],8)
                p.box(paper,s*1.04,1.174,v+.12*k,.105,.081,.079)
        for v in (z-.7,z,z+.7):
            p.beam(iron,(s*.81,.15,v),(s*.81,.66,v),.067,sides=8)
            p.lathe(wood,(s*.81,.66,v),(0,1,0),[(0,.157),(.067,.162)],10)
    for i in range(5):
        v=2.39+4.5*i+s*.63
        p.box(iron,s*1.13,1.69,v,.072,.92,.526)
        lane.sign(menu(i+s),s*1.083,1.69,v,.458,.84,-s,0)
    for j in range(5):
        z=30.9+j*3.49
        p.box(brick,s*3.7,3.45,z,4.93,6.9,3.47)
        p.box(warm,s*1.18,1.97,z,.163,1.65,2.48)
        for k in range(12):
            p.box(wood,s*1.08,1.97,z-1.21+k*.22,.077,1.76,.058)
        p.box(iron,s*1.07,3.18,z,.81,.3,3.47)
p.box(asphalt,0,.022,40,12,.221,17)
lane.bake("Lane_lightboxes",(lane_x,0,lane_z)).rotation_euler.z=atan2(skew,1)
p.finish("Omoide_lane",(lane_x,0,lane_z)).rotation_euler.z=atan2(skew,1)

p=Part()
# Glazed low frontage, fascia and illuminated soffit continuous over portal.
for a,b in [(-49,-26.53),(-23.87,-18.89)]:
    x=(a+b)/2
    width=b-a
    p.box(iron,x,1.93,24.36,width,3.68,.36)
    # Recessed glazing, transoms, wood battens and folding metal shutters.
    count = 10 if a < -30 else 3
    pitch = width/count
    for j in range(count):
        u=a+(j+.5)*pitch
        p.box(wood,u,3.11,23.93,pitch-.023,.73,.22)
        if a > -30:
            continue
        street.sign(fascia(j),u,3.11,23.808,pitch-.12,.624)
        p.box(iron,u,1.45,24.105,pitch-.052,2.58,.139)
        if j in (2,7):
            for k in range(28):
                p.box(silver,u,.209+k*.088,23.997,pitch-.16,.075,.082,.016)
            p.box(iron,u,.292,23.932,.37,.096,.058)
            continue
        p.box(warm if j%3 else glass,u,1.56,24.012,pitch-.161,1.96,.045)
        for k in range(15):
            v = u+(k-7)*(pitch-.176)/14
            p.box(wood,v,1.47,23.956,.041 if k%7 else .085,2.48,.061)
        for h in (.28,.62,2.17,2.55):
            p.box(wood,u,h,23.906,pitch-.13,.071,.11)
        p.box(silver,u+.13,1.28,23.845,.033,.43,.053)
        if j%2:
            p.box(black,u-.51,1.63,23.83,.553,1.094,.065)
            street.sign(menu(j//2),u-.51,1.63,23.79,.52,1.04)
        else:
            for k in range(3):
                v=u+(k-1)*.36
                p.lathe(lamp,(v,1.82,23.72),(0,1,0),[(0,.085),(.06,.125),(.28,.125),(.34,.085)])
                p.beam(black,(v,2.16,23.72),(v,2.71,23.72),.025)
            p.box(wood,u,2.71,23.8,1.34,.08,.24)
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
for i in range(41):
    x=-48.86+.737*i
    p.box(iron,x,4.33,22.43,.025,.031,4.18)
    for j in range(7):
        y=rng.uniform(3.87,4.29)
        z=20.44+.581*j
        p.box(iron,x,(y+4.33)/2,z,.009,4.33-y,.009)
        p.lathe(lamp,(x,y,z),(0,1,0),[(0,.017),(.026,.034),(.068,.017)],6)
p.box(black,lane_x,3.12,24.02,2.81,.92,.25)
street.sign((0,584,512,180),lane_x,3.12,23.866,2.33,.79)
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
    p.box(wood,x,2.93,23.64,1.32,.62,.12)
    street.sign(fascia(j+3),x,2.93,23.568,1.29,.572)
    p.box(glass,x,1.46,23.62,1.24,2.14,.075)
    for k in range(4):
        u=x-.467+.31*k
        p.box(wood,u,1.46,23.55,.034,2.14,.071)
        for h in (.48,1.49,2.45):
            p.box(silver,u,h,23.54,.316,.064,.118)
    p.box(iron,x,3.53,23.55,1.53,.13,.62)
    for k in range(2):
        p.box(walk_light,x-.42+.84*k,3.453,23.38,.14,.042,.155)
    for k in range(3):
        p.box(wood,x-.415+k*.404,1.97,23.551,.36,.81,.037)
        street.sign(menu(j+k),x-.415+k*.404,1.97,23.525,.35,.793)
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
    street.sign((0,764,256,260) if w<6 else (512,584,512,180),x,h+4.74,24.96,w+.17,5.82)
    for j in range(round(w/2)):
        u=x-w/2+(j+.5)*w/round(w/2)
        p.beam(iron,(u,h+7.7,25.24),(u,h+7.7,24.19),.08)
        p.box(iron,u,h+7.58,24.22,.48,.21,.27)
        p.box(walk_light,u,h+7.46,24.22,.42,.04,.22)
# Fold the fascia back onto the skewed abutment. Close floor and soffit
# independently so the covered pavement and the alley stay walkable.
p.box(concrete,-17.05,2.31,25.16,4.16,4.62,1.98)
p.box(iron,-17.12,4.59,22.99,4.55,.23,5.81)
p.box(silver,-17.15,4.33,20.14,4.38,.53,.22)
p.box(iron,-17.17,2.18,24.065,3.77,4.35,.24)
for i in range(31):
    p.box(silver,-18.97+i*.119,2.16,23.912,.051,4.06,.094)
p.box(asphalt,-17.48,-.08,24.67,6.43,.38,1.43)
p.box(iron,lane_x,4.55,24.65,3.65,.15,1.02)
p.finish("North_arcade")
street.bake("Arcade_plates")

# Perimeter follows actual street and rail silhouettes, with no ground sheet.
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
    for y in (3.24,6.48,9.72):
        p.box(iron,x-w/2-.26,y,z+face*(d/2-.5),.34,.071,1.42)

# Only the adjacent street corners, with detailed returns and parapets.
block(-38,-33.8,21,18,8,1,cream)
block(-39,43,18,12,6,-1,concrete)
block(42,-36,30,22,13,1,brick)
block(41,36,25,23,9,-1,iron)
block(-91,-32,19,25,9,1,cream)
block(-95,32,25,24,7,-1,concrete)
p.box(asphalt,-93,-.065,1,32,.13,36)
p.box(asphalt,-65,-.115,7,23,.15,112)
for z in (-17.76,19.57):
    p.box(paving,-91,.015,z,28,.19,1.55)
for x in (-76.67,-53.29):
    for z,d in [(-36.7,24.2),(43.54,38.86)]:
        p.box(concrete,x,-.05,z,1,.33,d)
        p.box(white,x+(.81 if x<-60 else -.81),-.026,z,.12,.025,d)
for z in range(-46,64,6):
    if -24<z<24:
        continue
    for x in (-68,-62):
        p.box(white,x,-.027,z,.098,.02,2.81)
# Asphalt service strips tucked between the railway returns and side walls.
for x,w in [(-39,29),(41,48)]:
    p.box(asphalt,x,-.14,-36.87,w,.24,24.61)
    p.box(asphalt,x,-.14,36.57,w,.24,25)
p.box(asphalt,-27,-.143,48.91,22,.24,49.64)
# Narrow infill at the skewed ends of the embankments.
p.box(asphalt,-22,-.16,-36.3,9,.28,23.6)
p.box(asphalt,21,-.16,-36.3,17,.28,23.6)
p.box(asphalt,19,-.16,37,12,.28,25.6)
p.box(iron,-16.95,4.32,22.01,3.45,.14,.54)
p.box(walk_light,-16.95,4.228,22.01,3.21,.045,.45)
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
p.finish("Street_context")


# Short ballasted approaches with retaining panels. They terminate well
# inside the 300 m crop and do not assert a link to the CP-08 study.
for end,direction in [(-21.49,-1),(25.51,1)]:
    p = Part()
    z = end+direction*12
    p.box(concrete,0,2.56,z+direction*(1.79 if direction<0 else .31),
          39.59,5.14,20.43 if direction<0 else 23.39)
    p.box(asphalt,0,5.165,z,39.6,.146,24)
    for s in sides:
        p.box(iron,19.55*s,5.56,z,.38,.77,24)
        for j in range(10):
            v = end+direction*(1.2+2.4*j)
            p.box(iron,19.56*s,6.31,v,.062,1.09,.075)
            if j>1:
                p.box(concrete,19.81*s,2.49,v,.21,4.93,.21)
        for y in (6.21,6.81):
            p.box(silver,s*19.56,y,z,.054,.062,24)
    for i in range(-4,5):
        for j in range(37):
            p.box(wood,i*4.4,5.29,end+direction*(j+.5)*24/37,2.7,.16,.22)
        for s in sides:
            p.box(iron,i*4.4+s*.535,5.47,z,.092,.216,24)
            p.box(silver,i*4.4+s*.535,5.59,z,.12,.052,24)
    bridge_part(p,"North_approach" if direction<0 else "South_approach")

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
# Original W2-S3 meshes. Keep the +Z clock face and zero local rotations.
# Rename only the bracket geometry to free the exact empty socket names.
for asset, key, dx, dy in [("atos-24-full","Service_yoke",-1.27,3.53),
                            ("timing-display","Timing_bracket",.51,3.28),
                            ("station-clock",None,-2.975,3.31)]:
    pos = (x0+dx,y0+dy,z0+10.1)
    bpy.ops.import_scene.gltf(filepath=str(PKG / "assets/glb/v2-shared" / (asset+".glb")))
    for obj in bpy.context.selected_objects:
        obj.location += Vector(xyz(pos))
        if obj.name == key:
            obj.name = key+"_steel"
        if obj.name.startswith("clock_") and obj.name.split("_")[1] in ("hour","minute","second"):
            assert obj["rotationAxis"] == "Z" and obj["clockwiseSign"] == -1
        if obj.name.startswith("atos_window"):
            obj["specId"] = "24dot-fullcolor"
    if key:
        anchor(key,pos,"service")
required = {"ATOS_window_off","timing_window_off","lamp_diffuser","walk_diffuser"}
p = Part()
p.box(iron,-1.22,3.57,10.1,4.03,.08,.16)
for x, y in [(-2.975,3.31),(.51,3.28)]:
    p.beam(silver,(x,y,10.1),(x,3.56,10.1),.055)
for x in (-2.55,.17):
    p.beam(silver,(x,3.59,10.1),(x,3.99,10.1),.062)
p.box(iron,-2.97,2.285,10.1,.38,.38,.091)
p.beam(iron,(-2.97,2.46,10.1),(-2.97,2.56,10.1),.063)
p.finish("Platform14_hanger",(x0,y0,z0))
number = Plates()
number.sign((768,764,256,260),-2.97,2.285,10.15,.367,.367,0,1)
number.bake("Platform14_number",(x0,y0,z0))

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

# Match the fluorescent diffusers on all instances to the underpass.
canopy_light = bpy.data.materials["mat_stn_light_emissive"]
for mesh in bpy.data.meshes:
    for i,m in enumerate(mesh.materials):
        if m == canopy_light:
            mesh.materials[i] = walk_light
bpy.context.view_layer.update()
assert not bpy.data.libraries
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
assert len(data) <= 2621440
