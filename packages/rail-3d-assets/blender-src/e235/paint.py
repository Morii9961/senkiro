"""Original small, packed albedo masks. No fonts or source photographs."""
from math import cos, pi

import bpy


def halftone(x, y):
    # Separate UV bands for a plain surround, the black/green chin and the
    # much lower contrast vertical door fade. Keep gutters for mip filtering.
    green = (.56, .84, .20)
    if y < 28 or y >= 250:
        return green
    door = y >= 152
    base = (.51, .58, .46) if door else (.037, .048, .051)
    t = (y-167)/88 if door else (y-44)/89
    lattice = cos((x+.5)*pi/8)*cos((y+.5)*pi/4)
    amount = min(1, max(0, .5+4*(1-2*t-lattice)))
    return tuple(a+(b-a)*amount for a,b in zip(base,green))


def line_panel():
    # Hand-set LED cells: route name only, never a train number or live headsign.
    rows = [
        ["0000001000000","0000001000000","0000001000000","0000001000000",
         "1000001000001","1000001000001","1000001000001","1000001000001",
         "1000001000001","1000001000001","1000001000001","1111111111111","1000000000001"],
        ["0000000011100","0011111100000","0000001000000","0000001000000",
         "0111111111110","0000001000000","0000001000000","1111111111111",
         "0000001000000","0000001000000","0000001000000","0000001000000","0000111000000"],
        ["0010000010000","0100100100000","1001011111110","0110010000010",
         "0010011111110","0101010000010","1111111111110","0010000010010",
         "1011011010100","1011001011000","1010010010100","1010100010010","0010000110001"]
    ]
    latin = dict(zip("YAMNOTE LI", [
        "11111010100010000010000100001000010",
        "01110100011000111111100011000110001",
        "10001110111010110101100011000110001",
        "10001110011010110011100011000110001",
        "01110100011000110001100011000101110",
        "11111001000010000100001000010000100",
        "11111100001000011110100001000011111",
        "0"*35, "10000100001000010000100001000011111",
        "11111001000010000100001000010011111"
    ]))
    def cell(x, y):
        y -= 6
        if 2 <= y < 5 and 10 < x < 246:
            return (.44, .86, .19)
        i, j = (x-7)//2, (43-y)//3
        on = (0 <= i < 45 and 0 <= j < 13 and i%15 < 13
              and rows[i//15][j][i%15] == "1")
        i, j = (x-98)//2, (30-y)//3
        if 0 <= i < 77 and 0 <= j < 7 and i%6 < 5:
            on = latin["YAMANOTE LINE"[i//6]][j*5+i%6] == "1"
        return (.82, .95, 1) if on else (.032, .048, .06)
    return cell


def flooring(x, y):
    if y < 28:
        return (.42, .44, .47)
    if y >= 233:
        return (.94, .70, .22)
    dot = cos(x*pi/4)*cos(y*pi/4)
    grey = .37+.09*(dot > .85-abs(y-130)/66)
    return (grey, grey+.02, grey+.05)


def paint(mat, name):
    height = 64 if name == "route" else 256
    image = bpy.data.images.new(name, width=256, height=height, alpha=False)
    pixel = {"route": line_panel(), "dots": halftone, "floor": flooring}[name]
    image.pixels[:] = [v for y in range(height) for x in range(256) for v in (*pixel(x, y), 1)]
    image.pack()
    tex = mat.node_tree.nodes.new("ShaderNodeTexImage")
    tex.image = image
    inputs = mat.node_tree.nodes.get("Principled BSDF").inputs
    mat.node_tree.links.new(tex.outputs[0], inputs["Base Color"])
    if name == "route":
        mat.node_tree.links.new(tex.outputs[0], inputs["Emission Color"])
        inputs["Emission Strength"].default_value = .86
