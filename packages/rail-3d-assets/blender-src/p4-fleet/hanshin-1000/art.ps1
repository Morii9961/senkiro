# Original printable graphics and display textures for Hanshin 1000 series (set 1202F).
# Supports dual livery: -Livery vermilion (default Re Vermilion) or -Livery orange (Vivace Orange).
# No Hanshin corporate logos, HANSHIN wordmarks, heart badges, or commercial ads.
param(
    [Parameter(Mandatory)][string]$OutputDir,
    [ValidateSet('vermilion','orange')][string]$Livery='vermilion',
    [string]$FrameSheet
)
. (Join-Path $PSScriptRoot '../common/artkit.ps1')
Read-Displays (Join-Path $PSScriptRoot 'displays.json')
if($FrameSheet){Save-FrameSheet $FrameSheet; return}
$rng=[Random]::new(1000)
$ink='1a2026'; $paper='ffffff'

# Every screen with text shows its default frame from displays.json.
Save-DefaultFrames

# Dual-tone head lamp texture: left half crisp cool white (top LED headlights),
# right half warm amber-orange (lower 7-cell passing/marker lamps for Rapid Express).
New-Canvas 512 256 'eef6ff'
Add-Block 0 0 256 256 'f5fbff'
Add-Block 256 0 256 256 'ffa226'
Save-Art 'head'

# Helper for analog cab dials.
function Add-Arc($x,$y,$r,$from,$sweep,$t,$c){
    $pen=[Drawing.Pen]::new([Drawing.ColorTranslator]::FromHtml("#$c"),[float]$t)
    $g.DrawArc($pen,[float]($x-$r),[float]($y-$r),[float]($r*2),[float]($r*2),[float]$from,[float]$sweep); $pen.Dispose()
}
function Add-Ray($x,$y,$a,$r,$q,$t,$c){
    $a*=[math]::PI/180
    Add-Stroke ($x+[math]::Cos($a)*$r) ($y+[math]::Sin($a)*$r) ($x+[math]::Cos($a)*$q) ($y+[math]::Sin($a)*$q) $t $c
}

# Analog white speedometer dial (0-140 km/h, matches cab.jpg)
New-Canvas 512 512 '1c2026'
Add-Disc 256 256 468 '2a3038'
Add-Disc 256 256 440 'eceef0'
Add-Arc 256 256 186 135 270 5 '1d2228'
foreach($i in 0..28){
    $r1=if($i%2 -eq 0){154}else{168}
    Add-Ray 256 256 (135+9.6428*$i) $r1 184 $(if($i%2 -eq 0){5}else{2.5}) $(if($i -ge 24){'c82a24'}else{'1d2228'})
}
foreach($i in 0..7){
    $a=(135+38.571*$i)*[math]::PI/180
    Write-Centered "$(20*$i)" (256+[math]::Cos($a)*126-34) (256+[math]::Sin($a)*126-16) 68 26 '1d2228'
}
$a=135*[math]::PI/180; $u=[math]::Cos($a); $v=[math]::Sin($a)
Add-Poly @((256-$v*7-$u*18),(256+$u*7-$v*18),(256+$v*7-$u*18),(256-$u*7-$v*18),(256+$u*148),(256+$v*148)) 'd42e24'
Add-Disc 256 256 32 '1e242c'
Write-Centered 'km/h' 196 326 120 28 '222830'
Save-Art 'speed'

# Analog pale-yellow duplex brake pressure gauge (0-1200 kPa, matches cab.jpg)
New-Canvas 512 512 '1c2026'
Add-Disc 256 256 468 '2a3038'
Add-Disc 256 256 440 'f2edc4'
Add-Arc 256 256 186 135 270 5 '20221c'
foreach($i in 0..24){
    $r1=if($i%4 -eq 0){154}else{170}
    Add-Ray 256 256 (135+11.25*$i) $r1 184 $(if($i%4 -eq 0){5}else{2.5}) '20221c'
}
foreach($i in 0..6){
    $a=(135+45*$i)*[math]::PI/180
    Write-Centered "$(200*$i)" (256+[math]::Cos($a)*122-36) (256+[math]::Sin($a)*122-14) 72 22 '20221c'
}
Add-Ray 256 256 310 0 140 6 'd42e24'
Add-Ray 256 256 135 0 128 6 '1d2228'
Add-Disc 256 256 28 '1e242c'
Write-Centered 'kPa' 196 326 120 26 '20221c'
Save-Art 'pressure'

# Ordinary seat moquette: deep olive/moss-green bucket bench with subtle chartreuse stitch weave
New-Canvas 1024 1024 '3b5134'
$gtones='364b2f','3f5737','31452b','445e3c','384e31','4a6440'
foreach($r in 0..31){
    $x=0
    while($x -lt 1024){
        $w=32*$rng.Next(1,4)
        if($x+$w -gt 1024){$w=1024-$x}
        Add-Block $x ($r*32) $w 32 $gtones[$rng.Next(0,$gtones.Count)]
        $x+=$w
    }
}
foreach($i in 0..127){Add-Block 0 ($i*8) 1024 1 '647d42'}
Save-Art 'moquette'

# Priority seat moquette: cool slate-grey woven upholstery (matches saloon_priority.jpg)
New-Canvas 1024 1024 '6e747c'
$ptones='666c74','757b83','626870','7c828a','6a7078'
foreach($r in 0..31){
    $x=0
    while($x -lt 1024){
        $w=32*$rng.Next(1,4)
        if($x+$w -gt 1024){$w=1024-$x}
        Add-Block $x ($r*32) $w 32 $ptones[$rng.Next(0,$ptones.Count)]
        $x+=$w
    }
}
foreach($i in 0..255){Add-Block 0 ($i*4) 1024 1 '585e66'}
Save-Art 'moquette_priority'

# Seat cushion pads & cab seat fabric
foreach($v in @('pad','3d5436','48613f','33472d'),@('pad_priority','6d737b','797f87','61676f'),@('cab_fabric','2c4260','354f73','24364f')){
    New-Canvas 512 512 $v[1]
    foreach($i in 0..8000){Add-Block $rng.Next(0,512) $rng.Next(0,512) 3 2 $v[2+$i%2]}
    Save-Art $v[0]
}

# Warm taupe-grey speckled vinyl floor (matches saloon_seat.jpg & saloon_door.jpg)
New-Canvas 512 512 '6f6b66'
foreach($i in 0..6400){Add-Block $rng.Next(0,512) $rng.Next(0,512) 2 2 @('7a7670','64605b','847f79','5a5652')[$i%4]}
Save-Art 'floor'

# Original transit posters (zero commercial logos)
$pAccent = if($Livery -eq 'orange'){'de6e24'}else{'c8332c'}
foreach($k in 0..2){
    $p=@(@('1f364d',$pAccent,'f6f4ef'),@('2c4d3e','e4b456','ffffff'),@('512834','eb9858','fdf6ec'))[$k]
    New-Canvas 1280 900 $p[0]
    Add-Disc 960 (340+40*$k) 360 $p[1]
    foreach($i in 0..4){
        $pen=[Drawing.Pen]::new([Drawing.ColorTranslator]::FromHtml("#$($p[2])"),(16-2*$i))
        $g.DrawBezier($pen,0,(580+50*$i),420,(420+50*$i),840,(760+30*$i),1280,(530+50*$i))
        $pen.Dispose()
    }
    Write-Label @('海と街を結ぶ。','港町の休日','古都への直通旅')[$k] 48 40 112 $p[2]
    Write-Label @('KOBE - OSAKA - NARA','HARBOR WEEKEND','STRAIGHT TO NARA')[$k] 54 185 48 $p[2]
    Save-Art "poster$($k+1)"
}

# ---- Opaque labels atlas (2048x2048) ----
New-Canvas 2048 2048 'f0f1f0'

# Priority seat sign [0,256,1024,256]
Add-Block 0 256 1024 256 '26824e'
Write-Centered '優先座席' 0 268 700 140 $paper; Write-Centered 'Priority Seat' 0 432 700 50 $paper
foreach($i in 0..2){Add-Round (712+100*$i) 306 88 150 12 $paper; Add-Disc (756+100*$i) 340 34 '2054a2'; Add-Stroke (756+100*$i) 370 (756+100*$i) 416 34 '2054a2'}

# Door yellow vertical anti-pinch strip [1024,1152,32,896]
Add-Block 1024 1152 32 896 'e8c41c'
foreach($y in 1160,1560){Add-Block 1024 $y 32 12 'c82a24'; Add-Round 1030 ($y+18) 20 26 5 $ink}

# SOS intercom [0,768,1024,256] (matches saloon_sos.jpg cream box w/ red SOS)
Add-Block 0 768 1024 256 'e5dfd0'
Add-Block 312 768 400 256 'c83028'
Write-Centered 'SOS' 312 778 400 120 $paper; Write-Centered '非常通報器' 312 924 400 54 $paper

# Interior metallic car number plates [1024, 192*i, 1024, 192]
$nums = '1202','1002','1102','1302','1052','1252'
foreach($i in 0..5){
    $y=192*$i
    Add-Block 1024 $y 1024 192 '4e545b'
    Write-Centered "$($nums[$i])" 1044 ($y+18) 984 128 'eef0f2'
}
Save-Art 'labels'

# ---- Clipped decals atlas (2048x2048 transparent) ----
New-ClearCanvas 2048 2048
# Front & side car numbers (white sans-serif digits, zero logos!) [0, 160*i, 768, 160]
foreach($i in 0..5){
    $y=160*$i
    Write-Centered $nums[$i] 0 ($y+8) 768 124 'f4f6f8'
}
# Dark exterior side car numbers on bare stainless [1024, 160*i, 768, 160]
foreach($i in 0..5){
    $y=160*$i
    Write-Centered $nums[$i] 1024 ($y+8) 768 124 '262a2f'
}
# Wheelchair + stroller plaques [0, 1024, 512, 256]
Add-Round 6 1030 244 244 24 'f4f6f8'
Add-Round 18 1042 220 220 18 '2864b4'
Add-Wheelchair 30 1054 196 'ffffff' '2864b4'
Add-Round 262 1030 244 244 24 'f4f6f8'
Add-Round 274 1042 220 220 18 '2864b4'
Add-Pram 286 1054 196 'ffffff' '2864b4'

# Priority seat window sticker [544, 1024, 512, 256]
Add-Round 544 1024 512 256 16 'f4f6f8'
Add-Block 558 1038 484 114 '28824c'
Add-Block 558 1152 484 114 '2c58a4'
Write-Centered '優先席' 558 1046 484 80 'ffffff'
Write-Centered 'Priority Seat' 558 1168 484 52 'ffffff'

Save-Art 'decals'
