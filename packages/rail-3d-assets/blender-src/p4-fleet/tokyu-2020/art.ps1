# Original printable graphics and display textures for Tokyu Railways 2020 series (set 2141F).
# ZERO Tokyu corporate emblems, ZERO Q SEAT branding, ZERO third-party advertisements.
param([Parameter(Mandatory)][string]$OutputDir,[string]$FrameSheet)
. (Join-Path $PSScriptRoot '../common/artkit.ps1')
Read-Displays (Join-Path $PSScriptRoot 'displays.json')
if($FrameSheet){Save-FrameSheet $FrameSheet; return}
$rng=[Random]::new(2020)
$ink='182028'; $paper='ffffff'; $green='069a7c'; $mint='58cca8'

# Default LED & LCD frames from displays.json
Save-DefaultFrames

# Lower headlamps texture (512x256):
#   Left half [0..256]: outer-upper 7-LED flower cluster
#   Right half [256..512]: inner-lower 2x2 4-LED cluster
New-Canvas 512 256 '0c1016'
# Left half: 7-LED flower (1 center + 6 petals)
Add-Disc 128 128 214 '181f28'
Add-Disc 128 128 196 '0e131a'
Add-Disc 128 128 54 'd8ecff'
Add-Disc 128 128 38 'ffffff'
foreach($k in 0..5){
    $a = $k * [math]::PI / 3
    $cx = 128 + [math]::Cos($a) * 58
    $cy = 128 + [math]::Sin($a) * 58
    Add-Disc $cx $cy 48 'd4e8ff'
    Add-Disc $cx $cy 34 'ffffff'
}
# Right half: 2x2 4-LED cluster
Add-Round 274 36 220 184 52 '181f28'
Add-Round 284 46 200 164 44 '0e131a'
foreach($row in 0..1){
    foreach($col in 0..1){
        $cx = 342 + $col * 84
        $cy = 92 + $row * 72
        Add-Disc $cx $cy 56 'd4e8ff'
        Add-Disc $cx $cy 38 'ffffff'
    }
}
Save-Art 'head'

# Upper high-beam 7-LED cluster (off daytime smoked-silver lens, matched to quarter_2141F.jpg)
New-Canvas 256 256 '0d1117'
Add-Disc 128 128 214 '1b212a'
Add-Disc 128 128 194 '11161d'
Add-Disc 128 128 48 '36404c'
Add-Disc 128 128 32 '5a6876'
foreach($k in 0..5){
    $a = $k * [math]::PI / 3
    $cx = 128 + [math]::Cos($a) * 56
    $cy = 128 + [math]::Sin($a) * 56
    Add-Disc $cx $cy 44 '323c48'
    Add-Disc $cx $cy 28 '586674'
}
Save-Art 'head_high'

# Cab left glass-cockpit digital speedometer LCD (matched to cab_16.jpg)
New-Canvas 1024 720 '10161e'
Add-Block 0 0 1024 72 '1c2836'
Write-Label '急行  中央林間' 36 16 36 'ffffff'
Write-Label '26K   20:33' 760 18 32 'a8e8d8'
Add-Disc 340 390 420 '1a2430'
Add-Disc 340 390 360 '111820'
Write-Centered '0' 190 310 300 130 'e8f4ff'
Write-Centered 'km/h' 230 455 220 34 '8ec4b8'
Add-Round 620 140 356 210 12 '1c2632'
Write-Label 'ATC   75' 652 174 44 '76e0a8'
Write-Label 'MR  820 kPa' 652 252 30 'dce6f0'
Add-Round 620 388 356 240 12 '1c2632'
Write-Label 'BC    0 kPa' 652 430 30 'dce6f0'
Write-Label '戸閉   点灯' 652 505 32 '76e0a8'
Save-Art 'speed'

# Cab center/right TIMS LCD monitor (10-car consist status)
New-Canvas 1024 720 '131922'
Add-Round 36 28 210 78 10 'c42430'
Write-Centered '急行' 36 40 210 46 'ffffff'
Add-Round 270 28 430 78 10 '202c38'
Write-Centered '中央林間  DT27' 270 42 430 40 'eef6fa'
Add-Round 724 28 264 78 10 '0a8066'
Write-Centered '運行正常' 724 46 264 34 'eefcf8'
foreach($i in 0..9){
    $x = 34 + $i * 96
    Add-Round $x 180 86 108 8 '242e3a'
    Write-Centered "$($i+1)" $x 194 86 38 'e8f0f8'
    Add-Round ($x+10) 252 66 20 4 '189874'
}
Add-Block 36 340 952 310 '1b232e'
Write-Centered '渋谷 DT01  20:33 発  →  次: 三軒茶屋 DT03' 36 456 952 42 'd8f2ea'
Save-Art 'monitor'

# Original door left LCD etiquette screen (zero commercial ads / TOQ Vision marks)
New-Canvas 1280 720 'eff4f2'
$grad = [Drawing.Drawing2D.LinearGradientBrush]::new([Drawing.RectangleF]::new(0,0,1280,290),[Drawing.ColorTranslator]::FromHtml('#068a6e'),[Drawing.ColorTranslator]::FromHtml('#2eb894'),0)
$g.FillRectangle($grad,0,0,1280,290); $grad.Dispose()
Add-Poly @(0,275,1280,210,1280,298,0,320) 'a8e8d0'
Add-Disc 1040 480 300 'd4eee4'
Add-Disc 1040 480 200 '0c9a7c'
Add-Disc 1040 480 140 'eff4f2'
Write-Label 'みどりの風と、街へ。' 68 74 58 'ffffff'
Write-Label 'DEN-EN-TOSHI LINE  TRANSIT GUIDE' 74 162 28 'd2f8e8'
Write-Label '車内マナーにご協力ください' 74 404 42 '162824'
Write-Label '優先席付近では混雑時に携帯電話の電源をお切りください。' 74 478 24 '3a4e48'
Write-Label 'ドア付近では立ち止まらず、中ほどへお進みください。' 74 524 24 '3a4e48'
Add-Round 74 592 310 62 10 '069a7c'
Write-Centered '田園都市線' 74 606 310 30 'ffffff'
Save-Art 'lcd_ad'

# Original cove posters (no commercial trademarks)
foreach($k in 0..2){
    $p=@(@('0c6a56','68d4a8','f4fcf8'),@('1c4252','58c4b0','ffffff'),@('edf4f0','069a7c','182c26'))[$k]
    New-Canvas 1280 720 $p[0]
    Add-Disc 980 280 280 $p[1]
    Write-Label @('並木道の朝へ','丘の見える沿線','快適な車内空間')[$k] 56 64 92 $p[2]
    Write-Label @('GREEN CORRIDOR','HILLSIDE ROUTE','COMFORTABLE RIDE')[$k] 62 210 38 $p[2]
    Save-Art "ad$($k+1)"
}

# Grass-green patterned high-backrest moquette (matched to interior_saloon.jpg)
New-Canvas 1024 1024 '5ea438'
$gtones='569c32','6ab042','4e922c','74ba4c','5fa63a','64ac3e'
foreach($r in 0..31){
    $x=0
    while($x -lt 1024){
        $w=24*$rng.Next(1,4)
        if($x+$w -gt 1024){$w=1024-$x}
        Add-Block $x ($r*32) $w 32 $gtones[$rng.Next(0,$gtones.Count)]
        $x+=$w
    }
}
# Vertical botanical grass-blade streaks
foreach($i in 0..640){
    $gx = $rng.Next(0,1020); $gy = $rng.Next(0,960); $gh = $rng.Next(40,140)
    Add-Block $gx $gy 4 $gh @('82c856','428424','90d466','4a8c2a')[$i%4]
}
Save-Art 'moquette'

# Priority seat backrest moquette (cool blue-green botanical pattern)
New-Canvas 1024 1024 '3a7a88'
$ptones='347280','428492','2e6a78','4a8e9c','387886'
foreach($r in 0..31){
    $x=0
    while($x -lt 1024){
        $w=24*$rng.Next(1,4)
        if($x+$w -gt 1024){$w=1024-$x}
        Add-Block $x ($r*32) $w 32 $ptones[$rng.Next(0,$ptones.Count)]
        $x+=$w
    }
}
foreach($i in 0..500){
    $gx = $rng.Next(0,1020); $gy = $rng.Next(0,960); $gh = $rng.Next(40,120)
    Add-Block $gx $gy 4 $gh @('64a8b6','285a68','74b8c6')[$i%3]
}
Save-Art 'moquette_priority'

# Cool grey seat cushions & cab seat fabric (matched to interior_saloon.jpg)
foreach($v in @('pad','5c646a','6a7278','50585e'),@('pad_priority','4c5e6c','5a6c7a','405260'),@('cab_fabric','283440','32404e','202a34')){
    New-Canvas 512 512 $v[1]
    foreach($i in 0..8000){Add-Block $rng.Next(0,512) $rng.Next(0,512) 3 2 $v[2+$i%2]}
    Save-Art $v[0]
}

# Light warm-grey side floor vinyl under seats
New-Canvas 512 512 'c4c0b8'
foreach($i in 0..6000){Add-Block $rng.Next(0,512) $rng.Next(0,512) 2 2 @('ccc8c0','b8b4ac','d4d0c8','aea8a0')[$i%4]}
Save-Art 'floor'

# Warm oak wood-grain center aisle flooring (matched to interior_saloon.jpg)
New-Canvas 512 512 'b49674'
foreach($plank in 0..7){
    $y0 = $plank * 64
    $c = @('b89a78','ae906e','be9e7c','a88a68')[$plank % 4]
    Add-Block 0 $y0 512 62 $c
    Add-Block 0 ($y0+62) 512 2 '8c7052'
}
foreach($i in 0..1200){
    Add-Block $rng.Next(0,480) $rng.Next(0,512) $rng.Next(18,70) 2 @('c4a684','9c7e5e','cca886','927456')[$i%4]
}
Save-Art 'floor_wood'

# ---- Opaque labels atlas (2048x2048) ----
New-Canvas 2048 2048 'eef0f2'
Add-Block 0 0 256 128 'ecd028'
Write-Centered '10 両' 0 14 256 76 '181c22'
Add-Block 1024 1536 32 512 'f2cb20'
Save-Art 'labels'

# ---- Clipped decals atlas (2048x2048 transparent alphaClip) ----
New-ClearCanvas 2048 2048

# Exterior car numbers 2141..2041 [0, 128*i, 512, 128] (i=0..9)
$xcodes='2141','2241','2341','2441','2541','2641','2741','2841','2941','2041'
foreach($i in 0..9){
    $y = 128 * $i
    Write-Label $xcodes[$i] 18 ($y+14) 84 '262c34'
}

# Car number squares 1..10 [512, 128*i, 128, 128]
foreach($i in 0..9){
    $y = 128 * $i
    Add-Block 520 ($y+8) 112 112 '069a7c'
    Write-Centered "$($i+1)" 520 ($y+18) 112 66 'ffffff'
}

# Front lower black shield white car numbers 2041 [672, 160, 384, 128] & 2141 [672, 320, 384, 128]
Write-Centered '2041' 672 170 384 94 'f4f8fc'
Write-Centered '2141' 672 330 384 94 'f4f8fc'

Save-Art 'decals'
