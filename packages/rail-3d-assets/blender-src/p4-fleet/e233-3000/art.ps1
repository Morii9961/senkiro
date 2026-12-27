# Original printable graphics for E233-3000. No operator or maker logos. Atlas rectangles match spec.json.
# -FrameSheet <file> draws every frame of displays.json on one review sheet and stops.
param([Parameter(Mandatory)][string]$OutputDir,[string]$FrameSheet)
. (Join-Path $PSScriptRoot '../common/artkit.ps1')
Read-Displays (Join-Path $PSScriptRoot 'displays.json')
if($FrameSheet){Save-FrameSheet $FrameSheet; return}
$rng=[Random]::new(2333)
$ink='1a2230'; $paper='ffffff'
$codes='クハE232-3026','モハE232-3426','モハE233-3026','サロE232-3026','サロE233-3026','モハE232-3826','モハE233-3426','モハE232-3026','モハE233-3226','クハE233-3026','クハE232-3526','サハE233-3026','クハE233-3526'
$cars=1,2,3,4,5,6,7,8,9,10,11,14,15

# Four-leaf service mark: four broad leaves parted by diagonal lines on a pale edge, drawn for this model.
function Add-FourLeaf($cx,$cy,$k,$edge,$fill,$line){
    foreach($pass in @(12,$edge),@(0,$fill)){
        $e=$pass[0]; $c=$pass[1]
        foreach($q in @(0,-1),@(1,0),@(0,1),@(-1,0)){
            # Along the leaf (u) and across it (v).
            $at={param($u,$v) ($cx+$k*($q[0]*$u-$q[1]*$v)),($cy+$k*($q[1]*$u+$q[0]*$v))}
            foreach($v in -36,36){$p=& $at 76 $v; Add-Disc $p[0] $p[1] ($k*(64+$e)) $c}
            $p=& $at 86 0; Add-Disc $p[0] $p[1] ($k*(54+$e)) $c
            $w=68+$e/2
            $pts=@(); foreach($z in @(0,0),@(70,$w),@(76,$w),@(108,36),@(110,0),@(108,-36),@(76,(-$w)),@(70,(-$w))){$pts+=& $at $z[0] $z[1]}
            Add-Poly $pts $c
        }
    }
    foreach($q in @(1,1),@(1,-1)){Add-Stroke ($cx-80*$k*$q[0]) ($cy-80*$k*$q[1]) ($cx+80*$k*$q[0]) ($cy+80*$k*$q[1]) (7*$k) $line}
}

# Every screen with text shows its default frame from displays.json. Tail-lamp blocks are geometry.
Save-DefaultFrames

function Add-Arc($x,$y,$r,$from,$sweep,$t,$c){
    $pen=[Drawing.Pen]::new([Drawing.ColorTranslator]::FromHtml("#$c"),[float]$t)
    $g.DrawArc($pen,[float]($x-$r),[float]($y-$r),[float]($r*2),[float]($r*2),[float]$from,[float]$sweep); $pen.Dispose()
}
function Add-Ray($x,$y,$a,$r,$q,$t,$c){
    $a*=[math]::PI/180
    Add-Stroke ($x+[math]::Cos($a)*$r) ($y+[math]::Sin($a)*$r) ($x+[math]::Cos($a)*$q) ($y+[math]::Sin($a)*$q) $t $c
}
# Meter page of the driver's left screen after a photo of a lit E233-3000 cab: a train at rest.
$line='e6e9ef'
New-Canvas 1280 960 '0d1015'
Add-Block 6 6 62 40 '1c2c6c'
# Control voltage and line voltage.
foreach($m in @(186,196,120,'V',.62,@('0','50','100','150')),@(520,196,120,'kV',.80,@('0','.5','1','1.5','2'))){
    $x,$y,$r,$unit,$at,$marks=$m
    Add-Arc $x $y $r 158 204 4 $line
    foreach($i in 0..20){Add-Ray $x $y (158+10.2*$i) ($r-$(if($i%5){10}else{20})) $r 4 $line}
    Add-Ray $x $y (158+204*$at) 0 ($r-4) 12 $paper
    for($i=0;$i -lt $marks.Count;$i++){
        $a=(158+204*$i/($marks.Count-1))*[math]::PI/180
        Write-Centered $marks[$i] ($x+[math]::Cos($a)*($r+34)-40) ($y+[math]::Sin($a)*($r+30)-17) 80 26 $line
    }
    Write-Centered $unit ($x+50) ($y+26) 90 38 $line
}
# Protection lamps, all dark but the parking brake.
Add-Block 690 50 470 112 '18244e'
foreach($i in 0..6){Add-Block (704+58*$i+$(if($i -gt 4){14}else{0})) 56 40 100 '1f2f66'; foreach($j in 0..3){Add-Block (716+58*$i+$(if($i -gt 4){14}else{0})) (64+22*$j) 18 14 '8f9ab8'}}
Add-Block 690 172 380 176 '171a20'
foreach($i in 0..4){Add-Block (760+60*$i) 196 34 116 '23262c'}
Add-Block 1086 180 72 216 $paper; Add-Block 1092 186 60 204 'ec6a5e'
foreach($j in 0..5){Write-Centered "$('駐車ブレーキ'[$j])" 1092 (190+32*$j) 60 25 $ink}
# Brake cylinder and main reservoir bars.
Write-Centered 'BC' 200 336 90 34 $line; Write-Centered 'kPa' 316 342 90 26 $line; Write-Centered 'MR' 408 348 90 34 $line; Write-Centered 'kPa' 486 350 90 26 $line
Add-Block 186 392 100 456 '05070a'; Add-Block 416 392 58 456 '05070a'
Add-Block 190 650 92 198 'c9cddb'; Add-Block 182 640 108 14 $paper
Add-Block 418 584 54 152 'c23a2c'; Add-Block 412 658 66 14 'f0503e'
foreach($i in 0..40){$y=396+452*$i/40; Add-Block $(if($i%10){308}else{270}) ($y-1.5) $(if($i%10){18}else{56}) 3 $line}
foreach($i in 0..4){Write-Label "$(800-200*$i)" 334 (380+113*$i) 24 $line}
foreach($i in 0..30){$y=402+462*$i/30; Add-Block 478 ($y-1.5) $(if($i%10){10}else{26}) 3 $line}
foreach($i in 0..3){Write-Label "$(1000-100*$i)" 506 (386+154*$i) 24 $line}
foreach($i in 0..7){Add-Block 86 (340+48*$i) 54 26 $(if($i%2){'20242c'}else{'2a1c1e'})}
# Speed, 0 to 160 km/h.
Add-Disc 860 690 404 '090b0f'
foreach($i in 0..80){Add-Ray 860 690 (153+3*$i) $(if($i%10 -eq 0){172}else{182}) 200 $(if($i%10 -eq 0){6}else{3}) $line}
foreach($i in 0..8){$a=(153+30*$i)*[math]::PI/180; Write-Centered "$(20*$i)" (860+[math]::Cos($a)*244-60) (690+[math]::Sin($a)*236-24) 120 36 $line}
foreach($i in 1..7){Add-Ray 860 690 (153+30*$i) 96 168 2 '4a515c'}
Add-Arc 860 690 96 153 240 2 '4a515c'
$a=153*[math]::PI/180; $u=[math]::Cos($a); $v=[math]::Sin($a)
Add-Poly @((860-$v*16-$u*26),(690+$u*16-$v*26),(860+$v*16-$u*26),(690-$u*16-$v*26),(860+$v*12+$u*150),(690-$u*12+$v*150),(860+$u*190),(690+$v*190),(860-$v*12+$u*150),(690+$u*12+$v*150)) $paper
Write-Ink '0' 'en' @(888,808,58,84) $paper; Write-Ink 'km/h' 'en' @(956,866,72,30) $line
Add-Block 1078 896 44 36 '2348a0'
Save-Art 'speed'

foreach($k in 1..7){
    # Original travel sheets in four palettes.
    $p=@(@('0f5f78','f2c14e','f8f3e6'),@('b5452c','f4e3c1','2b2b33'),@('355e3b','e9d8a6','ffffff'),@('283a6b','f08a5d','fdf6ec'),@('f3e9d2','d8572a','31424f'),@('2f6f9f','f6d365','ffffff'),@('e8efe4','3c8d5a','24523a'),@('d98a93','fbe7c6','ffffff'))[$k]
    $w=if($k -eq 7){840}else{1280}; $h=if($k -eq 4){480}elseif($k -gt 4){640}else{900}
    New-Canvas $w $h $p[0]
    Add-Disc ($w*.74) ($h*.36) ($h*.42) $p[1]
    foreach($i in 0..5){
        $pen=[Drawing.Pen]::new([Drawing.ColorTranslator]::FromHtml("#$($p[2])"),(20-2*$i))
        $g.DrawBezier($pen,0,($h*.6+$h*.07*$i),($w*.3+40*$k),($h*.42+$h*.06*$i),($w*.55-50*$k),($h*.85+$h*.04*$i),$w,($h*.56+$h*.07*$i))
        $pen.Dispose()
    }
    Write-Label @('','海まで一本。','田園の駅','川をこえて','朝の湘南','週末は北へ','並木のある街','春の汽車旅')[$k] 46 34 ($h*.15) $p[2]
    Write-Label @('','ONE TRAIN TO THE SEA','STATIONS IN THE FIELDS','ACROSS THE RIVER','MORNING TRAIN','NORTH FOR THE WEEKEND','TREES ALONG THE STREET','SPRING BY TRAIN')[$k] 52 ($h*.26) ($h*.06) $p[2]
    Save-Art "ad$k"
}

# Fabrics. Tiles repeat every 8 to 16 cells.
# Seat back: royal blue with a soft darker cloud.
New-Canvas 1024 1024 '2338b4'
foreach($i in 0..260){
    $x=$rng.Next(0,1024); $y=$rng.Next(0,1024); $w=$rng.Next(60,220); $h=$rng.Next(90,260); $c=@('2a42c4','1d2f9e','2f49cc','1f34aa')[$i%4]
    foreach($dx in -1024,0,1024){foreach($dy in -1024,0,1024){$b=[Drawing.SolidBrush]::new([Drawing.Color]::FromArgb(38,[Drawing.ColorTranslator]::FromHtml("#$c"))); $g.FillEllipse($b,[float]($x+$dx),[float]($y+$dy),[float]$w,[float]$h); $b.Dispose()}}
}
foreach($i in 0..255){Add-Block 0 ($i*4) 1024 1 '2033a4'}
Save-Art 'moquette'
# Priority back: wine red with slanted dark lines.
New-Canvas 1024 1024 'b0203c'
foreach($i in -5..8){
    $x=128*$i
    Add-Poly @($x,0,($x+44),0,($x+44+512),1024,($x+512),1024) '6b1428'
}
Save-Art 'moquette_priority'
# Navy cushion with a fine zigzag weave; dark slate head part of the four-seat bays; grey priority cushion.
New-Canvas 512 512 '27336a'
foreach($j in 0..63){foreach($i in 0..31){$x=16*$i; $y=8*$j; $c=@('323f7c','1f2a5a','2c3972')[($i*7+$j*3)%3]; Add-Poly @($x,($y+4),($x+8),$y,($x+16),($y+4),($x+16),($y+7),($x+8),($y+3),$x,($y+7)) $c}}
Save-Art 'pad'
foreach($v in @('seat_top','303d5c','37456a','2a3652'),@('pad_dark','45474a','505255','3b3d40'),@('cab_fabric','2a4f8c','335c9e','22437a')){
    New-Canvas 512 512 $v[1]
    foreach($i in 0..9000){Add-Block $rng.Next(0,512) $rng.Next(0,512) 3 2 $v[2+$i%2]}
    Save-Art $v[0]
}
# Floor sheet, tactile tiles, striped priority zone.
New-Canvas 512 512 'c0988a'
foreach($i in 0..5200){Add-Block $rng.Next(0,512) $rng.Next(0,512) 2 2 @('c69f91','b98f81','caa497','b58b7d')[$i%4]}
Save-Art 'floor'
New-Canvas 512 512 'eebb0e'
foreach($i in 0..7){foreach($j in 0..15){
    $x=64*$i+$(if($j%2){32}else{0}); $y=32*$j
    foreach($dx in 0,-512){Add-Round ($x+$dx+5) ($y+5) 54 22 6 'c99a05'; Add-Round ($x+$dx+7) ($y+6) 50 18 5 'f6c71c'}
}}
Save-Art 'door_yellow'
New-Canvas 512 512 'c27a80'
foreach($i in 0..3){Add-Block (128*$i) 0 64 512 'a83a50'}
foreach($i in 0..4000){Add-Block $rng.Next(0,512) $rng.Next(0,512) 2 2 @('b96f76','9d3349')[$i%2]}
Save-Art 'floor_red'

# Green cars: plum cloth with small red and violet leaves for the lower deck and the ends, blue cloth with violet and green flecks upstairs.
foreach($v in @('green_fabric','69123f',@('7c164c','55103a','8c1f45','5e154e','78195c','982a48'),1),@('blue_fabric','171c56',@('262e90','10133c','3a40a8','2a2470','4a44a6','1d3f50'),0)){
    New-Canvas 1024 1024 $v[1]
    foreach($i in 0..5200){
        $x=$rng.Next(0,1024); $y=$rng.Next(0,1024); $r=$rng.Next(8,24); $a=$rng.Next(0,360); $w=$rng.Next(40,100)
        $b=Get-Paint $v[2][$i%6]
        foreach($dx in 0,-1024,1024){foreach($dy in 0,-1024,1024){
            if($x+$dx -lt -30 -or $x+$dx -gt 1054 -or $y+$dy -lt -30 -or $y+$dy -gt 1054){continue}
            if($v[3]){$g.FillPie($b,[float]($x+$dx-$r),[float]($y+$dy-$r),[float](2*$r),[float](2*$r),[float]$a,[float]$w)}
            else{$h=[float]($r*.42); $k=[float]($r*.75); $g.FillPolygon($b,[Drawing.PointF[]]@([Drawing.PointF]::new($x+$dx-$k,$y+$dy),[Drawing.PointF]::new($x+$dx,$y+$dy-$h),[Drawing.PointF]::new($x+$dx+$k,$y+$dy),[Drawing.PointF]::new($x+$dx,$y+$dy+$h)))}
        }}
        $b.Dispose()
    }
    Save-Art $v[0]
}
foreach($v in @('carpet','2f4f77','355884','2a476c','3a5d88','26405f'),@('cork','8a6a4c','947355','7f6044','8f6e50','77593e'),@('stair_floor','54585c','5e6266','4a4e52','66696d','44484b')){
    New-Canvas 512 512 $v[1]
    foreach($i in 0..9000){Add-Block $rng.Next(0,512) $rng.Next(0,512) 3 2 $v[2+$i%4]}
    Save-Art $v[0]
}
# Pale grey wood with fine upright grain.
New-Canvas 1024 1024 'b0a797'
foreach($i in 0..2600){$x=$rng.Next(0,1024); Add-Block $x $rng.Next(-300,1024) $rng.Next(1,4) $rng.Next(120,600) @('b8b0a1','a79e8e','bdb5a6','a1988a')[$i%4]}
Save-Art 'wood'
# Opaque labels.
New-Canvas 2048 2048 'f1f3f4'
Add-Block 0 0 1024 256 '1f8a4c'
Write-Centered '優先席' 0 10 700 150 $paper; Write-Centered 'Priority Seat' 0 180 700 54 $paper
foreach($i in 0..2){Add-Round (712+100*$i) 50 88 150 12 $paper; Add-Disc (756+100*$i) 84 34 '2457a8'; Add-Stroke (756+100*$i) 114 (756+100*$i) 160 34 '2457a8'}
Add-Block 0 256 1024 256 'ffc814'
Write-Centered 'ドアにご注意' 240 266 760 110 $ink; Write-Centered 'Keep hands clear of the door' 240 420 760 48 $ink
Add-Disc 126 384 190 'd03421'; Add-Disc 126 384 156 $paper; Add-Stroke 100 420 150 340 26 $ink; Add-Stroke 66 324 186 444 18 'd03421'
Add-Block 0 512 1024 512 '2a3442'
Add-Round 40 552 432 432 30 $paper
Add-Wheelchair 60 560 400 '2a3442' $paper
Write-Label 'お手洗' 520 560 120 $paper; Write-Label 'Toilet' 526 730 80 $paper; Write-Label '開 ボタンで開きます' 526 860 46 $paper
Add-Block 0 1024 1024 256 $paper
Add-Block 330 1024 400 256 'd8322a'
Write-Centered 'SOS' 330 1034 400 120 $paper; Write-Centered '非常通報器' 330 1180 400 62 $paper
foreach($i in 0,1){$x=170+$i*730; Add-Stroke $x 1070 $x 1200 26 $ink; Add-Poly @(($x-60),1180,($x+60),1180,$x,1250) $ink}
foreach($i in 0..12){
    # Grey end-wall plate: car number, no-smoking sign, car code.
    $x=1024+512*($i%2); $y=96*[math]::Floor($i/2)
    Add-Block $x $y 512 96 '62686e'
    Write-Centered "$($cars[$i])" ($x+6) ($y+4) 104 59 $paper
    Add-Disc ($x+156) ($y+29) 42 'd8322a'; Add-Disc ($x+156) ($y+29) 32 $paper; Add-Stroke ($x+145) ($y+29) ($x+167) ($y+29) 6 $ink; Add-Stroke ($x+143) ($y+16) ($x+169) ($y+42) 5 'd8322a'
    Write-Label $codes[$i] ($x+122) ($y+50) 33 $paper
}
# Sticker beside the door display.
Add-Round 1024 690 320 80 6 '4c5258'
Add-Round 1044 708 40 22 5 $paper; Add-Stroke 1062 728 1054 746 6 $paper; Add-Stroke 1040 748 1068 748 6 $paper; Add-Poly @(1084,712,1096,706,1096,732,1084,726) $paper
Write-Label '防犯カメラ作動中' 1100 696 26 $paper; Write-Label 'Security camera in operation.' 1102 736 15 $paper
# Tall yellow strip on the door leaves: 50 mm by 1.4 m.
Add-Block 1024 1152 32 896 'ffd21e'
foreach($y in 1160,1560){Add-Block 1024 $y 32 12 'd8322a'; Add-Round 1030 ($y+18) 20 26 5 $ink}
$chars='ドアに引き込まれないようご注意ください'.ToCharArray()
foreach($i in 0..($chars.Count-1)){Write-Centered "$($chars[$i])" 1014 (1216+$i*17.5) 52 16 $ink}
Add-Round 1026 1640 28 300 5 $paper; Add-Stroke 1032 1650 1048 1670 4 'd8322a'; Add-Stroke 1048 1650 1032 1670 4 'd8322a'
$chars='ドアにてをつかないでね！'.ToCharArray()
foreach($i in 0..($chars.Count-1)){Write-Centered "$($chars[$i])" 1014 (1684+$i*20) 52 18 $ink}
Add-Disc 1040 1970 24 'd8322a'
# Small notices: sudden braking, emergency cock, washroom, extinguisher, door open/close.
Add-Block 160 1280 384 256 $paper
Add-Poly @(210,1370,250,1300,290,1370) 'ffc814'; Write-Centered '!' 210 1306 80 56 $ink
Write-Label '急停車に注意' 300 1310 34 $ink
Add-Block 176 1390 352 130 '3a4046'
foreach($i in 0..3){Add-Block 196 (1410+26*$i) (300-50*($i%3)) 9 'dfe3e6'}
Add-Block 160 1536 384 256 'f3f1ea'
Write-Label '非常用ドアコック' 190 1556 38 'c23a2a'
foreach($i in 0..4){Add-Block 190 (1620+22*$i) (320-60*($i%3)) 7 'c98a80'}
Add-Poly @(330,1742,370,1742,350,1776) 'c23a2a'
Add-Round 160 1792 256 256 20 'f3efdf'
foreach($q in @(232,'d8322a'),@(344,'2457a8')){Add-Disc $q[0] 1846 40 $ink; Add-Stroke $q[0] 1884 $q[0] 1950 44 $ink; Add-Stroke ($q[0]-10) 1950 ($q[0]-10) 2010 18 $ink; Add-Stroke ($q[0]+10) 1950 ($q[0]+10) 2010 18 $ink}
Add-Block 416 1792 128 256 'd8322a'
Add-Round 452 1850 56 160 20 $paper; Add-Stroke 480 1846 480 1820 12 $paper; Add-Stroke 480 1826 516 1850 9 $paper
# Green cars: marks beside the screens, seat-back and wall notices, washroom sign.
foreach($i in 0,1){
    $y=1152+192*$i
    Add-Block 1088 $y 512 128 '1f2125'
    Write-Centered @('4','5')[$i] 1096 ($y-10) 140 112 '3f6fe0'
    Add-Round 1284 ($y+8) 112 112 8 '8f9598'
    Add-FourLeaf 1340 ($y+57) .43 'f4f7f4' '2fa043' 'f4f7f4'
    Write-Centered 'GREEN CAR' 1276 ($y+104) 128 15 '2fa043'
    Add-Disc 1510 ($y+64) 112 'd8322a'; Add-Disc 1510 ($y+64) 88 'f4f4f2'; Add-Stroke 1482 ($y+70) 1538 ($y+70) 12 $ink; Add-Stroke 1482 ($y+36) 1538 ($y+92) 10 'd8322a'
}
Add-Block 1088 1536 512 256 '3f454c'
Write-Label 'コンセント AC100V 2A' 1106 1548 36 $paper
foreach($i in 0..4){Add-Block 1110 (1612+32*$i) (460-37*(($i*3)%4)) 10 'c4c9ce'}
Add-Block 1616 1536 128 320 $paper; Add-Block 1616 1536 128 54 '2a8a4a'
foreach($i in 0..6){Add-Block 1628 (1610+32*$i) (104-20*($i%3)) 9 '8a94a4'}
Add-Block 1760 1536 256 192 '3a4046'
Write-Label '2階席' 1772 1548 44 $paper; Write-Label '1階席' 1772 1640 44 $paper
Add-Poly @(1940,1602,2000,1602,1970,1558) $paper; Add-Poly @(1940,1650,2000,1650,1970,1694) $paper
Add-Block 1616 1344 416 176 $paper; Add-Block 1616 1344 416 40 '2a8a4a'
Write-Label 'グリーン車のご案内' 1628 1344 30 $paper
foreach($i in 0..4){Add-Block 1632 (1400+22*$i) (370-60*($i%3)) 8 '8a94a4'}
Add-Block 1872 1152 176 176 'f3f1ea'
Add-Poly @(1900,1230,1960,1168,2020,1230) 'ffc814'; Write-Centered '!' 1920 1172 80 52 $ink
foreach($i in 0..2){Add-Block 1892 (1250+22*$i) (136-30*$i) 8 '6d747b'}
Add-Block 1088 1952 768 96 '33363a'
# Notice on the deck door and the white slip on its outside.
Add-Block 1088 1840 384 104 'f7f8f5'
Add-FourLeaf 1125 1870 .22 'e4f2e4' '2fa043' 'f7f8f5'
Write-Label 'ここはグリーン車のデッキです' 1158 1856 20 $ink
Write-Label 'デッキに立つ場合もグリーン券が必要です' 1100 1908 17 $ink
Add-Block 1488 1840 120 104 'f7f8f5'
foreach($i in 0..3){Add-Block 1500 (1856+20*$i) (90-22*($i%3)) 7 '8a94a4'}
Write-Label 'お手洗・洗面所' 1106 1956 52 $paper; Write-Label 'Toilet' 1560 1966 40 $paper
Save-Art 'labels'

# Line plan above the doors. Stations, lines and colours follow the panel photographed on 2022-03-12; positions are its pixels.
# The small print under the stations (transfers) is drawn as bars.
New-Canvas 2560 336 'fbfcfd'
function Get-RouteX($x){[float](($x-75)*1.4)}
function Get-RouteY($y){[float](($y-22)*1.4)}
function Add-Route($c,$points){
    $pen=[Drawing.Pen]::new([Drawing.ColorTranslator]::FromHtml("#$c"),8.4); $pen.LineJoin='Round'
    $list=[Drawing.PointF[]]@(for($i=0;$i -lt $points.Count;$i+=2){[Drawing.PointF]::new((Get-RouteX $points[$i]),(Get-RouteY $points[$i+1]))})
    $g.DrawLines($pen,$list); $pen.Dispose()
}
function Add-Stops($names,$xs,$top,$bottom){
    foreach($i in 0..($names.Count-1)){
        $n=$names[$i]; $x=Get-RouteX $xs[$i]; $y=Get-RouteY $top; $h=1.4*($bottom-$top)
        Add-Round ($x-9.5) $y 19 $h 9 '5a6068'; Add-Round ($x-8) ($y+1.5) 16 ($h-3) 7.5 'ffffff'
        $k=[math]::Min(16,($h-8)/$n.Length); $size=[math]::Min(13,$k*.95)
        foreach($q in 0..($n.Length-1)){Write-Centered "$($n[$q])" ($x-15) ($y+$h/2+$k*($q-$n.Length/2)-$size*.2) 30 $size '1c222b'}
        foreach($q in 0..2){if(($i*5+$q*3)%4){Add-Block ($x-12) ($y+$h+5+6*$q) (16+($i*7+$q*5)%14) 2.5 '8b929b'}}
    }
}
$orange,$red,$dark,$gold,$maroon,$blue,$leaf='f09a4a','d9304f','2d5a4c','cfc944','7a2a5c','7db4e6','7cc466'
# Lines from the west: Tokaido trunk, then the Yokosuka branch that joins at Ofuna.
Add-Route $maroon @(316,77,640,77,668,90,1070,90,1106,90,1130,90,1161,101,1880,101)
Add-Route $dark @(316,84,640,84,692,202,872,202)
Add-Route $gold @(316,91,640,91,668,98,1106,98,1135,98,1161,111,1880,111)
Add-Route $red @(316,98,640,98,692,211,900,211,916,197,1030,197,1074,170,1138,92,1880,92)
Add-Route $orange @(100,104,640,104,692,220,900,220,916,229,1030,229,1078,196,1140,121,1880,121)
Add-Route $orange @(1078,202,1132,150,1161,182,1880,182)
Add-Route $red @(900,211,916,205,1030,205,1078,180,1128,140,1161,212,1880,212)
Add-Route $blue @(330,163,500,163,522,111,640,111,668,106,1106,106,1161,192,1880,192)
Add-Route $leaf @(330,171,506,171,530,119,640,119,668,114,1106,114,1161,202,1880,202)
Add-Route $orange @(100,207,580,207)
Add-Stops @('伊東','宇佐美','網代','伊豆多賀','来宮','熱海','湯河原','真鶴','根府川','早川') @(100,121,142,163,184,207,228,250,271,293) 80 126
Add-Stops @('小田原','鴨宮','国府津','二宮','大磯','平塚','茅ケ崎','辻堂','藤沢') @(316,337,360,381,403,427,449,471,493) 70 110
Add-Stops @('大船','戸塚','東戸塚','保土ケ谷','横浜') @(531,557,581,605,637) 70 126
Add-Stops @('逗子','鎌倉','北鎌倉') @(339,404,470) 146 188
Add-Stops @('新川崎','武蔵小杉','西大井','大崎','恵比寿','渋谷','新宿','池袋') @(697,729,762,795,831,879,941,1003) 82 124
Add-Stops @('川崎','品川','新橋','東京','上野','尾久') @(727,774,822,869,959,1023) 188 238
Add-Stops @('赤羽','浦和','大宮') @(1070,1106,1161) 82 226
Add-Stops @(,'さいたま新都心') @(,1131) 132 210
Add-Stops @('宮原','上尾','北上尾','桶川','北本','鴻巣','北鴻巣','吹上','行田','熊谷','籠原','深谷','岡部','本庄','神保原','新町','倉賀野','高崎','高崎問屋町','井野','新前橋','前橋') @(1189,1219,1249,1278,1308,1337,1367,1396,1425,1454,1483,1513,1542,1570,1600,1630,1658,1688,1760,1790,1818,1845) 84 128
Add-Stops @('土呂','東大宮','蓮田','白岡','新白岡','久喜','東鷲宮','栗橋','古河','野木','間々田','小山','小金井','自治医大','石橋','雀宮','宇都宮') @(1189,1231,1273,1314,1356,1399,1440,1482,1524,1565,1606,1648,1690,1731,1772,1814,1856) 174 220
Add-Stops @('品川','新橋','東京','上野') @(103,200,295,437) 192 226
Write-Label '東海道線・伊東線・上野東京ライン・湘南新宿ライン・宇都宮(東北)線・高崎線 停車駅のご案内' 32 16 27 '1c222b'
$x=1390
foreach($v in @($orange,'普通'),@($red,'快速アーバン・快速ラビット'),@($dark,'快速アクティー'),@($maroon,'特別快速'),@($gold,'快速（高崎線）'),@($blue,'普通（湘南新宿）'),@($leaf,'快速（湘南新宿）')){
    Add-Block $x 28 12 12 $v[0]; Write-Label $v[1] ($x+13) 24 14 '1c222b'; $x+=30+15*$v[1].Length
}
Write-Label '上野東京ライン' 1110 212 14 '1c222b'
$o=[char]0x14D; $dot=[char]0xB7
Write-Label "T${o}kaid${o} Line${dot}It${o} Line${dot}Ueno-T${o}ky${o} Line${dot}Sh${o}nan-Shinjuku Line${dot}Utsunomiya (T${o}hoku) Line${dot}Takasaki Line" 1650 306 16 '1c222b'
Save-Art 'route_map'

# Clipped decals: lettering directly on steel, paint, glass and floor.
New-ClearCanvas 2048 2048
$capacity=126,149,158,90,90,158,160,160,149,126,131,149,137
foreach($i in 0..12){
    $x=512*($i%2); $y=64*[math]::Floor($i/2)
    Write-Label $codes[$i].Substring(0,2) ($x+6) ($y+17) 34 '33373b'
    Write-Label $codes[$i].Substring(2) ($x+76) ($y-1) 53 '33373b'
    # Car number tile beside the door.
    $x=1024+128*($i%8); $y=128*[math]::Floor($i/8)
    Add-Round $x $y 120 120 12 '7d848a'; Write-Centered "$($cars[$i])" $x ($y+$(if($cars[$i] -gt 9){20}else{8})) 120 $(if($cars[$i] -gt 9){74}else{92}) $paper
    # Depot plate with the capacity below.
    $x=240*($i%4); $y=460+170*[math]::Floor($i/4)
    Add-Block ($x+2) ($y+2) 226 98 'eef1f2'; Write-Label '宮' ($x+8) ($y-3) 84 '24282c'; Write-Label 'ヤマ' ($x+118) ($y+30) 48 '24282c'
    Write-Label "定員 $($capacity[$i])" ($x+18) ($y+108) 40 '3f6fae'
}
Add-Round 1024 272 152 152 8 '1f63c0'; Add-Pram 1024 272 152 $paper '1f63c0'
Add-Round 1184 272 152 152 8 '1f63c0'; Add-Wheelchair 1184 272 152 $paper '1f63c0'
Add-FourLeaf 1688 568 1 'dff3df' '3fa63c' 'e8f7e8'
# Green window sticker for the priority seats.
Add-Round 1360 272 456 152 10 '2c8a3c'; Write-Centered '優先席' 1360 270 456 62 $paper
Add-Block 1360 352 456 58 'f2f6f1'
foreach($i in 0..5){Add-Disc (1412+70*$i) 364 16 '2c8a3c'; Add-Stroke (1412+70*$i) 382 (1412+70*$i) 396 16 '2c8a3c'}
Add-Round 1024 440 512 96 10 '7fc4e8'; Write-Centered '弱冷房車' 1024 446 512 66 $paper
Write-Centered 'U626' 1024 560 512 128 'cfe8dc'
Add-Wheelchair 1024 760 512 'ffffff' 'clear'
$g.TranslateTransform(3584,0); $g.ScaleTransform(-1,1); Add-Pram 1536 760 512 'ffffff' 'clear'; $g.ResetTransform()  # pushed to the left, as on the floor of the car
Write-Centered 'GREEN CAR' 0 1300 512 66 '2f9e44'
# Row numbers above the Green seats: one tile per seat pair, 1AB, 1CD, 2AB ...
foreach($i in 0..47){
    $x=256*($i%8); $y=1536+85*[math]::Floor($i/8); $n=[math]::Floor($i/2)+1
    $t=if($i%2){"${n}C  ${n}D"}else{"${n}A  ${n}B"}
    Write-Centered $t $x ($y+8) 256 50 '3a4148'
}
# The same numbers in white for the red racks: rows 1 to 3 and 21 to 23.
$rows=1,2,3,21,22,23
foreach($i in 0..11){
    $x=256*($i%8); $y=1376+80*[math]::Floor($i/8); $n=$rows[[math]::Floor($i/2)]
    $t=if($i%2){"${n}C  ${n}D"}else{"${n}A  ${n}B"}
    Write-Centered $t $x ($y+18) 256 42 $paper
}
# Row of ten sailing boats on the hem of the head cloth.
foreach($i in 0..9){
    $x=680+51.2*$i+25; $y=1312
    Add-Poly @(($x+2),($y+2),($x+2),($y+28),($x+19),($y+28)) '5f8fd0'
    Add-Poly @(($x-2),($y+8),($x-2),($y+28),($x-14),($y+28)) 'd98a90'
    Add-Poly @(($x-16),($y+31),($x+20),($y+31),($x+13),($y+38),($x-10),($y+38)) '5f8fd0'
}
# Plate above the door button of the Green cars.
Add-Round 300 1150 90 128 8 '2b2f33'; Add-Poly @(345,1162,380,1198,310,1198) 'f0c81e'; Add-Block 334 1198 22 26 'f0c81e'; Write-Centered 'ドア' 300 1230 90 32 $paper
# Priority seat notice on the end windows: name above, four pictograms below.
Add-Round 16 1142 208 156 6 'f4f7f3'; Add-Block 16 1142 208 58 '2c8a3c'; Write-Centered '優先席' 16 1144 208 46 $paper
foreach($i in 0..3){$x=46+49*$i; Add-Round ($x-21) 1210 42 80 5 '2f86b8'; Add-Disc $x 1224 15 $paper; Add-Stroke $x 1240 ($x+4) 1258 15 $paper; Add-Stroke ($x+4) 1260 ($x+12) 1278 9 $paper}
# Speaker holes beside the door display; ringed door numbers for the inside of the leaves.
foreach($i in 0..4){foreach($j in 0..4){Add-Disc (526+13*$i) (1166+13*$j) 7 '2b2f35'}}
foreach($i in 0..7){
    $x=600+72*($i%4); $y=1148+72*[math]::Floor($i/4)
    Add-Disc ($x+32) ($y+32) 62 '2b3f78'; Add-Disc ($x+32) ($y+32) 52 'f8f8f6'; Write-Centered "$(1+[math]::Floor($i/2))$('AB'[$i%2])" ($x-4) ($y+13) 72 28 '2b3f78'
}
Save-Art 'decals'
