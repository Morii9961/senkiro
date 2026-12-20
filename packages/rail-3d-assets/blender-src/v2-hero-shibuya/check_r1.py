import bpy, json
from pathlib import Path
from math import dist
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(Path('../../assets/glb/v2-hero-shibuya/r1/shibuya.glb').resolve()))
ways=json.loads(Path('ways.odbl.json').read_text())
scene=bpy.context.scene
for name,first,last in [('south',355248083,1033129756), ('north',355248080,355248080), ('west',355248078,355248078), ('east',355248081,355248081), ('diagonal',754454449,754454449)]:
    obj=scene.objects[name]
    a,b=ways[str(first)][0],ways[str(last)][-1]
    L=dist(a,b)
    assert dist((obj.location.x,-obj.location.y),a)<0.001
    points=[obj.matrix_world @ v.co for v in obj.data.vertices]
    projected=[((v.x-a[0])*(b[0]-a[0])+(-v.y-a[1])*(b[1]-a[1]))/L for v in points]
    assert abs(max(projected)+min(projected)-L)<.01
    print('SPAN',name,round(L,3),round(min(projected),3),round(max(projected),3))
obj=scene.objects['QFRONT_veil']
pts=[obj.data.vertices[i].co for f in obj.data.polygons if obj.data.materials[f.material_index].name=='screen_off' for i in f.vertices]
for expected,group in [((12.95,7.28),[p for p in pts if p.z<30]),((12.93,5.32),[p for p in pts if p.z>30])]:
    size=[max(p[i] for p in group)-min(p[i] for p in group) for i in (0,2)]
    assert dist(size,expected)<.005
    print('APERTURE',size)
print('CHECK_OK')
