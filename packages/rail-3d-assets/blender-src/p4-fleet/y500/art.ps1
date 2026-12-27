# Original printable graphics and display textures for Yokohama Minatomirai Railway Y500 series (set Y512F).
# No circular M corporate logo, no Tokyu / TOQ Vision marks, no BayStars headmark, no commercial ads.
# Atlas rectangles match spec.json and parts.py.
param([Parameter(Mandatory)][string]$OutputDir,[string]$FrameSheet)
. (Join-Path $PSScriptRoot '../common/artkit.ps1')
Read-Displays (Join-Path $PSScriptRoot 'displays.json')
if($FrameSheet){Save-FrameSheet $FrameSheet; return}
$rng=[Random]::new(500)
$ink='18202c'; $paper='ffffff'; $navy='1f3d8f'; $royal='1646b8'; $yellow='ebd248'

# Default LED & LCD frames from displays.json
Save-DefaultFrames

# Headlamp LED pod texture (4 columns x 2 rows cool white LED array inside dark bezel, per Y507/Y502 photos)
New-Canvas 512 256 '0f1318'
foreach($row in 0..1){
    foreach($col in 0..3){
        $cx = 64 + $col * 128
        $cy = 72 + $row * 112
        Add-Disc $cx $cy 92 'd4e0f2'
        Add-Disc $cx $cy 72 'f6faff'
        Add-Disc $cx $cy 46 'ffffff'
    }
}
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

# Analog round speedometer 0-120 km/h (observed in Y500 driving cab video, fleet-east.md §4.sup)
New-Canvas 512 512 '161a20'
Add-Disc 256 256 476 '1e242c'
Add-Arc 256 256 196 140 260 8 'dce4ee'
foreach($i in 0..60){
    $r1=if($i%10 -eq 0){158}elseif($i%5 -eq 0){172}else{182}
    Add-Ray 256 256 (140+4.333*$i) $r1 194 $(if($i%10 -eq 0){5}else{2.5}) 'e8edf2'
}
foreach($i in 0..6){
    $a=(140+43.333*$i)*[math]::PI/180
    Write-Centered "$(20*$i)" (256+[math]::Cos($a)*126-34) (256+[math]::Sin($a)*126-16) 68 28 'eef2f8'
}
$a=140*[math]::PI/180; $u=[math]::Cos($a); $v=[math]::Sin($a)
Add-Poly @((256-$v*7-$u*18),(256+$u*7-$v*18),(256+$v*7-$u*18),(256-$u*7-$v*18),(256+$u*112),(256+$v*112)) 'f5c82e'
Add-Disc 256 256 30 'c8cfd8'
Write-Centered 'km/h' 196 320 120 26 'b8c4d0'
Save-Art 'speed'

# Center cab LCD monitor (train type, 8-car door status, platform-door indicator)
New-Canvas 1280 720 '171c24'
Add-Round 48 36 280 96 10 '144ec8'
Write-Centered '各停' 48 54 280 54 'ffffff'
Add-Round 360 36 520 96 10 '28303c'
Write-Centered '元町・中華街' 360 56 520 46 'eef4fa'
Add-Round 912 36 320 96 10 '2a7846'
Write-Centered 'ホームドア開' 912 60 320 34 'eef8f2'
foreach($i in 0..7){
    $x = 64 + $i * 146
    Add-Round $x 220 124 116 8 '2d3542'
    Write-Centered "$($i+1)" $x 238 124 44 'e6edf6'
    Add-Round ($x+16) 300 92 22 4 '328a4a'
}
Add-Block 64 400 1152 248 '222934'
Write-Centered '停車中   10:12   横浜 MM01' 64 480 1152 52 'dce8f4'
Save-Art 'monitor'

# Original promo screen (left door LCD) — 16:9 widescreen, harbor wave motif, zero trademarks/ads
New-Canvas 1280 720 '162c5c'
Add-Block 0 0 1280 720 'eef4f8'
$grad = [Drawing.Drawing2D.LinearGradientBrush]::new([Drawing.RectangleF]::new(0,0,1280,310),[Drawing.ColorTranslator]::FromHtml('#1d3d8e'),[Drawing.ColorTranslator]::FromHtml('#3a6ec8'),0)
$g.FillRectangle($grad,0,0,1280,310); $grad.Dispose()
Add-Poly @(0,290,1280,220,1280,315,0,340) 'ebd248'
Add-Disc 1040 480 340 'd8e8f8'
Add-Disc 1040 480 240 '3668c4'
Add-Disc 1040 480 180 'eef4f8'
Write-Label '海と街をつなぐ、港の時間。' 68 78 58 'ffffff'
Write-Label 'HARBOR TO CITY LINE' 74 166 28 'ebd248'
Write-Label '車内マナーにご協力ください' 74 416 40 '1c2838'
Write-Label '優先席付近では混雑時に携帯電話の電源をお切りください。' 74 488 24 '445264'
Write-Label 'お年寄りやお体の不自由な方に席をお譲りください。' 74 532 24 '445264'
Add-Round 74 598 310 62 10 '1846b8'
Write-Centered 'みなとみらい線' 74 612 310 30 'ffffff'
Save-Art 'lcd_ad'

# Original interior posters (no commercial brands)
foreach($k in 0..3){
    $p=@(@('1c386e','ebd248','f4f8fc'),@('2a4862','7cb0e8','ffffff'),@('263a4e','f0a858','fdf8f0'),@('edf2f8','1a46b2','1e2a3a'))[$k]
    $w=1280; $h=if($k -eq 3){480}else{900}
    New-Canvas $w $h $p[0]
    Add-Disc ($w*.76) ($h*.38) ($h*.42) $p[1]
    foreach($i in 0..4){
        $pen=[Drawing.Pen]::new([Drawing.ColorTranslator]::FromHtml("#$($p[2])"),(16-2*$i))
        $g.DrawBezier($pen,0,($h*.64+$h*.06*$i),($w*.32+40*$k),($h*.44+$h*.06*$i),($w*.6-40*$k),($h*.84+$h*.04*$i),$w,($h*.60+$h*.06*$i))
        $pen.Dispose()
    }
    Write-Label @('海辺の朝へ。','港町の休日','水辺の夕景','横浜を歩く')[$k] 48 36 ($h*.15) $p[2]
    Write-Label @('HARBOR MORNING','PORT WEEKEND','WATERFRONT DUSK','WALK YOKOHAMA')[$k] 54 ($h*.27) ($h*.06) $p[2]
    Save-Art "ad$($k+1)"
}

# Ordinary seat moquette: berry-magenta / plum-rose woven jacquard (verified in interior_b.jpg)
New-Canvas 1024 1024 '7e3456'
$mtones='783052','8a3a60','6e2a4a','944268','7c3254','823658'
foreach($r in 0..31){
    $x=0
    while($x -lt 1024){
        $w=32*$rng.Next(1,4)
        if($x+$w -gt 1024){$w=1024-$x}
        Add-Block $x ($r*32) $w 32 $mtones[$rng.Next(0,$mtones.Count)]
        $x+=$w
    }
}
$pen=[Drawing.Pen]::new([Drawing.ColorTranslator]::FromHtml('#a8587c'),3)
foreach($r in 0..7){
    foreach($c in 0..7){
        $cx=$c*128+64; $cy=$r*128+64
        $g.DrawPolygon($pen,[Drawing.PointF[]]@([Drawing.PointF]::new($cx,$cy-42),[Drawing.PointF]::new($cx+42,$cy),[Drawing.PointF]::new($cx,$cy+42),[Drawing.PointF]::new($cx-42,$cy)))
    }
}
$pen.Dispose()
foreach($i in 0..255){Add-Block 0 ($i*4) 1024 1 '5d223e'}
Save-Art 'moquette'

# Priority seat moquette: medium blue woven jacquard (fleet-east.md §4.2)
New-Canvas 1024 1024 '2a5494'
$btones='264e8a','305ca0','22467c','3664aa','2c5698'
foreach($r in 0..31){
    $x=0
    while($x -lt 1024){
        $w=32*$rng.Next(1,4)
        if($x+$w -gt 1024){$w=1024-$x}
        Add-Block $x ($r*32) $w 32 $btones[$rng.Next(0,$btones.Count)]
        $x+=$w
    }
}
$pen=[Drawing.Pen]::new([Drawing.ColorTranslator]::FromHtml('#5888cc'),3)
foreach($r in 0..7){
    foreach($c in 0..7){
        $cx=$c*128+64; $cy=$r*128+64
        $g.DrawPolygon($pen,[Drawing.PointF[]]@([Drawing.PointF]::new($cx,$cy-42),[Drawing.PointF]::new($cx+42,$cy),[Drawing.PointF]::new($cx,$cy+42),[Drawing.PointF]::new($cx-42,$cy)))
    }
}
$pen.Dispose()
foreach($i in 0..255){Add-Block 0 ($i*4) 1024 1 '1d3c6c'}
Save-Art 'moquette_priority'

# Seat cushion pads & cab seat fabric
foreach($v in @('pad','823658','914064','6f2c4a'),@('pad_blue','2c5698','3864ac','22457a'),@('cab_fabric','243a60','2c4673','1c2e4d')){
    New-Canvas 512 512 $v[1]
    foreach($i in 0..9000){Add-Block $rng.Next(0,512) $rng.Next(0,512) 3 2 $v[2+$i%2]}
    Save-Art $v[0]
}

# Warm medium-grey speckled vinyl floor (verified in interior_b.jpg)
New-Canvas 512 512 '6c6864'
foreach($i in 0..6400){Add-Block $rng.Next(0,512) $rng.Next(0,512) 2 2 @('787470','605c58','84807c','585450')[$i%4]}
Save-Art 'floor'

# ---- Opaque labels atlas (2048x2048) ----
New-Canvas 2048 2048 'eef0f2'

# Priority seat sign [0, 256, 1024, 256]
Add-Block 0 256 1024 256 '1e68a8'
Write-Centered '優先席' 0 268 700 140 $paper; Write-Centered 'Priority Seat' 0 432 700 50 $paper
foreach($i in 0..2){Add-Round (712+100*$i) 306 88 150 12 $paper; Add-Disc (756+100*$i) 340 34 '1e68a8'; Add-Stroke (756+100*$i) 370 (756+100*$i) 416 34 '1e68a8'}

# Door caution [0, 512, 1024, 256]
Add-Block 0 512 1024 256 'f0c61c'
Write-Centered 'ドアにご注意' 240 522 760 110 $ink; Write-Centered 'Watch your hands' 240 676 760 48 $ink
Add-Disc 126 640 190 'd03421'; Add-Disc 126 640 156 $paper; Add-Stroke 100 676 150 596 26 $ink; Add-Stroke 66 580 186 700 18 'd03421'

# SOS intercom [0, 768, 1024, 256]
Add-Block 0 768 1024 256 $paper
Add-Block 312 768 400 256 'd6302a'
Write-Centered 'SOS' 312 778 400 120 $paper; Write-Centered '非常通報装置' 312 924 400 56 $paper

# Door inner vertical yellow warning edge strip [1024, 1536, 32, 512] (2021+ update in lcd_dual.jpg: pure yellow)
Add-Block 1024 1536 32 512 'f2cb20'

# Door-header circular 19-hole speaker dot grille [1280, 1536, 256, 256] (matches lcd_dual.jpg cream-white fairing)
Add-Block 1280 1536 256 256 'e7e8ec'
Add-Disc 1408 1664 16 '2b3038'
foreach($k in 0..5){
    $ang = $k * [math]::PI / 3
    Add-Disc (1408 + [math]::Cos($ang)*38) (1664 + [math]::Sin($ang)*38) 14 '2b3038'
}
foreach($k in 0..11){
    $ang = $k * [math]::PI / 6
    Add-Disc (1408 + [math]::Cos($ang)*76) (1664 + [math]::Sin($ang)*76) 13 '2b3038'
}

# End-wall plates (cars 1..8) [1024, 192*i, 1024, 192]
$codes='クハY512','デハY542','デハY552','サハY562','サハY572','デハY582','デハY592','クハY502'
$cars='1','2','3','4','5','6','7','8'
foreach($i in 0..7){
    $y=192*$i
    Add-Block 1024 $y 1024 192 '283c66'
    Write-Centered $cars[$i] 1044 ($y+8) 180 116 $paper
    Write-Label $codes[$i] 1250 ($y+46) 76 $paper
}

# Fire extinguisher icon [0, 1024, 256, 256]
Add-Block 0 1024 256 256 'c82a24'
Add-Round 92 1084 72 152 24 $paper; Add-Stroke 128 1082 128 1054 14 $paper; Add-Stroke 128 1062 172 1088 10 $paper

# Emergency door cock notice [256, 1024, 384, 256]
Add-Block 256 1024 384 256 'f3f1ea'
Write-Label '非常用ドアコック' 286 1044 38 'c23a2a'
foreach($i in 0..3){Add-Block 286 (1110+24*$i) (310-48*($i%3)) 7 'c98a80'}
Add-Poly @(426,1222,466,1222,446,1256) 'c23a2a'

# Cab yellow "8両" plate [0, 0, 256, 128]
Add-Block 0 0 256 128 'ecd028'
Write-Centered '8 両' 0 14 256 76 '181c22'

Save-Art 'labels'

# ---- Clipped decals atlas (2048x2048 transparent alphaClip) ----
New-ClearCanvas 2048 2048

# Exterior car skirt codes Y512..Y502 [0, 128*i, 512, 128] (i=0..7 -> y=0..1024)
$xcodes='Y512','Y542','Y552','Y562','Y572','Y582','Y592','Y502'
foreach($i in 0..7){
    $y=128*$i
    Write-Label $xcodes[$i] 18 ($y+14) 84 '222832'
}

# Car number squares 1..8 (dark charcoal-navy square, bold white digit) [512, 128*i, 128, 128]
foreach($i in 0..7){
    $y=128*$i
    Add-Block 520 ($y+8) 112 112 '242e44'
    Write-Centered "$($i+1)" 520 ($y+16) 112 72 'ffffff'
}

# Weakly air-conditioned car sticker "弱冷房車" [672, 0, 384, 128]
Add-Block 676 12 376 104 '1c222a'
Add-Block 684 20 360 88 'ffffff'
Write-Centered '弱冷房車' 684 28 360 56 '1c222a'

# Front windscreen white car number Y512 [672, 160, 384, 128] & Y502 [672, 320, 384, 128]
Write-Centered 'Y512' 672 172 384 96 'f2f6fa'
Write-Centered 'Y502' 672 332 384 96 'f2f6fa'

# Pink-bordered white capsule "8 CARS" windscreen sticker (bold large 8 on left, per quarter_y502.jpg) [672, 480, 512, 160]
Add-Round 676 484 504 152 76 'd8467a'
Add-Round 696 504 464 112 56 'ffffff'
Write-Centered '8' 728 492 130 106 '10141a'
Write-Centered 'CARS' 838 530 280 56 '10141a'

# Blue vertical wheelchair bar with uniform white outer border on all 4 sides [1216, 0, 256, 768]
Add-Block 1216 0 256 768 'f4f8fc'
Add-Block 1228 12 232 744 '1a4ab8'
Add-Round 1242 64 204 204 14 'ffffff'
Add-Round 1254 76 180 180 10 '1a4ab8'
Add-Wheelchair 1262 84 164 'ffffff' '1a4ab8'

# Front waist horizontal gradient strip (white/cream near center -> warm gold at right cheek) [1504, 0, 512, 128]
$cbF = [Drawing.Drawing2D.ColorBlend]::new(4)
$cbF.Colors = @(
    [Drawing.ColorTranslator]::FromHtml('#f2f5f2'),
    [Drawing.ColorTranslator]::FromHtml('#f6f0bc'),
    [Drawing.ColorTranslator]::FromHtml('#f5e070'),
    [Drawing.ColorTranslator]::FromHtml('#efd040')
)
$cbF.Positions = [float[]]@(0.0, 0.34, 0.72, 1.0)
$brF = [Drawing.Drawing2D.LinearGradientBrush]::new([Drawing.RectangleF]::new(1500,0,520,128),[Drawing.Color]::White,[Drawing.Color]::Yellow,0)
$brF.InterpolationColors = $cbF
$g.FillRectangle($brF,1504,0,512,128)
$brF.Dispose()

# ---- Diagonal blue-to-yellow wave livery panels (NO M corporate emblem!) ----
# Y coordinates map 1024 -> body y=3.33 m (below unbroken indigo shoulder!), 2048 -> y=1.04 m (sill).
function Add-WaveGradientRect($rx,$ry,$rw,$rh){
    $cb = [Drawing.Drawing2D.ColorBlend]::new(5)
    $cb.Colors = @(
        [Drawing.ColorTranslator]::FromHtml('#1d3d9e'),
        [Drawing.ColorTranslator]::FromHtml('#2e58c2'),
        [Drawing.ColorTranslator]::FromHtml('#6f96db'),
        [Drawing.ColorTranslator]::FromHtml('#e4e8ec'),
        [Drawing.ColorTranslator]::FromHtml('#efd444')
    )
    $cb.Positions = [float[]]@(0.0, 0.36, 0.56, 0.74, 1.0)
    $br = [Drawing.Drawing2D.LinearGradientBrush]::new([Drawing.RectangleF]::new($rx-4,$ry-4,$rw+8,$rh+8),[Drawing.Color]::Blue,[Drawing.Color]::Yellow,90)
    $br.InterpolationColors = $cb
    $g.FillRectangle($br,[float]($rx-4),[float]($ry-4),[float]($rw+8),[float]($rh+8))
    $br.Dispose()
}

# Helper for a gracefully curved sweeping wave ribbon (leaning '/' in texture: top_x > bottom_x, clean rounded tip)
function Add-WaveRibbon($path,$tx0,$tx1,$ty,$bx0,$bx1,$by){
    $bw = ($bx1 - $bx0)
    $lobe = $by - $bw * 0.45
    $sub = [Drawing.Drawing2D.GraphicsPath]::new()
    $sub.AddLine([Drawing.PointF]::new($tx0,$ty), [Drawing.PointF]::new($tx1,$ty))
    $sub.AddBezier(
        [Drawing.PointF]::new($tx1,$ty),
        [Drawing.PointF]::new($tx1 - ($tx1-$bx1)*0.22 + 24, $ty + ($lobe-$ty)*0.40),
        [Drawing.PointF]::new($bx1 + 14, $ty + ($lobe-$ty)*0.75),
        [Drawing.PointF]::new($bx1,$lobe)
    )
    $sub.AddBezier(
        [Drawing.PointF]::new($bx1,$lobe),
        [Drawing.PointF]::new($bx1 - $bw*0.04, $by + 8),
        [Drawing.PointF]::new($bx0 + $bw*0.18, $by + 12),
        [Drawing.PointF]::new($bx0,$lobe - 6)
    )
    $sub.AddBezier(
        [Drawing.PointF]::new($bx0,$lobe - 6),
        [Drawing.PointF]::new($bx0 + ($tx0-$bx0)*0.24 + 12, $ty + ($lobe-$ty)*0.68),
        [Drawing.PointF]::new($tx0 - ($tx0-$bx0)*0.16 + 18, $ty + ($lobe-$ty)*0.30),
        [Drawing.PointF]::new($tx0,$ty)
    )
    $sub.CloseFigure()
    $path.AddPath($sub,$false)
    $sub.Dispose()
}

# Panel A [0, 1024, 1024, 1024]: Cab-end sweeping multi-stroke wave (0 = cab front, 1024 = mid-body)
$clipA = [Drawing.Drawing2D.GraphicsPath]::new()
$clipA.AddLine([Drawing.PointF]::new(0,1024), [Drawing.PointF]::new(380,1024))
$clipA.AddBezier(
    [Drawing.PointF]::new(380,1024),
    [Drawing.PointF]::new(340,1360),
    [Drawing.PointF]::new(260,1700),
    [Drawing.PointF]::new(235,2048)
)
$clipA.AddLine([Drawing.PointF]::new(235,2048), [Drawing.PointF]::new(0,2048))
$clipA.CloseFigure()
Add-WaveRibbon $clipA 425 600 1024 285 445 2010
Add-WaveRibbon $clipA 645 785 1024 495 625 1920
Add-WaveRibbon $clipA 830 935 1110 675 775 1785
$g.SetClip($clipA)
Add-WaveGradientRect 0 1024 1024 1024
$g.ResetClip(); $clipA.Dispose()

# Panel B_R [1024, 1024, 512, 1024]: Right-hand gangway end (1024 = Door 4 side, 1536 = gangway edge), sweeping curved '/' wave
$clipBR = [Drawing.Drawing2D.GraphicsPath]::new()
$clipBR.AddLine([Drawing.PointF]::new(1260,1024), [Drawing.PointF]::new(1536,1024))
$clipBR.AddLine([Drawing.PointF]::new(1536,1024), [Drawing.PointF]::new(1536,2048))
$clipBR.AddLine([Drawing.PointF]::new(1536,2048), [Drawing.PointF]::new(1110,2048))
$clipBR.AddBezier(
    [Drawing.PointF]::new(1110,2048),
    [Drawing.PointF]::new(1135,1710),
    [Drawing.PointF]::new(1200,1330),
    [Drawing.PointF]::new(1260,1024)
)
$clipBR.CloseFigure()
Add-WaveRibbon $clipBR 1120 1215 1024 1028 1075 1800
$g.SetClip($clipBR)
Add-WaveGradientRect 1024 1024 512 1024
$g.ResetClip(); $clipBR.Dispose()

# Panel B_L [1536, 1024, 512, 1024]: Left-hand gangway end (1536 = gangway edge, 2048 = Door 1 side), SAME curved '/' wave
$clipBL = [Drawing.Drawing2D.GraphicsPath]::new()
$clipBL.AddLine([Drawing.PointF]::new(1536,1024), [Drawing.PointF]::new(1905,1024))
$clipBL.AddBezier(
    [Drawing.PointF]::new(1905,1024),
    [Drawing.PointF]::new(1855,1340),
    [Drawing.PointF]::new(1765,1710),
    [Drawing.PointF]::new(1715,2048)
)
$clipBL.AddLine([Drawing.PointF]::new(1715,2048), [Drawing.PointF]::new(1536,2048))
$clipBL.CloseFigure()
Add-WaveRibbon $clipBL 1948 2030 1100 1790 1860 1810
$g.SetClip($clipBL)
Add-WaveGradientRect 1536 1024 512 1024
$g.ResetClip(); $clipBL.Dispose()

Save-Art 'decals'
