# Original printable graphics and display textures for Tokyo Metro 17000 series (10-car set 17105F).
# Strictly NO Tokyo Metro heart-M logos, company marks, or commercial advertisements.
param([Parameter(Mandatory)][string]$OutputDir,[string]$FrameSheet)
. (Join-Path $PSScriptRoot '../common/artkit.ps1')
Read-Displays (Join-Path $PSScriptRoot 'displays.json')
if($FrameSheet){Save-FrameSheet $FrameSheet; return}
$rng=[Random]::new(17000)
$ink='1a2026'; $paper='ffffff'; $brown='c85a28'; $gold='e8b61c'

# Render default LED and LCD frames from displays.json
Save-DefaultFrames

# Dual-tone warm/cool white LED headlamp texture (left = crisp white outer main beam, right = warm-neutral white inner beam)
New-Canvas 512 256 'f4f8ff'
Add-Block 0 0 256 256 'f6fbff'
Add-Block 256 0 256 256 'fff8e6'
Save-Art 'head'

# Original left door LCD passenger etiquette artwork (zero third-party ads or operator logos)
New-Canvas 1280 720 'f4f5f2'
Add-Block 0 0 1280 720 'f4f5f2'
Add-Poly @(0,0,1280,0,1280,220,0,290) $brown
Add-Poly @(0,290,1280,220,1280,255,0,325) $gold
Add-Disc 1020 460 220 'f0e6d2'
Add-Disc 1020 460 155 'f4f5f2'
Write-Label 'ゆずりあいの気持ちで、快適な車内を。' 68 88 50 'ffffff'
Write-Label 'COMFORTABLE RIDE FOR EVERYONE' 72 162 28 'fff4dc'
Write-Label '優先席付近では携帯電話の電源をお切りください。' 72 418 32 '20262c'
Write-Label '混雑時はリュックを前に抱えるなどご協力をお願いします。' 72 478 26 '4a525a'
Add-Round 72 560 320 64 12 $brown
Write-Centered '有楽町線・副都心線' 72 574 320 30 'ffffff'
Save-Art 'lcd_ad'

# Simple dark cab desk instrument textures
New-Canvas 1280 720 '1a1f26'
Add-Block 0 0 1280 720 '20252d'
Add-Disc 640 380 250 '14181e'
Write-Centered '0' 580 420 120 72 'f4f8ff'
Write-Centered 'km/h' 580 495 120 28 '9aa4b2'
Write-Centered 'ATC' 80 120 160 44 '68d884'
Save-Art 'speed'

New-Canvas 1280 720 '1a1f26'
Add-Block 0 0 1280 720 '20252d'
Write-Centered 'TIS MONITOR  81S' 80 80 1120 46 'dce4ee'
foreach($i in 0..5){
    $x=100+($i%3)*360; $y=200+[math]::Floor($i/3)*180
    Add-Round $x $y 310 120 10 $(if($i -eq 0){'2c7a44'}else{'2f3742'})
    Write-Centered @('戸閉','VVVF','SIV','ATC','空気圧','空調')[$i] $x ($y+38) 310 38 'eef2f6'
}
Save-Art 'monitor'

# Original interior posters (non-commercial)
foreach($k in 0..3){
    $p=@(@('283848','e8b61c','ffffff'),@('6e3522','f4d06f','ffffff'),@('2a4a3c','e8b61c','f8f8f4'),@('eceee8','c85a28','202428'))[$k]
    $w=1280; $h=if($k -eq 3){480}else{900}
    New-Canvas $w $h $p[0]
    Add-Disc ($w*.76) ($h*.42) ($h*.40) $p[1]
    Write-Label @('街をつなぐ。','水辺の散歩道','都心の美術館へ','やさしい車内マナー')[$k] 48 48 ($h*.13) $p[2]
    Write-Label @('CITY CONNECTIONS','WATERFRONT WALK','GALLERY GUIDE','TRANSIT MANNERS')[$k] 54 ($h*.25) ($h*.055) $p[2]
    Save-Art "ad$($k+1)"
}

# Seat moquette: signature bright golden-yellow backrest (from inside.jpg) + dark charcoal seat cushion
New-Canvas 1024 1024 'e0b024'
$ytones='e2b328','d9a71c','e8bc34','d29e18','e4b62c'
foreach($r in 0..31){
    $x=0
    while($x -lt 1024){
        $w=32*$rng.Next(1,4)
        if($x+$w -gt 1024){$w=1024-$x}
        Add-Block $x ($r*32) $w 32 $ytones[$rng.Next(0,$ytones.Count)]
        $x+=$w
    }
}
foreach($i in 0..255){Add-Block 0 ($i*4) 1024 1 'c49416'}
Save-Art 'moquette'

# Priority seat moquette: deep warm blue-grey with pale accent dots
New-Canvas 1024 1024 '2f4a68'
foreach($r in 0..15){foreach($c in 0..15){
    Add-Round ($c*64+18) ($r*64+18) 28 28 6 $(if(($r+$c)%2 -eq 0){'3b5c80'}else{'263c56'})
}}
Save-Art 'moquette_priority'

# Seat cushion pad: dark grey textured woven fabric (matching inside.jpg dark seat bases)
foreach($v in @('pad','44484e','4e5259','3a3e44'),@('pad_dark','30343a','3a3e44','262a30'),@('cab_fabric','2c384a','364458','242e3d')){
    New-Canvas 512 512 $v[1]
    foreach($i in 0..7000){Add-Block $rng.Next(0,512) $rng.Next(0,512) 3 2 $v[2+$i%2]}
    Save-Art $v[0]
}

# Speckled dark-slate saloon floor (matching inside.jpg) + yellow tactile door threshold
New-Canvas 512 512 '54585e'
foreach($i in 0..6000){Add-Block $rng.Next(0,512) $rng.Next(0,512) 2 2 @('5e6268','4a4e54','666a70','42464c')[$i%4]}
Save-Art 'floor'

New-Canvas 512 512 'e4b818'
foreach($i in 0..7){foreach($j in 0..15){
    $x=64*$i+$(if($j%2){32}else{0}); $y=32*$j
    foreach($dx in 0,-512){Add-Round ($x+$dx+5) ($y+5) 54 22 6 'bc9408'; Add-Round ($x+$dx+7) ($y+6) 50 18 5 'f2c828'}
}}
Save-Art 'door_yellow'

# ---- Opaque labels atlas (2048x2048) ----
New-Canvas 2048 2048 'f1f3f4'
# Door inner vertical yellow caution strip [1024,1152,32,896]
Add-Block 1024 1152 32 896 'f0c622'
foreach($y in 1160,1560){Add-Block 1024 $y 32 12 'd03424'}
$chars='ドアにご注意ください'.ToCharArray()
foreach($i in 0..($chars.Count-1)){Write-Centered "$($chars[$i])" 1014 (1260+$i*24) 52 18 $ink}
foreach($i in 0..($chars.Count-1)){Write-Centered "$($chars[$i])" 1014 (1680+$i*24) 52 18 $ink}

# Priority seat sign [0,256,1024,256]
Add-Block 0 256 1024 256 '26589c'
Write-Centered '優先席' 0 272 680 140 $paper; Write-Centered 'Priority Seat' 0 432 680 52 $paper

# Door caution [0,512,1024,256]
Add-Block 0 512 1024 256 'f0c41c'
Write-Centered 'ドアにご注意' 220 526 780 108 $ink; Write-Centered 'Watch your hands' 220 676 780 48 $ink

# SOS intercom [0,768,1024,256]
Add-Block 0 768 1024 256 $paper
Add-Block 312 768 400 256 'd23028'
Write-Centered 'SOS' 312 778 400 120 $paper; Write-Centered '非常通報器' 312 924 400 56 $paper
Save-Art 'labels'

# ---- Clipped decals atlas (2048x2048 transparent) ----
New-ClearCanvas 2048 2048
# [0,0,512,160]: Front white car number "17105" with subtle dark outline for crisp contrast on warm brown band
Write-Centered '17105' 4 14 504 128 '3c1a0e'
Write-Centered '17105' 0 10 504 128 'f6f7f5'
# [0,192,512,160]: Rear lead number "17005"
Write-Centered '17005' 4 206 504 128 '3c1a0e'
Write-Centered '17005' 0 202 504 128 'f6f7f5'
# [512,0,512,128]: Side car number "17105" dark charcoal on bare aluminum body
Write-Centered '17105' 512 16 512 92 '34383e'
# [512,128,512,128]: Side car number "17305"
Write-Centered '17305' 512 144 512 92 '34383e'
# [512,256,512,128]: Side car number "17205"
Write-Centered '17205' 512 272 512 92 '34383e'
# [512,384,512,128]: Side car number "17905"
Write-Centered '17905' 512 400 512 92 '34383e'
# [512,512,512,128]: Side car number "17005"
Write-Centered '17005' 512 528 512 92 '34383e'
# [1024,0,256,128]: Car number badge "1"
Add-Round 1044 16 216 96 14 'f2f4f5'
Write-Centered '1' 1044 22 216 84 '262a30'
# [1024,128,256,128]: Car number badge "3"
Add-Round 1044 144 216 96 14 'f2f4f5'
Write-Centered '3' 1044 150 216 84 '262a30'
Save-Art 'decals'
