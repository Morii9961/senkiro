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
bake = Path(sys.argv[sys.argv.index("--")+1])
glb = PKG / "assets/glb/v2-hero-shibuya/shibuya-hero.glb"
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

asphalt = material("asphalt", "FFFFFF", .03, .85)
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
red = material("brick", "7C544E")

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


# Atlas coordinates are shared by the lightboxes, not by the dimmable media surface.
rng = Random(35)
warm = material("shop_2800K","FFB362",.05,.4,1.9)
cool = material("edge_6500K","DDF6FF",.15,.28,2.3)
neon = material("crown_neon","FF4929",.13,.3,4)
jade = material("entry_green","00744B",.23,.41)
lit = [material("office_"+str(i),c,.15,.23,e) for i,(c,e) in enumerate([
    ("FFC986",.9),("BFDCE7",.63),("73939F",.22),("243547",0)])]
mirror = material("shop_reflection","9ACFE6",.72,.14,alpha=.24)
bronze = material("bronze","655037",.72,.39)
patina = material("verdigris","44665B",.57,.46)
stone = material("granite","898077",.09,.74)
bark = material("bark","524236",0,.91)
wood = material("cedar","9C6440",.03,.61)
rail = material("polished_rail","949A9E",.88,.32)
steel = material("girder","486561",.6,.45)
leaf = material("sprays","ffffff")
leaf.use_backface_culling = False
display = material("QFRONT_media_6500K","ffffff", light=2.1)
sign = material("lightboxes","ffffff", light=.88)
edge = material("cutout_fade","46484B",rough=.86,alpha=.99)


def texture(mat,file,emit=False):
    tree = mat.node_tree
    shader = tree.nodes.get("Principled BSDF").inputs
    node = tree.nodes.new("ShaderNodeTexImage")
    node.image = bpy.data.images.load(str(bake/file),check_existing=True)
    tree.links.new(node.outputs[0],shader["Base Color"])
    if emit:
        tree.links.new(node.outputs[0],shader["Emission Color"])
    if mat == leaf:
        # Thresholded alpha is exported as MASK, so foliage needs no draw sorting.
        cut = tree.nodes.new("ShaderNodeMath")
        cut.operation = 'GREATER_THAN'
        cut.inputs[1].default_value = .45
        tree.links.new(node.outputs[1],cut.inputs[0])
        tree.links.new(cut.outputs[0],shader["Alpha"])


texture(display,"displays.jpg",True)
texture(sign,"displays.jpg",True)
texture(leaf,"spray.png")
texture(asphalt,"aggregate.jpg")
tree = asphalt.node_tree
wear = tree.nodes.new("ShaderNodeTexImage")
wear.image = bpy.data.images.load(str(bake/"wear.jpg"))
wear.image.colorspace_settings.name = "Non-Color"
sep = tree.nodes.new("ShaderNodeSeparateColor")
tree.links.new(wear.outputs[0],sep.inputs[0])
tree.links.new(sep.outputs[1],tree.nodes["Principled BSDF"].inputs["Roughness"])


class Detail(Part):
    def __init__(self):
        super().__init__()
        self.coords = {}

    def quad(self,mat,pts,uv=((0,0),(1,0),(1,1),(0,1))):
        self.coords[len(self.faces)] = uv
        self.add(mat,pts,[(0,1,2,3)])

    def panel(self,i,a,b,y,h,mat=sign,lo=0,hi=1):
        w = 1024 if i in (0,2,6) else 512
        t = 512 if i == 0 else 256
        x0,v0 = i%4*512+3, 1024-i//4*256-3
        self.quad(mat,[(x,y+dy*h,z) for (x,z),dy in [(a,-.5),(b,-.5),(b,.5),(a,.5)]],
                  [((x0+u*(w-6))/2048,(v0-v*(t-6))/1024) for u,v in
                   [(lo,1),(hi,1),(hi,0),(lo,0)]])

    def finish(self,*args):
        obj = super().finish(*args)
        if self.coords:
            uv = obj.data.uv_layers.new()
            for i,coords in self.coords.items():
                for j,pt in zip(obj.data.polygons[i].loop_indices,coords):
                    uv.data[j].uv = pt
        return obj


def billboard(part,i,a,b,y,h):
    a,b = Vector(a),Vector(b)
    n = Vector((a.y-b.y,b.x-a.x)).normalized()
    band(part,black,a,b,y,.43,h+.32)
    part.panel(i,a+n*.23,b+n*.23,y,h)
    for s in sides:
        band(part,silver,a,b,y+s*(h/2+.12),.59,.14)
        band(part,neon if i==9 else cool,a+n*.31,b+n*.31,y+s*(h/2+.12),.045,.044)


# SB-01 offsets of the registered 300 m box. A narrower apron leads to Dogenzaka.
west,east,north,south = -63.164,236.836,-88.199,211.801
p = Detail()
border = [(west,north),(east,north),(east,south),(west,south),
          (west,77),(-195,77),(-195,-68),(west,-68)]
for x,u,z,v in [(west,east,north,south),(-195,west,-68,77)]:
    corners = [(x,z),(x,v),(u,v),(u,z)]
    p.quad(asphalt,[(a,0,b) for a,b in corners],[(a/7.2,-b/7.2) for a,b in corners])
p.finish("road_surface")
p = Part()
outer = [(x+(-1 if x<0 else 1)*7,z+(-1 if z<0 else 1)*7) for x,z in border]
# Miter the concave apron corners with the box. Sink the feather below grade.
for i,a in enumerate(border):
    j = (i+1)%len(border)
    p.add(edge,[(x,h,z) for (x,z),h in [(a,0),(border[j],0),(outer[j],-.26),(outer[i],-.26)]],
          [(0,1,2,3)])
rim = p.finish("PLATEAU_feather").data
rgba = rim.color_attributes.new(name="Color",type='BYTE_COLOR',domain='POINT')
for v,col in zip(rim.vertices,rgba.data):
    col.color = (1,1,1,1 if v.co.z==0 else 0)
rim.color_attributes.active_color = rgba

c = ways["1335178864"]
p = Part()
for chain in [
    c[2:13]+[[26,-85],[-58,-85],[-32,-36]],
    c[14:25]+[[200,0],[200,-85],[42,-85]],
    c[26:37]+[[-2,70],[2,185],[200,185],[200,16],[54,16.4]],
    c[39:49]+[[-60,5],[-91,10],[-170,34],[-170,74],[-59,74],[-59,185],[-33,185],[-33,62]],
    c[51:64]+[[-40,-37],[-117,-66],[-95,-17],[-60,-13]],
    [[-110,0],[-122,-7],[-186,-44],[-193,20],[-120,7]],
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
# Cast bronze at SB-02. Fuse overlapping anatomical volumes before smoothing.
p = Detail()
for y,w,h,d in [(.21,1.41,.22,1.72),(.38,1.28,.13,1.58),(.72,1.08,.56,1.35),
                (1.04,1.19,.09,1.46),(1.13,1.26,.1,1.52)]:
    p.box(stone,0,y,0,w,h,d,.05)
p.box(bronze,0,.74,.687,.79,.37,.038,.017)
p.panel(15,(-.375,.71),(.375,.71),.74,.32)
p.box(patina,0,1.20,0,.88,.064,1.14,.03)
plinth = p.finish("granite",at("SB-02"))
texture(stone,"aggregate.jpg")
uv = plinth.data.uv_layers.active
for f in plinth.data.polygons:
    if plinth.data.materials[f.material_index] == stone:
        for j in f.loop_indices:
            x,y,z = plinth.data.vertices[plinth.data.loops[j].vertex_index].co
            uv.data[j].uv = ((x+y)*1.3,(z+y)*1.3)
p = Part()


def oval(x,y,z,w,h,d,tilt=0,mat=bronze):
    vertices,faces = [],[]
    for i in range(13):
        a = pi*(i/12-.5)
        for j in range(20):
            b = j*pi/10
            dy,dz = h*sin(a),d*cos(a)*sin(b)
            vertices.append((x+w*cos(a)*cos(b),y+dy*cos(tilt)-dz*sin(tilt),
                             z+dz*cos(tilt)+dy*sin(tilt)))
            if i:
                k,l = i*20+j,i*20+(j+1)%20
                faces.append((k-20,k,l,l-20))
    p.add(mat,vertices,faces)


oval(0,1.56,-.06,.211,.397,.24,.39)
oval(0,1.79,.102,.193,.261,.194,.31)
oval(0,1.954,.166,.142,.237,.148,.18)
oval(0,2.137,.213,.173,.168,.174)
oval(0,2.102,.328,.121,.083,.158,-.14)
oval(0,2.063,.343,.09,.052,.123,-.12)
for s in sides:
    oval(.164*s,1.423,-.113,.125,.202,.208,.25)
    oval(.19*s,1.282,.021,.091,.057,.16)
    oval(.121*s,1.674,.16,.078,.21,.096,.03)
    oval(.116*s,1.452,.19,.049,.202,.052,-.09)
    oval(.116*s,1.276,.243,.071,.057,.106)
    oval(.114*s,2.127,.265,.066,.083,.085)
    oval(.082*s,2.199,.323,.059,.032,.049)
    # One upright ear and one folded tip.
    tip = (.148*s,2.417 if s>0 else 2.322,.153 if s>0 else .248)
    p.add(bronze,[(.045*s,2.251,.245),(.181*s,2.18,.193),(.091*s,2.193,.084),tip],
          [f[::s] for f in [(0,1,3),(1,2,3),(2,0,3),(0,2,1)]])
p.tube(bronze,[(0,1.42,-.23),(-.109,1.326,-.341),(-.243,1.295,-.299),
               (-.335,1.306,-.161),(-.331,1.335,-.035),(-.294,1.35,.015)],.135)
dog = p.finish("Hachiko_statue",at("SB-02"))
bpy.context.view_layer.objects.active = dog
dog.select_set(True)
dog.data.remesh_voxel_size = .009
bpy.ops.object.voxel_remesh()
for kind,amount in [('SMOOTH',6),('DECIMATE',.21)]:
    mod = dog.modifiers.new(kind,kind)
    if kind == 'SMOOTH':
        mod.iterations = amount
    else:
        mod.ratio = amount
    bpy.ops.object.modifier_apply(modifier=mod.name)
for f in dog.data.polygons:
    f.use_smooth = True
p = Part()
oval(0,2.137,.47,.065,.044,.037,mat=iron)
for s in sides:
    oval(.092*s,2.163,.354,.024,.018,.014,mat=black)
    oval(.09*s,2.168,.365,.006,.005,.005,mat=silver)
    p.tube(iron,[(s*.092,2.062,.36),(s*.077,2.062,.423),(s*.038,2.071,.461),
                 (0,2.072,.466)],.009,6)
    for x in (-.021,.021):
        p.beam(patina,(s*.116+x,1.262,.345),(s*.116+x,1.302,.314),.005)
p.lathe(patina,(0,1.961,.165),(0,1,.19),[(0,.16),(.038,.16)],32)
p.lathe(bronze,(0,1.941,.33),(0,0,1),[(0,.028),(.012,.028)])
features = p.finish("Hachiko_details",at("SB-02"))
for obj in (dog,features,plinth):
    obj.rotation_euler.z = 2.37

# Slatted benches, low planting beds, bollards and subway canopy.
p = Detail()
for x,z in [(7.8,53),(16,54),(18,38),(34,24),(40,57)]:
    for i in range(6):
        p.box(wood,x,.55,z+i*.093,2.37,.065,.078)
    for s in sides:
        p.box(iron,x+s*.91,.31,z+.24,.084,.48,.55)
        p.box(iron,x+s*.91,.71,z+.24,.054,.067,.55)
    p.box(concrete,x,.375,z+1.15,3.4,.55,1.07,.085)
    p.box(bark,x,.66,z+1.15,3.17,.04,.92)
    for i in range(20):
        u,v = x+rng.uniform(-1.41,1.41),z+rng.uniform(.86,1.44)
        p.quad(leaf,[(u-.24,.59,v),(u+.24,.59,v),(u+.2,1.02,v-.18),(u-.2,1.02,v-.18)])
for x in (20,24.4):
    for z in (43,46,49):
        p.box(silver,x,1.57,z,.14,3,.14)
    p.box(glass,x,.59,46,.23,1,6.7)
    p.box(iron,x,3,46,.2,.23,7)
for i in range(10):
    p.box(silver,22.2,3.13,42.5+i*.77,5.1,.13,.08)
p.box(mirror,22.2,3.2,46,5.1,.06,7.2)
p.box(iron,22.2,2.72,42.57,4.7,.75,.32)
p.panel(14,(23,42.38),(21.4,42.38),2.72,.69)
p.box(black,22.2,.108,46,4,.015,6.5)
for i in range(8):
    p.box(silver,22.2,.123,42.85+i*.33,3.97,.018,.06)
p.finish("Hachiko_square")

# Channel arrows, cast utility covers and inset drainage slots.
p = Part()
for x,z,a in [(-44,-7,0),(-58,-1,pi),(43,3,pi),(64,11,0),(21,-39,1.78),(-18,58,-1.33)]:
    def road(u,v):
        return x+u*cos(a)-v*sin(a),z+u*sin(a)+v*cos(a)
    prism(p,white,[road(u,v) for u,v in [(-2,-.15),(.45,-.15),(.1,-.75),(2,0),
                                            (.1,.75),(.45,.15),(-2,.15)]],.004,.018)
for x,z in [(6,9),(-12,5),(21,11),(-29,-7),(32,2),(-46,1),(9,-24)]:
    p.lathe(iron,(x,0,z),(0,1,0),[(0,.395),(.012,.395),(.018,.35)],24)
    for i in range(-4,5):
        p.box(black,x,.021,z+i*.062,.61-abs(i)*.061,.008,.027)
for x,z in [(21,14.28),(28,15),(25,-.55),(-20,-9),(-29,7.2),(-13,21.6)]:
    p.box(iron,x,.013,z,.86,.025,.42)
    for j in range(12):
        p.box(black,x-.37+j*.067,.029,z,.038,.009,.36)
rubber = material("wheel_wear","211D20",rough=.56,alpha=.115)
for x,z,a,length in [(-84,-6,.08,41),(-92,3,-.09,51),(33,3,.04,43),(36,10,.04,31),
                     (12,-26,-1.32,31),(-11,52,1.82,19)]:
    for s in sides:
        for t in (-.062,.062):
            offset = s*.83+t
            pts = [(x+cos(a)*u-sin(a)*v,.003,z+sin(a)*u+cos(a)*v)
                   for u,v in [(0,offset),(0,offset+.09),(length,offset+.09),(length,offset)]]
            p.add(rubber,pts,[(0,1,2,3)])
p.finish("street_ironwork")

# Signal heads. Lens and hood share a local forward axis pointing toward traffic.
red_led = material("signal_red","FF2516",light=3.1)
go = material("signal_green","16F0AD",light=3.1)
wait = material("signal_amber","884B08",.07,.21,light=.04)
green_dim = material("green_lens","064338",.14,.15)
timing = material("timing_window_off","101715",.18,.34)
dim = material("lens_unlit","3A1719",.24,.2)
lens = material("lens_cover","BFD9DC",.05,.1,alpha=.18)
for i,(x,z,side,angle) in enumerate([
    (-19.4,-11.7,1,-pi/2),(-22,12,-1,-pi/2),(19,16,-1,pi/2),(21,-8,1,pi/2),
    (-8,-13,1,0),(11.9,21.5,-1,pi)]):
    p = Part()
    p.lathe(iron,(0,.11,0),(0,1,0),[(0,.24),(.34,.24),(.48,.145),(7.1,.077)],14)
    for h in (2.6,4.9,5.55,6.3):
        p.lathe(silver,(0,h,0),(0,1,0),[(0,.156),(.08,.156)])
    arm = side if i<2 else -side
    if i>=4:
        arm = 1 if i==4 else -1
    p.beam(iron,(0,5.48,0),(arm*4.65,5.48,0),.125,sides=8)
    p.beam(iron,(0,6.3,0),(arm*3.9,5.48,0),.062,sides=8)
    p.box(iron,arm*3.8,5.09,0,1.53,.63,.33,.11)
    p.box(iron,0,2.93,.31,.52,1.13,.37,.07)
    for j,mat in enumerate([green_dim if i<4 else go,wait,red_led if i<4 else dim]):
        u = arm*3.8+(j-1)*.465
        p.lathe(black,(u,5.09,.16),(0,0,1),[(0,.193),(.091,.193)],20)
        p.lathe(mat,(u,5.09,.25),(0,0,1),[(0,.162),(.019,.15),(.031,.088)],20)
        p.lathe(lens,(u,5.09,.26),(0,0,1),[(0,.171),(.04,.125)],20)
        for k in range(12):
            a,b = (k-1)*pi/10,k*pi/10
            p.add(iron,[(u+.2*cos(t),5.09+.2*sin(t),d) for t,d in
                        [(a,.24),(a,.51),(b,.51),(b,.24)]],[(0,1,2,3),(3,2,1,0)])
    for j,h in enumerate([2.7,3.14]):
        p.box(timing,0,h,.51,.39,.409,.07)
        p.box(iron,0,h+.213,.611,.48,.032,.29)
        m = red_led if j else go
        if (i<4) != bool(j):
            m = dim if j else green_dim
        p.lathe(m,(0,h+.101,.55),(0,0,1),[(0,.037),(.015,.037)])
        p.box(m,0,h+.005,.557,.068,.127,.023)
        for s in sides:
            p.beam(m,(0,h-.033,.557),(.037*s if j else .094*s,h-.149,.557),.034)
            p.beam(m,(0,h+.055,.557),(.074*s,h-.024+s*.052*(1-j),.557),.025)
            for k in range(5):
                p.box(m,s*.159,h-.132+.062*k,.557,.028,.043,.016)
    p.beam(iron,(0,7,0),(0,7.41,-1.64),.105,sides=10)
    p.box(lamp,0,7.38,-1.64,.49,.16,.89,.052)
    p.finish("street_mast_"+str(i),(x,0,z)).rotation_euler.z = angle
anchor("lamp_socket",(17.36,7.38,16),"service")
anchor("timing_window_off",(19.51,3.14,16),"inactive_signal")


def frontage(part, a, b, h, trim, step=3.65, bay=2.4):
    a,b = Vector(a),Vector(b)
    n = max(1,round((b-a).length/bay))
    # Recessed light pools behind the projecting spandrels.
    for j in range(n):
        u,v = a.lerp(b,(j+.05)/n),a.lerp(b,(j+.95)/n)
        for level in range(int(h/step)):
            if level==0 or rng.random() < (.36 if h<60 else .14):
                m = [lit[2],lit[0],warm,lit[3],lit[1]][(j//2)%5] if level==0 else rng.choice(lit)
                if level==0:
                    band(part,iron,u,v,.64,.18,.14)
                    band(part,silver,u,v,2.55,.21,.09)
                    band(part,warm,u,v,2.76,.16,.074)
                band(part,m,u,v,step*(level+.43),.083,step*.69)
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
p = Detail()
# A shallow, continuous cylindrical sweep across the three QFRONT facets.
def veil(t):
    a = (t-.5)*.89
    return (-7.7+19.8*sin(a),-24.52+19.8*(cos(a)-1)-1.6*(t-.5))


for i in range(24):
    t,u = i/24,(i+1)/24
    a,b = veil(t),veil(u)
    for y,h,cell in [(22.4,11.8,0),(34.6,6.2,8),(14.22,3.45,13)]:
        p.panel(cell,a,b,y,h,display,t,u)
    for y,h in [(12.34,.38),(16.23,.56),(29.86,3.1),(39.57,3.69)]:
        band(p,black,a,b,y,.34,h)
        band(p,silver,a,b,y-h*.47,.43,.081)
    for y in (28.52,31.22,38.12):
        band(p,cool,a,b,y,.42,.067)
    p.box(silver,a[0],29.88,a[1]+.19,.083,2.59,.12)
    p.box(silver,a[0],39.94,a[1]+.19,.083,2.81,.12)
    for y in (2,6,10):
        n = Vector((0,.04))
        v,w = Vector(a),Vector(b)
        band(p,lit[(i//3+int(y))%3],v-n*14,w-n*14,y,.09,3.66)
        for k in (y-1.15,y-.82,y+.32):
            band(p,wood,v-n*6,w-n*6,k,.3,.099)
        if i%2==0:
            p.box(iron,a[0],y,a[1],.086,4,.13)
            p.box(warm,a[0]+.32,y+1,a[1]-.27,.44,.27,.29)
        band(p,warm,v,w,y+1.68,.14,.094)
        band(p,iron,v,w,y+1.89,.51,.29)
        p.quad(mirror,[(x,y+d,z+.01) for (x,z),d in [(a,-1.9),(b,-1.9),(b,1.88),(a,1.88)]])
for t in (0,1):
    x,z = veil(t)
    p.box(iron,x,26.9,z,.43,29.33,.59)
    p.box(cool,x,26.9,z+.31,.12,29.31,.07)
p.finish("QFRONT_veil")

# The northeast corner and the thinner street walls share the same custom atlas.
p = Detail()

for pts,h,trim in [
    (ways["60739635"],35.1,enamel),
    (ways["116806281"],34.2,iron),
    ([(-94,-21.3),(-89,-47.6),(-69.4,-49.5),(-72.8,-17.6)],37.8,concrete),
    ([(-67,-19),(-63,-51),(-48,-37),(-48,-20.8)],24.1,enamel),
    ([(-47.5,-20.8),(-47.5,-36.6),(-34.6,-28.1),(-35.8,-22.4)],24.1,red),
    ([(-46,-72),(-38,-69),(-40,-51),(-52,-62)],24.2,silver),
    ([(-41,-85),(14,-83),(8,-56),(-23,-63),(-34,-59)],31.6,enamel),
    ([(-118,-29),(-100,-22),(-97,-42),(-117,-53)],29.8,silver),
    ([(-91,17),(-69,14),(-71,36),(-88,37)],24,iron),
    ([(38,-77),(54,-75),(53,-61),(35,-64)],34.6,silver),
    ([(87,-30),(96,-31),(96,-6),(87,-6)],32.1,enamel),
    ([(107,-28),(123,-38),(127,-9),(109,-6)],25.3,silver),
    ([(128,-47),(157,-41),(150,-8),(132,-8)],47.5,concrete),
    ([(-62,73),(-48,68),(-58,152),(-62,149)],99.67,teal),
]:
    prism(p,glass,pts,.011,h)
    cx,cz = sum(t[0] for t in pts)/len(pts),sum(t[1] for t in pts)/len(pts)
    p.box(iron,cx,h+1.31,cz,5.7,2.62,4.8)
    p.lathe(silver,(cx,h+2.62,cz),(0,1,0),[(0,1.6),(2.43,1.6),(2.61,1.43)],16)
    for j in range(4):
        p.box(enamel,cx-3+j*2,h+.48,cz+3.85,1.87,.96,1.62)
        p.lathe(black,(cx-3+j*2,h+.96,cz+3.85),(0,1,0),[(0,.64),(.083,.64)],12)
        for k in range(5):
            p.box(silver,cx-3+j*2,h+1.05,cz+3.45+k*.2,1.04,.05,.04)
    for a,b in zip(pts,pts[1:]+pts[:1]):
        if (Vector(a)-Vector(b)).length>4:
            frontage(p,a,b,h,trim,4,3)
    for a,b in zip(pts[:2],pts[1:3]):
        band(p,concrete,a,b,h+1,.2,2)
# Rounded ad column stands between the two western street mouths.
for y,r,h,mat in [(0,5.3,4,enamel),(4,5.35,8,iron),(12,5.4,2,red),
                  (14,5.57,7,screen),(21,5.65,1.6,red),(22.6,5.25,3,enamel)]:
    p.lathe(mat,(-33,y,-24),(0,1,0),[(0,r),(h,r)],32)
for i,(x,z,w,h,y) in enumerate([(-33,-24,10,7,29),(-48,-28,11,7,28),(-65,-31,8,6,28),
                                (-81,-29,12,7,41),(-16,-60,16,9,37),(94,-10,11,7,36),
                                (41,-9,16,7,38)]):
    for side in sides:
        p.box(iron,x+side*w*.38,y-h*.52,z,.21,h*1.12,.21)
    billboard(p,[9,10,13,11,10,9,13][i],(x-w/2,z),(x+w/2,z),y,h)
for a,b,y,h,i in [((-45,11.9),(-37.6,21.1),8,6,11),((-38,24.1),(-41.2,40),8,7,13),
                  ((-45,11.9),(-37.6,21.1),24,9,10),((-46,-20),(-39,-21),15,5,9),
                  ((33,-6.9),(49,-6),21,10,9),((24.9,-16),(32,-6.9),21,8,10),
                  ((86,-7),(86,-26),20,11,13),((-62,-18),(-49,-20),17,7,11)]:
    billboard(p,i,a,b,y,h)
for y,i in [(6,13),(11,9),(16,10),(21,11)]:
    for j in range(12):
        a,b = -1.5+j*.25,-1.25+j*.25
        p.panel(i,(-33+5.73*sin(a),-24+5.73*cos(a)),(-33+5.73*sin(b),-24+5.73*cos(b)),
                y,4.67,sign,j/12,(j+1)/12)
    p.lathe(iron,(-33,y+2.37,-24),(0,1,0),[(0,5.79),(.16,5.79)],32)
p.finish("Magnet_and_arcade")


# Layered entrance recesses and metalwork under the advertising fronts.
p = Detail()
for a,b in [((-66,-19),(-48,-20.8)),((-46,-20.8),(-36,-22.4)),((33,-8),(50,-7.1)),
            ((25.9,-17.2),(32.9,-8))]:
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
        band(p,warm if i%3 else lit[1],u,v,1.63,.24,2.15)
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

    for y in range(4,h+3,3):
        p.box(silver,x,y,z+.47,w+.28,.16,.37)
        p.panel(9+(y//3)%3,(x-w/2,z+.39),(x+w/2,z+.39),y+1.41,2.53)
for y in (5,9,13,17,21):
    band(p,iron,(-65,-18),(-58,-18.8),y,1.86,.22)
    for j in range(4):
        band(p,silver,(-65,-17.1),(-58,-17.9),y+.31+j*.25,.065,.065)
    for j in range(7):
        p.box(silver,-65+j,y+.5,-17.1-j*.114,.055,1.14,.055)

p.finish("storefronts")

# Receding street closures, indicative only. Keep the road open under JR.
p = Part()
for x,z,w,d,h in [(-43,-77,26,14,31),(-105,-57,19,15,32),
                  (103,-60,14,25,38),(188,-24,23,40,28),(218,5,16,39,26),
                  (-174,-53,30,19,34),(-176,53,32,27,33),(-140,46,34,19,29),
                  (-105,49,21,25,21),(33,143,35,42,38),(17,-73,27,21,38),(-189,26,10,18,23),(-185,-36,14,9,26),(-46,-52,10,9,21)]:
    p.box(glass,x,h/2,z,w,h,d)
    for s in sides:
        for j in range(0,w,3):
            p.box(silver,x-w/2+j,h/2,z+s*d/2,.11,h,.19)
        for j in range(0,d,3):
            p.box(iron,x+s*w/2,h/2,z-d/2+j,.17,h,.16)
        for level in range(1,h//4):
            for j in range(0,w-3,3):
                if rng.random()<.4:
                    p.box(rng.choice(lit),x-w/2+j+1.5,level*4+1,z+s*d/2,2.84,2.56,.08)
    for i in range(3,h,4):
        p.box(enamel if x>0 else concrete,x,i,z,w+.33,.73,d+.33)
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

for i in range(24):
    a,b = (i-12)*.116,(i-11)*.116
    u,v = (-132.1+6.64*cos(a),-3.7+6.64*sin(a)),(-132.1+6.64*cos(b),-3.7+6.64*sin(b))
    band(p,glass,u,v,1.91,.15,3.65)
    band(p,iron,u,v,3.73,1.41,.23)
    p.box(silver,u[0],1.92,u[1],.134,3.84,.134)
p.finish("109_peripheral")

# Ribbed nickel skin, continuous smoked slots and illuminated folded crown.
p = Detail()
def nose(a,r=6.69):
    return -132.1+r*sin(a),-3.7+r*cos(a)


for j in range(48):
    a,b = j*pi/24,(j+1)*pi/24
    x,z = nose(a)
    p.box(silver,x,18,z,.103,28,.103)
    for h in (6,11.6,17.2,22.8,28.4):
        band(p,glass,nose(a,6.61),nose(b,6.61),h,.097,1.47)
        band(p,iron,nose(a),nose(b),h-.76,.14,.12)
        if (j+int(h))%4==0:
            band(p,warm,nose(a,6.67),nose(b,6.67),h+.47,.055,.14)
    for h in (33.34,39.96):
        band(p,neon,nose(a),nose(b),h,.13,.119)
    band(p,black,nose(a,6.6),nose(b,6.6),36.6,.08,6.21)
    if 6<=j<18:
        p.panel(12,nose(a,6.72),nose(b,6.72),36.6,5.92,sign,(j-6)/12,(j-5)/12)
for s in sides:
    p.beam(neon,(-125.24,41.2,-3.7),(-125.24,43.41,-3.7+s*2.6),.47)
    p.beam(neon,(-125.24,43.41,-3.7+s*2.6),(-125.24,45.62,-3.7),.47)
    p.beam(iron,(-125.4,40.64,-3.7+s*1.3),(-125.4,44.4,-3.7+s*1.3),.1)
p.lathe(cool,(-125.25,43.41,-3.7),(1,0,0),[(0,.73),(.15,.73)],24)
p.finish("Dogenzaka_crown")

# East tower and a stepped skyline behind the railway, clear of the bridge throat.
p = Part()
tower = [(118.2,107.5),(172.9,84.8),(197.9,144.9),(143.2,167.6)]
prism(p,teal,tower,0,220)
for a,b in zip(tower,tower[1:]+tower[:1]):
    frontage(p,a,b,220,glass,4.3,2)
    for y in (17,42,86,152,218):
        band(p,iron,a,b,y,1.45,2)
p.finish("Scramble_Square")
p = Detail()
for x,z,w,d,h in [(160,31,33,28,56),(193,19,29,36,117),(128,30,29,26,35)]:
    p.box(glass,x,h/2,z,w,h,d)
    for i in range(4,h,4):
        p.box(teal,x,i,z,w+.38,.68,d+.38)
    for i in range(0,d,2):
        p.box(silver,x-w/2,h/2,z-d/2+i,.13,h,.1)
    p.box(iron,x-w/2-1,27,z,2.4,14,d*.94)
    for j in range(7):
        p.box(silver,x-w/2-2.25,27,z-d*.42+j*d*.14,.14,14,.12)
    p.panel(13 if x==160 else 10,(x-w/2-2.36,z-d*.46),(x-w/2-2.36,z+d*.46),27,13.7)
p.finish("east_skyline")

# Street face after the gate was turned north. An open, divided passage
# continues beneath the tracks. SB-03 is not used as a row of fare gates.
p = Part()
face = [(48.1,22.6),(52.3,62.9),(79,60),(75,21)]
prism(p,concrete,face,4.15,4.5)
p.box(iron,51.5,8,41,3,7,38)
p.box(glass,76,8,41,6,7,38)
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

p.finish("Hachiko_gate")
# West-facing entrance. Ticket gates face north on the far side of the split.
p = Detail()
for z in (44,60):
    p.box(iron,48,2,z,.68,3.84,.68)
    p.box(enamel,47.58,2.47,z,.22,2.36,.56)
    p.box(jade,47.44,3.52,z,.1,.27,.62)
for h in (4.3,7.7,11.41):
    p.box(iron,46.8,h,44.8,1.22,.33,44.8)
    p.box(silver,46.12,h+.12,44.8,.33,.09,44.8)
for i in range(22):
    z = 22.6+i*2
    p.box(glass,47.61,7.89,z+1,.31,7,2)
    p.box(silver,46.59,7.89,z,.18,7.34,.14)
    p.beam(iron,(46.66,4.44,z),(46.66,7.63,z+2),.13)
    p.beam(iron,(46.66,11.34,z),(46.66,7.78,z+2),.13)
    for y in (5.6,9.2):
        p.box(lit[(i*7+int(y))%4],47.42,y,z+1,.064,1.42,1.89)
    p.box(jade,45.99,4.56,z+1,.12,.43,2)
    p.box(iron,46,3.89,z+1,2,.23,2)
    p.box(lamp,45.49,3.76,z+1,.23,.041,1.8)
p.box(iron,45.85,6.47,52,.58,3.52,14.77)
p.panel(2,(45.53,45),(45.53,59),6.47,3.39)
p.box(jade,45.74,3.92,52,.66,.52,14)
p.panel(2,(45.38,47.1),(45.38,49.5),3.92,.51)
for z in (30,39):
    p.box(black,46.05,7.5,z,.51,5.23,8.7)
    p.panel(10 if z==30 else 13,(45.77,z-4.23),(45.77,z+4.23),7.5,5)
for i in range(10):
    x = 65.7+i*1.12
    p.box(iron,x,.24,59.8,.34,.29,1.79,.09)
    p.box(silver,x,.69,59.8,.31,.83,1.78,.082)
    p.box(black,x,1.13,59.8,.34,.12,1.81,.093)
    for s in sides:
        p.box(jade,x,.89,59.8+s*.889,.241,.35,.034)
        p.box(go,x,1.034,59.8+s*.914,.134,.041,.024)
        p.lathe(go,(x,1.19,59.8+s*.59),(0,1,0),[(0,.09),(.012,.09)],12)
        p.box(black,x,.776,59.8+s*.928,.181,.044,.029)
        p.box(glass,x+s*.24,.756,59.9,.161,.61,.081)
p.box(iron,71,3.03,58.2,12,.94,.48)
p.panel(6,(76.8,57.94),(73,57.94),3.03,.85)
for x in (65.3,69.5,74.4,76.8):
    p.box(silver,x,3.78,58.2,.07,.61,.07)
for x in (57,62):
    p.box(silver,x,3.61,54,.07,1.07,.07)
p.box(black,59.5,2.99,54,.44,.97,5.3)
p.panel(6,(59.26,51.97),(59.26,56.03),2.99,.91)
p.box(enamel,59.1,1.99,60.98,11,3.81,.54)
p.panel(6,(61.27,60.65),(56.93,60.65),2.91,.92)
for i in range(7):
    x = 55.2+i*1.28
    p.box(iron,x,1.04,60.31,1.17,1.86,.79,.072)
    p.box(silver,x,1.21,59.91,1.06,1.36,.07)
    p.box(jade,x,1.75,59.84,1.03,.16,.083)
    p.box(black,x-.09,1.34,59.84,.63,.51,.11)
    p.box(lit[1],x-.09,1.34,59.77,.55,.42,.032)
    p.box(black,x,.79,59.81,.73,.13,.19)
    p.box(amber,x+.34,1.24,59.82,.093,.25,.07)
p.box(glass,70,2,65,17,4,.45)
# Light strips are real emitters so the imported hall stays readable without fixtures.
fluor = material("concourse_diffuser","FFF3D9",light=9)
for x in (54,58,62,66,70,74,78):
    for z in (46.1,51.2,56.3,61.4):
        p.box(iron,x,3.84,z,.57,.22,3.78)
        p.box(fluor,x,3.71,z,.44,.07,3.67)
p.box(concrete,79.42,2.1,52,.33,4.2,25)
for i in range(12):
    z = 41+i*2
    p.box(silver,79.17,2,z,.15,3.82,.08)
    p.box(lit[i%3],79.11,2.3,z+1,.076,1.5,1.8)
    p.box(jade,79.05,1.39,z+1,.12,.24,2)
p.box(iron,70,3.42,63,17,1.42,.45)
for i in range(8):
    p.box(silver,62.6+i*2,1.31,64.7,.11,2.62,.11)
    p.box(lit[2],63.6+i*2,1.61,64.81,1.9,1.99,.1)
for i in range(4):
    x = 65.6+i*1.92
    p.box(iron,x,3.03,57.88,.026,.81,.076)
    for j in range(4):
        p.box(steel,x+.94,2.79+j*.16,57.88,1.85,.012,.021)
for z in (52.3,57.5):
    for j in range(16):
        p.box(concrete,64+j,.112,z,.014,.009,5.1)
for z in range(53,61):
    p.box(concrete,70,.112,z,18,.009,.014)
p.finish("Hachiko_gate_fitout")
p = Part()
p.box(material("ATOS_window_off","111A1B",.19,.27),0,0,0,7.66,.76,.07)
slot = p.finish("ATOS_window_off",(68.99,3.03,57.93))
slot["connected"] = False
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
for i in range(22):
    p.box(steel,8+i*2,11,63.19,1.97,2.7,.11)
    p.box(silver,8+i*2,11,63.11,.074,2.7,.09)
p.box(glass,26,6.9,62.7,38,4.12,.48)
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

# W2-S3 sections, swept with mitered joints. Railheads are at local y=h.
def viaduct(route,h,jr):
    p = Part()
    vectors = list(map(Vector,route))
    normals = []
    for a,b in zip(vectors,vectors[1:]):
        d = (b-a).normalized()
        normals.append(Vector((-d.y,d.x)))
    for index,(a,b) in enumerate(zip(vectors,vectors[1:])):
        n = normals[index]
        left = normals[max(index-1,0)] + n
        right = normals[min(index+1,len(normals)-1)] + n
        left /= left.dot(n)
        right /= right.dot(n)
        length = (b-a).length

        def pt(t,z,y):
            v = (a+left*z).lerp(b+right*z,t)
            return v.x,h+y,v.y

        def line(m,z,y,w,depth):
            p.beam(m,pt(0,z,y),pt(1,z,y),w,depth)

        def posts(step):
            count = max(1,round(length/step))
            return [(j+.5)/count for j in range(count)]

        if jr:
            line(concrete,0,-.48,9.3,.28)
            line(concrete,0,-1.15,5.7,1.06)
            line(iron,0,-.25,7.05,.18)
        else:
            line(concrete,0,-.34,7.2,.24)
        for side in sides:
            tc = side*(1.9 if jr else 1.65)
            for t in posts(.6):
                half = 1.025 if jr else 1.125
                p.beam(concrete if jr else iron,pt(t,tc-half,-.175),pt(t,tc+half,-.175),.22,.11)
            for s in sides:
                z = tc+s*(.5335 if jr else .7175)
                line(rail,z,-.07,.068,.14)
                line(iron,z,-.132,.125,.022)
            if jr:
                line(concrete,side*4.44,.14,.42,.96)
                line(green,side*4.44,.4,.45,.11)
                line(iron,tc,5.24,.029,.029)
                count = max(1,round(length/24))
                for j in range(count):
                    t = j/count
                    p.beam(iron,pt(t,side*4.18,-.29),pt(t,side*4.18,6.74),.15)
                    p.beam(iron,pt(t,side*4.18,6.41),pt(t,0,6.41),.14)
                    p.beam(silver,pt(t,side*4.18,5.25),pt(t,tc,6.41),.095)
                    for k in range(5):
                        u = (j+k/5)/count
                        v = (j+(k+1)/5)/count
                        rise = 6.36-.38*sin(pi*k/5)
                        p.beam(iron,pt(u,tc,rise),pt(v,tc,6.36-.38*sin(pi*(k+1)/5)),.037)
                        p.beam(iron,pt(u,tc,rise),pt(u,tc,5.24),.021)
            else:
                line(rail,side*2.75,.045,.065,.095)
                line(amber,side*2.75,.135,.19,.032)
                line(amber,side*2.832,.055,.026,.15)
                line(silver,side*3.82,.24,.56,.05)
            web = side*(4.54 if jr else 3.52)
            line(steel,web,-.6,.09,1.76)
            for y in (.28,-1.48):
                line(steel,web,y,.48,.11)
            for t in posts(1.5):
                p.beam(steel,pt(t,web,-1.43),pt(t,web,.25),.32,.106)
                for y in (-1.29,.085):
                    p.stud(silver,pt(t,web+side*.16,y),(n.x*side,0,n.y*side),.049)
            for y in (.87,1.35):
                line(silver,side*4.1,y,.052,.052)
            for t in posts(2):
                p.beam(iron,pt(t,side*4.1,.16),pt(t,side*4.1,1.38),.058)
        for t in posts(2.4):
            p.beam(steel,pt(t,-3.52,-.96),pt(t,3.52,-.96),.24,.72)
    return p


route = [(56,-78),*ways["146060265"][::-1],(66,59),(78,102),(106,164),(122,199)]
p = viaduct(route,8,True)

for x,z in [(57,-54),(58,-32),(59,-6),(61,21),(79,106),(88,126),(99,149),(109,171),(118,190)]:
    p.box(concrete,x,2.9,z,3.4,5.8,2.3,.29)
    p.box(iron,x,6,z,13,.85,2.71)
for z in (-5,20):
    p.box(concrete,67,3,z,28,6,4.2)
p.box(iron,73.9,6.89,8,18.9,1.44,23)
for x in (54,56,58,60,62,64,66,68,70,72,74,76,78,80):
    p.box(black,x,6,8,.48,.49,23)
p.finish("Yamanote")
anchor("Yamanote_deck",at("SB-05",8),"structure")
curve = [(91,104),(103,91),(119,81),(136.2,73.1),(186,55.5),(233,36.6)]
p = viaduct(curve,15,False)
for x,z in [(93,102),(111,86),(133,75),(153,67),(174,60),(194,52),(215,44),(231,37)]:
    p.box(concrete,x,6.08,z,2.5,12.16,3.5,.32)
    p.box(iron,x,12.78,z,4,1.27,10)
p.finish("Ginza")
anchor("Ginza_deck",at("SB-06",15),"structure")
jr = atan2(62,28)
g = atan2(-38.1,100.8)
p = Part()
p.box(enamel,0,.46,0,52,.92,2.2)
for i in range(-24,25,6):
    p.box(silver,i,2.72,0,.36,3.66,.54)
    p.box(iron,i,4.39,0,.25,.32,2.55)
    for s in sides:
        p.beam(iron,(i,3,0),(i,4.4,s*1.15),.17)
p.box(enamel,0,4.66,0,53,.22,2.49)
p.box(iron,0,4.1,-1.6,52,.13,.48)
for x in range(-24,25,6):
    p.box(iron,x,4.31,-1.22,.09,.37,.92)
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
p = Detail()
# Branches carry staggered sprays with different azimuth and inclination.
for x,z,r in [(30,19.4,4.35),(39,22,3.5),(8.4,49,3.7),(7.5,57,3.3),
              (-31,13.8,3.6),(-44,10.2,3.5),(-69,11,3.8),(-89,11,3.5),
              (24,-18,3.4),(27,-32,3.6),(30,-47,3.6),(-64,-14,2.7),(15,47,3.4)]:
    p.lathe(concrete,(x,.1,z),(0,1,0),[(0,1.26),(.3,1.26),(.37,1.21)],16)
    p.lathe(bark,(x,.47,z),(0,1,0),[(0,.34),(.44,.24),(2.6,.172),(5.7,.069)],9)
    for i in range(12):
        a = i*2.4+rng.random()*.32
        h = 4.2+i*.31
        u,v = x+cos(a)*r*.48,z+sin(a)*r*.48
        p.beam(bark,(x,h*.54,z),(u,h,v),.123,sides=5)
        for j in range(4):
            b = a+rng.uniform(-1.28,1.28)
            scale = r*rng.uniform(.19,.48)
            tip = Vector((u+cos(b)*scale,h+rng.uniform(.32,1.71),v+sin(b)*scale))
            p.beam(bark,(u,h,v),tip,.061,sides=4)
            for k in range(5):
                b += 1.26
                mid = tip+Vector((cos(b)*.45,rng.uniform(-.36,.51),sin(b)*.45))
                dx = Vector((sin(b),0,-cos(b)))*rng.uniform(.61,1.19)
                dy = Vector((cos(b)*.59,rng.uniform(.32,.98),sin(b)*.59))
                p.quad(leaf,[mid-dx-dy,mid+dx-dy,mid+dx+dy,mid-dx+dy])
p.finish("plaza_trees")

required = {"QFRONT_media_6500K","ATOS_window_off","lamp_diffuser","JY_study","G_study"}
bpy.context.view_layer.update()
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
