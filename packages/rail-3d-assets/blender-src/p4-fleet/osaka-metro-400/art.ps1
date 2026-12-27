# Original printable graphics for the Osaka Metro 400 series (Chuo Line).
# No Osaka Metro spiral M logo, Expo 2025 headmark or commercial advertising is drawn.
# -FrameSheet <file> draws every frame of displays.json on one review sheet and stops.
param([Parameter(Mandatory)][string]$OutputDir,[string]$FrameSheet)
. (Join-Path $PSScriptRoot '../common/artkit.ps1')
Read-Displays (Join-Path $PSScriptRoot 'displays.json')
if($FrameSheet){Save-FrameSheet $FrameSheet; return}
$rng=[Random]::new(4000)
Save-DefaultFrames

# Lit white circular LED projector texture (clean round emitter cell)
New-Canvas 128 128 '0a0e12'
Add-Disc 64 64 114 '9fb2c4'
Add-Disc 64 64 96 'dcecff'
Add-Disc 64 64 72 'ffffff'
Save-Art 'head'

# Multi-tone green micro-dot moquette for 5-seat long bench (matches inside_5long_402-07.jpg).
# UV X spans 0..1 across the 5 seats so each passenger seat gets a distinct green shade.
New-Canvas 512 512 '38a85c'
$gShades=@('88c632','3ea84f','1ca080','98c83c','4cb858')
for($s=0;$s -lt 5;$s++){
    $x0=[int]($s*512/5)
    $x1=[int](($s+1)*512/5)
    $base=$gShades[$s]
    Add-Block $x0 0 ($x1-$x0) 512 $base
    $light=Get-Mix $base 'e8f6e0' 0.24
    $dark=Get-Mix $base '143020' 0.22
    for($y=0;$y -lt 512;$y+=8){
        for($x=$x0;$x -lt $x1;$x+=8){
            $ox=$(if(($y/8)%2){4}else{0})
            Add-Disc ($x+$ox) $y 3 $(if((($x+$y)/8)%3 -eq 0){$light}else{$dark})
        }
    }
}
Save-Art 'moquette_green'

# Multi-tone priority blue micro-dot moquette for 3-seat priority bench (matches inside_priority_408-07.jpg).
New-Canvas 512 512 '1e4db0'
$bShades=@('1c44a8','2ea4e2','1e4ab2')
for($s=0;$s -lt 3;$s++){
    $x0=[int]($s*512/3)
    $x1=[int](($s+1)*512/3)
    $base=$bShades[$s]
    Add-Block $x0 0 ($x1-$x0) 512 $base
    $light=Get-Mix $base 'dcecff' 0.22
    $dark=Get-Mix $base '0c1e4a' 0.22
    for($y=0;$y -lt 512;$y+=8){
        for($x=$x0;$x -lt $x1;$x+=8){
            $ox=$(if(($y/8)%2){4}else{0})
            Add-Disc ($x+$ox) $y 3 $(if((($x+$y)/8)%3 -eq 0){$light}else{$dark})
        }
    }
}
Save-Art 'moquette_blue'

# Cool slate-grey fine micro-check woven moquette for car 4 (408) 1+1 fixed transverse seats.
New-Canvas 512 512 '808e98'
foreach($i in 0..16000){
    $c=@('788690','8d9ca6','6c7c88','9aa6ae')[$i%4]
    Add-Block $rng.Next(0,512) $rng.Next(0,512) $rng.Next(2,5) $rng.Next(2,5) $c
}
for($y=0;$y -lt 512;$y+=16){
    Add-Block 0 $y 512 1 '667882'
}
Save-Art 'moquette_cross'

# 3-column longitudinal checkerboard anti-slip vinyl floor (matches inside_long_402-07.jpg).
New-Canvas 1024 1024 'adb2b8'
$cols=3; $rows=8
$cw=1024.0/$cols; $rh=1024.0/$rows
for($r=0;$r -lt $rows;$r++){
    for($c=0;$c -lt $cols;$c++){
        $col=$(if(($r+$c)%2 -eq 0){'b6bac0'}else{'9ca2a8'})
        Add-Block ([int]($c*$cw)) ([int]($r*$rh)) ([int]$cw+1) ([int]$rh+1) $col
    }
}
foreach($i in 0..24000){
    $c=@('c4c8ce','8e949c','d0d4d8','7e848c')[$i%4]
    Add-Block $rng.Next(0,1024) $rng.Next(0,1024) $rng.Next(1,3) $rng.Next(1,3) $c
}
Save-Art 'floor_om400'

# Driving cab center speedometer / ATC / air-pressure LCD (landscape 16:10, matches cab_409-07.jpg).
New-Canvas 512 320 '12161c'
Add-Block 10 10 492 300 '0c1015'
Add-Block 16 16 392 34 '1c2d42'
Write-Ink '速度  ATC 70' 'jp' @(26,20,170,24) 'dce8f5'
Add-Disc 130 164 156 '263648'
Add-Disc 130 164 134 '101820'
Write-Ink '45' 'en' @(88,118,84,68) '6ef0a4'
Write-Ink 'km/h' 'enr' @(104,192,52,20) '9ab0c8'
Add-Block 236 68 154 20 '222b36'
Add-Block 236 68 106 20 '28a86a'
Write-Ink 'MR  780 kPa' 'enr' @(240,94,120,20) 'b8c8da'
Add-Block 236 130 154 20 '222b36'
Add-Block 236 130 58 20 'e8a828'
Write-Ink 'BC  210 kPa' 'enr' @(240,156,120,20) 'b8c8da'
Add-Block 236 202 162 88 '18202a'
Write-Ink '力行 N' 'jp' @(248,214,88,24) '7ee8a4'
Write-Ink '戸閉完了' 'jp' @(248,250,108,24) '7ee8a4'
# Right vertical backlit ATC tile column
for($i=0;$i -lt 5;$i++){
    $y=18+$i*56
    Add-Round 422 $y 72 46 6 $(if($i -eq 1){'008e4b'}elseif($i -eq 3){'d48418'}else{'202c38'})
    Write-Ink (@('ATO','ATC','扉閉','抑速','非常')[$i]) 'jp' @(434,($y+11),48,22) 'eef4f8'
}
Save-Art 'cab_mfd_l'

# Driving cab right-wing 6-car TIMS consist monitor (landscape 16:10).
New-Canvas 512 320 '12161c'
Add-Block 10 10 492 300 '0c1015'
Add-Block 16 16 480 34 '1c2d42'
Write-Ink '車両情報  6両編成' 'jp' @(28,20,230,24) 'dce8f5'
$cars=@('406','401','408','403','402','409')
for($i=0;$i -lt 6;$i++){
    $x=24+$i*78
    Add-Round $x 74 68 78 6 $(if($i -eq 0){'26547e'}else{'203040'})
    Write-Ink $cars[$i] 'en' @(($x+10),88,48,26) 'f2f6fa'
    Add-Block ($x+10) 128 48 14 $(if($i -eq 2){'8ca0b4'}else{'00a85c'})
}
Add-Block 24 180 464 110 '18202a'
Write-Ink '架線 750V DC   集電 正常' 'jp' @(44,200,320,26) 'c8d6e6'
Write-Ink '空調 自動      戸閉 完了' 'jp' @(44,244,320,26) '7ee8a4'
Save-Art 'cab_mfd_r'

# Upper-right rugged tablet (timetable display, no brand logo).
New-Canvas 512 320 '1c2026'
Add-Block 16 16 480 288 'f2f4f7'
Add-Block 16 16 480 44 '009358'
Write-Ink '平日  普通  学研奈良登美ヶ丘' 'jp' @(28,24,360,28) 'ffffff'
Write-Ink '本町  12:09 発' 'jp' @(32,84,260,36) '1c2228'
Add-Block 28 136 456 3 'aeb6be'
Write-Ink '堺筋本町  12:10' 'jp' @(32,158,240,30) '2c343c'
Write-Ink '谷町四丁目 12:12' 'jp' @(32,204,240,30) '2c343c'
Write-Ink '長田      12:24' 'jp' @(32,250,240,30) '2c343c'
Save-Art 'cab_tablet'

# Clean transparent 2048x2048 decal atlas (alpha-clipped). NO Osaka Metro spiral M, NO Expo headmark.
New-ClearCanvas 2048 2048

# Row 0: dark charcoal side car numbers for high contrast on silver body [0/400/800/1200, 0, 384, 160]
# plus crisp white 406-01 [1600, 0, 384, 160] for the glossy black front nose apron.
$cNums=@('406-01','401-01','408-01','402-01')
for($i=0;$i -lt $cNums.Count;$i++){
    $x=$i*400
    Write-Ink $cNums[$i] 'en' @(($x+16),22,352,116) '2b323a'
}
Write-Ink '406-01' 'en' @(1616,22,352,116) 'f6f8fa'

# Fine perforated louvered pedestal texture for car 4 (408) single cross seats (matches inside_cross_408-07.jpg)
New-Canvas 512 256 'd6dade'
for($row=0;$row -lt 10;$row++){
    $ry=26+$row*20
    $ox=$(if($row%2){8}else{0})
    for($col=0;$col -lt 18;$col++){
        $rx=20+$col*26+$ox
        if($rx+16 -lt 496){ Add-Round $rx $ry 16 6 2 '262c32' }
    }
}
Add-Block 0 0 512 10 'e4e8ec'
Add-Block 0 246 512 10 'c2c8ce'
Save-Art 'pedestal_vent'

# Row 1: door & side pictograms
# [0, 192, 256, 256] White wheelchair icon on transparent bg (for blue door leaf)
Add-Wheelchair 24 216 208 'f6f8fa' 'clear'
# [280, 192, 256, 256] White stroller/pram icon on transparent bg (for blue door leaf)
Add-Pram 304 216 208 'f6f8fa' 'clear'
# [560, 192, 256, 256] Blue priority seat square sticker (for window/jamb)
Add-Round 572 204 232 232 20 '1a46b8'
Add-Round 580 212 216 216 14 '1a46b8'
Write-Ink '優先座席' 'jp' @(594,228,188,50) 'ffffff'
Write-Ink 'Priority Seat' 'en' @(596,288,184,28) 'dbe8ff'
Add-Wheelchair 602 326 88 'ffffff' '1a46b8'
Add-Pram 700 326 88 'ffffff' '1a46b8'

# [840, 192, 256, 256] White seated-person icon on transparent bg (for car 4 408 grey door leaves)
Add-Disc 968 244 48 'f6f8fa'
Add-Stroke 964 274 964 338 28 'f6f8fa'
Add-Stroke 964 338 1018 338 26 'f6f8fa'
Add-Stroke 1018 338 1026 402 22 'f6f8fa'
Add-Stroke 932 278 932 362 12 'f6f8fa'
Add-Stroke 932 362 1002 362 12 'f6f8fa'

# [1120, 192, 256, 256] Blue wheelchair/stroller jamb badge
Add-Round 1136 208 224 224 20 '1a46b8'
Add-Wheelchair 1152 220 96 'ffffff' '1a46b8'
Add-Pram 1248 318 96 'ffffff' '1a46b8'

# Row 2: [0, 480, 512, 256] Car 4 green wheelchair/stroller floor mat with yellow edge
Add-Block 0 480 512 256 '00a85c'
Add-Block 0 480 512 34 'f2d200'
Add-Wheelchair 64 532 164 'f6f8fa' '00a85c'
Add-Pram 284 532 164 'f6f8fa' '00a85c'

# [540, 480, 256, 256] Yellow/green standard door floor mat + yellow HV triangle [820, 480, 128, 128]
Add-Block 540 480 256 256 '00a85c'
Add-Block 540 480 256 44 'f2d200'
Add-Poly @(884,492,940,596,828,596) 'f2c814'
Write-Ink '!' 'en' @(874,526,20,54) '181c20'

Save-Art 'decals'
