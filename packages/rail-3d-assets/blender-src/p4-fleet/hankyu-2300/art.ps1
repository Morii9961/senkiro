# Original printable graphics for the Hankyu 2300 series (2nd gen). No company marks or PRiVACE logos.
# -FrameSheet <file> draws every frame of displays.json on one review sheet and stops.
param([Parameter(Mandatory)][string]$OutputDir,[string]$FrameSheet)
. (Join-Path $PSScriptRoot '../common/artkit.ps1')
Read-Displays (Join-Path $PSScriptRoot 'displays.json')
if($FrameSheet){Save-FrameSheet $FrameSheet; return}
$rng=[Random]::new(2300)
Save-DefaultFrames

# ---- Exterior car number atlas (2048x2048 alpha-clipped) ----
New-ClearCanvas 2048 2048
$nums = @{'2300'=@(0,0); '2400'=@(1024,0); '2800'=@(0,336); '2900'=@(1024,336); '2450'=@(0,672)}
foreach($n in $nums.Keys){
    $ox,$oy=$nums[$n]
    Write-Ink $n 'en' @(($ox+80),($oy+54),864,220) 'f1f0ea'
}
Add-Poly @(1048,712,1212,712,1130,852) 'f1f0ea'
Save-Art 'decals'

# ---- PRiVACE car 2350 standalone decals ----
New-ClearCanvas 2048 2048
Write-Ink '2350' 'en' @(80,30,860,180) 'f1f0ea'
Save-Art 'privace_decals'

# ---- Saloon wood grain (warm orange-ochre for general cars, dark walnut for PRiVACE) ----
function Add-Grain($base,$tones,$n,$w,$h){
    New-Canvas $w $h $base
    foreach($i in 1..$n){
        $x=$rng.Next(0,$w); $t=$rng.Next(1,7); $c=$tones[$rng.Next(0,$tones.Count)]
        $b=[Drawing.SolidBrush]::new([Drawing.Color]::FromArgb($rng.Next(26,96),[Drawing.ColorTranslator]::FromHtml("#$c")))
        $a=$rng.Next(0,$h); $l=$rng.Next([int]($h*.25),$h)
        foreach($dx in 0,(-$w)){foreach($dy in 0,(-$h)){$g.FillRectangle($b,$x+$dx,$a+$dy,$t,$l)}}
        $b.Dispose()
    }
}
Add-Grain 'c28a48' @('ab7536','d19e5c','9c6930','dcb173','b88242') 900 1024 1024
Save-Art 'wood'
Add-Grain '6b452d' @('593824','7c5238','4d2f1e','8a5e41','64402a') 900 1024 1024
Save-Art 'wood_dark'

# ---- Velour seat fabrics (olive-moss green for general cars, muted priority mauve) ----
foreach($v in @('velour','345922','3d6828','2c4c1d','254118'),@('velour_priority','7a6674','85707f','6d5b68','62505d')){
    New-Canvas 512 512 $v[1]
    foreach($i in 0..16000){Add-Block $rng.Next(0,512) $rng.Next(0,512) 1 $rng.Next(2,6) $v[2+$i%3]}
    Save-Art $v[0]
}
New-Canvas 512 512 '3a5e27'
foreach($i in 0..12000){Add-Block $rng.Next(0,512) $rng.Next(0,512) 1 $rng.Next(2,5) @('446b2f','315120','3f652b')[$i%3]}
foreach($r in 0..31){foreach($q in 0..15){
    $x=32*$q+$(if($r%2){16}else{0}); $y=16*$r
    $c=@('6a8e4e','739856','628447')[($r*3+$q*5)%3]
    foreach($dx in 0,-512){foreach($dy in 0,-512){Add-Poly @(($x+$dx+16),($y+$dy+3),($x+$dx+29),($y+$dy+16),($x+$dx+16),($y+$dy+29),($x+$dx+3),($y+$dy+16)) $c}}
}}
Save-Art 'velour_dot'

# ---- Floors & PRiVACE striped carpet ----
New-Canvas 1024 1024 '7c716f'
foreach($i in 0..26000){Add-Block $rng.Next(0,1024) $rng.Next(0,1024) $rng.Next(1,4) $rng.Next(1,4) @('867b79','716765','8f8482','695f5d')[$i%4]}
Save-Art 'floor'

New-Canvas 1024 1024 'b6aba2'
foreach($r in 0..5){foreach($q in 0..5){
    $s=1024/6
    Add-Block ($q*$s) ($r*$s) $s $s @('bbb1a8','b1a69d','c0b6ae','b6aba3')[$rng.Next(0,4)]
}}
foreach($i in 0..20000){Add-Block $rng.Next(0,1024) $rng.Next(0,1024) 2 2 @('c4bbb3','a99e95','beb4ac','afa49b')[$i%4]}
foreach($q in 0..5){Add-Block ($q*1024/6) 0 3 1024 '92867e'; Add-Block 0 ($q*1024/6) 1024 3 '92867e'}
Save-Art 'aisle'

New-Canvas 512 512 '594c3d'
foreach($i in 0..31){
    $y=$i*16
    Add-Block 0 $y 512 4 @('6b5c47','4e4234','7d6b4f','55493a')[$i%4]
    Add-Block 0 ($y+8) 512 2 '8a7554'
}
foreach($i in 0..8000){Add-Block $rng.Next(0,512) $rng.Next(0,512) 2 1 @('665745','4a3e31','75644a')[$i%3]}
Save-Art 'carpet'

# ---- Original travel posters ----
foreach($k in 0..2){
    $p=@(@('1c4430','d9b45a','f6f0de'),@('5b2331','e9d9b8','ffffff'),@('22466a','e8895a','fbf5e8'))[$k]
    New-Canvas 1456 1028 $p[0]
    Add-Disc 1060 (330+70*$k) 440 $p[1]
    foreach($i in 0..5){
        $pen=[Drawing.Pen]::new([Drawing.ColorTranslator]::FromHtml("#$($p[2])"),(20-2*$i))
        $g.DrawBezier($pen,0,(640+70*$i),(420+40*$k),(450+60*$i),(820-60*$k),(860+40*$i),1456,(600+70*$i)); $pen.Dispose()
    }
    Write-Label @('京都へ、ゆったりと。','竹林の朝','桂川の風')[$k] 60 60 112 $p[2]
    Write-Label @('KYOTO EXPRESS','MORNING BAMBOO','KATSURA BREEZE')[$k] 66 210 52 $p[2]
    Save-Art "poster$($k+1)"
}

# ---- Lit lens texture: warm-cool white (top LEDs) left half, pure cool white (lower marker strip) right half ----
New-Canvas 64 32 'f7f4e8'
Add-Block 32 0 32 32 'f4f8ff'
Save-Art 'head'

# ---- Driving cab wide LCDs (after cab_2302.jpg) ----
# Left monitor: 8-car status table
New-Canvas 1024 768 '1a2442'
Add-Block 0 0 1024 54 '2f4d8a'
Write-Label '車両状態  Train Status' 28 12 30 'ffffff'
foreach($c in 0..7){
    $x = 64 + $c * 114
    Add-Block $x 88 102 64 '3b62ad'
    Write-Centered "$($c+1)" $x 102 102 34 'ffffff'
}
foreach($r in 0..5){
    $y = 178 + $r * 86
    Add-Block 28 $y 968 62 '24345c'
    $lbl = @('扉状態','空調','VVVF/SIV','ブレーキ','照明','電源')[$r]
    Write-Label $lbl 40 ($y+14) 24 'cbd8f0'
    foreach($c in 0..7){
        $x = 180 + $c * 100
        $col = if($r -eq 2 -and ($c -eq 1 -or $c -eq 5)){'3dc963'}elseif($r -eq 3){'3ba3f0'}else{'2f9e59'}
        Add-Round $x ($y+12) 78 38 6 $col
    }
}
Save-Art 'monitor'

# Right monitor: digital speedometer LCD (stopped at Osaka-umeda, 0 km/h)
New-Canvas 1024 768 '142138'
Add-Block 0 0 1024 54 '253f6e'
Write-Label '速度計  Speed' 28 12 30 'ffffff'
# Circular arc gauge
$cx=512; $cy=415; $rad=245
for($i=0; $i -le 26; $i++){
    $ang = (225 - $i * 270 / 26) * [math]::PI / 180
    $x0 = $cx + ($rad-22)*[math]::Cos($ang); $y0 = $cy - ($rad-22)*[math]::Sin($ang)
    $x1 = $cx + $rad*[math]::Cos($ang); $y1 = $cy - $rad*[math]::Sin($ang)
    Add-Stroke $x0 $y0 $x1 $y1 $(if($i%2 -eq 0){6}else{3}) $(if($i -ge 22){'eb4438'}else{'dce8fa'})
}
Write-Centered '0' 352 330 320 148 'ffffff'
Write-Centered 'km/h' 430 500 164 42 'a8c4eb'
Add-Round 100 620 260 88 10 '213961'
Write-Centered 'BC  0 kPa' 100 644 260 36 'd8e8fa'
Add-Round 664 620 260 88 10 '213961'
Write-Centered 'MR 780 kPa' 664 644 260 36 'd8e8fa'
Save-Art 'speed'
