# Original printable graphics and display textures for Tokyo Metro 18000 series (Hanzomon Line, set 18101F).
# Strictly NO Tokyo Metro heart "M" corporate logo and NO commercial advertising.
# Atlas rectangles match spec.json and parts.py.
param([Parameter(Mandatory)][string]$OutputDir,[string]$FrameSheet)
. (Join-Path $PSScriptRoot '../common/artkit.ps1')
Read-Displays (Join-Path $PSScriptRoot 'displays.json')
if($FrameSheet){Save-FrameSheet $FrameSheet; return}
$rng=[Random]::new(18000)
$ink='1a1826'; $paper='ffffff'; $deep='50398d'; $royal='5c419e'; $mid='a29acd'; $pale='c3b9e9'

# Default LED & LCD frames from displays.json
Save-DefaultFrames

# Headlamp 4-module stepped LED texture (256x256):
# Matches commons_18101_front.jpg — 4 bright rectangular cool-white LED emitters
# arranged in a crisp 2x2 stepped matrix filling the upper slanted wedge housing.
New-Canvas 256 256 '080a0e'
$cells = @(
    @(18, 40, 96, 68),
    @(124, 40, 96, 68),
    @(36, 134, 96, 68),
    @(142, 134, 96, 68)
)
foreach($c in $cells){
    $x,$y,$w,$h = $c
    Add-Round ($x-5) ($y-5) ($w+10) ($h+10) 10 '708ab2'
    Add-Round $x $y $w $h 8 'e4f2ff'
    Add-Round ($x+7) ($y+7) ($w-14) ($h-14) 5 'ffffff'
}
Save-Art 'head'

# Cab left glass cockpit display (digital speedometer + pressure/current bars, 1280x720)
New-Canvas 1280 720 '12141c'
Add-Round 36 32 560 656 14 '1b1f2c'
Add-Round 624 32 620 656 14 '1b1f2c'
# Speed arc & readout
$pen=[Drawing.Pen]::new([Drawing.ColorTranslator]::FromHtml('#7a62c8'),22)
$g.DrawArc($pen, 104, 96, 420, 420, 140, 260); $pen.Dispose()
$pen=[Drawing.Pen]::new([Drawing.ColorTranslator]::FromHtml('#42d498'),12)
$g.DrawArc($pen, 128, 120, 372, 372, 140, 130); $pen.Dispose()
Write-Centered '0' 144 236 340 130 'f4f8ff'
Write-Centered 'km/h' 194 402 240 34 'a8b4c8'
Add-Round 96 520 440 116 10 '262c3c'
Write-Centered 'ATC   75 km/h' 96 552 440 42 '52e09a'
# Pressure & line voltage gauges
Write-Label 'BC / MR PRESSURE' 672 74 30 'b8c0d4'
Add-Round 672 134 524 58 8 '283042'; Add-Round 676 138 360 50 6 '5a9ef4'
Write-Label 'MR  820 kPa' 692 148 26 'ffffff'
Add-Round 672 224 524 58 8 '283042'; Add-Round 676 228 220 50 6 'f09a38'
Write-Label 'BC  340 kPa' 692 238 26 'ffffff'
Write-Label 'LINE VOLTAGE  DC 1500V' 672 340 28 'b8c0d4'
Add-Round 672 396 524 58 8 '283042'; Add-Round 676 400 448 50 6 '8668d8'
Write-Label '1512 V' 692 410 26 'ffffff'
Add-Round 672 520 524 116 10 '232838'
Write-Centered '戸閉  確認' 672 552 524 44 '58e49c'
Save-Art 'speed'

# Cab right TIMS monitor (10-car formation status, 1280x720)
New-Canvas 1280 720 '141620'
Add-Round 36 32 240 88 10 'c82228'
Write-Centered '急行' 36 46 240 50 'ffffff'
Add-Round 300 32 540 88 10 '262a3a'
Write-Centered 'DT27 中央林間' 300 50 540 44 'f2f4fa'
Add-Round 864 32 380 88 10 '50398d'
Write-Centered '10両編成  18101F' 864 54 380 34 'f4f0ff'
foreach($i in 0..9){
    $x = 42 + $i * 120
    Add-Round $x 186 108 136 8 '262b3c'
    Write-Centered "$($i+1)" $x 200 108 42 'eef2fa'
    Add-Round ($x+12) 268 84 22 4 '38a462'
    if($i -in @(1,3,6,8)){ Add-Round ($x+36) 156 36 22 4 'd4b242' }
}
Add-Block 42 368 1196 296 '1e2230'
Write-Centered '渋谷 DT01   20:33 発   →   次駅 三軒茶屋 DT03' 42 468 1196 42 'e4e0f8'
Save-Art 'monitor'

# Left door LCD (original passenger etiquette notice — ZERO commercial ads or logos)
New-Canvas 1280 720 'f4f2fa'
$grad = [Drawing.Drawing2D.LinearGradientBrush]::new([Drawing.RectangleF]::new(0,0,1280,290),[Drawing.ColorTranslator]::FromHtml('#4c3486'),[Drawing.ColorTranslator]::FromHtml('#8e78c8'),0)
$g.FillRectangle($grad,0,0,1280,290); $grad.Dispose()
Add-Poly @(0,275,1280,215,1280,298,0,316) $pale
Add-Disc 1050 470 320 'e2dcf4'
Add-Disc 1050 470 220 '6c52ae'
Add-Disc 1050 470 160 'f4f2fa'
Write-Label '快適な車内環境にご協力を' 64 78 56 'ffffff'
Write-Label 'PASSENGER COURTESY NOTICE' 70 164 28 'e6dff8'
Write-Label '優先席付近では混雑時に携帯電話の電源をお切りください。' 70 404 28 '221c34'
Write-Label 'リュックサックなどは前に抱えるか網棚をご利用ください。' 70 468 28 '484062'
Write-Label '駆け込み乗車は危険ですのでおやめください。' 70 532 28 '484062'
Add-Round 70 600 320 60 10 $deep
Write-Centered '半蔵門線  マナー案内' 70 614 320 28 'ffffff'
Save-Art 'lcd_ad'

# Original interior posters (zero commercial brands)
foreach($k in 0..3){
    $p=@(@('422c74','c3b9e9','f8f6ff'),@('283a56','86b4e8','ffffff'),@('3a2e4c','e6a8d0','fdf6fa'),@('f2effa','50398d','221c34'))[$k]
    $w=1280; $h=if($k -eq 3){480}else{900}
    New-Canvas $w $h $p[0]
    Add-Disc ($w*.76) ($h*.38) ($h*.40) $p[1]
    foreach($i in 0..4){
        $pen=[Drawing.Pen]::new([Drawing.ColorTranslator]::FromHtml("#$($p[2])"),(14-2*$i))
        $g.DrawBezier($pen,0,($h*.66+$h*.05*$i),($w*.30+36*$k),($h*.46+$h*.05*$i),($w*.62-36*$k),($h*.82+$h*.04*$i),$w,($h*.60+$h*.05*$i))
        $pen.Dispose()
    }
    Write-Label @('紫の風を、街へ。','光と静けさの移動','季節の花を巡る旅','東京の街を歩く')[$k] 48 36 ($h*.15) $p[2]
    Write-Label @('CITY TRANSIT','QUIET COMMUTE','SEASONAL WALK','URBAN EXPLORE')[$k] 54 ($h*.27) ($h*.06) $p[2]
    Save-Art "ad$($k+1)"
}

# Ordinary seat moquette: Hanzomon royal-to-lavender woven purple gradient (verified on commons_inside.jpg)
New-Canvas 1024 1024 '6b4a9e'
$mgrad = [Drawing.Drawing2D.LinearGradientBrush]::new([Drawing.RectangleF]::new(0,0,1024,1024),[Drawing.ColorTranslator]::FromHtml('#4c317e'),[Drawing.ColorTranslator]::FromHtml('#9278c4'),90)
$g.FillRectangle($mgrad,0,0,1024,1024); $mgrad.Dispose()
$mtones='5a3c90','6d4da6','7e5eb8','64439c','8a6ec4'
foreach($r in 0..31){
    $x=0
    while($x -lt 1024){
        $w=32*$rng.Next(1,4)
        if($x+$w -gt 1024){$w=1024-$x}
        $pen=[Drawing.SolidBrush]::new([Drawing.Color]::FromArgb(72, [Drawing.ColorTranslator]::FromHtml("#$($mtones[$rng.Next(0,$mtones.Count)])")))
        $g.FillRectangle($pen,$x,($r*32),$w,32); $pen.Dispose()
        $x+=$w
    }
}
foreach($i in 0..255){Add-Block 0 ($i*4) 1024 1 '40296a'}
Save-Art 'moquette'

# Priority seat moquette: softer sky-lavender blue-purple woven fabric (commons_inside.jpg)
New-Canvas 1024 1024 '647ec0'
$btones='5872b4','6e88ca','506aa8','7a94d4','627cbe'
foreach($r in 0..31){
    $x=0
    while($x -lt 1024){
        $w=32*$rng.Next(1,4)
        if($x+$w -gt 1024){$w=1024-$x}
        Add-Block $x ($r*32) $w 32 $btones[$rng.Next(0,$btones.Count)]
        $x+=$w
    }
}
foreach($i in 0..255){Add-Block 0 ($i*4) 1024 1 '445c96'}
Save-Art 'moquette_priority'

# Seat cushions & cab seat fabric
foreach($v in @('pad','58388e','6a48a2','4a2d7c'),@('pad_priority','5a74b6','6c86c8','4a62a0'),@('cab_fabric','282c40','323850','1e2232')){
    New-Canvas 512 512 $v[1]
    foreach($i in 0..9000){Add-Block $rng.Next(0,512) $rng.Next(0,512) 3 2 $v[2+$i%2]}
    Save-Art $v[0]
}

# Saloon floor: violet-purple speckled vinyl matching commons_inside.jpg
New-Canvas 512 512 '6f6386'
foreach($i in 0..7200){Add-Block $rng.Next(0,512) $rng.Next(0,512) 2 2 @('7d7096','5e5374','8b7ea4','524766')[$i%4]}
Save-Art 'floor'

# ---- Opaque labels atlas (2048x2048) ----
New-Canvas 2048 2048 'f0eef6'

# Priority seat sign [0, 256, 1024, 256]
Add-Block 0 256 1024 256 '2664a8'
Write-Centered '優先席' 0 268 700 140 $paper; Write-Centered 'Priority Seat' 0 432 700 50 $paper
foreach($i in 0..2){Add-Round (712+100*$i) 306 88 150 12 $paper; Add-Disc (756+100*$i) 340 34 '2664a8'; Add-Stroke (756+100*$i) 370 (756+100*$i) 416 34 '2664a8'}

# Door caution [0, 512, 1024, 256]
Add-Block 0 512 1024 256 'f0c61c'
Write-Centered 'ドアにご注意' 240 522 760 110 $ink; Write-Centered 'Watch your hands' 240 676 760 48 $ink
Add-Disc 126 640 190 'd03421'; Add-Disc 126 640 156 $paper; Add-Stroke 100 676 150 596 26 $ink; Add-Stroke 66 580 186 700 18 'd03421'

# SOS intercom [0, 768, 1024, 256]
Add-Block 0 768 1024 256 $paper
Add-Block 312 768 400 256 'd6302a'
Write-Centered 'SOS' 312 778 400 120 $paper; Write-Centered '非常通報装置' 312 924 400 56 $paper

# Door inner yellow warning edge strip [1024, 1536, 32, 512]
Add-Block 1024 1536 32 512 'f4cc1e'

# Door-header speaker grille [1280, 1536, 256, 256]
Add-Block 1280 1536 256 256 'eceaf2'
Add-Disc 1408 1664 16 '2b2836'
foreach($k in 0..5){
    $ang = $k * [math]::PI / 3
    Add-Disc (1408 + [math]::Cos($ang)*38) (1664 + [math]::Sin($ang)*38) 14 '2b2836'
}
foreach($k in 0..11){
    $ang = $k * [math]::PI / 6
    Add-Disc (1408 + [math]::Cos($ang)*76) (1664 + [math]::Sin($ang)*76) 13 '2b2836'
}

# End-wall car number plates (10 cars: 18101..18001) [1024, 144*i, 1024, 144]
$codes='18101','18201','18301','18401','18501','18601','18701','18801','18901','18001'
foreach($i in 0..9){
    $y=144*$i
    Add-Block 1024 $y 1024 144 $deep
    Write-Centered "$($i+1)" 1040 ($y+8) 160 88 $paper
    Write-Label $codes[$i] 1240 ($y+30) 68 $paper
}

# Fire extinguisher [0, 1024, 256, 256]
Add-Block 0 1024 256 256 'c82a24'
Add-Round 92 1084 72 152 24 $paper; Add-Stroke 128 1082 128 1054 14 $paper; Add-Stroke 128 1062 172 1088 10 $paper

# Emergency door cock [256, 1024, 384, 256]
Add-Block 256 1024 384 256 'f3f1ea'
Write-Label '非常用ドアコック' 286 1044 38 'c23a2a'
foreach($i in 0..3){Add-Block 286 (1110+24*$i) (310-48*($i%3)) 7 'c98a80'}
Add-Poly @(426,1222,466,1222,446,1256) 'c23a2a'

# Cab yellow "10両" plate [0, 0, 256, 128]
Add-Block 0 0 256 128 'ecd028'
Write-Centered '10 両' 0 14 256 76 '181c22'

Save-Art 'labels'

# ---- Clipped decals atlas (2048x2048 transparent alphaClip) ----
New-ClearCanvas 2048 2048

# Exterior dark car numbers 18101..18001 [0, 100*i, 480, 100] (i=0..9 -> y=0..1000)
foreach($i in 0..9){
    $y=100*$i
    Write-Label $codes[$i] 16 ($y+12) 66 '262834'
}

# Car number squares 1..10 (purple badge + white digit) [512, 100*i, 100, 100]
foreach($i in 0..9){
    $y=100*$i
    Add-Round 518 ($y+6) 88 88 10 $deep
    Write-Centered "$($i+1)" 518 ($y+14) 88 56 'ffffff'
}

# Front embossed silver car numbers 18101 [640, 0, 512, 140] & 18001 [640, 160, 512, 140]
Write-Centered '18101' 640 16 512 96 'f2f4fa'
Write-Centered '18001' 640 176 512 96 'f2f4fa'

# Weakly air-conditioned car sticker "弱冷房車" [640, 320, 384, 128]
Add-Block 644 332 376 104 '1c1e2a'
Add-Block 652 340 360 88 'ffffff'
Write-Centered '弱冷房車' 652 348 360 56 '1c1e2a'

# Wheelchair & stroller free-space icons on purple bar [640, 480, 384, 160]
Add-Round 648 488 368 144 12 $deep
Add-Wheelchair 676 504 112 'ffffff' $deep
Add-Pram 836 504 112 'ffffff' $deep

# ---- Lead car crew-door diagonal waist-band termination [0, 1024, 1024, 512] ----
# Maps x in [8.68 .. 9.48] (width 0.80 m, u=0 at x=8.68, u=1 at x=9.48)
# and y in [1.72 .. 1.98] (height 0.26 m, bottom y=1.72 -> py=1536, top y=1.98 -> py=1024).
# Verified on railfile_18001a.jpg & commons_18007_qtr.jpg:
#   - Normal waist band runs straight up to the crew door (x=8.68)
#   - Across the crew door (x=8.68..9.48), the pale-lavender top band continues smoothly to the nose corner
#     while the royal-purple lower band slices cleanly to a diagonal bevel ahead of the crew door window.
function Map-Wx($xm){ return [float]((($xm - 8.68) / 0.80) * 1024.0) }
function Map-Wy($ym){ return [float](1536.0 - (($ym - 1.72) / 0.26) * 512.0) }

# Pale lavender upper band flowing smoothly from crew door into nose U-frame
Add-Poly @(
    (Map-Wx 8.68),(Map-Wy 1.955),
    (Map-Wx 9.48),(Map-Wy 1.955),
    (Map-Wx 9.48),(Map-Wy 1.908),
    (Map-Wx 8.68),(Map-Wy 1.908)
) $pale

# Royal purple lower band terminating with crisp forward diagonal slash ahead of crew door
Add-Poly @(
    (Map-Wx 8.68),(Map-Wy 1.908),
    (Map-Wx 9.32),(Map-Wy 1.908),
    (Map-Wx 9.18),(Map-Wy 1.740),
    (Map-Wx 8.68),(Map-Wy 1.740)
) $royal

# ---- Free-space cantrail split accent [1024, 1024, 1024, 512] ----
# Maps a 2.20 m gangway end zone where the pale-lavender cantrail splits diagonally
# into thin pale-lavender upper + white gap + royal-purple lower bar with wheelchair/pram zone.
Add-Poly @(1024,1060, 2048,1060, 2048,1220, 1460,1220, 1340,1480, 1024,1480) $pale
Add-Poly @(1480,1260, 2048,1260, 2048,1480, 1380,1480) $royal
Add-Wheelchair 1600 1286 168 'ffffff' $royal
Add-Pram 1810 1286 168 'ffffff' $royal

Save-Art 'decals'
