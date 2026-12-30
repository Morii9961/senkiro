# Original printable graphics for Meitetsu 2000 series uSKY (4-car consist 2002F, standard white & royal blue livery).
# Zero commercial logos: no Centrair wordmark, no Meitetsu logo, no M emblem, no Series 2000 badge.
param([Parameter(Mandatory)][string]$OutputDir,[string]$FrameSheet)
. (Join-Path $PSScriptRoot '../common/artkit.ps1')
Read-Displays (Join-Path $PSScriptRoot 'displays.json')
if($FrameSheet){Save-FrameSheet $FrameSheet; return}
$rng=[Random]::new(20002026)
$paper='ffffff'
Save-DefaultFrames

# Tri-band headlamp texture: left third = cool-white HID (inner), middle = warm-white halogen, right = amber marker (outer).
New-Canvas 96 32 'ecf6ff'
Add-Block 32 0 32 32 'fff0c4'
Add-Block 64 0 32 32 'ffae38'
Save-Art 'head'

# Ocean-teal textured moquette matching Nagoya Railroad 2000 series cabin photographs.
New-Canvas 512 512 '1e5e78'
foreach($r in 0..31){
    $c = if($r % 2 -eq 0){'246b88'}else{'1a536c'}
    Add-Block 0 (16*$r) 512 16 $c
}
foreach($i in 0..14000){
    Add-Block $rng.Next(0,512) $rng.Next(0,512) $rng.Next(3,9) 2 @('2f7f9e','164960','388ca8','1c5a74')[$i%4]
}
Save-Art 'seat_cloth'

# Striped blue-grey aisle carpet / saloon floor pattern.
New-Canvas 1024 1024 '4b5968'
foreach($r in 0..31){
    $c = if($r % 4 -eq 0){'3b4a5a'}elseif($r % 4 -eq 2){'586878'}else{'495866'}
    Add-Block 0 (32*$r) 1024 32 $c
}
foreach($i in 0..16000){
    Add-Block $rng.Next(0,1024) $rng.Next(0,1024) 3 3 @('667788','344250','506070')[$i%3]
}
Save-Art 'floor_saloon'

# Pale light-grey architectural wood/laminate panel grain for saloon dado & luggage bays.
New-Canvas 512 512 'cfd4da'
foreach($i in 0..800){
    Add-Block $rng.Next(-160,512) $rng.Next(0,512) $rng.Next(80,360) $rng.Next(1,3) @('d8dde2','c4cad0','e0e4e8','bcc2c8')[$i%4]
}
Save-Art 'panel_grain'

# Opaque labels atlas (2048x2048): front/interior car numbers & neutral pictograms.
New-Canvas 2048 2048 'eceff2'
# [0, 0, 1024, 512] Toilet neutral sign
Add-Block 0 0 1024 512 '1a3464'
Add-Round 40 40 432 432 24 $paper; Add-Wheelchair 60 52 400 '1a3464' $paper
Write-Label 'お手洗' 520 74 112 $paper; Write-Label 'Toilet' 526 232 76 $paper; Write-Label '押してください' 526 356 44 'c8dcf8'
# [0, 512, 512, 256] Front cab glass car number plate: 2002 (deep navy capsule, crisp white numerals)
Add-Round 16 528 480 224 28 '142646'
Write-Centered '2002' 16 566 480 136 'f4f7fb'
# [512, 512, 512, 256] Front cab glass car number plate: 2102 (deep navy capsule, crisp white numerals)
Add-Round 528 528 480 224 28 '142646'
Write-Centered '2102' 528 566 480 136 'f4f7fb'
# [0, 768, 1024, 256] Luggage bay neutral notice
Add-Block 0 768 1024 256 '1a3464'
Write-Centered '荷物置場  Luggage Space' 0 806 1024 72 $paper
Write-Centered '大型手荷物にご利用ください  Large Baggage' 0 908 1024 44 'c8dcf8'
# [1024, 0..768, 1024, 192] Interior car number plates (cars 1-4)
$codes=@('ク2002','モ2052','モ2152','モ2102')
$cars=@('1','2','3','4')
foreach($i in 0..3){
    $y=192*$i
    Add-Block 1024 $y 1024 192 '163880'
    Write-Centered $cars[$i] 1044 ($y+14) 180 118 $paper
    Write-Label $codes[$i] 1280 ($y+56) 68 $paper
}
Save-Art 'labels'

# Transparent decals atlas (2048x2048): crisp side car numbers (no logos, no Centrair, no Series 2000 emblem).
New-ClearCanvas 2048 2048
$nums=@('2002','2052','2152','2102')
foreach($i in 0..3){
    $y=160*$i
    Write-Centered $nums[$i] 16 ($y+18) 460 112 '222b3a'
    # Car number 7-seg style indicator beside side LED (x=1024)
    Add-Round 1024 ($y+16) 144 128 10 '10141c'
    Write-Centered $cars[$i] 1024 ($y+26) 144 92 'ff5a28'
}
# Wheelchair window sticker [1024, 700, 180, 180]
Add-Round 1024 700 180 180 14 '143ea8'; Add-Wheelchair 1024 700 180 $paper '143ea8'
Save-Art 'decals'
