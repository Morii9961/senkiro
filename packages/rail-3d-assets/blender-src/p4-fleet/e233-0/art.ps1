# Original printable graphics for E233-0. No operator or maker logos. Atlas rectangles match spec.json.
param([Parameter(Mandatory)][string]$OutputDir)
. (Join-Path $PSScriptRoot '../common/artkit.ps1')
$rng=[Random]::new(233)
$ink='1a2230'; $paper='ffffff'; $orange='f0661e'

# Provisional displays: rapid service for Tokyo on every screen.
New-Canvas 1536 256 '020303'
Write-Label '838T' 20 70 84 'f4f1e4'
Add-Block 330 20 400 216 $orange
Write-Centered '快速' 330 26 400 176 'ffffff'
Write-Centered '東京' 760 4 700 160 'f4f1e4'
Write-Centered 'Tōkyō' 760 176 700 58 'f4f1e4'
Add-LedGrid 1536 256 8 '020303'
Save-Art 'destination'

New-Canvas 1024 256 '020303'
Add-Block 14 22 330 212 $orange
Write-Centered '快速' 14 34 330 140 'ffffff'
Write-Centered '東京行' 356 0 660 140 'f4f1e4'
Write-Label '豊田、日野、立川、国立' 366 158 62 'ffb03a'
Add-LedGrid 1024 256 8 '020303'
Save-Art 'side_led'

# Driver's displays: round instruments on black, then two blue monitor pages.
function Add-Dial($x,$y,$d,$max,$step,$value,$unit){
    Add-Disc $x $y $d 'd7dcda'
    Add-Disc $x $y ($d-10) '15191b'
    $n=[int]($max/$step)
    for($i=0;$i -le $n*2;$i++){
        $a=(135+270*$i/($n*2))*[math]::PI/180
        $len=if($i%2){.06}else{.11}
        Add-Stroke ($x+[math]::Cos($a)*$d*.46) ($y+[math]::Sin($a)*$d*.46) ($x+[math]::Cos($a)*$d*(.46-$len)) ($y+[math]::Sin($a)*$d*(.46-$len)) ([math]::Max(2,$d*.012)) 'f2f4f2'
        if($i%2 -eq 0){Write-Centered "$([int]($i/2*$step))" ($x+[math]::Cos($a)*$d*.29-60) ($y+[math]::Sin($a)*$d*.29-$d*.05) 120 ($d*.072) 'f2f4f2'}
    }
    $a=(135+270*$value/$max)*[math]::PI/180
    Add-Stroke $x $y ($x+[math]::Cos($a)*$d*.38) ($y+[math]::Sin($a)*$d*.38) ($d*.020) 'ff6a3c'
    Add-Disc $x $y ($d*.09) 'c8cecb'
    Write-Centered $unit ($x-100) ($y+$d*.25) 200 ($d*.07) 'c8cecb'
}
New-Canvas 1280 776 '0a0d0f'
Add-Dial 880 430 600 140 20 0 'km/h'
Add-Dial 290 530 430 1000 200 740 'kPa'
foreach($i in 0..1){
    Add-Round 60 (50+110*$i) 460 84 10 '1c2a34'
    Write-Label @('架線電圧','制御電圧')[$i] 78 (62+110*$i) 42 'bcd3df'
    Write-Label @('1550 V','100 V')[$i] 320 (58+110*$i) 48 '7dff9a'
}
foreach($i in 0..5){Add-Round (590+110*$i) 40 98 66 8 '24302e'; Write-Centered @('ATS-P','P電源','パターン','ブレーキ','故障','戸閉')[$i] (590+110*$i) 56 98 22 $(if($i -in 1,5){'7dff9a'}else{'71807c'})}
Save-Art 'speed'

foreach($id in 'monitor','monitor_aux'){
    New-Canvas 1280 776 '10204e'
    Add-Block 0 0 1280 84 '0a1434'
    Write-Label $(if($id -eq 'monitor'){'運転士   838T   快速   東京'}else{'車両状態   12両'}) 24 8 50 'ffffff'
    Write-Label '7:02' 1140 14 44 'ffd34a'
    if($id -eq 'monitor'){
        foreach($i in 0..5){
            $y=108+$i*92
            Add-Round 30 $y 760 80 8 '1f3a7e'
            Write-Label @('神田','東京','御茶ノ水','四ツ谷','新宿','中野')[$i] 50 ($y+4) 50 'ffffff'
        }
        foreach($i in 0..3){Add-Round 830 (108+$i*138) 420 122 12 @('3b57b0','2f8a5c','3b57b0','87642a')[$i]; Write-Centered @('案内設定','空調 自動','室内灯','列車番号')[$i] 830 (132+$i*138) 420 54 'ffffff'}
    }else{
        foreach($i in 0..11){
            $x=24+$i*103
            Add-Round $x 150 95 120 10 'c7d2e6'
            Write-Centered "$(12-$i)" $x 156 95 58 '1b2a4a'
            foreach($j in 0..3){Add-Block ($x+7+21*$j) 290 16 34 '6fe08a'}
            Add-Block $x 350 95 (30+($i*37)%60) '4aa3e0'
        }
        Write-Label '戸閉   ブレーキ   力行' 30 500 60 'dfe8ff'
        foreach($i in 0..5){Add-Round (30+205*$i) 620 190 110 12 '2c468f'}
    }
    foreach($i in 0..5){Add-Round (20+208*$i) 690 196 72 8 '27407f'; Write-Centered @('メニュー','運転','車掌','検修','記録','戻る')[$i] (20+208*$i) 698 196 40 'ffffff'}
    Save-Art $id
}

# Saloon displays, 4:3.
New-Canvas 1024 768 'eef1f3'
Add-Block 0 0 1024 230 '20262c'
Add-Block 20 24 250 104 $orange; Write-Centered '快速' 20 26 250 80 $paper
Add-Round 300 24 110 104 12 $orange; Add-Round 312 36 86 80 6 $paper; Write-Centered 'JC' 300 34 110 40 $ink; Write-Centered '01' 300 72 110 42 $ink
Write-Label '東京' 430 4 104 $paper; Write-Label '行' 680 50 56 $paper
Write-Label '7:02' 880 20 48 $paper
Write-Label '次は 神田' 24 136 66 $paper
Add-Block 40 420 944 46 $orange
foreach($i in 0..7){
    $x=90+120*$i
    Add-Disc $x 443 38 $paper
    foreach($j in 0..3){$t=@('三鷹','荻窪','中野','新宿','四ツ谷','御茶水','神田','東京')[$i]; if($j -lt $t.Length){Write-Centered "$($t[$j])" ($x-50) (480+58*$j) 100 48 $ink}}
    Write-Centered @('','','','','','','2','4')[$i] ($x-50) 340 100 46 $orange
}
Write-Label '（分）' 890 270 36 '55606e'
Save-Art 'lcd_map'
foreach($k in 0..4){
    # Original travel sheets in five palettes.
    $p=@(@('0f5f78','f2c14e','f8f3e6'),@('b5452c','f4e3c1','2b2b33'),@('355e3b','e9d8a6','ffffff'),@('283a6b','f08a5d','fdf6ec'),@('f3e9d2','d8572a','31424f'))[$k]
    $w=if($k -eq 0){1024}else{1280}; $h=if($k -eq 0){768}elseif($k -eq 4){480}else{900}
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
$codes='クハE233-24','モハE232-24','モハE233-224','サハE233-524','サロE233-24','サロE232-24'
$cars='1','3','7','6','4','5'
foreach($i in 0..5){
    # Grey end-wall plate: car number, no-smoking sign, car code.
    $y=192*$i
    Add-Block 1024 $y 1024 192 '6f757b'
    Write-Centered $cars[$i] 1044 ($y+8) 200 118 $paper
    Add-Disc 1340 ($y+58) 84 'd8322a'; Add-Disc 1340 ($y+58) 64 $paper; Add-Stroke 1318 ($y+58) 1362 ($y+58) 11 $ink; Add-Stroke 1314 ($y+32) 1366 ($y+84) 9 'd8322a'
    Write-Label $codes[$i] 1270 ($y+100) 72 $paper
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
Save-Art 'labels'

# Clipped decals: lettering directly on steel, paint, glass and floor.
New-ClearCanvas 2048 2048
foreach($i in 0..5){
    $y=128*$i
    Write-Label $codes[$i].Substring(0,2) 14 ($y+38) 66 '33373b'
    Write-Label $codes[$i].Substring(2) 152 ($y+4) 104 '33373b'
    Write-Centered $cars[$i] (1024+160*$i) 0 156 126 $paper
}
Add-Round 1024 164 152 152 8 '1f63c0'; Add-Pram 1024 164 152 $paper '1f63c0'
Add-Round 1184 164 152 152 8 '1f63c0'; Add-Wheelchair 1184 164 152 $paper '1f63c0'
# Four-leaf service mark: four rounded leaves with fold lines, drawn for this model.
$leaf='2f9e44'
foreach($q in @(1,1),@(-1,1),@(-1,-1),@(1,-1)){
    $ox=1152+$q[0]*9; $oy=448+$q[1]*9
    foreach($d in @(72,32),@(32,72)){Add-Disc ($ox+$q[0]*$d[0]) ($oy+$q[1]*$d[1]) 62 $leaf}
    Add-Poly @($ox,$oy,($ox+$q[0]*88),($oy+$q[1]*6),($ox+$q[0]*76),($oy+$q[1]*76),($ox+$q[0]*6),($oy+$q[1]*88)) $leaf
    Add-Stroke ($ox+$q[0]*12) ($oy+$q[1]*12) ($ox+$q[0]*62) ($oy+$q[1]*62) 5 'd9f5dd'
}
Write-Label '八トタ' 1290 326 56 '33373b'
Write-Label 'T24' 1290 396 40 '33373b'
# Green window sticker for the priority seats.
Add-Round 1360 164 456 152 10 '2c8a3c'; Write-Centered '優先席' 1360 166 456 84 $paper
foreach($i in 0..3){Add-Disc (1430+105*$i) 262 22 $paper; Add-Stroke (1430+105*$i) 280 (1430+105*$i) 300 24 $paper}
Add-Wheelchair 1024 640 512 'ffffff' 'clear'
Add-Pram 1536 640 512 'ffffff' 'clear'
Write-Centered 'T24' 1024 1262 512 150 'f4f6f8'
# Row numbers above the Green seats: one tile per seat pair, 1AB, 1CD, 2AB ...
foreach($i in 0..47){
    $x=256*($i%8); $y=1536+85*[math]::Floor($i/8); $n=[math]::Floor($i/2)+1
    $t=if($i%2){"${n}C  ${n}D"}else{"${n}A  ${n}B"}
    Write-Centered $t $x ($y+8) 256 50 '3a4148'
}
Save-Art 'decals'
