# Original printable graphics for JR West 225-100 (3rd batch, set I12). No company logos or real ads.
# -FrameSheet <file> draws every frame of displays.json on one review sheet and stops.
param([Parameter(Mandatory)][string]$OutputDir,[string]$FrameSheet)
. (Join-Path $PSScriptRoot '../common/artkit.ps1')
Read-Displays (Join-Path $PSScriptRoot 'displays.json')
if($FrameSheet){Save-FrameSheet $FrameSheet; return}
$rng=[Random]::new(225100)
$ink='1a2230'; $paper='ffffff'
Save-DefaultFrames

# Dual-tone head/fog lamp texture: left half = 3rd-batch orange fog lamp, right half = LED white head lamp.
New-Canvas 64 32 'ff9422'
Add-Block 32 0 32 32 'f4f9ff'
Save-Art 'head'

# Original scenic coastal poster for the ceiling right-hand LCD (saloonAd).
New-Canvas 1280 720 '163b64'
Add-Block 0 0 1280 420 'a8d6ec'
Add-Block 0 210 1280 150 'd7ecf5'
Add-Disc 980 155 130 'fff2c8'
$ridge={param($y,$h,$f,$p,$c) $q=@(0,520); foreach($i in 0..40){$q+=@((32*$i),($y-$h*[math]::Sin($i*$f+$p)-$h*.35*[math]::Sin($i*$f*2.5+$p*2)))}; Add-Poly ($q+@(1280,520)) $c}
& $ridge 340 52 .12 .4 '6c9eb5'
& $ridge 395 36 .18 1.9 '497f9b'
Add-Block 0 420 1280 210 '2f6ea0'
foreach($i in 0..7){Add-Block (140*$i+40) (455+18*($i%3)) 120 6 '86bde0'}
Add-Block 0 630 1280 90 'f4f6f8'
Write-Label '海辺の街へ、新快速で。' 54 68 74 '16324d'
Write-Label 'BY THE HARBOR · KOBE & HARIMA' 58 164 34 '254e72'
Write-Label '車内での携帯電話はマナーモードに設定のうえ、通話はご遠慮ください。' 56 658 30 '223040'
Save-Art 'lcd_ad'

# Saloon cloth: dark purple-brown weave of short dashes in staggered squares, as photographed.
foreach($cloth in @('moquette_plain'),@('moquette_pattern')){
    New-Canvas 512 512 '3d2e2e'
    foreach($r in 0..63){foreach($q in 0..15){
        $x=32*$q+$(if([math]::Floor($r/4)%2){16}else{0}); $y=8*$r
        $c=@('6b5047','4b3838','7c5f50','55403c','33282b','86684f')[(($r*7+$q*11+[math]::Floor($r/4)*3)%6)]
        foreach($dx in 0,-512){Add-Block ($x+$dx) $y $(if(($r+$q)%3){30}else{20}) 6 $c}
    }}
    foreach($i in 0..9000){Add-Block $rng.Next(0,512) $rng.Next(0,512) 3 1 @('2a2124','8d7160','4a3737')[$i%3]}
    Save-Art $cloth[0]
}

# Warm grey vinyl floor with fine light and dark flecks.
New-Canvas 1024 1024 '928b80'
foreach($i in 0..36000){Add-Block $rng.Next(0,1024) $rng.Next(0,1024) $rng.Next(2,4) $rng.Next(2,4) @('a39c90','7f786e','b1aa9d','8a8378')[$i%4]}
Save-Art 'floor'

# Original hanging posters (no real ads).
foreach($k in 0..2){
    $p=@(@('164872','e8b84a','f6f4ec'),@('58382c','d8c298','ffffff'),@('285a46','e29258','fbf6ea'))[$k]
    New-Canvas 1024 724 $p[0]
    Add-Disc 760 (240+40*$k) 300 $p[1]
    Write-Label @('播磨の海へ','京都・琵琶湖めぐり','神戸の山並み')[$k] 48 56 88 $p[2]
    Write-Label @('HARIMA COAST','BIWAKO WALK','ROKKO HILLS')[$k] 52 174 36 $p[2]
    Save-Art "poster$($k+1)"
}

# Opaque labels atlas (2048x2048).
New-Canvas 2048 2048 'f0f2f4'
# Priority seat interior sticker [0, 0, 1024, 256]
Add-Block 0 0 1024 256 '1868a8'
Write-Centered '優先座席' 0 12 720 144 $paper; Write-Centered 'Priority Seat' 0 178 720 52 $paper
foreach($i in 0..2){Add-Round (724+96*$i) 52 84 150 12 $paper; Add-Disc (766+96*$i) 86 32 '1868a8'; Add-Stroke (766+96*$i) 114 (766+96*$i) 160 30 '1868a8'}
# Door caution [0, 256, 1024, 256]
Add-Block 0 256 1024 256 'f5c016'
Write-Centered 'ドアにご注意' 220 268 780 110 $ink; Write-Centered 'Watch the doors' 220 420 780 48 $ink
Add-Disc 120 384 180 'd03020'; Add-Disc 120 384 148 $paper; Add-Stroke 70 334 170 434 18 'd03020'
# Toilet sign [0, 512, 1024, 512]
Add-Block 0 512 1024 512 '2a3442'
Add-Round 40 552 432 432 28 $paper; Add-Wheelchair 60 560 400 '2a3442' $paper
Write-Label 'お手洗' 520 570 116 $paper; Write-Label 'Toilet' 526 730 78 $paper; Write-Label '押ボタンを押してください' 526 856 40 $paper
# Car end plates (5 car variants of I12) at x=1024, y=0..960
$codes=@('クモハ224-109','クモハ225-109','モハ224-121','モハ225-613','モハ225-414')
$cars=@('8','1','2','4','7')
foreach($i in 0..4){
    $y=192*$i
    Add-Block 1024 $y 1024 192 '4f565e'
    Write-Centered $cars[$i] 1044 ($y+10) 180 118 $paper
    Add-Disc 1300 ($y+60) 76 'd8322a'; Add-Disc 1300 ($y+60) 58 $paper; Add-Stroke 1276 ($y+36) 1324 ($y+84) 9 'd8322a'
    Write-Label $codes[$i] 1380 ($y+56) 66 $paper
}
# Folding seat notice, engraved brass [0, 1024, 512, 178]
Add-Block 0 1024 512 178 'b59a63'
Write-Centered '補助いす' 10 1034 492 60 '3b2c1a'
Write-Centered '混雑時はご利用になれません' 10 1134 492 36 '3b2c1a'
# Door button panel [512, 1024, 366, 768]
Add-Block 512 1024 366 768 '3a3d40'
Write-Label 'ランプ点灯中' 540 1052 40 $paper; Write-Label 'ボタンを押せば' 540 1106 40 $paper; Write-Label 'ドアが開閉します。' 540 1160 34 $paper
Write-Label 'Press button' 540 1240 30 $paper; Write-Label 'when light is on' 540 1280 30 $paper; Write-Label 'to open and close door.' 540 1320 28 $paper
foreach($q in @(1420,'あける','Open','35c27a'),@(1590,'しめる','Close','d8485a')){
    Add-Round 540 $q[0] 310 140 70 'e6e6e2'; Add-Disc 610 ($q[0]+70) 112 '4a4d50'; Add-Disc 610 ($q[0]+70) 84 $q[3]
    Write-Label $q[1] 690 ($q[0]+26) 42 $ink; Write-Label $q[2] 690 ($q[0]+82) 34 $ink
}
# Fire extinguisher pictogram [896, 1024, 256, 256]
Add-Block 896 1024 256 256 'd2202a'
Add-Round 984 1100 76 156 26 $paper; Add-Block 1006 1066 32 34 $paper; Add-Stroke 1022 1070 1086 1056 12 $paper; Add-Stroke 1000 1080 958 1130 10 $paper; Add-Stroke 958 1130 958 1200 10 $paper
Save-Art 'labels'

# Clipped decals atlas (2048x2048 transparent).
New-ClearCanvas 2048 2048
# Side number plates: dark letters on a satin plate
foreach($i in 0..4){
    Add-Round 0 (128*$i+2) 1024 124 8 'c9cbc8'
    Write-Centered $codes[$i] 20 (128*$i+20) 984 84 '23262a'
}
# Depot and capacity [0, 640, 512, 128] middle cars, [512, 640, 512, 128] end cars
foreach($i in 0,1){
    Add-Round (512*$i) 642 508 124 8 'c9cbc8'
    Write-Centered @('近ホシ  定員146','近ホシ  定員133')[$i] (512*$i+10) 668 488 52 '23262a'
}
# Front set number 'I12' (white for dark windscreen corner) [1024, 192, 320, 128]
Write-Centered 'I12' 1024 196 320 112 'f2f4f8'
# Front car number '109' (dark for silver nose panel & electric coupler lid) [1024, 336, 320, 128]
Write-Centered '109' 1024 340 320 112 '222830'
# Front car number white '109' [1360, 336, 320, 128]
Write-Centered '109' 1360 340 320 112 'f0f4f8'
# Cab numbers low in the left front window [1024, 1184, 512, 96] and [1024, 1296, 512, 96]
Write-Centered 'Mc 224-109' 1024 1192 512 72 'f0f4f8'
Write-Centered 'Mc 225-109' 1024 1304 512 72 'f0f4f8'
# Wheelchair badge, green priority seat strip [1192, 496, 700, 128]
Add-Round 1024 496 152 152 10 '1868a8'; Add-Wheelchair 1024 496 152 $paper '1868a8'
Add-Block 1192 496 700 128 '2f9a5c'; Add-Block 1192 608 700 16 'd23a34'
Write-Label '優先座席' 1212 512 62 $paper; Write-Label 'Priority Seat' 1500 532 46 $paper
# Door leaf stickers: do not lean [1024, 1408, 128, 128], mind your fingers [1168, 1408, 128, 128]
Add-Round 1024 1408 128 128 10 'f4f4f0'; Add-Disc 1088 1472 108 'd23a34'; Add-Disc 1088 1472 84 'f4f4f0'; Add-Disc 1080 1446 20 $ink; Add-Stroke 1080 1460 1076 1500 16 $ink; Add-Stroke 1084 1464 1112 1452 8 $ink; Add-Stroke 1054 1440 1122 1504 10 'd23a34'
Add-Disc 1232 1472 126 'd23a34'; Add-Disc 1232 1472 98 'f4f4f0'; Add-Stroke 1214 1500 1222 1450 14 $ink; Add-Stroke 1230 1500 1236 1444 14 $ink; Add-Stroke 1246 1500 1250 1452 14 $ink; Add-Stroke 1192 1436 1272 1508 11 'd23a34'
# Outside door button text [1312, 1408, 236, 128]
Write-Label 'あける' 1424 1428 38 $ink; Write-Label 'Open' 1424 1482 32 $ink
# Floor wheelchair pictogram [1024, 672, 512, 512]
Add-Wheelchair 1024 672 512 'ffffff' 'clear'
# Speedometer dial (0-160 km/h) for cab [0, 1024, 400, 400]
Add-Disc 200 1224 392 '1c2228'
Add-Disc 200 1224 368 'eef1f4'
foreach($i in 0..32){
    $a=(225-$i*270/32)*[math]::PI/180; $l=$(if($i%4){.89}else{.80})
    Add-Stroke (200+176*[math]::Cos($a)) (1224-176*[math]::Sin($a)) (200+176*$l*[math]::Cos($a)) (1224-176*$l*[math]::Sin($a)) $(if($i%4){2}else{5}) '1c2228'
}
foreach($i in 0..8){$a=(225-$i*33.75)*[math]::PI/180; $s="$($i*20)"; $w=15*$s.Length; Write-Ink $s 'en' @((200+118*[math]::Cos($a)-$w/2),(1224-118*[math]::Sin($a)-13),$w,26) '1c2228'}
# Pressure gauge dial [420, 1024, 400, 400]
Add-Disc 620 1224 392 '1c2228'; Add-Disc 620 1224 368 'eef1f4'
foreach($i in 0..20){
    $a=(225-$i*270/20)*[math]::PI/180; $l=$(if($i%5){.88}else{.80})
    Add-Stroke (620+176*[math]::Cos($a)) (1224-176*[math]::Sin($a)) (620+176*$l*[math]::Cos($a)) (1224-176*$l*[math]::Sin($a)) $(if($i%5){2}else{5}) '1c2228'
}
Save-Art 'decals'
