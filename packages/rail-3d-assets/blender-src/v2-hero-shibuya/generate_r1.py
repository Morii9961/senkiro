"""Local metre study. GLB +X east, +Y up, +Z south. See R1.md for provenance."""
import json
from math import pi, cos, sin, atan2, hypot
from random import Random
from pathlib import Path
import sys

import bpy
from mathutils import Vector

HERE = Path(__file__).resolve().parent
PKG = HERE.parents[1]
sys.dont_write_bytecode = True
sys.path.insert(0, str(PKG / "blender-src/corridor-hero"))
from parts import Part, material, xyz

assert bpy.app.version == (5, 3, 1)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = 'METRIC'
scene.unit_settings.scale_length = 1
evidence = json.loads((HERE / "anchors.odbl.json").read_text(encoding="utf8"))
city = evidence["city"]
sys.path.insert(0, str(HERE))
import review

review.HERE = HERE / "r1"
review.HERE.mkdir(exist_ok=True)
out = PKG / "assets/glb" / ("v2-hero-" + city) / "r1"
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

asphalt = material("asphalt", "44444A", .03, .85)
paving = material("paving", "A48B80", .03, .74)
concrete = material("concrete", "887F74", .02, .81)
white = material("stripe", "EEE9D9", .06, .51)
iron = material("steel", "32383C", .54, .39)
black = material("gasket", "151C26", .15, .46)
silver = material("zinc", "AFB9B9", .65, .32)
glass = material("spandrel", "344D60", .48, .21)
yellow = material("tactile", "EEB43C", .08, .55)
lamp = material("lamp_diffuser", "FFDFAD", light=1.45)
sides = (-1, 1)

ways = json.loads((HERE / "ways.odbl.json").read_text())
enamel = material("ivory", "E1E1DA", .18, .46)
teal = material("glazing", "688492", .34, .26)
screen = material("screen_off", "263340", .21, .25)
red = material("brick", "9E4240")
blue = material("blue_cladding", "277FA7")
ochre = material("ochre", "DFA63B")
green = material("JY_study", "94AD64")
amber = material("G_study", "EA9832")


def prism(part, mat, pts, low, high):
    n = len(pts)
    edges = [(i,(i+1)%n) for i in range(n)]
    if sum(pts[i][0]*pts[j][1]-pts[i][1]*pts[j][0] for i,j in edges) < 0:
        pts = pts[::-1]
    part.add(mat, [(x,y,z) for y in (low,high) for x,z in pts],
             [tuple(range(n)), tuple(reversed(range(n,2*n)))] +
             [(i,n+i,n+j,j) for i,j in edges])


def band(part, mat, a, b, y, depth, height):
    part.beam(mat, (a[0],y,a[1]), (b[0],y,b[1]), depth, height)


def run(part, mat, pts, y, depth, height):
    for a,b in zip(pts,pts[1:]):
        band(part, mat, a,b,y,depth,height)


# OSM edge chains run clockwise around the intersection. Separate raised islands.
c = ways["1335178864"]
p = Part()
p.box(asphalt,25,-.2,34,450,.4,342)
for chain in [
    c[2:13]+[[26,-108],[-58,-108],[-32,-36]],
    c[14:25]+[[200,0],[200,-108],[42,-108]],
    c[26:37]+[[-2,70],[2,185],[200,185],[200,16],[54,16.4]],
    c[39:49]+[[-60,5],[-91,10],[-170,34],[-170,185],[-33,185],[-33,62]],
    c[51:64]+[[-40,-37],[-117,-76],[-95,-17],[-60,-13]],
    [[-110,0],[-122,-7],[-186,-44],[-194,20],[-120,7]],
]:
    prism(p,paving,chain,.002,.098)
    run(p,concrete,chain,.066,.23,.112)
p.finish("street_sections")

# Near the lowered curb use flush strips. Width and count are visual estimates.
def crossing(name, start, end, width):
    x,z = start
    dx,dz = end[0]-x,end[1]-z
    length = hypot(dx,dz)
    count = round(length/1.02)
    p = Part()
    for i in range(count):
        p.box(white,(i+.5)*length/count,.008,0,.5,.016,width)
    p.finish(name,(x,0,z)).rotation_euler.z = -atan2(dz,dx)


for name, key, width in [("diagonal","754454449",8.8),("west","355248078",6.6),
                         ("east","355248081",6.4),("north","355248080",6.8)]:
    path = ways[key]
    crossing(name,path[0],path[-1],width)
crossing("south",ways["355248083"][0],ways["1033129756"][-1],6.9)
p = Part()
for a,b in [((-32,-10),(-35,7)),((7,-23),(21,-20)),((30,0),(28,15)),((-19,43),(-1,47))]:
    band(p,white,a,b,.011,.44,.02)
for path in [[(-123,13),(-99,3),(-83,-2),(-63,-4),(-46,-3.6),(-34,-2)],
             [(-152,-39),(-116,-20),(-101,0)],[(30,6.5),(54,8),(115,8)],[(14,-23),(28,-88)],[(-14,48),(-19,65)]]:
    run(p,yellow,path,.014,.16,.02)
    for a,b in zip(path,path[1:]):
        d = Vector(b)-Vector(a)
        for i in range(1,int(d.length)-3,7):
            for side in sides:
                u = d.normalized()
                v = Vector(a)+u*i+Vector((-u.y,u.x))*side*3.3
                band(p,white,v,v+u*3,.012,.14,.02)
p.finish("lane_markings")

p = Part()
# Flush joint courses across the waiting area, with staggered headers.
for i in range(110):
    z = 17+i*.42
    x = max(11,16-(z-17)*.8) if z<23 else max(5,11-(z-23)*.19)
    band(p,concrete,(x,z),(49,z),.101,.016,.006)
    for j in range(int(x)+1,49):
        a = j+.5*(i%2)
        p.add(concrete,[(a,.104,z),(a,.104,z+.42),(a+.016,.104,z+.42),
                        (a+.016,.104,z)],[(0,1,2,3)])
for path in [[(14.6,16.9),(16.8,23.1),(31,37),(44,51),(46,57),(58,55)],
             [(10.4,23.4),(16.8,23.1),(23.4,15.6)],[(16.8,23.1),(14,44),(14,56),(46,57)]]:
    run(p,yellow,path,.119,.37,.029)
    for s in sides:
        run(p,ochre,[(x+s*.09,z) for x,z in path],.136,.029,.008)
# South construction separator and the accessible waiting edge.
prism(p,concrete,[(-17.9,23),(-17,22.5),(7.6,27.8),(6.8,31),(-18.3,26)],.005,.22)
for i in range(10):
    a = Vector((-17,23.25))+Vector((2.42,.52))*i
    band(p,enamel,a,a+Vector((2.36,.51)),.52,.44,.65)
    band(p,silver,a,a+Vector((2.36,.51)),.83,.52,.11)
# Barrier returns follow the worksite, leaving the crosswalk ends clear.
for x,z in [(-16.5,24.7),(5.6,29.7)]:
    for j in range(5):
        a = (x-j*1.21,z+j*3)
        b = (a[0]-1.18,a[1]+2.94)
        band(p,enamel,a,b,.53,.4,1.04)
        band(p,iron,a,b,1.08,.46,.09)
        p.lathe(amber,(a[0],1.11,a[1]),(0,1,0),[(0,.1),(.19,.1)])
for x,z in [(11.2,21),(18,16),(28,16.2),(-20,14),(-18,22),(-7,-11.4),(20,-11)]:
    p.lathe(iron,(x,.1,z),(0,1,0),[(0,.1),(.82,.1),(.87,.085)])
    p.lathe(silver,(x,.75,z),(0,1,0),[(0,.104),(.08,.104)])
p.finish("plaza_paving")
p = Part()
p.box(concrete,0,.47,0,1.2,.74,1.6,.12)
p.box(iron,0,.88,0,1.32,.11,1.72,.09)
p.finish("Hachiko_datum_only",at("SB-02"))

# Neutral, unlit signal shells and suspended street lamps.
for i,(x,z,side) in enumerate([(-19.4,-11.7,1),(-22,12,-1),(19,16,-1),(21,-8,1)]):
    p = Part()
    p.lathe(iron,(0,.13,0),(0,1,0),[(0,.26),(.34,.26),(.48,.153),(7.1,.086)],16)
    for h in (2.6,4.9,5.55,6.3):
        p.lathe(silver,(0,h,0),(0,1,0),[(0,.156),(.08,.156)])
    p.beam(iron,(0,5.48,0),(0,5.48,side*4.5),.127,sides=10)
    p.beam(iron,(0,6.3,0),(0,5.48,side*3.7),.073,sides=10)
    p.box(iron,0,5.05,side*3.8,.37,.67,1.58,.13)
    for dz in (-.47,0,.47):
        p.lathe(black,(-.26,5.05,3.8*side+dz),(1,0,0),[(0,.193),(.53,.193)],16)
    p.beam(iron,(0,7,0),(1.6*side,7.41,0),.105,sides=10)
    p.box(lamp,1.64*side,7.38,0,.89,.16,.49,.052)
    p.finish("street_mast_"+str(i),(x,0,z))
anchor("lamp_socket",(17.36,7.38,16),"service")


def frontage(part, a, b, h, trim, step=3.65, bay=2.4):
    a,b = Vector(a),Vector(b)
    n = max(1,round((b-a).length/bay))
    for i in range(n+1):
        v = a.lerp(b,i/n)
        part.box(trim,v.x,h/2,v.y,.19,h,.19)
    for i in range(1,int(h/step)+1):
        y = i*step-.38
        band(part,trim,a,b,y,.38,.73)
        band(part,silver,a,b,y+.36,.55,.09)
    band(part,iron,a,b,3.5,1.4,.26)
    band(part,trim,a,b,h,.58,.64)


# Five-sided mass with a folded front veil. Two distinct inset display apertures.
p = Part()
q = ways["136691386"]
prism(p,glass,q,0,41.8)
prism(p,iron,[(-22,-50),(2,-44),(-1,-32),(-16,-31),(-25,-40)],41.8,45.9)
for a,b in zip(q,q[1:]+q[:1]):
    if a not in q[3:6]:
        frontage(p,a,b,41.8,enamel,4.65,1.34)
for a,b in zip(q[3:6],q[4:7]):
    frontage(p,a,b,12.5,silver,4.2,1.28)
    band(p,black,a,b,26.85,.45,28.7)
    band(p,enamel,a,b,41.6,.78,.85)
for x,z,dx,dz in [(1.25,-28.8,.25,-1),(-16.35,-27.15,-.715,-.7)]:
    for i in range(10):
        p.box(enamel,x+i*.38*dx,21,z+i*.38*dz,.23,42,.43)
p.finish("QFRONT")
p = Part()
p.box(black,0,26,0,14.9,26.9,.92)
for h,w,y in [(7.28,12.95,21.45),(5.32,12.93,35.3)]:
    p.box(iron,0,y,.49,w+.42,h+.42,.24)
    p.box(screen,0,y,.64,w,h,.095)
for i in range(15):
    p.box(silver,(i-7)*1.033,26.1,.76,.051,27.2,.12)
for h in (13,16.9,25.7,32,38.6):
    p.box(iron,0,h,.7,14.9,.17,.16)
p.finish("QFRONT_veil",(-7.8,0,-26.22)).rotation_euler.z = .095

# Street walls on either side of Center Gai. Advertising frames are blank.
p = Part()
for pts,h,trim in [
    (ways["60739635"],35.1,enamel),
    (ways["116806281"],34.2,iron),
    ([(-94,-21.3),(-89,-47.6),(-69.4,-49.5),(-72.8,-17.6)],37.8,concrete),
    ([(-67,-19),(-63,-51),(-48,-37),(-48,-20.8)],24.1,enamel),
    ([(-47.5,-20.8),(-47.5,-36.6),(-34.6,-28.1),(-35.8,-22.4)],24.1,red),
    ([(-46,-72),(-38,-69),(-40,-51),(-52,-62)],24.2,silver),
    ([(-41,-105),(14,-90),(8,-56),(-23,-63),(-34,-59)],31.6,enamel),
    ([(-118,-29),(-100,-22),(-97,-42),(-117,-53)],29.8,silver),
    ([(-91,17),(-69,14),(-71,36),(-88,37)],24,iron),
    ([(38,-77),(54,-75),(53,-61),(35,-64)],34.6,silver),
    ([(87,-30),(96,-31),(96,-6),(87,-6)],32.1,enamel),
    ([(107,-28),(123,-38),(127,-9),(109,-6)],25.3,silver),
    ([(128,-47),(157,-41),(150,-8),(132,-8)],47.5,concrete),
    ([(-86,73),(-48,68),(-58,165),(-89,162)],99.67,teal),
]:
    prism(p,glass,pts,.011,h)
    for a,b in zip(pts,pts[1:]+pts[:1]):
        if (Vector(a)-Vector(b)).length>4:
            frontage(p,a,b,h,trim,4,3)
    for a,b in zip(pts[:2],pts[1:3]):
        band(p,concrete,a,b,h+1,.2,2)
# Rounded ad column stands between the two western street mouths.
for y,r,h,mat in [(0,5.3,4,enamel),(4,5.35,8,iron),(12,5.4,2,red),
                  (14,5.57,7,screen),(21,5.65,1.6,red),(22.6,5.25,3,enamel)]:
    p.lathe(mat,(-33,y,-24),(0,1,0),[(0,r),(h,r)],32)
for x,z,w,h,y,mat in [(-33,-24,10,8,30,blue),(-48,-28,11,8,29,red),
                       (-65,-31,8,10,30,enamel),(-81,-29,12,7,41,iron),
                       (-16,-60,16,9,37,blue),(97,-10,11,8,36,green)]:
    for side in sides:
        p.box(iron,x+side*w*.38,y-h*.52,z,.21,h*1.12,.21)
    p.box(iron,x,y,z,w+.45,h+.45,.54)
    p.box(mat,x,y,z+.32,w,h,.17)
    p.box(silver,x,y-h/2,z+.47,w+.65,.19,.9)
for a,b,y,h,mat in [((-45,11.9),(-37.6,21.1),6,11,ochre),
                    ((-38,24.1),(-41.2,40),6,11,ochre),
                    ((-45,11.9),(-37.6,21.1),24,12,screen),
                    ((-46,-20),(-39,-21),15,19,red),
                    ((33,-6.9),(49,-6),21,17,screen),
                    ((24.9,-16),(32,-6.9),21,17,screen),
                    ((86,-26),(86,-7),20,12,green)]:
    band(p,iron,a,b,y,1,h+.6)
    band(p,mat,a,b,y,1.15,h)
    band(p,silver,a,b,y+h/2,1.4,.15)
p.finish("corner_frontages")

# Layered entrance recesses and metalwork under the advertising fronts.
p = Part()
for a,b in [((-16.4,-27.2),(-10.5,-26.4)),((-10.5,-26.4),(-4.4,-27.4)),
            ((-4.4,-27.4),(1.3,-28.8)),((-66,-19),(-48,-20.8)),
            ((-46,-20.8),(-36,-22.4)),((33,-8),(50,-7.1))]:
    a,b = Vector(a),Vector(b)
    along = (b-a).normalized()
    off = Vector((-along.y,along.x))
    for h,thick,d,mat in [(.33,.44,.37,iron),(2.95,.58,.49,black),
                          (3.38,.22,1.94,silver),(3.65,.23,1.66,iron),
                          (4,.065,1.5,enamel),(8.3,.14,.85,silver)]:
        band(p,mat,a,b,h,d,thick)
    bays = round((b-a).length/1.36)
    for i in range(bays):
        u,v = a.lerp(b,i/bays),a.lerp(b,(i+1)/bays)
        band(p,teal if i%3 else glass,u,v,1.63,.24,2.15)
        band(p,lamp,u+off*.76,v+off*.76,3.23,.079,.075)
        p.box(silver,u.x,1.68,u.y,.12,3.36,.42)
        for y in (1.04,2.58):
            band(p,silver,u,v,y,.33,.06)
        if i%2==0:
            p.beam(iron,(u.x,5.08,u.y),(u.x+off.x,3.51,u.y+off.y),.066)
            p.box(iron,u.x,6,u.y,.18,12,.24)
# Center Gai beyond the red corner. Vertical sign stacks, stairs and parapets.
for x,z,w,h,mat in [(-43,-18.9,4.2,20,red),(-63,-17.9,2.7,17,ochre),
                    (-74,-16.7,4.4,29,iron),(2.3,-32,2.8,12,teal)]:
    p.box(iron,x,h/2+3,z,w+.26,h+.34,.48)
    p.box(mat,x,h/2+3,z+.31,w,h,.16)
    for y in range(4,h+3,3):
        p.box(silver,x,y,z+.47,w+.28,.16,.37)
for y in (5,9,13,17,21):
    band(p,iron,(-65,-18),(-58,-18.8),y,1.86,.22)
    for j in range(4):
        band(p,silver,(-65,-17.1),(-58,-17.9),y+.31+j*.25,.065,.065)
    for j in range(7):
        p.box(silver,-65+j,y+.5,-17.1-j*.114,.055,1.14,.055)
for x,z in [(-8,-13),(11.9,21.5)]:
    p.lathe(iron,(x,.1,z),(0,1,0),[(0,.16),(6.46,.11)],12)
    p.beam(iron,(x,5.39,z),(x+4.3,5.39,z-1.9),.13,sides=8)
    p.beam(iron,(x,6.47,z),(x+4,5.4,z-1.8),.059)
    p.box(iron,x,2.94,z,.55,1.1,.45,.095)
    p.box(iron,x+3.48,5.03,z-1.56,1.57,.64,.41,.094)
    for j in (-1,0,1):
        p.lathe(black,(x+3.48+j*.47,5.03,z-1.56),(0,0,1),[(-.24,.19),(.32,.19)])
p.finish("storefronts")

# Receding street closures, indicative only. Keep the road open under JR.
p = Part()
for x,z,w,d,h in [(-68,-110,36,16,31),(-109,-77,22,17,27),(-130,-55,19,18,32),
                  (-101,-110,23,21,45),(10,-121,49,20,47),(50,-116,26,20,30),
                  (103,-60,14,25,38),(188,-24,23,40,28),(218,12,16,39,26),
                  (-185,-76,35,28,34),(-185,61,38,30,33),(-148,46,39,19,29),(-105,49,21,25,21),(33,143,35,42,38)]:
    p.box(teal,x,h/2,z,w,h,d)
    for i in range(3,h,4):
        p.box(enamel if x>0 else concrete,x,i,z,w+.33,1.25,d+.33)
    p.box(iron,x,h+1,z,w*.62,2,d*.55)
p.finish("depth_blocks")


p = Part()
body = ways["55895868"]
# Trim the cylindrical nose out of the backing prism at the tangent points.
prism(p,enamel,body[:11]+[(-132,1.8),(-132,-9.4)]+body[28:],0,33.6)
for a,b in [((-172.7,16.9),(-130.4,3.5)),((-154,-22.8),(-129.2,-11.5))]:
    frontage(p,a,b,33.6,silver)
p.lathe(silver,(-132.1,0,-3.7),(0,1,0),[(0,6.51),(3.8,6.54),(32.6,6.54),
        (32.85,6.72),(33.2,6.72),(33.45,6.55),(40.4,6.55),(40.75,6.36)],64)
for y in (3.9,31.95,33.25,40.1):
    p.lathe(iron,(-132.1,y,-3.7),(0,1,0),[(0,6.59),(.15,6.59)],64)
for i in range(-4,5):
    a = i*.092
    u,v = (-132.1+6.61*cos(a-.046),-3.7+6.61*sin(a-.046)),(-132.1+6.61*cos(a+.046),-3.7+6.61*sin(a+.046))
    band(p,red,u,v,15,.066,15)
for i in range(24):
    a,b = (i-12)*.116,(i-11)*.116
    u,v = (-132.1+6.64*cos(a),-3.7+6.64*sin(a)),(-132.1+6.64*cos(b),-3.7+6.64*sin(b))
    band(p,glass,u,v,1.91,.15,3.65)
    band(p,iron,u,v,3.73,1.41,.23)
    p.box(silver,u[0],1.92,u[1],.134,3.84,.134)
p.finish("109_peripheral")

# East tower and a stepped skyline behind the railway, clear of the bridge throat.
p = Part()
tower = [(118.2,107.5),(172.9,84.8),(197.9,144.9),(143.2,167.6)]
prism(p,teal,tower,0,220)
for a,b in zip(tower,tower[1:]+tower[:1]):
    frontage(p,a,b,220,glass,4.3,2)
    for y in (17,42,86,152,218):
        band(p,iron,a,b,y,1.45,2)
for x,z,w,d,h in [(160,31,33,28,56),(193,19,29,36,117),(128,30,29,26,35)]:
    p.box(glass,x,h/2,z,w,h,d)
    for i in range(4,h,4):
        p.box(teal,x,i,z,w+.38,.68,d+.38)
    for i in range(0,d,2):
        p.box(silver,x-w/2,h/2,z-d/2+i,.13,h,.1)
    p.box(iron,x-w/2-1,27,z,2.4,14,d*.94)
p.finish("east_skyline")

# Street face after the gate was turned north. An open, divided passage
# continues beneath the tracks. SB-03 is not used as a row of fare gates.
p = Part()
face = [(48.1,22.6),(52.3,62.9),(79,60),(75,21)]
prism(p,concrete,face,4.15,11.6)
for a,b in [((48.1,22.6),(50,42)),((52,60),(57,85)),((75,21),(77,40))]:
    band(p,enamel,a,b,2.3,1,4.6)
    band(p,iron,a,b,4.25,1.9,.31)
for i in range(7):
    x = 50+i*4.5
    for z in (44,60):
        p.box(enamel,x,2.11,z,.64,4.2,.82,.06)
        p.box(iron,x,.55,z,.78,.94,.94)
    p.box(silver,x,3.93,52,.26,.34,16)
    for z in (48,55.5):
        p.box(lamp,x,3.73,z,.21,.08,4.1)
    p.box(iron,x,.68,52,.1,1.25,.1)
band(p,silver,(48,52),(78,52),1.24,.1,.09)
band(p,enamel,(48,52),(78,52),.67,.08,.86)
for z in (48,55.5):
    p.box(yellow,63,.126,z,32,.033,.34)
for j in range(10):
    x = 66+j*1.1
    p.box(silver,x,.62,59.8,.31,.99,1.74,.09)
    p.box(black,x,1.13,59.8,.33,.09,1.77,.06)
p.box(iron,71,3.49,59.2,12,.78,.47)
for z in (30,45,60):
    a,b = (46+(z-30)*.1,z-7.4),(47.48+(z-30)*.1,z+7.4)
    band(p,iron,a,b,7.83,1,7.64)
    band(p,blue if z<50 else ochre,a,b,7.86,1.16,6.85)
    band(p,enamel,a,b,11.62,1.69,.35)
    band(p,silver,a,b,4.19,2.2,.16)
    for i in range(8):
        p.box(silver,a[0]+.185*i-.69,11.9,a[1]+1.85*i,.09,.66,.09)
p.box(iron,48,3.8,52,1.7,.61,14.9)
p.box(enamel,47.1,3.8,52,.12,.42,12.6)
p.finish("Hachiko_gate")
anchor("gate_lamp",(50,3.73,48),"service")

p = Part()
# North edge of the west construction deck and scaffold.
for x in range(9,54,6):
    p.box(concrete,x,4.88,66,1.1,9.7,1.2)
    p.box(iron,x,9,70,.55,.95,15)
    for z in (63,79):
        p.box(silver,x,10.8,z,.11,5.4,.11)
        if x<51:
            p.beam(silver,(x,9,z),(x+6,13,z),.084)
            p.beam(silver,(x,13,z),(x+6,9,z),.084)
for h in (9,10,11,12,13):
    p.box(iron,30,h,63,45,.1,.1)
p.box(concrete,30,9.77,78,45,.64,29)
p.box(blue,30,11,63.19,45,2.7,.11)
p.box(enamel,26,6.9,62.7,38,4.12,.48)
p.box(iron,26,4.72,62.67,38,.29,.82)
p.box(enamel,32,2,69,43,4,1)
for x in (37,94):
    for h in range(0,54,3):
        for s in sides:
            p.box(amber,x+s*.87,h+1.5,82,.18,3,.27)
            p.beam(amber,(x-s*.87,h,82),(x+s*.87,h+3,82),.13)
    p.beam(amber,(x-9,50,82),(x+22,66,82),1.1,1.15)
    p.box(enamel,x-7,50,82,4,2,2)
    p.beam(iron,(x+21,65,82),(x+21,39,82),.066)
# Ribbed temporary panels, framed access hatches, cable runs and split soffit.
for i in range(15):
    z = 22.8+1.42*i
    x = 47.35+.098*(z-22.8)
    p.box(silver,x,2.07,z,.25,3.92,.045)
    if i in (4,5,10,11):
        p.box(iron,x-.14,1.25,z+.68,.23,2.54,1.34)
        p.box(enamel,x-.29,1.26,z+.68,.13,2.41,1.22)
        for j in range(8):
            p.box(silver,x-.37,.38+j*.062,z+.68,.09,.035,.88)
for h in (.31,3.23,3.44,3.87):
    band(p,silver,(47.1,22.6),(49.2,44.1),h,.26,.103)
for z in (44,60):
    p.box(iron,48,2,z,.68,3.84,.68)
    p.box(enamel,47.58,2.47,z,.22,2.36,.56)
    p.box(green,47.44,3.52,z,.1,.27,.62)
for i in range(7):
    p.box(iron,46.8,3.77,45+i*2,.32,.66,.093)
for z in (47.3,54.1):
    p.box(lamp,47,3.4,z,.19,.07,5.9)
for z in (24,30,36,42,48,54,60,66):
    x = 45.3+.101*(z-30)
    p.beam(iron,(x+.54,11.59,z),(x-.83,12.44,z),.092)
    p.box(iron,x-.83,12.39,z,.56,.18,1.04)
    p.box(enamel,x-.83,12.25,z,.5,.09,.94)
for i in range(10):
    x = 8+i*3.96
    p.box(concrete,x,.43,61.7,3.52,.67,.59,.045)
    p.box(silver,x,.82,61.7,3.62,.11,.67)
    p.box(iron,x,6.98,62.37,.048,4.04,.07)
    p.box(silver,x,4.38,62.54,3.88,.14,1.1)
for z in range(66,78,2):
    p.box(iron,30,8.84,z,45,.37,.28)
p.finish("west_works")

# Short segments follow the bridge direction before bending to the derived
# platform point. No track elevations or boarding data are asserted.
def span(part, a,b,h,w,accent):
    band(part,concrete,a,b,h-.94,w-1.25,1.48)
    band(part,iron,a,b,h-.25,w,.49)
    d = (Vector(b)-Vector(a)).normalized()
    for side in sides:
        off = Vector((-d.y,d.x))*side*(w/2-.22)
        u,v = Vector(a)+off,Vector(b)+off
        band(part,enamel,u,v,h+.25,.43,1.1)
        band(part,accent,u,v,h+.42,.51,.14)
        band(part,silver,u,v,h+1.43,.1,.11)
        for i in range(round((v-u).length/2)):
            x,z = u+d*i*2
            part.box(iron,x,h+.98,z,.082,.92,.082)


p = Part()
route = [(56,-78),*ways["146060265"][::-1],(66,59),(78,102),(106,164),(122,199)]
for a,b in zip(route,route[1:]):
    span(p,a,b,8,14,green)
for x,z in [(57,-54),(58,-32),(59,-6),(61,21),(79,106),(88,126),(99,149),(109,171),(118,190)]:
    p.box(concrete,x,2.9,z,3.4,5.8,2.3,.29)
    p.box(iron,x,6,z,13,.85,2.71)
for z in (-5,20):
    p.box(concrete,67,3,z,28,6,4.2)
p.box(iron,72,6.89,8,23,1.44,23)
for x in (54,56,58,60,62,64,66,68,70,72,74,76,78,80):
    p.box(black,x,6,8,.48,.49,23)
p.finish("Yamanote")
anchor("Yamanote_deck",at("SB-05",8),"structure")
p = Part()
curve = [(91,104),(103,91),(119,81),(136.2,73.1),(186,55.5),(237,35)]
for a,b in zip(curve,curve[1:]):
    span(p,a,b,15,8 if b[0]<140 else 12,amber)
for x,z in [(93,102),(111,86),(133,75),(153,67),(174,60),(194,52),(215,44),(234,36)]:
    p.box(concrete,x,6.08,z,2.5,12.16,3.5,.32)
    p.box(iron,x,12.78,z,4,1.27,10)
p.finish("Ginza")
anchor("Ginza_deck",at("SB-06",15),"structure")
jr = atan2(62,28)
g = atan2(-38.1,100.8)
p = Part()
p.box(enamel,0,.46,0,52,.92,7)
for i in range(-24,25,6):
    p.box(silver,i,2.72,0,.36,3.66,.54)
    p.box(iron,i,4.39,0,.25,.32,8.7)
    for s in sides:
        p.beam(iron,(i,3,0),(i,4.4,s*2.25),.17)
p.box(enamel,0,4.66,0,53,.22,9.55)
p.box(iron,0,4.1,-1.6,52,.13,.48)
p.finish("island_study",at("SB-04",8)).rotation_euler.z = -jr
x,_,z = at("SB-04")
anchor("rack_end",(x+1.6*sin(jr),12.1,z-1.6*cos(jr)),"service")
# Repeating arched envelopes around the upper station mass.
p = Part()
for i in range(-51,52,3):
    for s in sides:
        path = [(i,0,s*5.87),(i,3.1,s*5.87),(i,4.41,s*5.42),
                (i,5.46,s*4.4),(i,5.89,s*2.96),(i,5.06,0)]
        for a,b in zip(path,path[1:]):
            p.beam(enamel,a,b,.32,.27)
            if i<51:
                p.beam(glass,(i+1.5,*a[1:]),(i+1.5,*b[1:]),2.9,.083)
p.finish("Ginza_envelope",at("SB-06",15)).rotation_euler.z = -g
required = {"screen_off","lamp_diffuser","JY_study","G_study"}

# Trees in front of the JR approach and along Dogenzaka, with open sight lines.
rng = Random(35)
leaves = [material("canopy_"+str(i),color) for i,color in
          enumerate(("344A32","4B633C","627949","72844B"))]
p = Part()
for x,z,r in [(30,19.4,4.35),(39,22,3.5),(13,49,3.9),(7.5,53,3.3),
              (-31,13.8,3.6),(-44,10.2,3.5),(-69,11,3.8),(-89,11,3.5),
              (24,-18,3.4),(27,-32,3.6),(30,-47,3.6),(-64,-14,2.7)]:
    p.lathe(concrete,(x,.1,z),(0,1,0),[(0,1.46),(.39,1.46),(.46,1.37)],16)
    p.lathe(iron,(x,.51,z),(0,1,0),[(0,.29),(3.5,.16)],8)
    for i in range(8):
        a = i*pi/4+rng.random()*.26
        u,v = x+cos(a)*r*.53,z+sin(a)*r*.53
        h = rng.uniform(5.4,7.3)
        p.beam(iron,(x,2.6,z),(u,h,v),.16,sides=6)
        for j in range(6):
            rad = r*rng.uniform(.19,.4)
            center = (u+rng.uniform(-1,1),h+rng.uniform(-1.2,1.3),v+rng.uniform(-1,1))
            p.lathe(rng.choice(leaves),center,(.28,1,sin(a)*.45),
                    [(-rad,.36*rad),(-.23*rad,rad),(.56*rad,.84*rad),(rad,.25*rad)],6)
p.finish("plaza_trees")

shots = review.shots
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
bpy.ops.wm.save_as_mainfile(filepath=str(review.HERE / (city + ".blend")), compress=True)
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
assert all(names[k].get("mesh") is not None for k in
           ("diagonal","north","south","east","west","QFRONT","109_peripheral",
            "Hachiko_gate","Ginza","Yamanote"))
assert all(evidence[k] is None for k in ("railTopElevationM","stop","doorAlignment"))
assert not evidence["doorSyncAllowed"]
print("READBACK OK", flush=True)
review.render(scene)
