# Generates procedural PNG textures for the JR Hokkaido 733-3000 series.
param([Parameter(Mandatory)][string]$OutputDir, [switch]$FrameSheet)
. "$PSScriptRoot\..\common\artkit.ps1"

# 1. All LED screens from displays.json
Read-Displays (Join-Path $PSScriptRoot 'displays.json')
Save-DefaultFrames
if ($FrameSheet) { Save-FrameSheet (Join-Path $OutputDir 'frames.png') }

# 2. Headlight lens texture (left half warm HID/LED, right half cool white LED)
New-Canvas 256 128 '0a0e12'
Add-Block 0 0 128 128 'fff4dc'
Add-Block 128 0 128 128 'eaf6ff'
Save-Art 'head'

# 3. Ordinary saloon cantilevered bench moquette (teal-green, matching JRH-733_inside_20120901.jpg)
New-Canvas 512 512 '0f7f78'
$rng = [Random]::new(7330)
for ($i = 0; $i -lt 2600; $i++) {
    $x = $rng.Next(0, 512); $y = $rng.Next(0, 512)
    $c = if ($i % 5 -eq 0) { '18968e' } elseif ($i % 3 -eq 0) { '0c6b65' } else { '148880' }
    Add-Block $x $y 4 2 $c
}
for ($x = 0; $x -lt 512; $x += 32) { Add-Block $x 0 2 512 '0b645e' }
Save-Art 'moquette'

# Seat cushion pad (same teal-green weave)
New-Canvas 512 512 '10847d'
for ($i = 0; $i -lt 2400; $i++) {
    $x = $rng.Next(0, 512); $y = $rng.Next(0, 512)
    $c = if ($i % 4 -eq 0) { '1b9c94' } else { '0c6e68' }
    Add-Block $x $y 4 2 $c
}
Save-Art 'pad'

# Priority seat moquette (warm orange-amber seen at car ends in JRH-733_inside_20120901.jpg)
New-Canvas 512 512 'd66d26'
for ($i = 0; $i -lt 2000; $i++) {
    $x = $rng.Next(0, 512); $y = $rng.Next(0, 512)
    $c = if ($i % 4 -eq 0) { 'e58038' } else { 'bd5a1b' }
    Add-Block $x $y 4 2 $c
}
Save-Art 'moquette_priority'

# 4. Two-tone grey non-slip saloon floor (light grey aisle, speckled dark slate edge)
New-Canvas 512 512 '8c9196'
for ($i = 0; $i -lt 3200; $i++) {
    $x = $rng.Next(0, 512); $y = $rng.Next(0, 512)
    $c = if ($i % 3 -eq 0) { 'a3a8ad' } elseif ($i % 2 -eq 0) { '767b80' } else { '63686e' }
    Add-Block $x $y 3 3 $c
}
Save-Art 'floor'

# 5. Neutral non-commercial hanging poster placeholder (no commercial brands/logos)
New-Canvas 512 256 'eef1f4'
Add-Block 0 0 512 42 '3a7e4a'
Add-Block 28 68 180 156 'd6dde4'
Add-Block 232 76 244 26 '9aa5b0'
Add-Block 232 116 210 18 'bcc5ce'
Add-Block 232 146 230 18 'bcc5ce'
Add-Block 232 176 170 18 'bcc5ce'
Save-Art 'print'

# 6. Labels atlas (2048x2048, opaque backing)
New-Canvas 2048 2048 'e8ecef'
# [0,0,512,128] Emergency door cock notice
Add-Block 0 0 512 128 'e6e8ea'
Add-Block 12 12 488 104 'c82a24'
Write-Centered 'ドアコック' 12 28 488 54 'ffffff'
# [0,160,512,256] Car number plate: 1 (ordinary white-on-green badge, no JR mark)
Add-Round 16 176 480 224 18 '58ae30'
Write-Centered '1' 16 196 480 154 'ffffff'
# [544,160,512,256] Car number plate: 2
Add-Round 560 176 480 224 18 '58ae30'
Write-Centered '2' 560 196 480 154 'ffffff'
# [1088,160,512,256] Priority seat window sticker (generic blue/white, no operator logo)
Add-Round 1104 176 480 224 18 '1e5ca8'
Write-Centered '優先席' 1104 202 480 96 'ffffff'
Write-Centered 'PRIORITY SEAT' 1104 316 480 42 'e8f0ff'
# [0,448,512,256] Car number plate: 3
Add-Round 16 464 480 224 18 '58ae30'
Write-Centered '3' 16 484 480 154 'ffffff'
# [544,448,512,256] Car number plate: 6
Add-Round 560 464 480 224 18 '58ae30'
Write-Centered '6' 560 484 480 154 'ffffff'
Save-Art 'labels'

# 7. Alpha-clipped decals atlas (2048x2048, transparent background — ZERO commercial/JR/u-seat logos!)
New-ClearCanvas 2048 2048
# [64, 64, 512, 160] Front windscreen set number: B-3110 (white bold sans)
Write-Centered 'B-3110' 64 78 512 116 'f6f8fa'
# [640, 64, 512, 160] Front windscreen set number: B-3210 (Car 6)
Write-Centered 'B-3210' 640 78 512 116 'f6f8fa'
# [64, 256, 768, 160] Side car number: クハ733-3110 (dark charcoal lettering on bare steel)
Write-Centered 'クハ733-3110' 64 282 768 88 '1a1e22'
# [64, 448, 768, 160] Side car number: モハ733-3110
Write-Centered 'モハ733-3110' 64 474 768 88 '1a1e22'
# [64, 640, 768, 160] Side car number: サハ733-3110
Write-Centered 'サハ733-3110' 64 666 768 88 '1a1e22'
# [64, 832, 768, 160] Side car number: サハ733-3210 (Car 4 u-seat)
Write-Centered 'サハ733-3210' 64 858 768 88 '1a1e22'
# [896, 256, 768, 160] Side car number: クハ733-3210 (Car 6)
Write-Centered 'クハ733-3210' 896 282 768 88 '1a1e22'
# [960, 64, 256, 256] Door caution sticker (generic yellow triangle)
Add-Poly @(1088,88, 1196,292, 980,292) 'f0b818'
Add-Poly @(1088,118, 1172,276, 1004,276) '1c2024'
Add-Block 1078 164 20 62 'f0b818'
Add-Disc 1088 248 22 'f0b818'
# [1280, 64, 256, 256] Wheelchair / priority accessibility mark
Add-Round 1296 80 224 224 22 '1a56a8'
Add-Wheelchair 1320 104 176 'ffffff' '1a56a8'
# [1568, 64, 256, 256] Stroller accessibility mark
Add-Round 1584 80 224 224 22 '1a56a8'
Add-Pram 1608 104 176 'ffffff' '1a56a8'
# [960, 480, 256, 288] Generic Car 4 square number badge (black frame, white field, "4" — zero u-seat logo)
Add-Block 968 488 240 272 '181c20'
Add-Block 984 504 208 240 'f6f8fa'
Write-Centered '4' 984 522 208 188 '181c20'
# [1280, 480, 384, 480] Generic reserved car door-side notice ("指定席 Reserved", zero commercial branding)
Add-Round 1292 492 360 456 22 '1d499e'
Add-Round 1308 508 328 148 14 '4da83b'
Write-Centered '指定席' 1308 524 328 96 'ffffff'
Write-Centered 'Reserved' 1308 688 328 66 'ffffff'
Write-Centered 'CAR 4' 1308 790 328 72 'dce8ff'
Save-Art 'decals'

# 8. Car 4 u-seat deep royal-blue & crimson woven seat moquette (512x512)
New-Canvas 512 512 '1d4082'
for ($y = 0; $y -lt 512; $y += 8) { Add-Block 0 $y 512 4 '18366e' }
for ($x = 0; $x -lt 512; $x += 16) { Add-Block $x 0 4 512 '26509a' }
for ($y = 0; $y -lt 512; $y += 32) {
    for ($x = 0; $x -lt 512; $x += 32) {
        Add-Block ($x + 6) ($y + 6) 8 8 '9c2434'
        Add-Block ($x + 20) ($y + 20) 6 6 '3562b4'
    }
}
Save-Art 'useat_moquette'

# 9. Car 4 u-seat dark slate-navy speckled aisle carpet (512x512)
New-Canvas 512 512 '273142'
$rng4 = [Random]::new(7334)
for ($i = 0; $i -lt 3400; $i++) {
    $x = $rng4.Next(0, 508); $y = $rng4.Next(0, 508)
    $c = if ($i % 5 -eq 0) { '3a4c69' } elseif ($i % 3 -eq 0) { '1d2532' } else { '303c4f' }
    Add-Block $x $y 4 4 $c
}
Save-Art 'useat_carpet'
