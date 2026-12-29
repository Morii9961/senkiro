# Original printable graphics for E233-0. No operator or maker logos. Atlas rectangles match spec.json.
# -FrameSheet <file> draws every frame of displays.json on one review sheet and stops.
param([Parameter(Mandatory)][string]$OutputDir,[string]$FrameSheet)
. (Join-Path $PSScriptRoot '../common/artkit.ps1')
Read-Displays (Join-Path $PSScriptRoot 'displays.json')
if($FrameSheet){Save-FrameSheet $FrameSheet; return}
$rng=[Random]::new(233)
$ink='1a2230'; $paper='ffffff'; $orange='f0661e'

# Every screen with text shows its default frame from displays.json. Tail-lamp blocks are geometry.
Save-DefaultFrames

# Meter page of the driver's left screen, drawn after the E233-2000 photo: a train at rest.
function Add-Arc($x,$y,$r,$from,$sweep,$t,$c){
    $pen=[Drawing.Pen]::new([Drawing.ColorTranslator]::FromHtml("#$c"),[float]$t)
    $g.DrawArc($pen,[float]($x-$r),[float]($y-$r),[float]($r*2),[float]($r*2),[float]$from,[float]$sweep); $pen.Dispose()
}
function Add-Ray($x,$y,$a,$r,$q,$t,$c){
    $a*=[math]::PI/180
    Add-Stroke ($x+[math]::Cos($a)*$r) ($y+[math]::Sin($a)*$r) ($x+[math]::Cos($a)*$q) ($y+[math]::Sin($a)*$q) $t $c
}
$line='eef2fb'
New-Canvas 1280 960 '3c4c86'
Add-Block 0 0 1280 960 '3a4a84'
Add-Block 632 24 640 316 '5570ae'
Add-Block 6 6 62 50 '2348a0'; Write-Ink 'Q:' 'enm' @(18,14,38,32) $paper
# Control voltage, current, line voltage.
foreach($m in @(150,250,84,'V',.45,@('0','50','100','150')),@(342,162,92,'kA',.5,@('','1','0','1','')),@(520,268,84,'kV',.72,@('0','1','2'))){
    $x,$y,$r,$unit,$at,$marks=$m
    Add-Arc $x $y $r 170 200 5 $line
    foreach($i in 0..20){Add-Ray $x $y (170+10*$i) ($r-$(if($i%5){10}else{18})) $r 3 $line}
    Add-Ray $x $y (170+200*$at) 0 ($r-8) 7 $line
    for($i=0;$i -lt $marks.Count;$i++){
        $a=(170+200*$i/($marks.Count-1))*[math]::PI/180
        if($marks[$i]){Write-Centered $marks[$i] ($x+[math]::Cos($a)*($r+24)-30) ($y+[math]::Sin($a)*($r+24)-15) 60 22 $line}
    }
    Write-Centered $unit ($x-40) ($y+22) 80 30 $line
}
# Protection lamps, all dark but the parking brake.
foreach($i in 0..7){
    Add-Block (654+38*$i) 60 30 172 '26346a'
    foreach($j in 0..3){Write-Centered "$(@('P電源入','ATSP','ブレーキ','パターン','保安通信','定速運転','回生開放','故　障')[$i][$j])" (654+38*$i) (72+38*$j) 30 23 $line}
}
Add-Block 962 40 74 224 $paper; Add-Block 969 47 60 210 'e8413c'
foreach($j in 0..5){Write-Centered "$('駐車ブレーキ'[$j])" 969 (54+33*$j) 60 27 $paper}
# Brake cylinder and main reservoir bars.
Write-Centered 'BC' 170 392 110 42 $line; Write-Centered 'kPa' 300 396 90 34 $line; Write-Centered 'MR' 400 392 100 42 $line; Write-Centered 'kPa' 500 396 90 34 $line
Add-Block 158 446 134 468 '2a3164'; Add-Block 420 446 60 468 '2a3164'
Add-Block 164 696 122 218 'd9e6e8'; Add-Block 158 686 134 14 $paper
Add-Block 422 636 56 150 'f0463e'; Add-Block 412 740 76 20 'f0463e'
foreach($i in 0..40){$y=446+468*$i/40; Add-Block 300 ($y-1.5) $(if($i%10){16}else{54}) 3 $line}
foreach($i in 0..4){Write-Label "$(800-200*$i)" 356 (430+117*$i) 27 $line}
foreach($i in 0..30){$y=446+468*$i/30; Add-Block 488 ($y-1.5) $(if($i%10){14}else{44}) 3 $line}
foreach($i in 0..3){Write-Label "$(1000-100*$i)" 534 (430+156*$i) 27 $line}
Add-Round 24 446 118 44 6 'e8413c'; Add-Round 28 450 110 36 5 '3a3f78'; Write-Centered '非常' 28 452 110 26 $paper
foreach($i in 0..7){Add-Block 34 (520+50*$i) 98 28 '2a3568'}
# Speed, 0 to 120 km/h.
Add-Disc 936 692 424 '2b3264'
Add-Arc 936 692 212 157 246 9 $line; Add-Arc 936 692 98 157 246 4 'aab6d8'
foreach($i in 0..60){Add-Ray 936 692 (157+4.1*$i) $(if($i%10 -eq 0){178}elseif($i%5 -eq 0){186}else{194}) 210 $(if($i%10 -eq 0){6}else{3}) $line}
foreach($i in 1..6){$a=(157+41*$i)*[math]::PI/180; Write-Centered "$(20*$i)" (936+[math]::Cos($a)*150-50) (692+[math]::Sin($a)*150-24) 100 36 $line; Add-Ray 936 692 (157+41*$i) 98 126 4 'aab6d8'}
foreach($i in 0..12){Add-Ray 936 692 (157+20.5*$i) 236 250 5 '27336c'}
$a=157*[math]::PI/180; $u=[math]::Cos($a); $v=[math]::Sin($a)
Add-Poly @((936-$v*13-$u*24),(692+$u*13-$v*24),(936+$v*13-$u*24),(692-$u*13-$v*24),(936+$v*13+$u*120),(692-$u*13+$v*120),(936+$u*204),(692+$v*204),(936-$v*13+$u*120),(692+$u*13+$v*120)) $paper
Write-Ink '0' 'en' @(962,830,54,78) $paper; Write-Ink 'km/h' 'en' @(1030,874,86,34) $line
Add-Block 1204 896 60 52 '2348a0'; Write-Label '画面切替' 1070 910 28 $line
Save-Art 'speed'

foreach($k in 0..4){
    # Original travel sheets in five palettes.
    $p=@(@('0f5f78','f2c14e','f8f3e6'),@('b5452c','f4e3c1','2b2b33'),@('355e3b','e9d8a6','ffffff'),@('283a6b','f08a5d','fdf6ec'),@('f3e9d2','d8572a','31424f'))[$k]
    $w=1280; $h=if($k -eq 0){960}elseif($k -eq 4){480}else{900}
    New-Canvas $w $h $p[0]
    Add-Disc ($w*.74) ($h*.36) ($h*.42) $p[1]
    foreach($i in 0..5){
        $pen=[Drawing.Pen]::new([Drawing.ColorTranslator]::FromHtml("#$($p[2])"),(20-2*$i))
        $g.DrawBezier($pen,0,($h*.6+$h*.07*$i),($w*.3+40*$k),($h*.42+$h*.06*$i),($w*.55-50*$k),($h*.85+$h*.04*$i),$w,($h*.56+$h*.07*$i))
        $pen.Dispose()
    }
    Write-Label @('山へ、ひと駅。','秋、奥多摩。','緑の沿線','川のあかり','朝の中央線')[$k] 46 34 ($h*.15) $p[2]
    Write-Label @('ONE STOP TO THE HILLS','AUTUMN WALKS','ALONG THE GREEN LINE','RIVER LIGHTS','MORNING TRAIN')[$k] 52 ($h*.26) ($h*.06) $p[2]
    Save-Art @('lcd_ad','ad1','ad2','ad3','ad4')[$k]
}

# Fabrics. Tiles repeat every 8 to 16 cells.
# Seat back: small woven rectangles in orange, salmon, brick and dusty violet.
New-Canvas 1024 1024 'e3a27f'
$tones='eba77f','d98a68','f1bd9c','cc7f68','dd957a','bd8389','eeb189','d6a19c','e79d74','cc967e'
foreach($r in 0..31){
    $x=0
    while($x -lt 1024){
        $w=32*$rng.Next(1,4)
        if($x+$w -gt 1024){$w=1024-$x}
        Add-Block $x ($r*32) $w 32 $tones[$rng.Next(0,$tones.Count)]
        if($rng.Next(0,3) -eq 0){Add-Block $x ($r*32+16) $w 16 $tones[$rng.Next(0,$tones.Count)]}
        $x+=$w
    }
}
foreach($i in 0..255){Add-Block 0 ($i*4) 1024 1 'c98263'}
Save-Art 'moquette'
# Priority back: wine red with slanted dark waves.
New-Canvas 1024 1024 'a3203a'
foreach($i in -1..4){
    $x=256*$i
    foreach($d in 0..63){
        $y=$d*16; $s=46*[math]::Sin($d*[math]::PI/32)
        Add-Poly @(($x+$s+40),$y,($x+$s+128),$y,($x+46*[math]::Sin(($d+1)*[math]::PI/32)+128),($y+16.5),($x+46*[math]::Sin(($d+1)*[math]::PI/32)+40),($y+16.5)) '5d1a2c'
    }
}
Save-Art 'moquette_priority'
foreach($v in @('pad','8f7572','9b807c','826966'),@('pad_dark','4a4c50','55575b','404246'),@('cab_fabric','2a4f8c','335c9e','22437a')){
    New-Canvas 512 512 $v[1]
    foreach($i in 0..9000){Add-Block $rng.Next(0,512) $rng.Next(0,512) 3 2 $v[2+$i%2]}
    Save-Art $v[0]
}
# Floor sheet, tactile tiles, striped priority zone.
New-Canvas 512 512 'b59b86'
foreach($i in 0..5200){Add-Block $rng.Next(0,512) $rng.Next(0,512) 2 2 @('bca28d','ae947f','c0a792','aa907b')[$i%4]}
Save-Art 'floor'
New-Canvas 512 512 'eebb0e'
foreach($i in 0..7){foreach($j in 0..15){
    $x=64*$i+$(if($j%2){32}else{0}); $y=32*$j
    foreach($dx in 0,-512){Add-Round ($x+$dx+5) ($y+5) 54 22 6 'c99a05'; Add-Round ($x+$dx+7) ($y+6) 50 18 5 'f6c71c'}
}}
Save-Art 'door_yellow'
New-Canvas 512 512 'c08070'
foreach($i in 0..3){Add-Block (128*$i) 0 64 512 'a9474a'}
foreach($i in 0..4000){Add-Block $rng.Next(0,512) $rng.Next(0,512) 2 2 @('b87366','9f4246')[$i%2]}
Save-Art 'floor_red'

# Green cars. Cushion: curved shards in magenta, violet and brick, dark outlines.
New-Canvas 1024 1024 '7a1a55'
$tones='861d5c','64205f','93284a','74185a','532068','8f1f5e','9c3440','6b1e5c'
foreach($i in 0..120){
    $x=$rng.Next(0,1024); $y=$rng.Next(0,1024); $r=$rng.Next(60,150); $a=$rng.Next(0,360); $w=$rng.Next(40,95)
    foreach($dx in -1024,0,1024){foreach($dy in -1024,0,1024){
        $b=Get-Paint $tones[$i%$tones.Count]
        $g.FillPie($b,[float]($x+$dx-$r),[float]($y+$dy-$r),[float](2*$r),[float](2*$r),[float]$a,[float]$w)
        $b.Dispose()
    }}
}
foreach($i in 0..80){
    $x=$rng.Next(0,1024); $y=$rng.Next(0,1024); $r=$rng.Next(70,220); $a=$rng.Next(0,360)
    $pen=[Drawing.Pen]::new([Drawing.ColorTranslator]::FromHtml("#$(@('3f1240','4d1640','b8484a')[$i%3])"),3)
    foreach($dx in -1024,0,1024){foreach($dy in -1024,0,1024){$g.DrawArc($pen,[float]($x+$dx-$r),[float]($y+$dy-$r),[float](2*$r),[float](2*$r),[float]$a,120)}}
    $pen.Dispose()
}
Save-Art 'green_fabric'
New-Canvas 512 512 'a3a8b0'
foreach($i in 0..5200){Add-Block $rng.Next(0,512) $rng.Next(0,512) 3 3 @('adb2ba','989fa8','a9aeb7','9da3ac')[$i%4]}
foreach($i in 0..420){$x=[math]::Floor($rng.Next(0,512)/11)*11; $y=$rng.Next(-80,512); $n=$rng.Next(30,110); $c=@('8b9199','959ba4','b0b5bc')[$i%3]
    for($j=0;$j -lt $n;$j+=3){foreach($k in 0..2){Add-Block ($x+$rng.Next(0,9)) ($y+$j) 2 2 $c}}}
Save-Art 'grey_fabric'
foreach($v in @('carpet','c0452f','cc5038','b43c28','c74b33','aa3825'),@('cork','8a6a4c','947355','7f6044','8f6e50','77593e'),@('stair_floor','54585c','5e6266','4a4e52','66696d','44484b')){
    New-Canvas 512 512 $v[1]
    foreach($i in 0..9000){Add-Block $rng.Next(0,512) $rng.Next(0,512) 3 2 $v[2+$i%4]}
    Save-Art $v[0]
}
New-Canvas 1024 1024 '2c2b2c'
foreach($i in 0..2600){$x=$rng.Next(0,1024); Add-Block $x $rng.Next(-300,1024) $rng.Next(1,3) $rng.Next(120,600) @('373536','232223','413e3d','1c1b1c')[$i%4]}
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
$codes='クハE233-24','モハE232-24','モハE233-224','サハE233-524','サロE233-2','サロE232-2'
$cars='1','3','7','6','4','5'
foreach($i in 0..5){
    # Grey end-wall plate: car number, no-smoking sign, car code.
    $y=192*$i
    Add-Block 1024 $y 1024 192 '6f757b'
    Write-Centered $cars[$i] 1044 ($y+8) 200 118 $paper
    Add-Disc 1340 ($y+58) 84 'd8322a'; Add-Disc 1340 ($y+58) 64 $paper; Add-Stroke 1318 ($y+58) 1362 ($y+58) 11 $ink; Add-Stroke 1314 ($y+32) 1366 ($y+84) 9 'd8322a'
    Write-Label $codes[$i] 1270 ($y+100) 72 $paper
}
# Additional end-wall plates for car 2 (モハE233-24) and car 12 (クハE232-24) in free space (480x90 each).
foreach($k in 0,1){
    $y=1280+100*$k; $c=@('2','12')[$k]; $t=@('モハE233-24','クハE232-24')[$k]
    Add-Block 544 $y 480 90 '6f757b'
    Write-Centered $c 552 ($y+4) 96 55 $paper
    Add-Disc 692 ($y+27) 39 'd8322a'; Add-Disc 692 ($y+27) 30 $paper; Add-Stroke 682 ($y+27) 702 ($y+27) 5 $ink; Add-Stroke 680 ($y+15) 704 ($y+39) 4 'd8322a'
    Write-Label $t 659 ($y+47) 34 $paper
}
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
    Add-Block 1088 $y 512 128 '33363a'
    Write-Centered @('4','5')[$i] 1096 ($y-10) 140 112 '3f6fe0'
    Add-Round 1284 ($y+8) 112 112 8 '8f9598'
    foreach($q in @(1,1),@(-1,1),@(-1,-1),@(1,-1)){Add-Round (1340+27*$q[0]-22) ($y+56+24*$q[1]-20) 44 40 14 '2fa043'}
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
Write-Label 'お手洗・洗面所' 1106 1956 52 $paper; Write-Label 'Toilet' 1560 1966 40 $paper
# Notice above the door push button: text over a yellow arrow.
Add-Block 0 1290 120 182 '4b4f52'
Write-Centered 'ドアボタン' 4 1298 112 20 $paper
foreach($i in 0,1){Add-Block (16+6*$i) (1328+14*$i) (88-12*$i) 6 'c9cdd0'}
Add-Stroke 60 1366 60 1440 14 'ffd21e'; Add-Stroke 36 1420 60 1448 12 'ffd21e'; Add-Stroke 84 1420 60 1448 12 'ffd21e'
Save-Art 'labels'

# Clipped decals: lettering directly on steel, paint, glass and floor.
New-ClearCanvas 2048 2048
foreach($i in 0..5){
    $y=128*$i
    Write-Label $codes[$i].Substring(0,2) 14 ($y+38) 66 '33373b'
    Write-Label $codes[$i].Substring(2) 152 ($y+4) 104 '33373b'
    Add-Round (1024+160*$i) 0 156 156 14 '6b7178'; Write-Centered $cars[$i] (1024+160*$i) 2 156 122 $paper
}
# Additional car codes and numbers for car 2 (モハE233-24) and car 12 (クハE232-24) in free space.
foreach($k in 0,1){
    $y=1080+128*$k; $t=@('モハE233-24','クハE232-24')[$k]; $c=@('2','12')[$k]
    Write-Label $t.Substring(0,2) 14 ($y+38) 66 '33373b'
    Write-Label $t.Substring(2) 152 ($y+4) 104 '33373b'
    Add-Round (160*$k) 1344 156 156 14 '6b7178'; Write-Centered $c (160*$k) 1346 156 122 $paper
}
Add-Round 1024 164 152 152 8 '1f63c0'; Add-Pram 1024 164 152 $paper '1f63c0'
Add-Round 1184 164 152 152 8 '1f63c0'; Add-Wheelchair 1184 164 152 $paper '1f63c0'
# Four-leaf service mark: four broad leaves parted by diagonal lines on a pale edge, drawn for this model.
foreach($pass in @(12,'dff3df'),@(0,'3fa63c')){
    $e=$pass[0]; $c=$pass[1]
    foreach($q in @(0,-1),@(1,0),@(0,1),@(-1,0)){
        # Along the leaf (u) and across it (v).
        $at={param($u,$v) (1152+$q[0]*$u-$q[1]*$v),(448+$q[1]*$u+$q[0]*$v)}
        foreach($v in -36,36){$p=& $at 76 $v; Add-Disc $p[0] $p[1] (64+$e) $c}
        $p=& $at 86 0; Add-Disc $p[0] $p[1] (54+$e) $c
        $w=68+$e/2
        $pts=@(); foreach($k in @(0,0),@(70,$w),@(76,$w),@(108,36),@(110,0),@(108,-36),@(76,(-$w)),@(70,(-$w))){$pts+=& $at $k[0] $k[1]}
        Add-Poly $pts $c
    }
}
foreach($q in @(1,1),@(1,-1)){Add-Stroke (1152-80*$q[0]) (448-80*$q[1]) (1152+80*$q[0]) (448+80*$q[1]) 7 'e8f7e8'}
Write-Label '八トタ' 1290 326 56 '33373b'
Write-Label 'T24' 1290 396 40 '33373b'
# Green window sticker for the priority seats.
Add-Round 1560 322 456 310 8 '23803a'; Write-Centered '優先席' 1560 326 456 96 $paper
Add-Block 1560 432 456 118 '8fd0c4'
foreach($i in 0..4){$x=1606+90*$i; Add-Disc $x 454 28 '1d6a35'; Add-Stroke $x 474 ($x-10) 506 24 '1d6a35'; Add-Stroke ($x-10) 508 ($x+18) 512 14 '1d6a35'; Add-Stroke ($x+18) 512 ($x+18) 538 10 '1d6a35'}
Write-Centered 'Priority Seat' 1560 564 456 44 $paper
Add-Wheelchair 1024 640 512 'ffffff' 'clear'
Add-Pram 1536 640 512 'ffffff' 'clear'
Write-Centered 'T24' 1024 1262 512 150 'f4f6f8'
# Green cars: seating capacity, car number tiles, line below the four-leaf mark.
Write-Label '定員 86' 4 804 46 '33373b'; Write-Label '定員 94' 260 804 46 '33373b'
foreach($i in 0,1){Add-Round (176*$i) 880 160 160 14 '6b7178'; Write-Centered @('4','5')[$i] (176*$i) 882 160 126 $paper}
Write-Centered 'GREEN CAR' 368 892 512 66 '2f9e44'
# Row numbers above the Green seats: one tile per seat pair, 1AB, 1CD, 2AB ...
foreach($i in 0..47){
    $x=256*($i%8); $y=1536+85*[math]::Floor($i/8); $n=[math]::Floor($i/2)+1
    $t=if($i%2){"${n}C  ${n}D"}else{"${n}A  ${n}B"}
    Write-Centered $t $x ($y+8) 256 50 '3a4148'
}
Save-Art 'decals'
