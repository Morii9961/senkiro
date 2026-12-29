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

# Headlamp LED pod texture (4x2 cool-white LED array inside compact rounded-capsule smoked lens, per Y507/fleet-east.md §4.7)
New-Canvas 256 256 '0f1319'
Add-Round 14 26 228 204 86 '181f2a'
Add-Round 22 34 212 188 78 '0e1218'
foreach($row in 0..1){
    foreach($col in 0..3){
        $cx = 62 + $col * 44
        $cy = 94 + $row * 68
        Add-Disc $cx $cy 38 'c8daf4'
        Add-Disc $cx $cy 28 'f2f8ff'
        Add-Disc $cx $cy 17 'ffffff'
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

# Ordinary seat moquette: luminous berry-magenta woven jacquard (matched to interior_b.jpg)
New-Canvas 1024 1024 '8d3360'
$mtones='882f5b','9a3c6b','7c2952','a44474','8d3460','923764'
foreach($r in 0..31){
    $x=0
    while($x -lt 1024){
        $w=32*$rng.Next(1,4)
        if($x+$w -gt 1024){$w=1024-$x}
        Add-Block $x ($r*32) $w 32 $mtones[$rng.Next(0,$mtones.Count)]
        $x+=$w
    }
}
$pen=[Drawing.Pen]::new([Drawing.ColorTranslator]::FromHtml('#ba628c'),3)
foreach($r in 0..7){
    foreach($c in 0..7){
        $cx=$c*128+64; $cy=$r*128+64
        $g.DrawPolygon($pen,[Drawing.PointF[]]@([Drawing.PointF]::new($cx,$cy-42),[Drawing.PointF]::new($cx+42,$cy),[Drawing.PointF]::new($cx,$cy+42),[Drawing.PointF]::new($cx-42,$cy)))
    }
}
$pen.Dispose()
foreach($i in 0..255){Add-Block 0 ($i*4) 1024 1 '6c2246'}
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
foreach($v in @('pad','913662','a34473','7d2b53'),@('pad_blue','2c5698','3864ac','22457a'),@('cab_fabric','243a60','2c4673','1c2e4d')){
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

# Pink-bordered white capsule "8 CARS" windscreen sticker (bold large 8 + chunky CARS, per quarter_y502.jpg) [672, 480, 512, 160]
Add-Round 676 484 504 152 76 'd8467a'
Add-Round 696 504 464 112 56 'ffffff'
Write-Centered '8' 716 490 132 108 '0c1018'
Write-Centered 'CARS' 832 518 308 72 '0c1018'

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

# ---- Flowing Minatomirai blue->light-blue->warm-yellow wave livery panels (NO M emblem, NO ads!) ----
# Measured pixel-to-metre on Y504-side-tsunashima.jpg (1970x630, hx=86.85 px/m, vy=87.0 px/m).
# Texture Y maps 1024 -> body Y=3.33 m (bottom of unbroken dark indigo shoulder), 2048 -> Y=1.04 m (sill).
function Add-WaveGradientRect($rx,$ry,$rw,$rh){
    # Cobalt-royal blue holds down to window sill (~Y=1.91 m, pos 0.62), narrow cool mist at waist (~Y=1.78 m),
    # rich luminous warm lemon-yellow below (~Y=1.60..1.04 m) matching side_y504.jpg & quarter_y502.jpg.
    $cb = [Drawing.Drawing2D.ColorBlend]::new(6)
    $cb.Colors = @(
        [Drawing.ColorTranslator]::FromHtml('#213f9b'),
        [Drawing.ColorTranslator]::FromHtml('#2d52ba'),
        [Drawing.ColorTranslator]::FromHtml('#5274c6'),
        [Drawing.ColorTranslator]::FromHtml('#c6cedc'),
        [Drawing.ColorTranslator]::FromHtml('#efe374'),
        [Drawing.ColorTranslator]::FromHtml('#f2da42')
    )
    $cb.Positions = [float[]]@(0.0, 0.44, 0.62, 0.72, 0.83, 1.0)
    $br = [Drawing.Drawing2D.LinearGradientBrush]::new([Drawing.RectangleF]::new($rx-4,$ry-4,$rw+8,$rh+8),[Drawing.Color]::Blue,[Drawing.Color]::Yellow,90)
    $br.InterpolationColors = $cb
    $g.FillRectangle($br,[float]($rx-4),[float]($ry-4),[float]($rw+8),[float]($rh+8))
    $br.Dispose()
}

function Add-RippleHighlight($clipPath,$pts,$width,$alphaHex){
    $g.SetClip($clipPath)
    $pf = [Drawing.PointF[]]::new($pts.Count)
    for($i=0; $i -lt $pts.Count; $i++){
        $pf[$i] = [Drawing.PointF]::new([float]$pts[$i][0], [float]$pts[$i][1])
    }
    $a = [Convert]::ToInt32($alphaHex.Substring(0,2),16)
    $r = [Convert]::ToInt32($alphaHex.Substring(2,2),16)
    $gg = [Convert]::ToInt32($alphaHex.Substring(4,2),16)
    $b = [Convert]::ToInt32($alphaHex.Substring(6,2),16)
    $pen = [Drawing.Pen]::new([Drawing.Color]::FromArgb($a,$r,$gg,$b), [float]$width)
    $pen.LineJoin = [Drawing.Drawing2D.LineJoin]::Round
    $pen.StartCap = [Drawing.Drawing2D.LineCap]::Round
    $pen.EndCap = [Drawing.Drawing2D.LineCap]::Round
    $g.DrawCurve($pen, $pf, 0.35)
    $pen.Dispose()
    $g.ResetClip()
}

# Helper: Panel A [0, 1024, 1024, 1024] maps X in [3.35, 9.48] (0 = cab seam 9.48, 1024 = 3.35), Y in [1.04, 3.33]
function PtA($X,$Y){
    $px = (9.48 - $X) / (9.48 - 3.35) * 1024.0
    $py = 1024.0 + (3.33 - $Y) / (3.33 - 1.04) * 1024.0
    return @($px, $py)
}

# Panel A: sleek italicized sweeping wave ribbons (matching Y504-side-tsunashima.jpg crisp V-notches,
# swept diagonal flanks, rounded crests over Door 1 & Window 1, yellow lobes beneath Window 1, slender tail to X=3.52).
$clipA = [Drawing.Drawing2D.GraphicsPath]::new()
$wavePtsA = @(
    # Solid cab block top ends at X=8.10, sharp diagonal silver V-notch drops forward to (8.44, 2.26)
    (PtA 8.10 3.35),
    (PtA 8.27 2.80),
    (PtA 8.44 2.24),
    (PtA 8.41 2.24),
    # Upstroke 1 sweeps sleekly across Door 1 front edge (8.075 at Y=2.84) to Crest 1 (7.48..6.80)
    (PtA 8.08 2.84),
    (PtA 7.75 3.18),
    (PtA 7.46 3.34),
    (PtA 6.84 3.34),
    (PtA 6.72 3.22),
    # Crisp V-notch 2 between Door 1 and Window 1
    (PtA 6.82 2.74),
    (PtA 6.96 2.30),
    (PtA 6.92 2.30),
    # Upstroke 2 sweeps diagonally up-and-back across pillar to bold Crest 2 (5.92..5.66) over Window 1 front
    (PtA 6.54 2.74),
    (PtA 6.18 3.16),
    (PtA 5.92 3.33),
    (PtA 5.70 3.32),
    (PtA 5.56 3.16),
    # Drops straight-diagonally into V-notch 3 inside Window 1
    (PtA 5.60 2.74),
    (PtA 5.70 2.34),
    (PtA 5.65 2.34),
    # Upstroke 3 rises to smaller rounded Crest 3 (peaking Y=3.23 below 3.33 so light ice-blue cantrail shows above)
    (PtA 5.26 2.78),
    (PtA 4.96 3.14),
    (PtA 4.76 3.23),
    (PtA 4.56 3.14),
    (PtA 4.46 2.90),
    (PtA 4.62 2.36),
    (PtA 4.56 2.36),
    # Slender diagonal wave tail flick behind Window 1 rear edge (4.035) to rounded fingertip (3.54, 2.86)
    (PtA 4.14 2.58),
    (PtA 3.76 2.78),
    (PtA 3.55 2.87),
    (PtA 3.51 2.78),
    (PtA 3.84 2.36),
    (PtA 4.12 2.04),
    # Lower return beneath Window 1: sleek yellow Lobe 3 (4.86, 1.50) + crisp silver notch (5.20, 1.92) + big yellow Lobe 2 (5.84, 1.34)
    (PtA 4.46 1.88),
    (PtA 4.66 1.58),
    (PtA 4.86 1.50),
    (PtA 5.02 1.60),
    (PtA 5.18 1.90),
    (PtA 5.24 1.92),
    (PtA 5.44 1.64),
    (PtA 5.64 1.38),
    (PtA 5.84 1.34),
    (PtA 6.08 1.48),
    (PtA 6.26 1.82),
    (PtA 6.32 1.82),
    # Sleek lower sweep into Door 1: rear leaf (6.775..7.425) catches rounded yellow trough, front leaf stays silver in middle
    (PtA 6.62 1.44),
    (PtA 6.82 1.24),
    (PtA 7.12 1.18),
    (PtA 7.36 1.28),
    (PtA 7.56 1.10),
    (PtA 7.82 1.14),
    (PtA 8.06 1.22),
    (PtA 8.20 1.02)
)
$pfA = [Drawing.PointF[]]::new($wavePtsA.Count)
for($i=0; $i -lt $wavePtsA.Count; $i++){ $pfA[$i] = [Drawing.PointF]::new([float]$wavePtsA[$i][0], [float]$wavePtsA[$i][1]) }
$clipA.AddLine([Drawing.PointF]::new(0,1020), [Drawing.PointF]::new($pfA[0].X,1020))
$clipA.AddCurve($pfA, 0.22)
$clipA.AddLine($pfA[$pfA.Count-1], [Drawing.PointF]::new(0,2052))
$clipA.CloseFigure()
$g.SetClip($clipA)
Add-WaveGradientRect 0 1024 1024 1024
$g.ResetClip()
# Subtle translucent light-blue wave-crest shimmer inside upper blue band
Add-RippleHighlight $clipA @((PtA 9.48 2.98),(PtA 8.95 3.05),(PtA 8.50 2.92),(PtA 8.18 3.12)) 15 '3aa8c8f6'
Add-RippleHighlight $clipA @((PtA 7.75 3.04),(PtA 7.22 3.16),(PtA 6.80 2.98)) 14 '34a8c8f6'
Add-RippleHighlight $clipA @((PtA 6.40 2.74),(PtA 5.92 3.12),(PtA 5.64 2.92)) 14 '34a8c8f6'
$clipA.Dispose()

# Helper: Panel B_R [1024, 1024, 512, 1024] — Rear gangway end (end=-1): d in [0.00 (end) .. 1.975 m (inboard)]
function PtBR($d,$Y){
    $px = 1536.0 - ($d / 1.975) * 512.0
    $py = 1024.0 + (3.33 - $Y) / (3.33 - 1.04) * 1024.0
    return @($px, $py)
}
$clipBR = [Drawing.Drawing2D.GraphicsPath]::new()
$brLead = @(
    (PtBR 1.50 1.02),
    (PtBR 1.38 1.46),
    (PtBR 1.25 1.93),
    (PtBR 1.13 2.48),
    (PtBR 1.04 2.92),
    (PtBR 0.92 3.35)
)
$pfBR1 = [Drawing.PointF[]]::new($brLead.Count)
for($i=0; $i -lt $brLead.Count; $i++){ $pfBR1[$i] = [Drawing.PointF]::new([float]$brLead[$i][0], [float]$brLead[$i][1]) }
$brNotch = @(
    (PtBR 0.28 3.35),
    (PtBR 0.37 3.06),
    (PtBR 0.48 2.80),
    (PtBR 0.24 2.76),
    (PtBR 0.00 2.94)
)
$pfBR2 = [Drawing.PointF[]]::new($brNotch.Count)
for($i=0; $i -lt $brNotch.Count; $i++){ $pfBR2[$i] = [Drawing.PointF]::new([float]$brNotch[$i][0], [float]$brNotch[$i][1]) }
$clipBR.AddCurve($pfBR1, 0.20)
$clipBR.AddLine($pfBR1[$pfBR1.Count-1], $pfBR2[0])
$clipBR.AddCurve($pfBR2, 0.22)
$clipBR.AddLine($pfBR2[$pfBR2.Count-1], [Drawing.PointF]::new(1540,2052))
$clipBR.AddLine([Drawing.PointF]::new(1540,2052), $pfBR1[0])
$clipBR.CloseFigure()
$g.SetClip($clipBR)
Add-WaveGradientRect 1024 1024 512 1024
$g.ResetClip()
Add-RippleHighlight $clipBR @((PtBR 1.04 2.95),(PtBR 0.65 3.12),(PtBR 0.36 2.98)) 12 '34a8c8f6'
$clipBR.Dispose()

# Helper: Panel B_L [1536, 1024, 512, 1024] — Front gangway end (end=+1): d in [0.00 (end +9.75) .. 1.825 m (inboard Door 1)]
function PtBL($d,$Y){
    $px = 1536.0 + ($d / 1.825) * 512.0
    $py = 1024.0 + (3.33 - $Y) / (3.33 - 1.04) * 1024.0
    return @($px, $py)
}
$clipBL = [Drawing.Drawing2D.GraphicsPath]::new()
$blWave = @(
    (PtBL 0.66 3.35),
    (PtBL 0.56 2.84),
    (PtBL 0.44 2.32),
    (PtBL 0.47 2.32),
    (PtBL 0.76 2.78),
    (PtBL 1.04 3.18),
    (PtBL 1.24 3.34),
    (PtBL 1.46 3.24),
    (PtBL 1.54 2.90),
    (PtBL 1.44 2.34),
    (PtBL 1.34 1.84),
    (PtBL 1.22 1.48),
    (PtBL 1.04 1.40),
    (PtBL 0.86 1.56),
    (PtBL 0.66 1.26),
    (PtBL 0.38 1.18),
    (PtBL 0.00 1.30)
)
$pfBL = [Drawing.PointF[]]::new($blWave.Count)
for($i=0; $i -lt $blWave.Count; $i++){ $pfBL[$i] = [Drawing.PointF]::new([float]$blWave[$i][0], [float]$blWave[$i][1]) }
$clipBL.AddLine([Drawing.PointF]::new(1532,1020), [Drawing.PointF]::new($pfBL[0].X,1020))
$clipBL.AddCurve($pfBL, 0.22)
$clipBL.AddLine($pfBL[$pfBL.Count-1], [Drawing.PointF]::new(1532,1020))
$clipBL.CloseFigure()
$g.SetClip($clipBL)
Add-WaveGradientRect 1536 1024 512 1024
$g.ResetClip()
Add-RippleHighlight $clipBL @((PtBL 0.00 2.95),(PtBL 0.32 3.12),(PtBL 0.56 2.96)) 12 '34a8c8f6'
Add-RippleHighlight $clipBL @((PtBL 0.90 2.90),(PtBL 1.24 3.16),(PtBL 1.44 2.94)) 12 '34a8c8f6'
$clipBL.Dispose()

Save-Art 'decals'
