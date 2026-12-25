"""Cycles plates of the actual Draco imports. Run after export in a separate process."""
from pathlib import Path
import sys
import bpy
from mathutils import Vector
sys.dont_write_bytecode=True
sys.path.insert(0,str(Path(__file__).parent))
from audit import load, GLB

target=Path(sys.argv[sys.argv.index("--")+1])
shots={
    "lead":[("19-hero-compare",(18.75,2.44,11.08),(4.75,1.98,0),44),
            ("01-quarter",(18,4.64,8.42),(4,1.95,0),41),
            ("17-telephoto",(36,1.98,0),(9.6,1.98,0),137),
            ("18-side",(0,2.04,53),(0,2.04,0),88),
            ("02-front",(16.41,2.15,0),(9.6,1.95,0),39),
            ("03-through",(-.86,2.41,2.52),(.63,2.27,-1.23),26),
            ("04-cab",(8.437,2.631,-.483),(9.34,2.189,-.42),16),
            ("05-seated",(-.218,2.297,1.024),(3.14,2.252,-.73),20),
            ("15-partial",(2.97,2.13,4.32),(2.47,2,1.31),25),
            ("06-open",(2.97,2.13,4.32),(2.47,2,1.31),25),
            ("07-bogie",(7.887,.508,3.97),(6.9,.585,.714),31),
            ("16-controller",(8.396,2.681,.108),(9.052,2.103,-.567),21),
            ("20-front-lights",(12.37,3.36,0),(9.77,3.36,0),38),
            ("21-tail-lit",(10.62,3.36,.85),(9.77,3.358,.90),65)],
    "mid":[("11-pantograph",(10.4,6.461,5.33),(6.72,4.283,0),54)],
    "car10":[("12-offset",(10.841,3.141,7.935),(6.62,2.137,.963),35)],
    "bay":[("08-platform",(11.3,4.44,9.9),(0,1.93,0),30),
           ("13-canopy",(-5.87,1.564,2.832),(1.3,2.37,-.535),20),
           ("14-fixtures",(2.47,1.624,5.833),(-.668,2.083,.273),23)],
    "stair-escalator":[("09-stair",(6.09,2.16,.307),(2.735,1.237,0),13)],
    "viaduct":[("10-viaduct",(23.42,9.633,21.62),(0,1.623,0),32)]
}


def point(obj,eye,look):
    obj.location=(eye[0],-eye[2],eye[1])
    obj.rotation_euler=(Vector((look[0],-look[2],look[1]))-obj.location).to_track_quat("-Z","Y").to_euler()


def setup(key):
    if key in ("lead","car10","mid"):
        load("v3-fleet","e235-v3-"+key)
        ground=-.015
    else:
        load("v3-station","jp-"+("viaduct-truss" if key=="viaduct" else "platform-"+key)+"-v3")
        ground=-8 if key in ("viaduct","stair-escalator") else -1.12
    sc=bpy.context.scene
    sc.render.engine="CYCLES"
    prefs=bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type="OPTIX"
    prefs.refresh_devices()
    for dev in prefs.devices:
        dev.use=dev.type=="OPTIX"
    if any(d.use for d in prefs.devices):
        sc.cycles.device="GPU"
    sc.cycles.samples=40
    sc.render.use_persistent_data=True
    sc.cycles.use_adaptive_sampling=False
    sc.cycles.max_bounces=8
    sc.cycles.use_denoising=True
    sc.render.resolution_x=1600
    sc.render.resolution_y=1000
    sc.render.resolution_percentage=100
    sc.render.image_settings.file_format="PNG"
    sc.view_settings.view_transform="AgX"
    sc.view_settings.look="AgX - Medium High Contrast"
    # Physical sky and long strip sources. Surfaces and lights live only in
    # the independent readback scene, leaving the imported PBR graphs intact.
    sc.world=bpy.data.worlds.new("clear_day")
    sc.world.use_nodes=True
    tree=sc.world.node_tree
    bg=tree.nodes.get("Background")
    sky=tree.nodes.new("ShaderNodeTexSky")
    sky.sky_type="MULTIPLE_SCATTERING"
    sky.sun_elevation=.61
    sky.sun_rotation=2.28
    sky.sun_size=.056
    sky.sun_intensity=.48
    tree.links.new(sky.outputs[0],bg.inputs[0])
    bg.inputs[1].default_value=.022
    bpy.ops.mesh.primitive_plane_add(size=420,location=(0,0,ground))
    grey=bpy.data.materials.new("asphalt")
    grey.use_nodes=True
    pavement=grey.node_tree.nodes.get("Principled BSDF").inputs
    pavement["Base Color"].default_value=(.077,.085,.093,1)
    pavement["Roughness"].default_value=.84
    bpy.context.object.data.materials.append(grey)
    fleet=key in ("lead","mid","car10")
    for p,q,size,width,power,c in [
            ((0,4.25,10),(0,2,0),36,.63,1340 if fleet else 4700,(1,.94,.86)),
            ((0,5.6,-9),(0,2,0),32,1.3,1880 if fleet else 3100,(.81,.91,1)),
            ((14,5,-4),(8,2,0),5,3,520,(1,.95,.86))]:
        bpy.ops.object.light_add(type="AREA")
        light=bpy.context.object
        point(light,p,q)
        light.data.shape="RECTANGLE"
        light.data.energy=power if fleet else power*.26
        light.data.size=size
        light.data.size_y=width
        light.data.color=c
    bpy.ops.object.camera_add()
    sc.camera=bpy.context.object
    sc.camera.data.clip_start=.017
    return sc


if __name__=="__main__":
    assert bpy.app.version==(5,3,1)
    selected=sys.argv[sys.argv.index("--")+2:]
    for key,views in shots.items():
        if selected and key not in selected and not any(v[0] in selected for v in views): continue
        scene=setup(key)
        for name,eye,look,lens in views:
            if selected and key not in selected and name not in selected: continue
            if name=="16-controller":
                # glTF local +Z is Blender -Y. Tilt 23 degrees toward the cab desk.
                bpy.data.objects["cab_master_controller"].rotation_euler.y=.401426
            progress={"15-partial":.5,"06-open":1}.get(name,0)
            for o in scene.objects:
                if "strokeX" in o:
                    o.location.x+=o["strokeX"]*(progress-o.get("opened",0))
                    o["opened"]=progress
            if name=="14-fixtures":
                from audit_station import BAY
                for slot,variants in BAY.items():
                    anchor=bpy.data.objects["socket_"+slot]
                    before=set(scene.objects)
                    variant=variants[2] if slot=="atos" else variants[0]
                    bpy.ops.import_scene.gltf(filepath=str(GLB/"v2-shared"/(variant+".glb")))
                    for obj in set(scene.objects)-before:
                        if obj.parent is None:
                            obj.location+=anchor.location
            point(scene.camera,eye,look)
            scene.camera.data.lens=lens
            scene.render.resolution_x=3840 if name=="18-side" else 2560 if name=="19-hero-compare" else 1600
            scene.render.resolution_y=1120 if name=="18-side" else 1440 if name=="19-hero-compare" else 1000
            scene.render.filepath=str(target/(name+".png"))
            print("REVIEW",name,scene.cycles.samples,scene.cycles.device,flush=True)
            if name=="21-tail-lit":
                head_bs=bpy.data.materials["mat_v3_head"].node_tree.nodes.get("Principled BSDF").inputs
                tail_bs=bpy.data.materials["mat_v3_tail"].node_tree.nodes.get("Principled BSDF").inputs
                saved_head=head_bs["Emission Strength"].default_value
                saved_tail_s=tail_bs["Emission Strength"].default_value
                saved_tail_c=tuple(tail_bs["Emission Color"].default_value)
                try:
                    head_bs["Emission Strength"].default_value=0.0
                    tail_bs["Emission Color"].default_value=(.95,.03,.03,1)
                    tail_bs["Emission Strength"].default_value=8.0
                    bpy.ops.render.render(write_still=True)
                finally:
                    head_bs["Emission Strength"].default_value=saved_head
                    tail_bs["Emission Color"].default_value=saved_tail_c
                    tail_bs["Emission Strength"].default_value=saved_tail_s
            else:
                bpy.ops.render.render(write_still=True)
