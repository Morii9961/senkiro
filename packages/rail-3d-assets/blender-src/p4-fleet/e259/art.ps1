# Original printable graphics for JR East E259 (2023 new livery, set Ne003).
# No SERIES E259 wordmarks, no N'EX logos, no company logos, no commercial ads.
param([Parameter(Mandatory)][string]$OutputDir,[string]$FrameSheet)
. (Join-Path $PSScriptRoot '../common/artkit.ps1')
Read-Displays (Join-Path $PSScriptRoot 'displays.json')
if($FrameSheet){Save-FrameSheet $FrameSheet; return}
$rng=[Random]::new(2592023)
$ink='181c22'; $paper='ffffff'
Save-DefaultFrames

# Dual-tone head lamp texture: left half = warm-white middle lamps, right half = cool-white upper lamp.
New-Canvas 64 32 'fff0c4'
Add-Block 32 0 32 32 'e8f4ff'
Save-Art 'head'

# Original Choshi / Boso coastal guide graphic for right-hand saloon LCD (no logos, no SERIES E259).
New-Canvas 1280 720 '162436'
Add-Block 0 0 1280 118 '181c22'
Add-Block 0 118 1280 12 'c41e28'
Write-Label '特急しおさい 3号  銚子行' 40 28 54 'ffffff'
Add-Block 0 130 1280 300 '7ab8dc'
Add-Block 0 280 1280 150 'b8dff2'
Add-Disc 980 220 110 'fff4d0'
$wave={param($y,$h,$f,$p,$c) $q=@(0,580); foreach($i in 0..40){$q+=@((32*$i),($y-$h*[math]::Sin($i*$f+$p)))}; Add-Poly ($q+@(1280,580)) $c}
& $wave 430 22 .16 .2 '285e8e'
& $wave 485 18 .22 1.4 '1c4670'
Add-Block 0 580 1280 140 'f4f5f7'
Write-Label '海と灯台の街、銚子へ。' 56 176 72 '142c44'
Write-Label 'BOSO COAST & INUBOSAKI LIGHTHOUSE' 60 272 32 '204464'
Write-Label '大型荷物置場は各車両のデッキ付近にございます。ダイヤル錠をご利用ください。' 48 632 30 '222832'
Save-Art 'lcd_ad'

# Ordinary car seat fabric: dark charcoal checkered moquette (E259 style).
New-Canvas 512 512 '23262b'
foreach($r in 0..15){foreach($q in 0..15){
    $c = if(($r+$q)%2 -eq 0){'2f333a'}else{'1c1f24'}
    Add-Block (32*$q) (32*$r) 32 32 $c
    if(($r+$q)%2 -eq 0){Add-Block (32*$q+6) (32*$r+6) 20 20 '383d46'}
}}
foreach($i in 0..10000){Add-Block $rng.Next(0,512) $rng.Next(0,512) 2 2 @('3f4550','1a1d22','2c3038')[$i%3]}
Save-Art 'seat_ord'

# Green car black leather texture (subtle grain).
New-Canvas 512 512 '191b1f'
foreach($i in 0..18000){Add-Block $rng.Next(0,512) $rng.Next(0,512) $rng.Next(2,4) $rng.Next(2,4) @('21242a','14161a','272b32')[$i%3]}
Save-Art 'seat_green'

# Ordinary car checkered floor pattern (light/mid grey checkerboard per E259 photos).
New-Canvas 1024 1024 'a6a8ac'
foreach($r in 0..15){foreach($q in 0..15){
    $c = if(($r+$q)%2 -eq 0){'a4a39e'}else{'73716c'}
    Add-Block (64*$q) (64*$r) 64 64 $c
}}
foreach($i in 0..18000){Add-Block $rng.Next(0,1024) $rng.Next(0,1024) 2 2 @('b3b2ad','66645f','8b8984')[$i%3]}
Save-Art 'floor'

# Green car dark checkered carpet.
New-Canvas 1024 1024 '4b433b'
foreach($r in 0..15){foreach($q in 0..15){
    $c = if(($r+$q)%2 -eq 0){'62574c'}else{'463e36'}
    Add-Block (64*$q) (64*$r) 64 64 $c
}}
foreach($i in 0..16000){Add-Block $rng.Next(0,1024) $rng.Next(0,1024) 2 2 @('6b6055','3c352e')[$i%2]}
Save-Art 'green_carpet'

# Wood grain in three tones: dark bays of the luggage racks, pale dado, warm Green car walls.
foreach($w in @(@('wood','6b4a33',@('7a573d','5d3f2a','815c41','533825')),@('wood_light','b79d7e',@('c0a788','ad9273','c6ae90','a68b6c')),@('wood_warm','c08a45',@('ca9550','b57f3b','d09d5a','ad7734')))){
    New-Canvas 512 512 $w[1]
    foreach($i in 0..900){ Add-Block $rng.Next(-200,512) $rng.Next(0,512) $rng.Next(80,420) $rng.Next(1,3) $w[2][$i%4] }
    Save-Art $w[0]
}

# Opaque labels atlas (2048x2048).
New-Canvas 2048 2048 'eceef0'
# Toilet sign [0, 0, 1024, 512]
Add-Block 0 0 1024 512 '22262e'
Add-Round 40 40 432 432 24 $paper; Add-Wheelchair 60 52 400 '22262e' $paper
Write-Label 'お手洗' 520 70 116 $paper; Write-Label 'Toilet' 526 230 78 $paper; Write-Label '押してください' 526 356 44 $paper
# Baggage rack lock instruction [0, 512, 1024, 256]
Add-Block 0 512 1024 256 '262a32'
Write-Centered '荷物置場  Baggage Space' 0 536 1024 72 $paper
Write-Centered 'ダイヤル錠をご使用ください  Use dial lock' 0 638 1024 44 'd0d6de'
# Car number plates (5 car variants of Ne003) at x=1024, y=0..960
$codes=@('クハE258-3','モハE258-3','モハE259-3','モハE259-503','クロE259-3')
$cars=@('1','2','3','5','6')
foreach($i in 0..4){
    $y=192*$i
    Add-Block 1024 $y 1024 192 '282d36'
    Write-Centered $cars[$i] 1044 ($y+12) 180 120 $paper
    Add-Disc 1300 ($y+60) 76 'c41e28'; Add-Disc 1300 ($y+60) 58 $paper; Add-Stroke 1276 ($y+36) 1324 ($y+84) 9 'c41e28'
    Write-Label $codes[$i] 1380 ($y+56) 64 $paper
}
Save-Art 'labels'

# Clipped decals atlas (2048x2048 transparent).
New-ClearCanvas 2048 2048
# Side car codes (dark charcoal on polar white lower body)
foreach($i in 0..4){
    $y=128*$i
    Write-Label $codes[$i] 16 ($y+20) 76 '262a30'
    Write-Centered $cars[$i] (1024+160*$i) 0 156 126 $paper
}
# Wheelchair window badge [1024, 256, 180, 180]
Add-Round 1024 256 180 180 12 '1664a6'; Add-Wheelchair 1024 256 180 $paper '1664a6'
# Floor wheelchair pictogram [1024, 480, 512, 512]
Add-Wheelchair 1024 480 512 'ffffff' 'clear'
# Set number Ne003 (white for dark front windscreen corner) [1024, 1024, 384, 128]
Write-Centered 'Ne003' 1024 1030 384 104 'f0f4f8'
Save-Art 'decals'
