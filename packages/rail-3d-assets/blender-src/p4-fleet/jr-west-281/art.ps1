# Original printable graphics for JR West 281 series (standard original livery).
# Strictly NO JR logos, NO Haruka red-circle pagoda emblems, NO Hello Kitty wrapping.
param([Parameter(Mandatory)][string]$OutputDir,[string]$FrameSheet)
. (Join-Path $PSScriptRoot '../common/artkit.ps1')
Read-Displays (Join-Path $PSScriptRoot 'displays.json')
if($FrameSheet){Save-FrameSheet $FrameSheet; return}
$rng=[Random]::new(2811994)
$paper='ffffff'
Save-DefaultFrames

# Dual-tone warm halogen headlamp texture: hot gold-white cores with warm amber rim (front_shinosaka_2012.jpg & quarter_kuha281.jpg).
New-Canvas 64 32 'ffde82'
Add-Block 6 6 20 20 'fff6d2'
Add-Block 32 0 32 32 'ffe89c'
Add-Block 38 6 20 20 'fffbe2'
Save-Art 'head'

# Ordinary car seat fabric: warm grey-brown moquette (JRW_series281_ordinarycar-inside.jpg).
New-Canvas 512 512 '6f635a'
foreach($r in 0..31){foreach($q in 0..31){
    $c = if(($r+$q)%2 -eq 0){'776a61'}else{'675b52'}
    Add-Block (16*$q) (16*$r) 16 16 $c
}}
foreach($i in 0..14000){Add-Block $rng.Next(0,512) $rng.Next(0,512) 2 2 @('80736a','5d5249','72655c')[$i%3]}
Save-Art 'seat_ord'

# Green car seat fabric: refined charcoal-grey velour (JRW_series281_greencar-inside.jpg).
New-Canvas 512 512 '4f5156'
foreach($i in 0..18000){Add-Block $rng.Next(0,512) $rng.Next(0,512) $rng.Next(2,4) $rng.Next(2,4) @('5a5c62','44464b','525459')[$i%3]}
Save-Art 'seat_green'

# Ordinary car warm tan-brown patterned floor (JRW_series281_ordinarycar-inside.jpg).
New-Canvas 1024 1024 '7b6242'
foreach($r in 0..15){foreach($q in 0..15){
    $c = if(($r+$q)%2 -eq 0){'836948'}else{'745c3e'}
    Add-Block (64*$q) (64*$r) 64 64 $c
}}
foreach($i in 0..20000){Add-Block $rng.Next(0,1024) $rng.Next(0,1024) 3 3 @('8e7452','695236','7d6445')[$i%3]}
Save-Art 'floor'

# Green car deep charcoal-brown carpet (JRW_series281_greencar-inside.jpg).
New-Canvas 1024 1024 '3b3430'
foreach($i in 0..22000){Add-Block $rng.Next(0,1024) $rng.Next(0,1024) 2 2 @('463e39','312b28','3f3834')[$i%3]}
Save-Art 'green_carpet'

# Interior wall wood / warm beige dado texture.
foreach($w in @(@('wood','b9b0a0',@('c2b9aa','afa696','c6beaf','a89f90')),@('wood_warm','9d968c',@('a7a096','928b82','aea79d','898279')))){
    New-Canvas 512 512 $w[1]
    foreach($i in 0..900){ Add-Block $rng.Next(-200,512) $rng.Next(0,512) $rng.Next(80,420) $rng.Next(1,3) $w[2][$i%4] }
    Save-Art $w[0]
}

# Opaque labels atlas (2048x2048).
New-Canvas 2048 2048 'eceef0'
# Toilet sign [0, 0, 1024, 512]
Add-Block 0 0 1024 512 '222836'
Add-Round 40 40 432 432 24 $paper; Add-Wheelchair 60 52 400 '222836' $paper
Write-Label 'お手洗' 520 70 116 $paper; Write-Label 'Toilet' 526 230 78 $paper; Write-Label '押してください' 526 356 44 $paper
# Car number plates (6 cars) at x=1024, y=0..1152
$codes=@('クロ280-1','モハ281-7','サハ281-7','サハ281-107','モハ281-8','クハ281-8')
$cars=@('1','2','3','4','5','6')
foreach($i in 0..5){
    $y=192*$i
    Add-Block 1024 $y 1024 192 '1e3566'
    Write-Centered $cars[$i] 1044 ($y+12) 180 120 $paper
    Write-Label $codes[$i] 1300 ($y+56) 64 $paper
}
Save-Art 'labels'

# Clipped decals atlas (2048x2048 transparent).
# Pure geometric livery marks (3x3 and 1x3 Strato Blue rounded squares) + small vehicle numbers only.
New-ClearCanvas 2048 2048
# 3x3 Strato Blue rounded-square geometric pattern [0, 0, 512, 512] (Saha281-7 / Kuro280-1 / Moha281-7)
for($row=0; $row -lt 3; $row++){
    for($col=0; $col -lt 3; $col++){
        Add-Round (18 + $col*164) (18 + $row*164) 144 144 22 '1f469c'
    }
}
# 1x3 Strato Blue vertical rounded-square pattern [544, 0, 180, 512] (Kuro280-1 front end beside crew door)
for($row=0; $row -lt 3; $row++){
    Add-Round 562 (18 + $row*164) 144 144 22 '1f469c'
}
# Small dark-blue side car codes [0, 560..1328]
foreach($i in 0..5){
    $y=560 + 128*$i
    Write-Label $codes[$i] 16 ($y+20) 64 '223456'
}
Save-Art 'decals'
