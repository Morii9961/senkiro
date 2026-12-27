# Original printable graphics for the JR East E353 series. No JR logo, company mark or E353 emblem.
# -FrameSheet <file> draws every frame of displays.json on one review sheet and stops.
param([Parameter(Mandatory)][string]$OutputDir,[string]$FrameSheet)
. (Join-Path $PSScriptRoot '../common/artkit.ps1')
Read-Displays (Join-Path $PSScriptRoot 'displays.json')
if($FrameSheet){Save-FrameSheet $FrameSheet; return}
$rng=[Random]::new(3530)
Save-DefaultFrames

# Lit white LED headlamp texture (6 subtle stacked LED spots vertically inside each unit).
New-Canvas 64 128 '0a0e14'
foreach($i in 0..5){
    $y=12+$i*20
    Add-Disc 32 $y 22 'dceaff'
    Add-Disc 32 $y 14 'f5faff'
}
Save-Art 'head'

# Standard car moquette: Azusa blue ripple horizontal woven stripes (sampled from inside_std.jpg).
New-Canvas 512 512 '3d5e96'
for($y=0;$y -lt 512;$y+=2){
    $band=($y % 64)
    $base=if($band -lt 14){'5b80ba'}elseif($band -lt 26){'4a6ca4'}elseif($band -lt 42){'36548a'}else{'6f92c8'}
    Add-Block 0 $y 512 2 $base
}
foreach($i in 0..14000){
    $c=@('4e73b0','304c7e','7e9fd2','6286bf')[$i%4]
    Add-Block $rng.Next(0,512) $rng.Next(0,512) $rng.Next(3,12) 1 $c
}
Save-Art 'moquette_std'

# Green Car moquette: deep burgundy / crimson fine woven pattern (sampled from inside_green.jpg).
New-Canvas 512 512 '4b222c'
foreach($i in 0..16000){
    $c=@('5c2834','3d1a22','6d2f3c','8b3646')[$i%4]
    Add-Block $rng.Next(0,512) $rng.Next(0,512) $rng.Next(2,6) 2 $c
}
for($r=0;$r -lt 32;$r++){
    for($q=0;$q -lt 32;$q++){
        $x=$q*16+$(if($r%2){8}else{0}); $y=$r*16
        Add-Disc $x $y 4 '923a48'
    }
}
Save-Art 'moquette_green'

# Standard car floor: light cool-grey fine speckled vinyl (from inside_std.jpg).
New-Canvas 1024 1024 'c2c5c8'
foreach($i in 0..28000){
    $c=@('cfd2d5','b4b8bc','d8dade','a7acb1')[$i%4]
    Add-Block $rng.Next(0,1024) $rng.Next(0,1024) $rng.Next(1,4) $rng.Next(1,4) $c
}
Save-Art 'floor_std'

# Green Car red aisle carpet: woven crimson wool texture (from inside_green.jpg).
New-Canvas 512 512 '9e1d26'
foreach($i in 0..18000){
    $c=@('b0232d','8b1820','be2b35','7c141c')[$i%4]
    Add-Block $rng.Next(0,512) $rng.Next(0,512) $rng.Next(1,3) $rng.Next(2,5) $c
}
Save-Art 'carpet_red'

# Original Shinshu Alps travel poster (no commercial logos or real ads).
New-Canvas 1024 720 '1f3558'
Add-Block 0 0 1024 410 '4a75ab'
Add-Disc 780 185 170 'fff2cf'
Add-Poly @(0,520,160,310,330,420,520,250,710,390,890,280,1024,410,1024,720,0,720) 'dfe7f2'
Add-Poly @(0,560,210,390,410,490,620,340,860,460,1024,380,1024,720,0,720) '5a76a8'
Add-Poly @(0,600,260,510,560,540,830,485,1024,530,1024,720,0,720) '2e4870'
Write-Label '信州の山なみへ' 54 56 64 'f7f5ee'
Write-Label 'SHINSHU ALPS JOURNEY' 58 138 28 'dce5f4'
Save-Art 'poster1'

# Generic driving cab glass-cockpit monitors (left speedometer/ATC, right TIMS/car status).
New-Canvas 512 384 '12161d'
Add-Block 12 12 488 360 '0b0e14'
Add-Block 18 18 476 42 '1e304e'
Write-Ink '速度 / ATC' 'jp' @(28,25,130,28) 'dce6f6'
Write-Ink '110' 'en' @(90,108,180,108) '6ef0a4'
Write-Ink 'km/h' 'enr' @(280,174,80,32) '9cb0c8'
Add-Block 40 250 432 22 '252b36'
Add-Block 40 250 280 22 '3d84f0'
Add-Block 40 295 432 54 '19202b'
Write-Ink 'BC  480 kPa   MR  820 kPa' 'enr' @(58,310,396,24) 'c8d4e4'
Save-Art 'cab_mfd_l'

New-Canvas 512 384 '12161d'
Add-Block 12 12 488 360 '0b0e14'
Add-Block 18 18 476 42 '1e304e'
Write-Ink '編成モニタ  9両' 'jp' @(28,25,210,28) 'dce6f6'
for($i=0;$i -lt 9;$i++){
    $x=24+$i*52
    Add-Round $x 96 46 66 4 $(if($i -eq 8){'2b507e'}else{'243548'})
    Write-Ink "$($i+4)" 'en' @(($x+10),112,26,32) 'eef2f8'
    Add-Block ($x+8) 172 30 14 '32c46a'
}
Add-Block 24 218 464 128 '171e28'
Write-Ink '架線 1500V   SIV 正常' 'jp' @(44,240,340,28) 'c6d4e6'
Write-Ink '空調 自動    戸閉 完了' 'jp' @(44,288,340,28) '7ee8a4'
Save-Art 'cab_mfd_r'

# Clean exterior decals atlas (2048x2048 transparent): car numbers, generic accessibility & green-car clover, no JR/E353 marks.
New-ClearCanvas 2048 2048
$nums=@('12','10','9','8','5')
for($i=0;$i -lt $nums.Count;$i++){
    $x=$i*320
    Add-Round ($x+16) 16 280 280 18 'f2f4f7'
    Add-Round ($x+26) 26 260 260 12 '1c222d'
    $n=$nums[$i]
    Write-Ink $n 'en' @(($x+$(if($n.Length -eq 2){46}else{92})),68,$(if($n.Length -eq 2){220}else{128}),176) 'f5f7fb'
}
# Wheelchair pictogram tile [0, 340, 280, 280]
Add-Round 16 356 248 248 24 '1b57a8'
Add-Wheelchair 36 376 208 'f7f9fc' '1b57a8'
# Generic four-leaf clover (Green Car class pictogram, no operator logo) [320, 340, 280, 280]
foreach($q in @(-1,-1),@(1,-1),@(-1,1),@(1,1)){
    Add-Disc (460+$q[0]*42) (480+$q[1]*42) 92 '1d9a4a'
}
Add-Block 452 480 16 96 '1d9a4a'
# Non-smoking sign [640, 340, 280, 280]
Add-Disc 780 480 220 'd82b2b'
Add-Disc 780 480 176 'f5f6f8'
Add-Block 704 468 122 24 '26282e'
Add-Block 832 468 24 24 'd82b2b'
Add-Stroke 702 402 858 558 22 'd82b2b'
# Saloon car-end door header plaques (no logos)
Add-Round 16 680 420 140 12 '1c2432'
Write-Ink '12  指定席' 'jp' @(36,712,380,76) 'f5f7fb'
Add-Round 480 680 420 140 12 '1c2432'
Write-Ink '9  グリーン車' 'jp' @(500,712,380,76) '70e898'
Save-Art 'decals'
