"""Check decoded station lengths and V2 attachments against the real meshes."""
from pathlib import Path
import sys
import bpy
from mathutils.bvhtree import BVHTree
sys.dont_write_bytecode=True
sys.path.insert(0,str(Path(__file__).parent))
from audit import load, GLB

BAY={
    "atos":["atos-16-3color","atos-16-full","atos-24-full","atos-fpd-lcd"],
    "clock":["station-clock"],"timing":["timing-display"],"repeater":["conductor-repeater"],
    "rack":["cable-rack"],"telespi":["telespi-box"],"stop_button":["stop-button"],
    "vending":["vending-machine"],"bins":["trash-bins"]
}


def surface(obj):
    mat=obj.matrix_world
    return BVHTree.FromPolygons([mat@v.co for v in obj.data.vertices],
                                [p.vertices[:] for p in obj.data.polygons])


def station(name,length,bindings):
    meshes=load("v3-station","jp-"+name+"-v3")
    assert abs(min(p[:,0].min() for p in meshes.values())+length/2)<.001
    assert abs(max(p[:,0].max() for p in meshes.values())-length/2)<.001
    print("CHECK",name,length,len(meshes),flush=True)
    base={key:surface(bpy.data.objects[key]) for key in meshes}
    collisions=[]
    for slot,assets in bindings.items():
        anchor=bpy.data.objects["socket_"+slot]
        for asset in assets:
            before=set(bpy.context.scene.objects)
            bpy.ops.import_scene.gltf(filepath=str(GLB/"v2-shared"/(asset+".glb")))
            items=set(bpy.context.scene.objects)-before
            for obj in items:
                if obj.parent is None:
                    obj.location+=anchor.location
                    # Separate touching mounting surfaces by 1 mm for the intersection test.
                    if slot in ("telespi","stop_button"): obj.location.y-=.001
                    elif slot in ("vending","bins","signal"): obj.location.z+=.001
                    else: obj.location.z-=.001
            bpy.context.view_layer.update()
            for obj in items:
                if obj.type!="MESH": continue
                tree=surface(obj)
                for key,other in base.items():
                    if tree.overlap(other):
                        collisions.append((asset,obj.name,key))
            print("CHECK",asset,slot,len(items),flush=True)
    assert not collisions,collisions


if __name__=="__main__":
    station("platform-bay",12,BAY)
    station("platform-stair-escalator",12,{})
    station("viaduct-truss",24,{"signal":["signal-mast"]})

