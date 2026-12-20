"""Bake original sign art, leaf cutouts and aggregate maps. Offline Pillow + NumPy."""
import math
from pathlib import Path
from random import Random
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFont

out = Path(sys.argv[1])
rng = Random(9961)
noise = np.random.default_rng(170)
atlas = Image.new("RGB", (2048, 1024))
navy, mint, ivory, orange = "#081528", "#64fadd", "#fff5df", "#ff573a"
jp, sans, bold = "meiryob.ttc", "arial.ttf", "arialbd.ttf"


def cell(i, w=512, h=256):
    global im, draw, origin
    im = Image.new("RGB", (w, h), navy)
    origin = (i % 4 * 512, i // 4 * 256)
    draw = ImageDraw.Draw(im)


def label(x, y, text, size, color=ivory, font=bold):
    draw.text((x, y), text, font=ImageFont.truetype("C:/Windows/Fonts/" + font, size),
              anchor="lm", fill=color)


def gradient(start, end):
    for y in range(im.height):
        t = y / im.height
        draw.line((0, y, im.width, y), tuple(round(a*(1-t)+b*t) for a, b in zip(start, end)))


def save():
    atlas.paste(im, origin)


# Panoramic QFRONT sunrise with a city silhouette and five converging crosswalks.
cell(0, 1024, 512)
gradient((8, 22, 79), (0, 214, 255))
draw.ellipse((522, 39, 936, 453), "#ff684a")
for i in range(12):
    y = 198+i*13
    draw.rectangle((513, y, 955, y+i//2+1), "#37bfe2")
for i in range(4):
    x = -4
    while x < 1024:
        w = rng.randrange(15, 66)
        h = rng.randrange(232, 335)+i*28
        c = ["#2784b5", "#145388", "#112c56", navy][i]
        draw.rectangle((x, h, x+w, 510), c)
        draw.line((x+8, h-22, x+8, h), c, 3)
        for j in range(7):
            draw.line((x+4, h+6+j*7, x+w-6, h+6+j*7), rng.choice([c, c, mint, "#ffab79"]), 2)
        x += w+2
draw.rectangle((0, 419, 1024, 512), navy)
for x in range(-15, 15):
    draw.polygon([(510+x*18, 420), (519+x*18, 420), (540+x*59, 512), (511+x*59, 512)], ivory)
label(32, 53, "T O K Y O     /     3 5 °  N", 24, mint)
label(23, 137, "渋 谷", 120, "#ffffff", jp)
label(31, 237, "SHIBUYA", 89, "#ffffff")
label(35, 304, "C R O S S I N G     +     0 1", 24)
save()
cell(2, 1024, 256)
draw.rectangle((0, 0, 1024, 256), "#f5f7f4")
draw.rectangle((0, 0, 1024, 28), "#00894e")
draw.rectangle((36, 53, 181, 217), "#00894e")
label(53, 132, "↑", 108, ivory, jp)
label(212, 99, "渋谷駅  ハチ公口", 94, "#0b1a22", jp)
label(218, 191, "Shibuya Sta.   Hachiko Exit", 55, "#132937")
save()
cell(6, 1024, 256)
label(25, 78, "↑  改札口", 64, ivory, jp)
label(111, 175, "Ticket gates", 36)
draw.rectangle((427, 18, 439, 238), mint)
label(489, 78, "きっぷ・運賃  →", 60, "#ffe072", jp)
label(493, 175, "Tickets  /  Fares", 39, "#ffe072")
save()
cell(8)
gradient((15, 24, 51), (46, 64, 104))
draw.ellipse((346, 32, 462, 148), "#ffd26a")
for x,y,r in [(308,141,38),(365,121,53),(424,146,34)]:
    draw.ellipse((x-r,y-r,x+r,y+r),ivory)
draw.rectangle((309,145,425,179),ivory)
label(23, 46, "渋谷   /   TOKYO", 28, mint, jp)
label(18, 139, "18:42", 89)
label(25, 211, "LOCAL    +    26 °C", 23, mint)
save()
cell(9)
gradient((117, 10, 55), (243, 49, 46))
for i in range(11):
    draw.ellipse((209+i*13, -89+i*10, 555+i*12, 258+i*10), outline="#ffbf83", width=5)
label(21, 53, "音 楽 祭", 53, ivory, jp)
label(18, 135, "SOUND", 69)
label(22, 210, "L I V E    /    8 F", 24)
save()
cell(10)
gradient((0, 32, 58), (2, 125, 135))
for i in range(7):
    draw.arc((29, 21+i*19, 727, 302+i*19), 180, 348, mint, 4)
label(23, 146, "空 と 海", 54, ivory, jp)
label(22, 214, "O C E A N     /     F I L M", 21)
save()
cell(11)
gradient((253, 174, 41), (255, 104, 53))
for i in range(7):
    draw.polygon([(278+i*39, 0), (302+i*39, 0), (201+i*39,256), (177+i*39,256)], navy)
label(17, 51, "朝 市", 49, navy, jp)
label(13, 133, "05", 107, navy)
label(19, 218, "MARKET", 33, navy)
save()
cell(12)
label(13, 76, "道 玄 坂", 67, ivory, jp)
label(20, 183, "D O G E N Z A K A", 35, "#ff6e43")
save()
cell(13)
gradient((28, 43, 56), (8, 13, 24))
for i in range(28):
    x = 9+i*18
    y = rng.randint(72, 168)
    draw.rectangle((x, y, x+11, 223), ["#ff8655", mint, "#f74470"][i%3])
label(21, 39, "SHIBUYA    /    FM", 34)
save()
cell(14)
label(25, 73, "地下鉄  ↓", 70, ivory, jp)
label(30, 181, "Subway", 51, mint)
save()
cell(15)
label(58, 123, "忠犬ハチ公", 77, "#ffc675", jp)
save()
atlas.save(out / "displays.jpg", quality=88, subsampling=0, optimize=True)

# Small repeated branch spray, opaque interiors and negative spaces.
leaf = Image.new("RGBA", (256, 256))
d = ImageDraw.Draw(leaf)
for i in range(19):
    a = i*2.4
    x, y = 127+math.cos(a)*rng.uniform(33,101), 129+math.sin(a)*rng.uniform(35,105)
    d.line((128, 204, x, y), "#59452d", 2)
    for j in range(28):
        u, v = x+rng.gauss(0,16), y+rng.gauss(0,14)
        b = rng.random()*6.28
        dx,dy = math.cos(b)*8,math.sin(b)*8
        d.polygon([(u-dx,v-dy),(u-dy*.53,v+dx*.53),(u+dx,v+dy),(u+dy*.53,v-dx*.53)],
                  rng.choice(["#35512b","#617539","#9bad55","#5c8539","#779447","#314a29"]))
leaf.save(out / "spray.png")
y,x = np.mgrid[:512,:512]
grain = noise.normal(0, 14, (512, 512))
tracks = sum(np.exp(-((x-t-4*np.sin(y*math.pi/256))/12)**2) for t in [96,119,354,378])
luma = 76 + grain + 2*np.sin(x*.0491) + 2*np.sin((x+y)*.0982) - 4*tracks
Image.fromarray(np.clip(np.stack([luma-3,luma,luma+5],axis=2),0,255).astype('uint8')).save(
    out / "aggregate.jpg", quality=81)
rough = np.clip(211 + grain - 16*tracks, 0, 255).astype('uint8')
Image.fromarray(np.stack([rough*0,rough,rough*0],axis=2)).resize((160,160)).save(out / "wear.jpg", quality=68)
