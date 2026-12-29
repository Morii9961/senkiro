# Original printable graphics for the Tokyo Metro 2000 series (Marunouchi Line).
# No Tokyo Metro heart-M logo or commercial advertising is drawn.
# -FrameSheet <file> draws every frame of displays.json on one review sheet and stops.
param([Parameter(Mandatory)][string]$OutputDir,[string]$FrameSheet)
. (Join-Path $PSScriptRoot '../common/artkit.ps1')
Read-Displays (Join-Path $PSScriptRoot 'displays.json')
if($FrameSheet){Save-FrameSheet $FrameSheet; return}
$rng=[Random]::new(2000)
Save-DefaultFrames

# 1. Dual intersecting sine-wave white roof-edge band texture (horizontally seamless tile, 1024x256).
# Matches quarter_2134.jpg & coocan_METRO-2517.jpg: crisp white band with bold dark-charcoal
# intersecting sine curves forming continuous eye-shaped ovals along the band.
New-Canvas 1024 256 'f2f4f6'
$penWave=[Drawing.Pen]::new([Drawing.ColorTranslator]::FromHtml('#181c22'),11.0)
$penWave.LineJoin='Round'
$cycles=2
$amp=58.0
$cy=128.0
for($phase=0;$phase -lt 2;$phase++){
    $pts=[Drawing.PointF[]]::new(257)
    for($i=0;$i -le 256;$i++){
        $x=$i*4.0
        $ang=2.0*[math]::PI*$cycles*($i/256.0) + $phase*[math]::PI
        $y=$cy + $amp*[math]::Sin($ang)
        $pts[$i]=[Drawing.PointF]::new([float]$x,[float]$y)
    }
    $g.DrawLines($penWave,$pts)
}
$penWave.Dispose()
Save-Art 'sine_band'

# 2. Koito flower-shaped LED headlamp texture (256x256):
# Left half (u in 0..0.5): 10-petal flower ring main LED headlamp;
# Right half (u in 0.5..1.0): bright single auxiliary round LED headlamp.
New-Canvas 256 128 '0a0c10'
# Left half: 10 petals around (64, 64)
Add-Disc 64 64 106 '182028'
for($i=0;$i -lt 10;$i++){
    $ang=$i*2.0*[math]::PI/10.0
    $px=64 + 34*[math]::Cos($ang)
    $py=64 + 34*[math]::Sin($ang)
    Add-Disc $px $py 24 'd6e8ff'
    Add-Disc $px $py 16 'ffffff'
}
Add-Disc 64 64 26 '9cb4cc'
Add-Disc 64 64 16 'eef6ff'
# Right half: auxiliary upper-outer LED at (192, 64)
Add-Disc 192 64 96 '182028'
Add-Disc 192 64 70 'd4e6ff'
Add-Disc 192 64 52 'ffffff'
Save-Art 'head'

# 3. Over-door left info LCD (non-commercial Marunouchi Line passenger guidance card, 1280x720)
New-Canvas 1280 720 '161a20'
Add-Block 0 0 1280 86 'e63228'
Write-Ink '丸ノ内線  車内ご案内' 'jp' @(44,20,460,46) 'ffffff'
Add-Round 64 136 1152 512 20 'f4f6f8'
Write-Ink '優先席付近では携帯電話の電源をお切りください' 'jp' @(120,210,1040,48) '1c2026'
Write-Ink 'Priority seats & Free space at car ends' 'en' @(120,300,820,40) '4c525c'
Add-Round 120 400 220 180 14 '1e56a8'
Add-Wheelchair 152 412 156 'ffffff' '1e56a8'
Add-Round 380 400 220 180 14 '1e56a8'
Add-Pram 412 412 156 'ffffff' '1e56a8'
Write-Ink 'フリースペース  各車両車端' 'jp' @(650,455,480,44) '1c2026'
Save-Art 'lcd_left'

# 4. Soft sakura-pink speckled saloon vinyl floor (matches inside_2118.jpg)
New-Canvas 512 512 'dca0aa'
foreach($i in 0..14000){
    $c=@('e4aeb7','cf919c','eabac2','c78691')[$i%4]
    Add-Block $rng.Next(0,512) $rng.Next(0,512) $rng.Next(2,4) $rng.Next(2,4) $c
}
Save-Art 'floor_pink'

# 5. Red-to-charcoal gradient backrest & dark charcoal seat moquette (matches inside_2118.jpg)
New-Canvas 512 512 '2a2c32'
for($y=0;$y -lt 512;$y++){
    $t=[math]::Max(0.0,[math]::Min(1.0,($y - 60.0)/340.0))
    $col=Get-Mix 'c4242c' '26282e' $t
    Add-Block 0 $y 512 1 $col
}
foreach($i in 0..16000){
    $x=$rng.Next(0,512); $y=$rng.Next(0,512)
    $c=$(if($y -lt 220){'e03c44'}else{'3a3e46'})
    Add-Block $x $y 2 2 $c
}
Save-Art 'moquette_red'

# 6. Priority-seat warm orange moquette (matches inside_2118.jpg)
New-Canvas 512 512 'd86a24'
for($y=0;$y -lt 512;$y++){
    $t=[math]::Max(0.0,[math]::Min(1.0,($y - 40.0)/400.0))
    $col=Get-Mix 'e87a2c' 'a84a18' $t
    Add-Block 0 $y 512 1 $col
}
foreach($i in 0..12000){
    $c=@('f29448','bc581e','de7228')[$i%3]
    Add-Block $rng.Next(0,512) $rng.Next(0,512) 2 2 $c
}
Save-Art 'moquette_orange'

# 7. Driving cab speedometer / ATC LCD (512x384, matches cab_2019.jpg)
New-Canvas 512 384 '14181e'
Add-Block 10 10 492 364 '0c1016'
Add-Disc 176 206 230 '223040'
Add-Disc 176 206 196 '0e141c'
Write-Ink '0' 'en' @(150,156,52,78) 'e8f4ff'
Write-Ink 'km/h' 'enr' @(148,244,56,22) '8ea4bc'
Add-Block 336 44 148 24 '1c2836'
Add-Block 336 44 102 24 '28b06a'
Write-Ink 'MR 780' 'enr' @(342,74,100,20) 'b8cadc'
Add-Block 336 116 148 24 '1c2836'
Add-Block 336 116 64 24 'e89c28'
Write-Ink 'BC 240' 'enr' @(342,146,100,20) 'b8cadc'
Add-Round 336 210 148 56 6 '1d5e3a'
Write-Ink 'ATO 準備' 'jp' @(350,224,120,26) 'e8f8ee'
Add-Round 336 286 148 56 6 '24303e'
Write-Ink '6両 戸閉' 'jp' @(350,300,120,26) 'd4e4f4'
Save-Art 'cab_mfd_l'

# 8. Driving cab right-hand TIMS consist monitor (512x384, matches cab_2019.jpg)
New-Canvas 512 384 '14181e'
Add-Block 10 10 492 364 '0c1016'
Add-Block 16 16 480 38 '1c2c3e'
Write-Ink '丸ノ内線 2000系  6両編成' 'jp' @(28,22,300,24) 'e0ecf8'
$cars=@('2001','2201','2301','2401','2501','2101')
for($i=0;$i -lt 6;$i++){
    $x=22+$i*78
    Add-Round $x 78 70 84 6 $(if($i -eq 0){'c4242c'}else{'223244'})
    Write-Ink $cars[$i] 'en' @(($x+8),94,54,24) 'f4f8ff'
    Add-Block ($x+10) 136 50 14 '28b06a'
}
Add-Block 22 190 468 156 '121a24'
Write-Ink '行先：池袋 (M25)   運番：49' 'jp' @(36,210,360,26) 'dce8f4'
Write-Ink '次駅：新中野 (M05)   10:16' 'jp' @(36,254,340,26) '8ee8a8'
Write-Ink '第三軌条 DC 600V  異常なし' 'jp' @(36,298,340,24) 'b8cadc'
Save-Art 'cab_mfd_r'

# 9. Alpha-clipped decals atlas (2048x2048):
# Car numbers (front dark-silver + side white), wheelchair/pram icons, priority seat decal, 6-car cab plaque.
# ZERO Tokyo Metro heart-M logo or commercial marks!
New-ClearCanvas 2048 2048

# Front windscreen subtle cool-silver car numbers (matches front_2102_2019.jpg & resp_front_1348367.jpg)
Write-Centered '2001' 0 20 512 132 '869098'
Write-Centered '2101' 512 20 512 132 '869098'

# Side crisp white car numbers
Write-Centered '2001' 0 220 384 108 'f4f6f8'
Write-Centered '2201' 384 220 384 108 'f4f6f8'
Write-Centered '2301' 768 220 384 108 'f4f6f8'
Write-Centered '2401' 1152 220 384 108 'f4f6f8'
Write-Centered '2501' 1536 220 384 108 'f4f6f8'
Write-Centered '2101' 0 360 384 108 'f4f6f8'

# Wheelchair & Stroller blue square icons for white band above round end window (matches round_window.jpg)
Add-Round 0 540 256 256 16 '1a4b9c'
Add-Wheelchair 16 556 224 'ffffff' '1a4b9c'
Add-Round 280 540 256 256 16 '1a4b9c'
Add-Pram 296 556 224 'ffffff' '1a4b9c'

# Yellow 6-car formation marker inside cab windscreen (matches cab_2019.jpg)
Add-Round 600 540 160 120 10 'e8b824'
Write-Centered '6両' 600 562 160 66 '181a1e'

# High-voltage warning triangle for third-rail collector junction box
Add-Poly @(900,560, 1020,760, 780,760) 'f0c020'
Write-Centered '!' 840 620 120 110 '181a1e'

Save-Art 'decals'
