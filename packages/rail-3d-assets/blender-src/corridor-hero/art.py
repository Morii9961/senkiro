"""Original raster artwork for embedded sRGB textures. No external images."""
import io
from math import sin, cos, tau
from pathlib import Path
from random import Random
import sys
import os

import bpy

sys.path.insert(0, str(Path(os.environ["TEMP"]) / "senkiro-s4-r1-pillow"))
from PIL import Image, ImageDraw, ImageFont
from parts import material

DARK = "#151B20"
WHITE = "#F3F6F4"
LIME = "#83BF28"
YELLOW = "#FFCB13"
JP, EN = "meiryob.ttc", "arialbd.ttf"


def text(im, x,y, content, h, width, color=DARK, font=JP):
    # Fit the ink bounds, avoiding font-specific baseline offsets.
    face = ImageFont.truetype(str(Path("C:/Windows/Fonts")/font), h*2)
    l,t,r,b = face.getbbox(content)
    mask = Image.new("L",(r-l,b-t))
    ImageDraw.Draw(mask).text((-l,-t), content, font=face, fill=255)
    mask = mask.crop(mask.getbbox()).resize((width,h),Image.Resampling.LANCZOS)
    im.paste(color,(round(x-width/2),round(y-h/2),round(x-width/2)+width,round(y-h/2)+h),mask)


def nameplate(okubo, reverse):
    im = Image.new("RGB",(1920,480),WHITE)
    d = ImageDraw.Draw(im)
    if okubo:
        kanji,kana,ko,en,no = "新大久保","しんおおくぼ","신오쿠보","Shin-Okubo","16"
        stops = [("高田馬場","Takadanobaba"),("新宿","Shinjuku")]
    else:
        kanji,kana,ko,en,no = "新　宿","しんじゅく","신주쿠","Shinjuku","17"
        stops = [("新大久保","Shin-Okubo"),("代々木","Yoyogi")]
    text(im,960,104,kanji,149,625 if okubo else 435)
    text(im,960,226,kana,56,58*len(kana))
    x = 1280 if not okubo else 1418
    text(im,x,75,kanji.strip().replace("　",""),43,46*(4 if okubo else 2))
    text(im,x,139,ko,43,len(ko)*47,font="malgunbd.ttf")
    for i,c in enumerate("山区"):
        x = 1732+i*89
        d.rectangle((x-40,28,x+40,104),DARK if i else WHITE,outline=DARK,width=5)
        text(im,x,66,c,57,58,WHITE if i else DARK)
    d.polygon([(42,329),(141,269),(1779,269),(1878,329),(1779,389),(141,389)],"#008143")
    d.rectangle((901,269,1019,389),LIME)
    d.rounded_rectangle((904,273,1016,385),radius=16,fill=WHITE,outline=LIME,width=6)
    text(im,960,303,"JY",29,46,font=EN)
    text(im,960,351,no,48,61,font=EN)
    text(im,960,437,en,62,353 if okubo else 274,font=EN)
    for i,(ja,latin) in enumerate(stops[::-1] if reverse else stops):
        x = 310 if not i else 1610
        text(im,x,328,ja,76,80*len(ja),WHITE)
        text(im,x,436,latin,45,len(latin)*26,font="arial.ttf")
    return im


def header(okubo):
    im = Image.new("RGB",(1920,264),"#393D3E")
    d = ImageDraw.Draw(im)
    text(im,398,94,"新宿・渋谷方面" if okubo else "渋谷・品川方面",77,590,WHITE)
    text(im,398,188,"for Shinjuku & Shibuya" if okubo else "for Shibuya & Shinagawa",43,584,WHITE,"arial.ttf")
    d.rectangle((745,25,841,119),WHITE)
    d.rectangle((745,125,841,264),LIME)
    text(im,793,70,"JY",52,72,font=EN)
    text(im,1070,90,"山手線",108,388,WHITE)
    text(im,1430,102,"（内回り）",69,310,WHITE)
    text(im,1140,203,"Yamanote Line",56,513,WHITE,"arial.ttf")
    text(im,1747,131,"2" if okubo else "14",200,141 if okubo else 222,WHITE,"arial.ttf")
    return im


def display(okubo):
    # Independent RGB diodes on a recessed charcoal field, no invented timetable.
    mask = Image.new("RGB",(240,48))
    text(mask,40,12,"山手線",20,68,"#FF3411")
    text(mask,161,12,"新宿・渋谷方面" if okubo else "渋谷・品川方面",20,150,"#FF721C")
    text(mask,85,36,"停車致します。",20,155,"#59F58A")
    im = Image.new("RGB",(1920,384),"#09090D")
    d = ImageDraw.Draw(im)
    for y in range(48):
        for x in range(240):
            c = mask.getpixel((x,y))
            rgb = tuple(min(255,round(v*1.32+21)) for v in c)
            a,b = x*8,y*8
            d.ellipse((a+1,b+1,a+6,b+6),rgb)
            if max(c)>95:
                d.ellipse((a+2,b+2,a+5,b+5),tuple(min(255,v+36) for v in rgb))
    return im


def clock():
    im = Image.new("RGB",(640,640),"#CADA4C")
    d = ImageDraw.Draw(im)
    for i in range(60):
        a = tau*i/60
        def pt(r):
            return 320+r*sin(a),320-r*cos(a)
        d.line([pt(299),pt(267 if i%5==0 else 285)],DARK,9 if i%5==0 else 4)
        if not i%5:
            num=str(i//5 or 12)
            text(im,*pt(218),num,61,39*len(num),font=EN)
    return im


def directions():
    im = Image.new("RGB",(1920,432),"#24292D")
    d = ImageDraw.Draw(im)
    d.rectangle((20,18,1134,414),YELLOW)
    text(im,281,133,"北通路",121,391)
    text(im,284,242,"North Passage",46,416,font=EN)
    text(im,820,136,"東口・西口",92,497)
    text(im,821,241,"East & West Exits",46,465,font=EN)
    d.rectangle((20,290,1134,414),DARK)
    text(im,321,352,"南口  South Exit",60,483,YELLOW)
    text(im,942,350,"→",70,112,WHITE)
    text(im,1251,194,"↑",180,135,WHITE)
    text(im,1626,101,"のりかえ",87,370,WHITE)
    text(im,1628,199,"Transfer",41,242,WHITE,EN)
    for x,c,label in [(1447,"#ED7A24","JC"),(1622,"#F5C723","JB"),(1797,"#2CA17C","JA")]:
        d.rounded_rectangle((x-65,252,x+65,381),10,WHITE,c,14)
        text(im,x,318,label,53,78,font=EN)
    return im

def vertical(okubo):
    im = Image.new("RGB",(208,1248),WHITE)
    d = ImageDraw.Draw(im)
    d.rectangle((0,0,207,165),LIME)
    text(im,104,87,"JY 16" if okubo else "JY 17",54,160,font=EN)
    s = "しんおおくぼ" if okubo else "しんじゅく"
    for i,c in enumerate(s):
        text(im,104,264+i*(775//(len(s)-1)),c,110,106)
    d.rectangle((0,1140,208,1248),"#008043")
    text(im,104,1192,"新大久保" if okubo else "新 宿",42,166,WHITE)
    return im


def notice(emergency):
    if emergency:
        im = Image.new("RGB",(384,228),YELLOW)
        ImageDraw.Draw(im).rectangle((0,0,384,102),"#BE1C19")
        text(im,192,51,"非常停止ボタン",48,348,WHITE)
        text(im,192,163,"Emergency Stop",46,343,font=EN)
    else:
        im = Image.new("RGB",(400,240),DARK)
        d = ImageDraw.Draw(im)
        d.rectangle((0,0,400,74),LIME)
        text(im,200,40,"山手線   Yamanote Line",41,355)
        text(im,110,160,"4",112,79,WHITE,EN)
        text(im,247,135,"号車",65,142,WHITE)
        text(im,247,202,"Car No.",25,126,WHITE,EN)
    return im


def diagram():
    im = Image.new("RGB",(832,1280),"#E8E7DC")
    d = ImageDraw.Draw(im)
    d.rectangle((0,0,832,131),DARK)
    text(im,187,65,"新宿駅",74,253,WHITE)
    text(im,598,69,"構内案内  Guide",43,354,WHITE)
    text(im,414,190,"13・14 番線　のりかえ案内",43,687)
    for y,txt,en in [(280,"北通路    東口・西口","North Passage"),(490,"中央通路","Central Passage"),(700,"南口","South Exit")]:
        d.rectangle((62,y,766,y+70),"#C9B496")
        d.rectangle((47,y-10,298,y+81),YELLOW)
        text(im,173,y+15,txt,28,213 if y==280 else len(txt)*34)
        text(im,173,y+57,en,21,len(en)*13,font=EN)
    for x,code,color in [(378,"16","#E6BD21"),(459,"15",LIME),(587,"14",LIME),(668,"13","#E6BD21")]:
        d.rectangle((x-27,241,x+27,843),color)
        text(im,x,276,code,30,38,font=EN)
        for y in (341,551,761):
            d.rectangle((x-22,y,x+22,y+57),WHITE)
            for i in range(6):
                d.line((x-15,y+6+9*i,x+15,y+6+9*i),DARK,4)
    d.ellipse((568,419,606,457),"#CF3327",WHITE,4)
    text(im,185,893,"山手線  内回り",36,256)
    text(im,617,894,"Yamanote Line",30,271,font=EN)
    d.line((34,994,799,994),LIME,26)
    for i,t in enumerate(["高田馬場","新大久保","新宿","代々木","原宿","渋谷"]):
        x=84+132*i
        d.ellipse((x-34,960,x+34,1028),WHITE,DARK,4)
        text(im,x,994,str(15+i),29,36,font=EN)
        text(im,x,1067,t,27,len(t)*30)
    d.rectangle((32,1125,800,1245),DARK)
    text(im,417,1181,"模式図   Schematic   /   13 · 14",47,670,WHITE)
    return im


def patina():
    # Repeatable mineral streaks, fine pits and oxidised chips.
    rng = Random(1417)
    im = Image.new("RGB",(256,256),"#F4F3EF")
    d = ImageDraw.Draw(im)
    for _ in range(440):
        x,y = rng.randrange(256),rng.randrange(256)
        d.line((x,y,x,y+rng.randrange(5,68)),rng.choice(["#D9D6CD","#E4E1D8","#FAF8F0"]),1)
    for i in range(3600):
        x,y = rng.randrange(256),rng.randrange(256)
        c = rng.choice(["#B2A494","#E1DACA","#FFFFFA","#DAD7CC"])
        if i<46:
            d.line((x,y,x+rng.randrange(1,8),y+1),"#987458",2)
        d.point((x,y),c)
    return im


def textured(name, artwork, emission=0, worn=False, metal=.15, rough=.42):
    mat = material(name,"FFFFFF",metal,rough)
    label = name.removeprefix("mat_stn_")
    img = bpy.data.images.get(label)
    if img is None:
        data = io.BytesIO()
        artwork.save(data,"PNG",compress_level=9)
        buf = data.getvalue()
        img = bpy.data.images.new(label,*artwork.size,alpha=False)
        img.source = 'FILE'
        img.filepath_raw = "//"+label+".png"
        img.pack(data=buf,data_len=len(buf))
    tree = mat.node_tree
    tex = tree.nodes.new("ShaderNodeTexImage")
    tex.image = img
    tex.name = "Patina" if worn else "Artwork"
    if not worn:
        tex.extension = 'EXTEND'
    shader = tree.nodes.get("Principled BSDF").inputs
    tree.links.new(tex.outputs["Color"],shader["Base Color"])
    if emission:
        tree.links.new(tex.outputs["Color"],shader["Emission Color"])
        shader["Emission Strength"].default_value = emission
    return mat


def weather(name, color, metal=.33, rough=.52):
    from PIL import ImageChops
    tile = ImageChops.multiply(patina(),Image.new("RGB",(256,256),"#"+color))
    return textured(name,tile,worn=True,metal=metal,rough=rough)
