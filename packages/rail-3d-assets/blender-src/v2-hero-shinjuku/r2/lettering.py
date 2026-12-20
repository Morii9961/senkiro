"""Typeset original, unbranded plates for the R2 model. Pillow + local Noto JP."""
from pathlib import Path
import sys

from PIL import Image, ImageDraw, ImageFont

atlas = Image.new("RGB", (1024, 1024), "#282729")
draw = ImageDraw.Draw(atlas)
ivory, ink, vermilion = "#fff0c5", "#172836", "#b03d23"
fonts = Path("C:/Windows/Fonts")


def label(x, y, text, size, color, serif=False):
    family = "Serif" if serif else "Sans"
    face = ImageFont.truetype(str(fonts / f"Noto{family}JP-VF.ttf"), size)
    face.set_variation_by_name("Bold")
    draw.text((x, y), text, font=face, fill=color, anchor="mm")


def plate(x, y, w, h, bg, fg):
    draw.rectangle((x, y, x+w-1, y+h-1), bg)
    draw.rounded_rectangle((x+6, y+6, x+w-7, y+h-7), 6, outline=fg, width=2)


# Eight horizontal fascias. A small hanging lantern separates the two lines.
menus = ["炭火串焼", "煮込み", "立ち呑み", "旬の魚", "おでん", "手打そば", "大衆酒場", "焼き餃子"]
colors = [("#793224", ivory), ("#173745", ivory), ("#efd29e", ink),
          ("#22524b", ivory), ("#3d2825", ivory), ("#efe6c9", "#67201e"),
          ("#993e2a", ivory), ("#223341", "#f8c56f")]
for i, (title, (bg, fg)) in enumerate(zip(menus, colors)):
    x, y = i%4*256, i//4*96
    plate(x, y, 256, 96, bg, fg)
    draw.ellipse((x+17, y+27, x+50, y+69), fg)
    for v in (34, 48, 62):
        draw.line((x+20, y+v, x+47, y+v), bg, 2)
    label(x+146, y+44, title, 42, fg, i%2 == 0)
    x, y = i*128, 192
    plate(x, y, 128, 288, bg, fg)
    for j, char in enumerate(title):
        label(x+64, y+135+(j-(len(title)-1)/2)*59, char, 55, fg, i%3 != 1)
    draw.ellipse((x+55, y+254, x+72, y+271), fg)

# Bridge enamel, street lettering, and an illustrated rooftop panorama.
for i, title in enumerate(("新宿大ガード", "青梅街道", "新宿西口", "十四番線")):
    x = i*256
    plate(x, 480, 256, 104, "#174379" if i != 3 else "#23313b", "#fffefa")
    label(x+128, 516, title, 34, "#ffffff")
    label(x+128, 554, ("SHINJUKU", "OME-KAIDO", "WEST SIDE", "PLATFORM 14")[i], 16, ivory)
plate(0, 584, 512, 180, "#095245", ivory)
label(256, 650, "思い出横丁", 78, "#ffc560", True)
label(256, 726, "O M O I D E    Y O K O C H O", 22, ivory)
plate(512, 584, 512, 180, "#203547", ivory)
draw.ellipse((881, 601, 986, 706), "#e98554")
for i, height in enumerate((26, 43, 65, 38, 88, 71, 26, 40)):
    x = 789+i*27
    draw.rectangle((x, 752-height, x+25, 752), "#56827f")
    for j in range(height//15):
        draw.line((x+6, 744-j*14, x+17, 744-j*14), ivory, 3)
label(658, 650, "新宿散歩", 54, ivory, True)
label(658, 714, "CITY WALK   /   西口", 22, "#e9aa66")

plate(0, 764, 256, 260, "#913f2a", ivory)
label(128, 833, "路地の", 49, ivory, True)
label(128, 916, "灯り", 73, ivory, True)
label(128, 995, "夜 の 新 宿", 20, ivory)
for i, title in enumerate(("本日の品", "串もの", "一品料理", "飲み物")):
    x = 256+i*128
    plate(x, 764, 128, 260, "#ffe4b4", ink)
    label(x+64, 800, title, 25, vermilion)
    for j, item in enumerate((("大根", "玉子", "厚揚げ", "昆布"), ("ねぎま", "つくね", "皮", "砂肝"),
                              ("冷奴", "枝豆", "焼き魚", "茶漬け"), ("麦茶", "梅酒", "熱燗", "緑茶"))[i]):
        label(x+64, 849+j*44, item, 24, ink, True)
plate(768, 764, 256, 260, "#252e37", ivory)
label(896, 889, "14", 154, ivory)
draw.rectangle((789, 979, 1003, 998), "#a3c345")
atlas.save(sys.argv[1])
