"""Read back compressed GLBs in a fresh Blender process, without source meshes."""
import sys
from pathlib import Path
import bpy
import numpy as np
from mathutils import Vector

GLB=Path(__file__).resolve().parents[2]/"assets/glb"


def vertices(obj):
    p=np.empty(len(obj.data.vertices)*3,dtype=np.float32)
    obj.data.vertices.foreach_get("co",p)
    mat=np.array(obj.matrix_world)
    a=p.reshape(-1,3)@mat[:3,:3].T+mat[:3,3]
    return a[:,[0,2,1]]*[1,1,-1]


def load(folder,name):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(GLB/folder/(name+".glb")))
    bpy.context.view_layer.update()
    return {o.name:vertices(o) for o in bpy.context.scene.objects if o.type=="MESH"}


def steel_channels():
    for name,metal,lo,hi in (("brushed",.92,.22,.30),("dull",.85,.34,.44)):
        nodes=bpy.data.materials["mat_v3_"+name].node_tree.nodes
        images={n.image.name.split(".")[0]:n.image for n in nodes if n.type=="TEX_IMAGE"}
        for suffix in ("_mr","_normal"):
            im=images[name+suffix]
            assert tuple(im.size)==(2048,2048)
            pixels=np.empty(len(im.pixels),dtype=np.float32)
            im.pixels.foreach_get(pixels)
            rgb=pixels.reshape(-1,4)[:,:3]
            if suffix=="_mr":
                r=rgb[:,1]
                assert lo-.005<=r.min()<lo+.01 and hi-.01<r.max()<=hi+.005
                assert np.allclose(rgb[:,2],metal,atol=.005)
                print("CHECK",name,"roughness",r.min(),r.max(),"metallic",rgb[0,2],flush=True)
            else:
                assert rgb[:,1].std()>.005 and rgb[:,2].min()>.98


def fleet(kind):
    meshes=load("v3-fleet","e235-v3-"+kind)
    steel_channels()
    body=meshes["body_shell"]
    tip=meshes["cab_front_assembly"] if kind=="lead" else body
    tip=tip[tip[:,1]>1.13]  # coupler below the floor reaches the 20 m pitch plane
    print("CHECK",kind,np.ptp(body[:,2]),tip[:,0].max()-body[:,0].min(),flush=True)
    # A 19.5 m primitive has a Q16 position grid of 0.298 mm.
    assert abs(np.ptp(body[:,2])-2.95)<.0003
    assert abs(tip[:,0].max()-body[:,0].min()-(19.57 if kind=="lead" else 19.5))<.0001
    doors=[k for k in meshes if k.startswith(("door_L","door_R"))]
    assert len(doors)==16
    fixed={}
    for name,p in meshes.items():
        if name in doors: continue
        obj=bpy.data.objects[name]
        idx=np.empty(len(obj.data.loop_triangles)*3,dtype=np.int32)
        obj.data.loop_triangles.foreach_get("vertices",idx)
        triangles=p[idx.reshape(-1,3)]
        fixed[name]=triangles.min(1),triangles.max(1)
    def clear(lo,hi):
        # Conservative swept AABB vs every fixed triangle's AABB, in metres.
        for key,(lower,upper) in fixed.items():
            hits=((upper>lo)&(lower<hi)).all(1)
            assert not hits.any(),(key,lo,hi,lower[hits][0],upper[hits][0])
    for k in doors:
        p=meshes[k]
        lo,hi=p.min(0),p.max(0)
        d=bpy.data.objects[k]["strokeX"]
        i=int(k[6])-1
        x=[7.41 if kind=="mid" else 6.72,2.47,-2.47,-7.41][i]
        assert abs((lo[0]+hi[0])/2-x-d/2)<.0002 and abs(hi[0]-lo[0]-.65)<.0002
        lo[0]+=min(0,d)
        hi[0]+=max(0,d)
        clear(lo,hi)
    clear((-9.99,1.14,-.32),(7.58 if kind=="lead" else 9.99,2.93,.32))
    for k,p in meshes.items():
        if k.startswith("wheelset"):
            assert abs(p[:,1].min())<.0001
    if kind=="mid":
        assert abs(meshes["pantograph_main"][:,1].max()-5.18)<.0001
    # Cast past both side panes. Count only the glass, not both faces of a solid.
    scene=bpy.context.scene
    deps=bpy.context.evaluated_depsgraph_get()
    if kind=="lead":
        assert np.allclose(np.ptp(meshes["cab_windscreen"],axis=0)[1:],[.96,2.6],atol=.0001)
        for eye,angle in [((8.437,.483,2.631),0),((8.396,-.108,2.681),.401426)]:
            bpy.data.objects["cab_master_controller"].rotation_euler.y=angle
            deps.update()
            for u in np.linspace(-.204,.204,9):
                for v in np.linspace(-.144,.144,7):
                    target=Vector((9.173+np.sin(.27)*v,.789-u,2.171+np.cos(.27)*v))
                    hit,_,_,_,o,_=scene.ray_cast(deps,eye,target-Vector(eye))
                    assert hit and o.name=="cab_mfd_left",(eye,u,v,o)
        print("CHECK SPEED MFD visible 126/126",flush=True)
    y=-2
    hits=[]
    while y<2:
        hit,p,_,i,o,_=scene.ray_cast(deps,(-.34,y,2.39),(0,1,0),distance=2-y)
        if not hit: break
        hits.append(o.data.materials[o.data.polygons[i].material_index].name)
        y=p.y+.0001
    assert hits==["mat_v3_train_glass"]*2,hits
    print("AUDIT",kind,len(meshes),"16 sweeps clear, aisle clear, glazing",hits,flush=True)


if __name__=="__main__":
    assert bpy.app.version==(5,3,1)
    for key in ("lead","mid","car10"):
        fleet(key)
