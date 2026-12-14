"""Re-import actual GLBs. Only the setting, lighting and cameras are fixtures."""
from pathlib import Path
import sys
from math import pi
from random import Random

import bpy
from mathutils import Vector

HERE = Path(__file__).resolve().parent
sys.path.insert(0,str(HERE))
sys.dont_write_bytecode = True
from parts import Part, material, xyz
from art import weather


def place(name,x=0,y=0,z=0,yaw=0):
    path = HERE.parents[1] / "assets/glb/corridor-hero" / (name+".glb")
    bpy.ops.import_scene.gltf(filepath=str(path))
    for obj in bpy.context.selected_objects:
        if yaw:
            obj.rotation_mode = 'XYZ'
            obj.rotation_euler.z += yaw
        obj.location += Vector(xyz((x,y,z)))


def paving(p):
    slab = weather("paving","918E88",.01,.85)
    edge = weather("coping","C8C3B5",.06,.75)
    rubber = weather("asphalt","525458",.01,.86)
    line = material("edge","EADBC5")
    yellow = weather("tactile","F3B41E",.03,.62)
    p.box(rubber,0,-.23,0,51,.24,7.68)
    p.box(slab,0,-.92,0,51,1.15,7.12)
    p.box(rubber,0,-1.69,0,100,.35,100)
    # Local staining accumulated around the shoe and patched paving.
    grime = material("grime","645C4E",.02,.92)
    rng = Random(13)
    for x in range(-18,19,6):
        for j in range(105):
            a,b = rng.uniform(-.44,.44),rng.uniform(-.44,.44)
            p.box(grime,x+a,.0008,b,rng.uniform(.005,.031),.0016,rng.uniform(.006,.022))
    for i in range(-12,13):
        x=i*2
        p.box(slab,x,-.062,0,1.991,.124,5.566,.018)
        for s in (-1,1):
            for t in (-.5,.5):
                p.box(edge,x+t,-.064,3.441*s,.993,.128,.692,.012)
            p.box(line,x,.001,3.536*s,1.993,.005,.069)
            for j in range(10):
                p.box(rubber,x-.9+j*.2,.001,s*3.7,.099,.006,.141)
    for i in range(-35,36):
        x = i*.3
        for s in (-1,1):
            p.box(yellow,x,-.044,s*2.94,.296,.096,.297,.006)
            for u in range(-2,3):
                for v in range(-2,3):
                    p.beam(yellow,(x+u*.056,.004,2.94*s+v*.056),
                           (x+u*.056,.012,2.94*s+v*.056),.028,sides=8)
    for s in (-1,1):
        p.box(yellow,s*16,-.044,s*2.94,10.7,.096,.297)
        p.box(rubber,0,-1.48,s*5.95,58,.2,4.5)
        for z in (4.89,5.957):
            p.box(edge,0,-1.16,s*z,58,.144,.072)
        for i in range(-40,41):
            p.box(slab,i*.63,-1.31,s*5.43,.23,.152,2.1)
    # A distant street edge gives the glass and polished steel something to reflect.
    windows = material("glazing","536675",.52,.16)
    rng = Random(17)
    for i in range(-6,7):
        h = rng.uniform(6,15)
        p.box(slab if i%2 else edge,i*5,h/2-3,-17,4.95,h,5)
        for level in range(int(h/2.7)):
            p.box(windows,i*5,level*2.7-1,-14.42,4.3,1.53,.2)
            for u in range(-2,3):
                p.box(rubber,i*5+u,level*2.7-1,-14.3,.072,1.54,.056)


def station(view,p):
    jy16 = view in ("canopy","okubo-sign","atos-jy16")
    suffix = "-jy16" if jy16 else ""
    for x in range(-18,19,6):
        place("canopy",x)
        if x==0 or (view!='island' and x%12==0):
            place("column"+suffix,x)
    place("station-sign"+suffix,3.7 if view=="island" else 0,3.42,2.3)
    if view=="island":
        place("track-sign",0,3.42,2.26,-pi/2)
        cable = material("contact","393536",.63)
        for x in (7,19):
            place("portal",x,-1.09,8.35)
        for z in (5.43,11.26):
            for h in (4.22,5.51):
                p.beam(cable,(-10,h,z),(45,h,z),.025,sides=8)
        for x in range(-18,19,6):
            place("canopy",x,0,16.69)
        p.box(material("adjacent","A7A39B"),0,-.69,16.69,51,1.38,7.68)
        place("wayfinding",12,3.42,1.89,-pi/2)
        place("stair-guard",16)
        # Context beyond the end of the modular bays, for backlighting only.
        shell = material("cladding","A59F95",.16)
        glass = material("windows","455D71",.52,.21)
        p.box(shell,25,7.8,3,5,3.2,42)
        for j in range(-10,11):
            p.box(glass,22.48,7.9,j*2, .05,1.67,1.88)
        for i,height in enumerate((24,14,39,21,43,32,48)):
            z = i*9-21
            x = 43 + 4*(i%3)
            p.box(shell,x,height/2-2,z,6,height,8.85)
            for j in range(height//3):
                p.box(glass,x-3,j*3+.2,z,.12,1.8,8.46)
                for dz in (-3,-1.5,0,1.5,3):
                    p.box(shell,x-3.1,j*3+.2,z+dz,.12,1.85,.126)
        p.box(material("bracket","979D97",.42),0,3.435,1.93,.175,.029,2.521)
    else:
        place("track-sign"+suffix,3.7,3.42,2.3)
    if not jy16 and view!="island":
        place("wayfinding",-3.52,3.42,2.3)
    if view in ("fittings","info"):
        place("bench",-2.2,0,.52)
        place("information",-.78,0,1.14)
        place("stair-guard",2.56)
    elif view not in ("knee","column"):
        place("bench",1.83,0,.26)
        if view!="island" and not jy16:
            place("information",-2.22,0,.63)
        place("stair-guard",-8.71)
    paving(p)


CAMERAS = {
    "island": ((-5.25,1.58,2.22),(0,2.55,1.68),33),
    "platform": ((-3.9,1.54,11.25),(-.31,2,1.31),32),
    "okubo-sign": ((-1.35,2.14,6.4),(0,2.83,2.3),46),
    "station-sign": ((.8,2.06,5.98),(0,2.82,2.3),45),
    "atos-jy16": ((2.73,2.23,6.4),(3.36,2.79,2.3),43),
    "atos": ((2.73,2.23,6.4),(3.36,2.79,2.3),43),
    "guide": ((-4.57,2.17,5.73),(-3.5,2.8,2.3),46),
    "canopy": ((-4.46,1.56,5.51),(.58,2.43,1.12),26),
    "knee": ((-2.15,1.96,1.05),(0,3.059,.562),29),
    "column": ((1.2,1.43,2.32),(.10,1.64,0),30),
    "info": ((-1.2,1.56,3.92),(-.78,1.18,1.14),23),
    "fittings": ((-3.48,2.19,8.1),(.18,1,0),35),
    "reserve": ((2.3,1.78,4.9),(.1,.68,0),38),
    "oguard": ((-10,-4.22,18),(-.64,-1.98,0),38),
    "rivets": ((-5.33,-.87,4.04),(-3.86,-.24,2),42),
    "okubo": ((8,-3.9,10),(.66,-.39,0),33),
    "portal": ((-16.2,3.1,4.3),(0,3.9,0),33),
    "signal": ((-2.12,4.52,4.42),(-.03,4.23,2.72),25),
}


def setup(view):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = "OPTIX"
    prefs.refresh_devices()
    if any(d.type=="OPTIX" for d in prefs.devices):
        for device in prefs.devices:
            device.use = device.type=="OPTIX"
        scene.cycles.device = 'GPU'
    scene.cycles.samples = 10
    scene.cycles.max_bounces = 5
    scene.cycles.use_denoising = True
    scene.cycles.seed = 17
    scene.render.dither_intensity = 0
    scene.render.resolution_x = 1440
    scene.render.resolution_y = 810
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = 'PNG'
    scene.render.image_settings.color_mode = 'RGB'
    scene.world = bpy.data.worlds.new("Sky")
    scene.world.use_nodes = True
    scene.world.node_tree.nodes["Background"].inputs["Color"].default_value = (.52,.65,.83,1)
    scene.view_settings.view_transform = 'AgX'
    scene.view_settings.look = 'AgX - Medium High Contrast'
    p = Part()
    ground = weather("ground","686761",.01,.92)
    eye,focus,lens = CAMERAS[view]
    if view in ("oguard","rivets","okubo"):
        place("okubo" if view=="okubo" else "oguard")
        if view!="okubo":
            for x in (-7.6,7.6):
                place("pier",x)
        p.box(ground,0,-5.8,0,160,.2,160)
    elif view in ("portal","signal"):
        place("portal",3 if view=="signal" else 0)
        place("signal",0 if view=="signal" else -2.5)
        place("stop-marker",-2.5)
        p.box(ground,0,-.1,0,160,.2,160)
    elif view=="reserve":
        place("platform-door")
        p.box(ground,0,-.1,0,80,.2,80)
    else:
        station(view,p)
    p.finish("studio")
    bpy.ops.object.camera_add(location=xyz(eye))
    camera = bpy.context.object
    scene.camera = camera
    camera.data.lens = lens
    camera.rotation_euler = (Vector(xyz(focus))-camera.location).to_track_quat('-Z','Y').to_euler()
    if view not in ("platform","portal","oguard","okubo"):
        camera.data.dof.use_dof = True
        camera.data.dof.focus_distance = (Vector(xyz(focus))-camera.location).length
        camera.data.dof.aperture_fstop = 4.5
    bpy.ops.object.light_add(type='SUN')
    sun = bpy.context.object
    sun.data.energy = 3.2
    sun.data.angle = .055
    sun.data.color = (1,.89,.74)
    sun.rotation_euler = Vector(xyz((.83,-.91,-.58))).to_track_quat('-Z','Y').to_euler()
    bpy.ops.object.light_add(type='AREA', location=xyz((-3,focus[1]+1.1,6)))
    soft = bpy.context.object
    soft.data.energy = 340
    soft.data.shape = 'DISK'
    soft.data.size = 6
    soft.rotation_euler = (Vector(xyz(focus))-soft.location).to_track_quat('-Z','Y').to_euler()
    return scene


def render(view):
    scene = setup(view)
    for mode in ("color","clay"):
        if mode=="clay":
            clay = material("clay","B6BABF",rough=.75)
            for obj in scene.objects:
                if obj.type=="MESH":
                    for slot in obj.material_slots:
                        slot.material = clay
        scene.render.filepath = str(HERE / "proofs" / f"{view}-{mode}.png")
        bpy.ops.render.render(write_still=True)
        print("PROOF",view,mode,flush=True)


for view in (sys.argv[sys.argv.index("--")+1:] if "--" in sys.argv else CAMERAS):
    render(view)
