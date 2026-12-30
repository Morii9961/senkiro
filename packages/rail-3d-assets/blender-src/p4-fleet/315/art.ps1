# Original textures and display frames for JR Central 315 series (set C6, 8-car 0-series).
# NO JR logos, company badges, or commercial advertisements.
param([Parameter(Mandatory)][string]$OutputDir,[string]$FrameSheet)
. (Join-Path $PSScriptRoot '../common/artkit.ps1')
Read-Displays (Join-Path $PSScriptRoot 'displays.json')
if($FrameSheet){Save-FrameSheet $FrameSheet; return}
$rng=[Random]::new(315)
$ink='1a2026'; $paper='ffffff'; $orange='e85f24'; $blue='1a4489'

# Render default LED / LCD frames from displays.json
Save-DefaultFrames

# Head lamp texture: crisp warm-white / neutral-white LED projector halo
New-Canvas 512 256 'fffdf4'
Add-Block 0 0 512 256 'fffcf0'
Add-Disc 256 128 210 'ffffff'
Save-Art 'head'

# Helper for cab dial arcs and rays
function Add-Arc($x,$y,$r,$from,$sweep,$t,$c){
    $pen=[Drawing.Pen]::new([Drawing.ColorTranslator]::FromHtml("#$c"),[float]$t)
    $g.DrawArc($pen,[float]($x-$r),[float]($y-$r),[float]($r*2),[float]($r*2),[float]$from,[float]$sweep); $pen.Dispose()
}
function Add-Ray($x,$y,$a,$r,$q,$t,$c){
    $a*=[math]::PI/180
    Add-Stroke ($x+[math]::Cos($a)*$r) ($y+[math]::Sin($a)*$r) ($x+[math]::Cos($a)*$q) ($y+[math]::Sin($a)*$q) $t $c
}

# Left cab LCD (Kuha 314-4): vehicle systems & traction/brake monitor
New-Canvas 1280 720 '161a20'
Add-Block 0 0 1280 720 '1e242c'
Add-Block 0 0 1280 72 '26303d'
Write-Label '車両情報モニタ  C6編成  8両' 32 16 34 'eef4fa'
Write-Label '09:23' 1120 16 34 'eef4fa'
foreach($i in 0..7){
    $x=44+$i*148
    Add-Round $x 108 134 96 8 $(if($i -eq 0){'1e58c8'}else{'2c3542'})
    Write-Centered "$($i+1)号車" $x 122 134 26 'eef4fa'
    Write-Centered $(if($i -in 1,2,5,6){'M'}else{'T'}) $x 158 134 28 '96d8ff'
}
foreach($i in 0..5){
    $lbl=@('パンタ','VVVF','SIV','CP','戸閉','ATS-PT')[$i]
    $x=48+($i%3)*396; $y=248+[math]::Floor($i/3)*120
    Add-Round $x $y 368 92 8 $(if($i -in 4,5){'247440'}else{'2d3642'})
    Write-Centered $lbl $x ($y+26) 368 34 'f0f5fa'
}
Add-Block 48 512 1184 164 '232b36'
Write-Label '中央線  快速  中津川行    停車駅：金山・鶴舞・千種・大曽根・勝川・春日井・高蔵寺' 76 548 26 'dce4ee'
Write-Label '空調：自動（標準）   車内照明：点灯   ブレーキ：常用B5' 76 608 26 'a8b6c6'
Save-Art 'monitor'

# Right cab LCD (Kuha 314-4): digital/analog speedometer + ATS-PT + brake pressure gauges
New-Canvas 1280 720 '161a20'
Add-Block 0 0 1280 720 '1e242c'
Add-Disc 430 370 500 '14181e'
Add-Arc 430 370 230 140 260 10 'e8eef5'
Add-Arc 430 370 116 140 260 4 '647080'
foreach($i in 0..70){
    $r1=if($i%10 -eq 0){194}elseif($i%5 -eq 0){206}else{216}
    Add-Ray 430 370 (140+3.714*$i) $r1 228 $(if($i%10 -eq 0){6}else{3}) 'e8eef5'
}
foreach($i in 0..7){
    $a=(140+37.14*$i)*[math]::PI/180
    Write-Centered "$(20*$i)" (430+[math]::Cos($a)*154-42) (370+[math]::Sin($a)*154-18) 84 28 'e8eef5'
}
$a=140*[math]::PI/180; $u=[math]::Cos($a); $v=[math]::Sin($a)
Add-Poly @((430-$v*9-$u*22),(370+$u*9-$v*22),(430+$v*9-$u*22),(370-$u*9-$v*22),(430+$u*118),(370+$v*118)) 'f2c430'
Add-Disc 430 370 34 'cfd6de'
Write-Centered '0' 380 480 100 64 'ffffff'
Write-Centered 'km/h' 376 546 108 26 'b4c0cc'
foreach($i in 0..2){
    $lbl=@('ATS-PT','EB-N','戸閉')[$i]
    $col=@('1f5ec4','287842','287842')[$i]
    Add-Round 780 (90+$i*86) 220 62 8 $col
    Write-Centered $lbl 780 (104+$i*86) 220 30 'f4f8fc'
}
# BC / MR bar gauges on right
Add-Block 780 376 440 260 '252d38'
Write-Label 'BC  420 kPa' 808 408 32 'f4b840'
Add-Block 808 456 384 28 '323c4a'; Add-Block 808 456 220 28 'f4b840'
Write-Label 'MR  820 kPa' 808 516 32 '72d892'
Add-Block 808 564 384 28 '323c4a'; Add-Block 808 564 316 28 '72d892'
Save-Art 'speed'

# Original interior posters (zero commercial brands or ads)
foreach($k in 0..2){
    $p=@(@('1c3a5e','eb6220','f6f8fa'),@('214a3b','f0b840','ffffff'),@('323e54','4ca0e0','f4f8fc'))[$k]
    New-Canvas 1280 900 $p[0]
    Add-Disc 960 340 360 $p[1]
    Write-Label @('さわやかな朝へ','渓谷の休日','街と自然をつなぐ')[$k] 64 72 110 $p[2]
    Write-Label @('MORNING COMMUTE','VALLEY WEEKENDS','CITY & NATURE')[$k] 70 218 46 $p[2]
    Write-Label '車内マナーにご協力をお願いいたします' 70 760 36 $p[2]
    Save-Art "ad$($k+1)"
}

# Ordinary seat moquette: JR Central 315 royal blue with crisp geometric triangle mosaic
New-Canvas 1024 1024 '2054b8'
$btones='1a48a4','265ec8','1c4eb0','306cd6','4282e4','163e92'
$s=64
for($r=0; $r -lt 16; $r++){
    for($c=0; $c -lt 16; $c++){
        $x=$c*$s; $y=$r*$s
        $t1=$btones[$rng.Next(0,$btones.Count)]
        $t2=$btones[$rng.Next(0,$btones.Count)]
        if(($r+$c)%2 -eq 0){
            Add-Poly @($x,$y, ($x+$s),$y, $x,($y+$s)) $t1
            Add-Poly @(($x+$s),$y, ($x+$s),($y+$s), $x,($y+$s)) $t2
        } else {
            Add-Poly @($x,$y, ($x+$s),$y, ($x+$s),($y+$s)) $t1
            Add-Poly @($x,$y, ($x+$s),($y+$s), $x,($y+$s)) $t2
        }
    }
}
Save-Art 'moquette'

# Priority seat moquette: JR Central 315 warm orange with geometric triangle mosaic
New-Canvas 1024 1024 'e07818'
$otones='d66a10','eb8422','f29836','c85e0e','f6aa48','dc7216'
for($r=0; $r -lt 16; $r++){
    for($c=0; $c -lt 16; $c++){
        $x=$c*$s; $y=$r*$s
        $t1=$otones[$rng.Next(0,$otones.Count)]
        $t2=$otones[$rng.Next(0,$otones.Count)]
        Add-Poly @($x,$y, ($x+$s),$y, $x,($y+$s)) $t1
        Add-Poly @(($x+$s),$y, ($x+$s),($y+$s), $x,($y+$s)) $t2
    }
}
Save-Art 'moquette_priority'

# Seat cushion pads & cab seat fabric
foreach($v in @('pad','1d4ea8','245bc0','174090'),@('pad_priority','dd7416','ea8424','c86210'),@('cab_fabric','243248','2e3e58','1b2638')){
    New-Canvas 512 512 $v[1]
    foreach($i in 0..8000){Add-Block $rng.Next(0,512) $rng.Next(0,512) 3 2 $v[2+$i%2]}
    Save-Art $v[0]
}

# Saloon floor: slate-blue with subtle geometric triangle motif (matching JRC_Kuha315-3041_Inside.jpg)
New-Canvas 512 512 '3c5884'
$ftones='36527c','43618f','3f5c8a','4b6a9a'
$fs=64
for($r=0; $r -lt 8; $r++){
    for($c=0; $c -lt 8; $c++){
        $x=$c*$fs; $y=$r*$fs
        Add-Poly @($x,$y, ($x+$fs),$y, $x,($y+$fs)) $ftones[($r+$c)%$ftones.Count]
        Add-Poly @(($x+$fs),$y, ($x+$fs),($y+$fs), $x,($y+$fs)) $ftones[($r*2+$c+1)%$ftones.Count]
    }
}
foreach($i in 0..4500){Add-Block $rng.Next(0,512) $rng.Next(0,512) 2 2 @('4a6996','344d74')[$i%2]}
Save-Art 'floor'

# Priority floor patch (terracotta orange)
New-Canvas 512 512 'c86832'
foreach($i in 0..3600){Add-Block $rng.Next(0,512) $rng.Next(0,512) 2 2 @('d4743e','ba5c28')[$i%2]}
Save-Art 'floor_priority'

# Yellow tactile door threshold mat
New-Canvas 512 512 'e8c41c'
foreach($i in 0..7){foreach($j in 0..15){
    $x=64*$i+$(if($j%2){32}else{0}); $y=32*$j
    foreach($dx in 0,-512){Add-Round ($x+$dx+5) ($y+5) 54 22 6 'c29e0a'; Add-Round ($x+$dx+7) ($y+6) 50 18 5 'f4d02c'}
}}
Save-Art 'door_yellow'

# ---- Opaque labels atlas (2048x2048) ----
New-Canvas 2048 2048 'f1f3f4'
# Priority seat interior sticker [0,256,1024,256]
Add-Block 0 256 1024 256 'e07418'
Write-Centered '優先席' 0 268 700 144 $paper; Write-Centered 'Priority Seat' 0 434 700 52 $paper
foreach($i in 0..2){Add-Round (712+100*$i) 306 88 150 12 $paper; Add-Disc (756+100*$i) 340 34 '1e54a8'; Add-Stroke (756+100*$i) 370 (756+100*$i) 416 34 '1e54a8'}

# Door caution [0,512,1024,256]
Add-Block 0 512 1024 256 'f4c418'
Write-Centered 'ドアにご注意' 240 522 760 110 $ink; Write-Centered 'Watch your hands' 240 676 760 48 $ink
Add-Disc 126 640 190 'd03421'; Add-Disc 126 640 156 $paper; Add-Stroke 100 676 150 596 26 $ink; Add-Stroke 66 580 186 700 18 'd03421'

# SOS intercom [0,768,1024,256]
Add-Block 0 768 1024 256 $paper
Add-Block 312 768 400 256 'd6302a'
Write-Centered 'SOS' 312 778 400 120 $paper; Write-Centered '非常通報装置' 312 924 400 56 $paper

# Door inner vertical yellow edge strip [1024,1152,32,896]
Add-Block 1024 1152 32 896 'f4ca22'

# End-wall car number plates [1024, 192*i, 1024, 192]
$codes='クハ314-6','モハ315-506','サハ315-506','クハ315-6'
$cars='1','2','4','8'
foreach($i in 0..3){
    $y=192*$i
    Add-Block 1024 $y 1024 192 '2c4c86'
    Write-Centered $cars[$i] 1044 ($y+8) 200 118 $paper
    Write-Label $codes[$i] 1280 ($y+62) 72 $paper
}

# Toilet sign [0,1024,512,256]
Add-Block 0 1024 512 256 '1e54a8'
Write-Centered 'トイレ  Toilet' 16 1084 480 62 $paper

Save-Art 'labels'

# ---- Clipped decals atlas (2048x2048 transparent) ----
New-ClearCanvas 2048 2048

# Exterior car codes on lower stainless body (no JR logo!) [0, 128*i, 768, 128]
$extCodes='クハ314-6','モハ315-506','サハ315-506','クハ315-6','モハ315-6'
foreach($i in 0..4){
    $y=128*$i
    Write-Label $extCodes[$i] 14 ($y+14) 84 '24282e'
}

# Blue car number plaques beside doors: 1, 2, 4, 8 [1024 + 256*i, 0, 224, 288] + 3 at [1024, 1440, 224, 288]
foreach($i in 0..3){
    $x=1024+$i*256
    Add-Round $x 8 220 272 14 'f2f4f6'
    Add-Round ($x+10) 18 200 252 10 $blue
    Write-Centered $cars[$i] ($x+10) 44 200 190 'ffffff'
}
Add-Round 1024 1448 220 272 14 'f2f4f6'
Add-Round 1034 1458 200 252 10 $blue
Write-Centered '3' 1034 1484 200 190 'ffffff'

# Front windscreen white set number "C6" (bottom-outer corner of +Z window, zero JR logo!) [1024, 320, 384, 224]
Write-Centered 'C6' 1024 344 384 166 'f4f6f8'

# Wheelchair + stroller blue plaques [1024, 576, 512, 256]
Add-Round 1030 584 240 240 22 'f4f6f8'
Add-Round 1042 596 216 216 16 $blue
Add-Wheelchair 1054 608 192 'ffffff' $blue
Add-Round 1286 584 240 240 22 'f4f6f8'
Add-Round 1298 596 216 216 16 $blue
Add-Pram 1310 608 192 'ffffff' $blue

# Priority seat orange window sticker [1024, 864, 512, 256]
Add-Round 1024 864 512 256 16 'f4f6f8'
Add-Block 1038 878 484 114 'eb6220'
Add-Block 1038 992 484 114 '1e54a8'
Write-Centered '優先席' 1038 886 484 82 'ffffff'
Write-Centered 'Priority Seat' 1038 1008 484 54 'ffffff'

# Interior floor wheelchair/pram icons [0, 1024, 512, 512] and [512, 1024, 512, 512]
Add-Wheelchair 0 1024 512 'ffffff' 'clear'
Add-Pram 512 1024 512 'ffffff' 'clear'

# Mildly air-conditioned car sticker "弱冷房車" [1024, 1152, 512, 224]
Add-Round 1032 1160 496 208 16 'f4f6f8'
Add-Round 1042 1170 476 188 12 '3a7cc8'
Write-Centered '弱冷房車' 1042 1192 476 86 'ffffff'
Write-Centered 'Mildly Air-Conditioned' 1042 1296 476 36 'ffffff'

Save-Art 'decals'
