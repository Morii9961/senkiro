# Original printable graphics for E235-1000. No operator or maker logos. Atlas rectangles match spec.json.
param([Parameter(Mandatory)][string]$OutputDir)
. (Join-Path $PSScriptRoot '../common/artkit.ps1')
$rng=[Random]::new(1000)

# Front panel, 2.72 m by 0.60 m: cream squares and blue squares swap roles at the middle row.
$cream='ebe0c6'; $blue='2039c8'
$c=40; $cols=66
New-Canvas ($c*$cols) ([int]($c*14.56)) $cream
$mid=8.2
Add-Block 0 ($c*$mid) ($c*$cols) 700 $blue
for($r=0;$r -lt 16;$r++){
    $t=($r+.5)
    for($q=0;$q -lt $cols;$q++){
        $even=($q+$r)%2 -eq 0
        $cx=($q+.5)*$c; $cy=($r+.2)*$c
        if($even){
            # Blue square grows downwards until neighbours touch.
            $s=$c*[math]::Min(1.02,[math]::Max(0.0,.10+($t-1.3)*.135))
            if($t -lt 1){$s=0}
            Add-Round ($cx-$s/2) ($cy-$s/2) $s $s ($s*.2) $blue
        }elseif($t -gt $mid-1){
            # Cream square on the blue side shrinks towards the lip.
            $s=$c*[math]::Min(.98,[math]::Max(.12,.94-($t-$mid)*.135))
            Add-Round ($cx-$s/2) ($cy-$s/2) $s $s ($s*.2) $cream
        }
    }
}
Save-Art 'front'

# Destination display. Tail-lamp blocks at both ends stay black here; they are geometry.
New-Canvas 2048 336 '020405'
Add-Block 330 34 330 268 '0b7a3c'
Write-Centered '普通' 330 14 330 132 'ffffff'
Write-Centered 'Local' 330 176 330 84 'ffffff'
Add-Round 690 74 190 190 26 '2f6fd6'
Add-Round 706 90 158 158 14 'ffffff'
Write-Centered 'JO' 690 104 194 92 '15223a'
Write-Centered '横須賀線' 900 8 800 142 'ffffff'
Write-Centered 'Yokosuka Line' 900 176 800 86 'ffffff'
foreach($i in 0..5){Add-Block 660 (276+$i*8) 1080 8 @('0a1a3a','10285c','173a86','1f4cae','2a5fd0','3a74ea')[$i]}
Add-LedGrid 2048 336 8 '020405'
Save-Art 'destination'

New-Canvas 1024 256 '020405'
Add-Block 14 26 300 204 '0b7a3c'
Write-Centered '普通' 14 8 300 122 'ffffff'
Write-Centered 'Local' 14 140 300 66 'ffffff'
Write-Centered '横須賀線' 326 0 690 138 'ffffff'
Write-Centered 'for Kurihama' 326 142 690 74 'ffffff'
Add-LedGrid 1024 256 7 '020405'
Save-Art 'side_led'

New-Canvas 512 128 '050505'
Write-Label '1611S' 34 -10 108 'ffd9a0'
Add-LedGrid 512 128 6 '050505'
Save-Art 'service_id'

# Driver's display: pale green dials on black.
function Add-Dial($x,$y,$d,$max,$step,$value,$unit){
    Add-Disc $x $y $d 'a9dcb4'
    Add-Disc $x $y ($d-12) 'bfe8c6'
    $n=[int]($max/$step)
    for($i=0;$i -le $n*2;$i++){
        $a=(135+270*$i/($n*2))*[math]::PI/180
        $len=if($i%2){.07}else{.12}
        Add-Stroke ($x+[math]::Cos($a)*$d*.46) ($y+[math]::Sin($a)*$d*.46) ($x+[math]::Cos($a)*$d*(.46-$len)) ($y+[math]::Sin($a)*$d*(.46-$len)) ([math]::Max(2,$d*.012)) '10281c'
        if($i%2 -eq 0){Write-Centered "$([int]($i/2*$step))" ($x+[math]::Cos($a)*$d*.29-60) ($y+[math]::Sin($a)*$d*.29-$d*.055) 120 ($d*.075) '10281c'}
    }
    $a=(135+270*$value/$max)*[math]::PI/180
    Add-Stroke $x $y ($x+[math]::Cos($a)*$d*.40) ($y+[math]::Sin($a)*$d*.40) ($d*.022) 'c03020'
    Add-Disc $x $y ($d*.09) '20302a'
    Write-Centered $unit ($x-100) ($y+$d*.27) 200 ($d*.07) '10281c'
}
New-Canvas 1280 776 '0b0f0e'
Add-Dial 200 170 230 2000 500 1500 'V'
Add-Dial 470 170 230 120 30 100 'V'
Add-Dial 300 530 410 1000 200 760 'kPa'
Add-Dial 850 470 540 160 20 0 'km/h'
Add-Block 1180 60 60 200 'd23a1e'
foreach($i in 0..6){Add-Round (680+70*$i) 60 58 74 8 '24302e'}
Write-Centered 'DEMO' 1120 690 150 44 'ffb343'
Save-Art 'speed'

foreach($id in 'monitor','monitor_aux'){
    New-Canvas 1280 776 '1b2a6a'
    Add-Block 0 0 1280 84 '0d1540'
    Write-Label $(if($id -eq 'monitor'){'運行情報   次駅  東京'}else{'車両状態   11両'}) 24 8 50 'ffffff'
    Write-Label 'DEMO' 1100 14 44 'ffb343'
    if($id -eq 'monitor'){
        foreach($i in 0..5){
            $y=108+$i*92
            Add-Round 30 $y 760 80 8 '2c3f8c'
            Write-Label @('東京','新橋','品川','西大井','武蔵小杉','新川崎')[$i] 50 ($y+4) 50 'ffffff'
            Write-Label @('17:42','17:46','17:52','17:58','18:02','18:06')[$i] 520 ($y+4) 50 'e6f0ff'
        }
        foreach($i in 0..3){Add-Round 830 (108+$i*138) 420 122 12 @('4a5fb8','3b8a5c','4a5fb8','87642a')[$i]; Write-Centered @('案内放送','空調 自動','室内灯','列車番号')[$i] 830 (132+$i*138) 420 54 'ffffff'}
    }else{
        foreach($i in 0..10){
            $x=30+$i*111
            Add-Round $x 150 102 130 10 'c7d2e6'
            Write-Centered "$(11-$i)" $x 160 102 60 '1b2a4a'
            foreach($j in 0..3){Add-Block ($x+8+23*$j) 300 17 34 '6fe08a'}
            Add-Block $x 360 102 (30+($i*37)%60) '4aa3e0'
        }
        Write-Label '戸閉   ブレーキ   力行' 30 500 60 'dfe8ff'
        foreach($i in 0..5){Add-Round (30+205*$i) 620 190 110 12 '3a4f9c'}
    }
    foreach($i in 0..5){Add-Round (20+208*$i) 690 196 72 8 '31448f'; Write-Centered @('メニュー','運転','車掌','検修','記録','戻る')[$i] (20+208*$i) 698 196 40 'ffffff'}
    Save-Art $id
}

# Saloon displays.
New-Canvas 1280 720 'f4f6f8'
Add-Block 0 0 1280 250 '1c2f6e'
Write-Label 'ただいま' 30 6 50 'ffffff'
Write-Label '東 京' 420 -4 190 'ffffff'
Add-Round 250 50 130 160 16 '2f6fd6'; Write-Centered 'JO' 250 56 130 62 'ffffff'; Write-Centered '19' 250 122 130 70 'ffffff'
Write-Label 'この電車は' 30 270 56 '1c2f6e'
Add-Round 40 370 380 280 20 'ffffff'
Add-Round 40 370 380 280 20 '0b7a3c'
Write-Centered '普通' 40 370 380 150 'ffffff'; Write-Centered 'Local' 40 550 380 72 'ffffff'
Write-Label '久里浜 ゆき' 460 360 132 '16202e'
Write-Label 'for Kurihama' 470 550 92 '16202e'
Save-Art 'lcd'
New-Canvas 1280 720 'ffffff'
Add-Block 0 0 1280 110 '1c2f6e'
Write-Label '横須賀線・総武快速線' 30 10 70 'ffffff'
Add-Block 60 330 1160 34 '2f5fc4'
foreach($i in 0..8){
    $x=100+$i*135
    Add-Disc $x 347 54 '1c2f6e'; Add-Disc $x 347 34 $(if($i -eq 4){'ff5030'}else{'ffffff'})
    $n=@('千葉','稲毛','津田沼','船橋','東京','新橋','品川','大船','久里浜')[$i]
    Write-Centered $n ($x-90) 390 180 44 '16202e'
    Write-Centered @('42','36','28','24','','3','9','43','70')[$i] ($x-60) 250 120 44 '2f5fc4'
}
Write-Centered '所要時間（分）' 0 560 1280 50 '55606e'
Save-Art 'lcd_map'
foreach($k in 0..3){
    # Original travel posters in four palettes.
    $p=@(@('0f5f78','f2c14e','f8f3e6'),@('b5452c','f4e3c1','2b2b33'),@('355e3b','e9d8a6','ffffff'),@('283a6b','f08a5d','fdf6ec'))[$k]
    New-Canvas 1280 720 $p[0]
    Add-Disc 960 250 300 $p[1]
    foreach($i in 0..5){
        $pen=[Drawing.Pen]::new([Drawing.ColorTranslator]::FromHtml("#$($p[2])"),(20-2*$i))
        $g.DrawBezier($pen,0,(430+50*$i),(380+40*$k),(300+44*$i),(720-50*$k),(600+30*$i),1280,(400+52*$i))
        $pen.Dispose()
    }
    Write-Label @('海へ、ひと駅。','秋、鎌倉。','緑の半島','港のあかり')[$k] 50 40 118 $p[2]
    Write-Label @('ONE STOP TO THE SEA','AUTUMN WALKS','GREEN PENINSULA','HARBOUR LIGHTS')[$k] 58 210 48 $p[2]
    Save-Art @('lcd_ad','ad1','ad2','ad3')[$k]
}

# Fabrics. Tiles repeat, so shapes that cross an edge are drawn again on the other side.
function Add-Facets($size,$n,$shades){
    $px=@{}
    for($i=0;$i -le $n;$i++){for($j=0;$j -le $n;$j++){
        $key="$($i%$n),$($j%$n)"
        if(-not $px[$key]){$px[$key]=@((($rng.NextDouble()-.5)*.62),(($rng.NextDouble()-.5)*.62))}
    }}
    $s=$size/$n
    for($i=-1;$i -le $n;$i++){for($j=-1;$j -le $n;$j++){
        $q=foreach($d in @(0,0),@(1,0),@(1,1),@(0,1)){
            $o=$px["$(($i+$d[0]+2*$n)%$n),$(($j+$d[1]+2*$n)%$n)"]
            (($i+$d[0]+$o[0])*$s); (($j+$d[1]+$o[1])*$s)
        }
        $h=((($i+$n)%$n)*5+(($j+$n)%$n)*11+(($i+$n)%$n)*(($j+$n)%$n))
        Add-Poly $q[0,1,2,3,4,5] $shades[$h%$shades.Count]
        Add-Poly $q[0,1,4,5,6,7] $shades[($h*3+2)%$shades.Count]
    }}
}
New-Canvas 1024 1024 '1c4fb8'
Add-Facets 1024 9 @('1746ad','1d55c4','1a4db6','2461d2','153f9c','2058c8','2d6bdb')
Save-Art 'moquette'
New-Canvas 1024 1024 'b7262a'
Add-Facets 1024 9 @('b4242a','bd2b2f','a91f26','c23236','b12a2c')
Save-Art 'moquette_priority'
foreach($v in @('pad','72767c','868b92','60646a'),@('pad_dark','2f3f45','3c4d53','253236'),@('cab_fabric','2465cf','2f74e0','1c55b6')){
    New-Canvas 512 512 $v[1]
    for($i=0;$i -lt 64;$i++){for($j=0;$j -lt 64;$j++){
        if((($i+$j)%2) -eq 0){Add-Block ($i*8) ($j*8) 5 4 $v[2]}else{Add-Block ($i*8+1) ($j*8+2) 4 5 $v[3]}
    }}
    Save-Art $v[0]
}
# Green car seat: overlapping arcs in magenta, violet and brick over plum.
New-Canvas 1024 1024 '66204f'
$tones='7d2561','4a2b68','74303f','6a2058','8c3d38','40295e','8a2a5e','5b1f3f'
foreach($i in 0..90){
    $x=$rng.Next(0,1024); $y=$rng.Next(0,1024); $r=$rng.Next(70,170); $a=$rng.Next(0,360)
    $tone=$tones[$i%$tones.Count]
    foreach($dx in -1024,0,1024){foreach($dy in -1024,0,1024){
        $b=Get-Paint $tone
        $g.FillPie($b,[float]($x+$dx-$r),[float]($y+$dy-$r),[float](2*$r),[float](2*$r),[float]$a,95)
        $b.Dispose()
    }}
}
foreach($i in 0..64){
    $x=$rng.Next(0,1024); $y=$rng.Next(0,1024); $r=$rng.Next(80,230); $a=$rng.Next(0,360)
    $pen=[Drawing.Pen]::new([Drawing.ColorTranslator]::FromHtml("#$(@('2a1a33','33203c','a24a35')[$i%3])"),4)
    foreach($dx in -1024,0,1024){foreach($dy in -1024,0,1024){$g.DrawArc($pen,[float]($x+$dx-$r),[float]($y+$dy-$r),[float](2*$r),[float](2*$r),[float]$a,120)}}
    $pen.Dispose()
}
Save-Art 'green_fabric'
New-Canvas 512 512 '868c9b'
foreach($i in 0..5200){Add-Block $rng.Next(0,512) $rng.Next(0,512) 2 $rng.Next(3,9) @('9aa1b1','737989','9097a7','7f8594')[$i%4]}
Save-Art 'grey_fabric'
New-Canvas 512 512 'ab4f3a'
foreach($i in 0..9000){Add-Block $rng.Next(0,512) $rng.Next(0,512) 3 3 @('b85a44','9c4531','b0543e','943f2d')[$i%4]}
Save-Art 'carpet'
New-Canvas 1024 1024 '29262a'
foreach($i in 0..1500){$x=$rng.Next(0,1024); Add-Block $x $rng.Next(-300,1024) $rng.Next(1,4) $rng.Next(160,700) @('322e33','211e22','3a353a','1b191c')[$i%4]}
Save-Art 'wood'
New-Canvas 512 512 '4c545c'
foreach($i in 0..7000){Add-Block $rng.Next(0,512) $rng.Next(0,512) 2 2 @('566069','434a52','616b74','3d444b')[$i%4]}
Save-Art 'floor'
New-Canvas 512 512 '6b6f73'
foreach($i in 0..7000){Add-Block $rng.Next(0,512) $rng.Next(0,512) 2 2 @('7a7f84','5d6165','878c91','53575b')[$i%4]}
Save-Art 'stair_floor'

# Opaque labels.
$ink='1a2230'; $paper='ffffff'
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
Add-Block 0 1024 1024 256 'd8322a'
Write-Centered '非常通報器' 0 1034 1024 120 $paper; Write-Centered 'SOS  Emergency Call' 0 1186 1024 64 $paper
$codes='クハE234-1001','モハE234-1001','モハE235-1001','サロE234-1001','サロE235-1001'
$cars='1','9','10','4','5'
foreach($i in 0..4){
    $y=256*$i
    Add-Block 1024 $y 1024 256 '454d57'
    Add-Round 1044 ($y+22) 212 212 18 '6d7681'
    Write-Centered $cars[$i] 1044 ($y+20) 212 150 $paper
    Add-Disc 1390 ($y+76) 108 'd8322a'; Add-Disc 1390 ($y+76) 84 $paper; Add-Stroke 1360 ($y+76) 1420 ($y+76) 14 $ink; Add-Stroke 1356 ($y+42) 1424 ($y+110) 11 'd8322a'
    Write-Label $codes[$i] 1290 ($y+136) 84 $paper
}
# Tall amber strip beside each door.
Add-Block 0 1280 128 768 'ffb81e'
$chars='ドアに引き込まれないようご注意'.ToCharArray()
foreach($i in 0..($chars.Count-1)){Write-Centered "$($chars[$i])" 0 (1290+$i*48) 128 42 $ink}
# Seat number strips, lit seat status, seat-back notice, fare notice.
foreach($i in 0..1){
    Add-Block 160 (1280+128*$i) 832 128 'cfd2d3'
    Write-Label @('▼ 窓側  A   |   B  通路側 ▼','▼ 通路側  C   |   D  窓側 ▼')[$i] 176 (1306+128*$i) 56 '3a4148'
}
Add-Block 160 1536 256 256 'a9d84c'
Write-Centered '空席' 160 1560 256 96 '22330c'; Write-Centered 'Vacant' 160 1690 256 56 '22330c'
Add-Block 416 1536 512 256 '3f454c'
Write-Label 'AC100V 60Hz 2A' 436 1546 46 $paper
foreach($i in 0..4){Add-Block 440 (1620+30*$i) (460-37*(($i*3)%4)) 10 'c4c9ce'}
Add-Block 160 1792 768 256 $paper
Add-Block 160 1792 768 56 '20489c'
Write-Label 'グリーン車のご案内' 180 1794 42 $paper
foreach($i in 0..3){Add-Block 190 (1870+40*$i) (680-90*($i%3)) 14 '8a94a4'}
Add-Block 1024 1280 1024 256 '2a3442'
foreach($i in 0..3){Add-Round (1050+250*$i) 1300 216 216 24 @('2457a8','1f8a4c','d8322a','6d7681')[$i]}
Write-Centered '4' 1050 1300 216 160 $paper; Write-Centered 'G' 1300 1300 216 160 $paper; Write-Centered '禁煙' 1550 1350 216 84 $paper; Write-Centered 'Wi-Fi' 1800 1360 216 66 $paper
Add-Block 1024 1536 1024 256 '2a3442'
foreach($i in 0..3){Add-Round (1050+250*$i) 1556 216 216 24 @('2457a8','1f8a4c','d8322a','6d7681')[$i]}
Write-Centered '5' 1050 1556 216 160 $paper; Write-Centered 'G' 1300 1556 216 160 $paper; Write-Centered '禁煙' 1550 1606 216 84 $paper; Write-Centered 'Wi-Fi' 1800 1616 216 66 $paper
Add-Block 1024 1792 1024 256 '2a3442'
Write-Label 'お手洗・洗面所' 1060 1816 104 $paper; Write-Label 'Toilet / Washroom' 1064 1954 60 $paper
Save-Art 'labels'

# Clipped decals: lettering directly on steel, paint and floor.
New-ClearCanvas 2048 2048
foreach($i in 0..4){
    $y=160*$i
    Write-Label $codes[$i].Substring(0,2) 14 ($y+52) 76 '2b2f34'
    Write-Label $codes[$i].Substring(2) 172 ($y+8) 124 '2b2f34'
    Add-Round (1024+160*$i) 0 156 156 10 '66727e'
    Write-Centered $cars[$i] (1024+160*$i) 4 156 $(if($cars[$i].Length -gt 1){104}else{124}) $paper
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
Write-Label '横クラ' 1290 320 60 '2b2f34'
Write-Label 'F-01' 1290 392 40 '2b2f34'
Add-Poly @(1540,324,1596,324,1568,380) '2b2f34'
Add-Poly @(1620,324,1676,324,1648,380) '1f3f9e'
Add-Round 1700 324 60 60 6 '4a5058'; Add-Disc 1730 342 18 $paper; Add-Stroke 1730 356 1730 372 18 $paper
# Floor lettering: read from the aisle, so it is turned by the spec.
Add-Round 8 808 1000 300 24 'ffffff'
Add-Round 20 820 976 276 18 'b3222a'
Write-Centered '優 先 席' 20 806 976 190 'ffffff'
Write-Centered 'Priority Seat' 20 1006 976 64 'ffffff'
Add-Wheelchair 1024 640 512 'ffffff' 'clear'
Add-Pram 1536 640 512 'ffffff' 'clear'
Write-Label 'F-01' 1040 1266 150 'f4f6f8'
Write-Centered '優先席' 0 1160 1024 170 'ffffff'
Write-Centered 'Priority Seat' 0 1350 1024 70 'ffffff'
# Row numbers above the Green seats: one tile per seat pair, 1AB, 1CD, 2AB ...
foreach($i in 0..45){
    $x=256*($i%8); $y=1536+85*[math]::Floor($i/8); $n=[math]::Floor($i/2)+1
    $t=if($i%2){"${n}C  ${n}D"}else{"${n}A  ${n}B"}
    Write-Centered $t $x ($y+8) 256 50 '3a4148'
}
Save-Art 'decals'
