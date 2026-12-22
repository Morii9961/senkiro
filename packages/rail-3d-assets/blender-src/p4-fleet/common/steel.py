"""Generate linear glTF G/B and tangent normal maps at one texel per millimetre."""
from pathlib import Path
import numpy as np
import bpy


def generate(directory: Path):
    rng=np.random.default_rng(235)
    size=2048
    shape=(size,size)
    def noise(columns=size):
        return rng.standard_normal((size,columns),dtype=np.float32)

    def save(key,r,g,b):
        pixels=np.ones((*shape,4),dtype=np.float32)
        for i,channel in enumerate((r,g,b)):
            pixels[:,:,i]=channel
        im=bpy.data.images.new(key,width=size,height=size,alpha=False)
        im.colorspace_settings.name="Non-Color"
        im.pixels.foreach_set(pixels.ravel())
        im.file_format="PNG"
        im.filepath_raw=str(directory/(key+".png"))
        im.save()
        bpy.data.images.remove(im)

    # One full sheet height per UV repeat. Preserve direction across welds.
    y=(np.arange(size,dtype=np.float32)[:,None]+.5)/size
    for finish in ("brushed","dull"):
        if finish=="brushed":
            a=noise(32)
            u=np.arange(size)/64
            idx=u.astype(int)
            strands=a[:,idx]+(a[:,(idx+1)%32]-a[:,idx])*(u-idx)
            grain=.57*strands+.68*noise(1)+.19*noise()
            rough=np.clip(.256+.024*grain,.22,.30)
            metal=.92
            dx=.003*noise()
            dy=.017*grain+.106*(y-.56)+.008*np.sin(y*19)
        else:
            grain=noise()
            rough=np.clip(.384+.032*grain,.34,.44)
            metal=.85
            dx=.014*noise()
            dy=.014*grain+.123*(y-.68)
        save(finish+"_mr",1,rough,metal)
        inv=.5/np.sqrt(1+dx*dx+dy*dy)
        save(finish+"_normal",.5+dx*inv,.5+dy*inv,.5+inv)


def connect(material,bs,key,directory):
    tree=material.node_tree
    def data(suffix):
        tex=tree.nodes.new("ShaderNodeTexImage")
        tex.image=bpy.data.images.load(str(directory/(key+suffix+".png")))
        tex.image.colorspace_settings.name="Non-Color"
        return tex.outputs["Color"]
    split=tree.nodes.new("ShaderNodeSeparateColor")
    tree.links.new(data("_mr"),split.inputs[0])
    for slot,channel in (("Metallic",2),("Roughness",1)):
        bs[slot].default_value=1
        tree.links.new(split.outputs[channel],bs[slot])
    normal=tree.nodes.new("ShaderNodeNormalMap")
    tree.links.new(data("_normal"),normal.inputs["Color"])
    tree.links.new(normal.outputs["Normal"],bs["Normal"])
