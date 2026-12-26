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

# Fabrics for 225-100 convertible seats: brown-beige textured moquette, priority blue-green pattern, floor & aisle.
New-Canvas 512 512 '6c5548'
foreach($i in 0..16000){Add-Block $rng.Next(0,512) $rng.Next(0,512) 2 $rng.Next(2,5) @('786052','5f493e','846a5a','554137')[$i%4]}
Save-Art 'moquette_plain'

New-Canvas 512 512 '7b6254'
foreach($i in 0..14000){Add-Block $rng.Next(0,512) $rng.Next(0,512) 2 $rng.Next(2,5) @('8a7060','6e5649','967b6a')[$i%3]}
foreach($r in 0..31){foreach($q in 0..15){
    $x=32*$q+$(if($r%2){16}else{0}); $y=16*$r
    $c=@('a88f7b','b69c87','947a67')[($r*3+$q*5)%3]
    foreach($dx in 0,-512){foreach($dy in 0,-512){Add-Round ($x+$dx+6) ($y+$dy+4) 20 8 3 $c}}
}}
Save-Art 'moquette_pattern'

New-Canvas 512 512 '2c5d72'
foreach($i in 0..14000){Add-Block $rng.Next(0,512) $rng.Next(0,512) 2 $rng.Next(2,5) @('356d84','254f62','3f7a92')[$i%3]}
foreach($r in 0..15){foreach($q in 0..15){Add-Disc (32*$q+16) (32*$r+16) 10 '5d9eb4'}}
Save-Art 'moquette_priority'

# 225-100 floor: warm grey terrazzo speckle + darker doorway pad.
New-Canvas 1024 1024 'a8a29a'
foreach($i in 0..24000){Add-Block $rng.Next(0,1024) $rng.Next(0,1024) $rng.Next(2,5) $rng.Next(2,5) @('b6b0a8','979188','c2bcb4','88827a')[$i%4]}
Save-Art 'floor'

New-Canvas 1024 1024 '8d8780'
foreach($i in 0..20000){Add-Block $rng.Next(0,1024) $rng.Next(0,1024) 2 2 @('9a948c','7f7972','a59f97')[$i%3]}
Save-Art 'aisle'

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
$codes=@('クモハ225-109','クモハ224-109','モハ224-121','モハ225-613','モハ225-414')
$cars=@('8','1','7','5','2')
foreach($i in 0..4){
    $y=192*$i
    Add-Block 1024 $y 1024 192 '4f565e'
    Write-Centered $cars[$i] 1044 ($y+10) 180 118 $paper
    Add-Disc 1300 ($y+60) 76 'd8322a'; Add-Disc 1300 ($y+60) 58 $paper; Add-Stroke 1276 ($y+36) 1324 ($y+84) 9 'd8322a'
    Write-Label $codes[$i] 1380 ($y+56) 66 $paper
}
# Auxiliary seat notice plate [0, 1024, 512, 256]
Add-Block 0 1024 512 256 'ece9e0'
Write-Centered '補助シート' 10 1044 492 78 '4a382c'
Write-Centered '混雑時はご利用できません' 10 1152 492 34 '555a60'
Save-Art 'labels'

# Clipped decals atlas (2048x2048 transparent).
New-ClearCanvas 2048 2048
# Side car codes (dark charcoal on brushed steel)
foreach($i in 0..4){
    $y=128*$i
    Write-Label $codes[$i] 16 ($y+20) 80 '2b3036'
    Write-Centered $cars[$i] (1024+160*$i) 0 156 126 $paper
}
# Front set number 'I12' (white for dark windscreen corner) [1024, 192, 320, 128]
Write-Centered 'I12' 1024 196 320 112 'f2f4f8'
# Front car number '109' (dark for silver nose panel & electric coupler lid) [1024, 336, 320, 128]
Write-Centered '109' 1024 340 320 112 '222830'
# Front car number white '109' [1360, 336, 320, 128]
Write-Centered '109' 1360 340 320 112 'f0f4f8'
# Wheelchair & priority window badges
Add-Round 1024 496 152 152 10 '1868a8'; Add-Wheelchair 1024 496 152 $paper '1868a8'
Add-Round 1192 496 420 152 10 '1868a8'; Write-Centered '優先座席' 1192 522 420 78 $paper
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
