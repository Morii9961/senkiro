# Original printable graphics and fabrics for JR Central N700S 0-series (Set J27).
# Strictly NO company logos, NO JR marks, NO N700S emblems, NO smoking-room icons.
# -FrameSheet <file> draws every frame of displays.json on one review sheet and stops.
param([Parameter(Mandatory)][string]$OutputDir,[string]$FrameSheet)
. (Join-Path $PSScriptRoot '../common/artkit.ps1')
Read-Displays (Join-Path $PSScriptRoot 'displays.json')
if($FrameSheet){Save-FrameSheet $FrameSheet; return}
$rng=[Random]::new(7005)
Save-DefaultFrames
# Production cab pages are unverified. Use the dark display faces from the cab photograph.
New-Canvas 256 160 '11181d'
Save-Art 'cab_aux'

# ---- Car number tiles & generic pictograms (2048x2048 alpha-clipped decal atlas) ----
New-ClearCanvas 2048 2048
# Car numbers 1..16 on crisp navy-blue rounded squares (white numeral, N700S door-side car indicator)
foreach($i in 1..16){
    $col=($i-1)%8; $row=[math]::Floor(($i-1)/8)
    $x=24+$col*250; $y=24+$row*260
    Add-Round $x $y 210 220 18 '163b82'
    $s="$i"
    $w=$(if($s.Length -eq 1){92}else{156})
    $ox=$x+[int]((210-$w)/2)
    Write-Ink $s 'en' @($ox,($y+44),$w,132) 'f4f6fa'
}
# Generic No-Smoking pictogram (row 3: x=24, y=560, 220x220)
Add-Disc 134 670 200 'f4f6fa'
Add-Disc 134 670 186 'd22c2c'
Add-Disc 134 670 152 'f4f6fa'
Add-Block 68 662 114 22 '22262c'
Add-Block 186 662 18 22 'c47a32'
Add-Stroke 68 604 200 736 18 'd22c2c'

# Generic Wheelchair accessibility pictogram (row 3: x=280, y=560, 220x220)
Add-Round 280 560 220 220 20 '1a4d9e'
Add-Wheelchair 296 576 188 'f4f6fa' '1a4d9e'

# J27 technical numbers in car order.
$nums=@('743-27','747-27','746-527','745-27','745-327','746-27','747-427','735-27','736-27','737-27','746-727','745-627','745-527','746-227','747-527','744-27')
for($i=0;$i -lt $nums.Count;$i++){
    $col=$i%3; $row=[math]::Floor($i/3)
    $x=40+$col*660; $y=860+$row*180
    Write-Ink $nums[$i] 'en' @($x,($y+24),560,110) '163b82'
}
Save-Art 'decals'

# ---- Ordinary Car seat moquette: vibrant medium blue with fine horizontal wave stripes (743-27 photo) ----
New-Canvas 512 512 '1e56a8'
for($y=0;$y -lt 512;$y+=8){
    $c=@('2460b6','194c98','2b6ac2','1b51a0')[($y/8)%4]
    Add-Block 0 $y 512 5 $c
}
for($i=0;$i -lt 14000;$i++){
    Add-Block $rng.Next(0,512) $rng.Next(0,512) $rng.Next(4,16) 2 @('3376ce','16458c','2764ba','3b80d8')[$i%4]
}
Save-Art 'seat_ord'

# ---- Green Car seat moquette: deep chocolate brown woven texture (Car 8 photo) ----
New-Canvas 512 512 '3c261c'
for($y=0;$y -lt 512;$y+=6){
    $c=@('462e22','342017','4e3528','3a241a')[($y/6)%4]
    Add-Block 0 $y 512 3 $c
}
for($i=0;$i -lt 16000;$i++){
    Add-Block $rng.Next(0,512) $rng.Next(0,512) $rng.Next(2,6) $rng.Next(2,6) @('583e30','2f1c14','664b3b','432b20')[$i%4]
}
Save-Art 'seat_green'

# ---- Driver cab seat fabric: red-brown diamond weave (MyNavi 014/018) ----
New-Canvas 512 512 '5c332c'
for($r=0;$r -lt 16;$r++){for($c=0;$c -lt 16;$c++){
    $x=$c*32; $y=$r*32
    Add-Poly @(($x+16),($y+4),($x+28),($y+16),($x+16),($y+28),($x+4),($y+16)) '6e3f36'
}}
Save-Art 'cab_seat_cloth'

# ---- Ordinary Car aisle floor: light warm beige-grey fine terrazzo/speckle (743-27 photo) ----
New-Canvas 1024 1024 'b6b1a5'
for($i=0;$i -lt 32000;$i++){
    Add-Block $rng.Next(0,1024) $rng.Next(0,1024) $rng.Next(2,5) $rng.Next(2,5) @('c2bdb2','a8a296','ccc8be','9b958a')[$i%4]
}
Save-Art 'floor_ord'

# ---- Green Car carpet floor: warm dark taupe-brown woven carpet (Car 8 photo) ----
New-Canvas 1024 1024 '4b423a'
for($i=0;$i -lt 32000;$i++){
    Add-Block $rng.Next(0,1024) $rng.Next(0,1024) $rng.Next(2,6) $rng.Next(2,6) @('594f46','3f3730','665b50','362f29')[$i%4]
}
Save-Art 'floor_green'

# ---- Headlight LED emitter texture: warm-neutral white (tokyo22_head photo) ----
New-Canvas 64 32 'fff8ec'
Save-Art 'head'
