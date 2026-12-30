# Original printable graphics for Hakodate City Tram type 9600 (9601A+9601B).
# Zero trademark logos ("らっくる号"), zero bureau crests, zero commercial advertisements.
param([Parameter(Mandatory)][string]$OutputDir,[string]$FrameSheet)
. (Join-Path $PSScriptRoot '../common/artkit.ps1')
Read-Displays (Join-Path $PSScriptRoot 'displays.json')
if($FrameSheet){Save-FrameSheet $FrameSheet; return}
$rng=[Random]::new(9600)
Save-DefaultFrames

# ---- Exterior decals atlas (2048x2048 alpha-clipped: car numbers + entrance/exit marks only) ----
New-ClearCanvas 2048 2048
# 9601A & 9601B white car numbers (for front blue fascia & side cheeks)
Write-Ink '9601A' 'en' @(64, 48, 896, 200) 'f4f6fa'
Write-Ink '9601B' 'en' @(1088, 48, 896, 200) 'f4f6fa'
# Clean white door labels: 入口 (entrance) and 出口 (exit)
Write-Ink '入口' 'jp' @(64, 340, 440, 180) 'f4f6fa'
Write-Ink '出口' 'jp' @(580, 340, 440, 180) 'f4f6fa'
# Subtle neutral dark car number for light surfaces if needed
Write-Ink '9601A' 'en' @(64, 620, 896, 200) '2c3556'
Write-Ink '9601B' 'en' @(1088, 620, 896, 200) '2c3556'
Save-Art 'decals'

# ---- Ocean-blue Hakodate bench seat moquette (after 9600_inside.jpg & 9600_pair_seat.jpg) ----
New-Canvas 512 512 '1d4b8c'
foreach($i in 0..18000){
    Add-Block $rng.Next(0,512) $rng.Next(0,512) $rng.Next(1,3) $rng.Next(2,6) @('183e76','2358a2','153566','2c64b0')[$i%4]
}
# Abstract marine wave & warm amber-gold fleck motif inspired by Hakodate bay interior fabric
foreach($r in 0..15){
    $y = $r * 32 + 12
    $pen = [Drawing.Pen]::new([Drawing.Color]::FromArgb(72, 110, 178, 238), 3)
    $g.DrawBezier($pen, 0, $y, 128, ($y-10), 256, ($y+10), 512, $y)
    $pen.Dispose()
}
foreach($i in 0..420){
    $x = $rng.Next(8, 504); $y = $rng.Next(8, 504)
    $col = if($i % 4 -eq 0){'c89a42'}elseif($i % 4 -eq 1){'4d8cd4'}else{'2b6ab8'}
    Add-Block $x $y $rng.Next(3,8) $rng.Next(2,4) $col
}
Save-Art 'moquette'

# ---- Ultra-low-floor speckled anti-slip grey vinyl floor ----
New-Canvas 1024 1024 '898e93'
foreach($i in 0..28000){
    Add-Block $rng.Next(0,1024) $rng.Next(0,1024) $rng.Next(1,4) $rng.Next(1,4) @('959a9f','7b8085','a1a6ab','6e7378')[$i%4]
}
Save-Art 'floor'

# ---- Lit round halogen/HID headlamp lens texture (warm-white core, crisp reflector rim) ----
New-Canvas 128 128 'e6dec8'
Add-Disc 64 64 56 'f5eed8'
Add-Disc 64 64 42 'fffaf0'
Add-Disc 64 64 24 'ffffff'
Save-Art 'head'
