# Original printable graphics and display textures for JR West 323 series (set LS21).
# No JR logos, company badges, or commercial advertisements. Atlas rectangles match spec.json.
# -FrameSheet <file> draws every frame of displays.json on one review sheet and stops.
param([Parameter(Mandatory)][string]$OutputDir,[string]$FrameSheet)
. (Join-Path $PSScriptRoot '../common/artkit.ps1')
Read-Displays (Join-Path $PSScriptRoot 'displays.json')
if($FrameSheet){Save-FrameSheet $FrameSheet; return}
$rng=[Random]::new(323)
$ink='1a2026'; $paper='ffffff'; $orange='e85a19'; $women='b8265c'

# Every screen with text shows its default frame from displays.json.
Save-DefaultFrames

# Dual-tone head lamp texture: left half cool white (middle 7-LED pod), right half warm amber-yellow (inner 7-LED pod).
New-Canvas 512 256 'eef6ff'
Add-Block 0 0 256 256 'f5fbff'
Add-Block 256 0 256 256 'ffd65c'
Save-Art 'head'

# Helper for cab dial arcs and rays.
function Add-Arc($x,$y,$r,$from,$sweep,$t,$c){
    $pen=[Drawing.Pen]::new([Drawing.ColorTranslator]::FromHtml("#$c"),[float]$t)
    $g.DrawArc($pen,[float]($x-$r),[float]($y-$r),[float]($r*2),[float]($r*2),[float]$from,[float]$sweep); $pen.Dispose()
}
function Add-Ray($x,$y,$a,$r,$q,$t,$c){
    $a*=[math]::PI/180
    Add-Stroke ($x+[math]::Cos($a)*$r) ($y+[math]::Sin($a)*$r) ($x+[math]::Cos($a)*$q) ($y+[math]::Sin($a)*$q) $t $c
}

# Right cab LCD: speedometer 0-160 km/h + EB-N / ATS-S / ATS-P bars + red emergency box.
New-Canvas 1280 720 '1c2026'
Add-Block 0 0 1280 720 '22262d'
Add-Block 960 22 292 64 '8c2024'; Add-Block 968 30 276 48 '22262d'
Write-Centered '非常' 968 36 276 34 'ff5a52'
Add-Disc 620 390 540 '171a20'
Add-Arc 620 390 245 145 250 10 'e8edf2'
Add-Arc 620 390 122 145 250 4 '6c7684'
foreach($i in 0..80){
    $r1=if($i%10 -eq 0){206}elseif($i%5 -eq 0){218}else{228}
    Add-Ray 620 390 (145+3.125*$i) $r1 243 $(if($i%10 -eq 0){6}else{3}) 'e8edf2'
}
foreach($i in 0..8){
    $a=(145+31.25*$i)*[math]::PI/180
    Write-Centered "$(20*$i)" (620+[math]::Cos($a)*164-45) (390+[math]::Sin($a)*164-18) 90 30 'e8edf2'
}
$a=145*[math]::PI/180; $u=[math]::Cos($a); $v=[math]::Sin($a)
Add-Poly @((620-$v*9-$u*24),(390+$u*9-$v*24),(620+$v*9-$u*24),(390-$u*9-$v*24),(620+$u*120),(390+$v*120)) 'f5c82e'
Add-Disc 620 390 36 'd0d6dc'
Write-Centered '0' 570 500 100 66 'ffffff'
Write-Centered 'km/h' 565 568 110 28 'b8c2ce'
foreach($i in 0..2){
    $lbl=@('EB-N','ATS-S','ATS-P')[$i]
    $col=@('2a7a42','345a9e','345a9e')[$i]
    Add-Round 48 (96+$i*76) 190 54 6 $col
    Write-Centered $lbl 48 (108+$i*76) 190 28 'f2f6fa'
}
Write-Centered 'N' 1060 220 120 96 '72e088'
Write-Centered '停車中' 1020 330 200 32 'dce2e8'
Save-Art 'speed'

# Left cab LCD: voltage, current, BC / MR brake cylinder pressure bars.
New-Canvas 1280 720 '1c2026'
Add-Block 0 0 1280 720 '22262d'
foreach($m in @(200,220,120,'V',.62,@('0','50','100','150')),@(500,220,120,'A',.50,@('-','0','+')),@(200,520,120,'BC',.52,@('0','400','800')),@(500,520,120,'MR',.78,@('0','500','1000'))){
    $x,$y,$r,$unit,$at,$marks=$m
    Add-Arc $x $y $r 155 230 6 'dce2e8'
    foreach($i in 0..20){Add-Ray $x $y (155+11.5*$i) ($r-$(if($i%5){10}else{20})) $r 3 'dce2e8'}
    Add-Ray $x $y (155+230*$at) 0 ($r-12) 6 'f5c82e'
    Write-Centered $unit ($x-50) ($y+30) 100 30 'dce2e8'
}
foreach($i in 0..7){
    $lbl=@('パンタ入','SIV','VVVF','CP','戸閉','ATS-P','駐車Ｂ','保安')[$i]
    $x=760+($i%2)*230; $y=90+[math]::Floor($i/2)*110
    Add-Round $x $y 200 76 8 $(if($i -eq 4 -or $i -eq 6){'2c7a44'}else{'333a44'})
    Write-Centered $lbl $x ($y+20) 200 30 'eef2f6'
}
Add-Block 760 560 430 100 '2d343e'
Write-Centered '列車番号  1428' 760 590 430 34 'eef2f6'
Save-Art 'monitor'

# Right cab angled TIMS screen (dark standby glass, textured for GLB UV contract)
New-Canvas 256 144 '14171c'
Add-Round 6 6 244 132 4 '1b2028'
Save-Art 'tims_off'

# Original promo screen (right door LCD) — 16:9 widescreen, zero trademarks or third-party ads.
New-Canvas 1280 720 '1c2026'
Add-Block 0 0 1280 720 'e8ecf0'
Add-Poly @(0,0,1280,0,1280,260,0,340) '262c34'
Add-Disc 1044 430 400 'ea662a'
Add-Disc 1044 430 320 'e8ecf0'
Add-Disc 1044 430 200 'e0362a'
Add-Disc 1044 430 140 'e8ecf0'
Write-Label 'ぐるっと、大阪の街へ。' 72 88 64 'ffffff'
Write-Label 'AROUND THE LOOP CITY' 78 182 32 'f08040'
Write-Label '車内マナーにご協力ください' 76 420 40 '1f262e'
Write-Label '優先座席付近では携帯電話の電源をお切りいただくか、' 76 492 23 '4a525c'
Write-Label '混雑時はマナーモードに設定のうえ通話をご遠慮ください。' 76 534 23 '4a525c'
Add-Round 76 600 320 64 10 'e85a19'
Write-Centered '大阪環状線' 76 614 320 32 'ffffff'
Save-Art 'lcd_ad'

# Original interior posters (no commercial brands).
foreach($k in 0..3){
    $p=@(@('21354a','ee6c2e','f4f6f8'),@('2f4d3b','f2c14e','ffffff'),@('5c2330','f2a65a','fdf6ec'),@('e8eaee','e85a19','222830'))[$k]
    $w=1280; $h=if($k -eq 3){480}else{900}
    New-Canvas $w $h $p[0]
    Add-Disc ($w*.76) ($h*.38) ($h*.44) $p[1]
    foreach($i in 0..4){
        $pen=[Drawing.Pen]::new([Drawing.ColorTranslator]::FromHtml("#$($p[2])"),(18-2*$i))
        $g.DrawBezier($pen,0,($h*.62+$h*.06*$i),($w*.32+40*$k),($h*.44+$h*.06*$i),($w*.6-40*$k),($h*.84+$h*.04*$i),$w,($h*.58+$h*.06*$i))
        $pen.Dispose()
    }
    Write-Label @('朝の街へ。','公園の休日','水辺の夕暮れ','環状線の旅')[$k] 48 36 ($h*.15) $p[2]
    Write-Label @('MORNING LOOP','PARK WEEKENDS','RIVERSIDE LIGHTS','AROUND OSAKA')[$k] 54 ($h*.27) ($h*.06) $p[2]
    Save-Art "ad$($k+1)"
}

# Ordinary seat moquette: deep forest green woven upholstery.
New-Canvas 1024 1024 '1c3f34'
$gtones='1b3c32','204539','17352c','244b3e','1a3a30','285244'
foreach($r in 0..31){
    $x=0
    while($x -lt 1024){
        $w=32*$rng.Next(1,4)
        if($x+$w -gt 1024){$w=1024-$x}
        Add-Block $x ($r*32) $w 32 $gtones[$rng.Next(0,$gtones.Count)]
        $x+=$w
    }
}
foreach($i in 0..255){Add-Block 0 ($i*4) 1024 1 '132d25'}
Save-Art 'moquette'

# Priority seat moquette: dark charcoal-black with colorful pictogram motifs.
New-Canvas 1024 1024 '181c1a'
$cols='d93829','2d72d9','e8b923','2ea043','e86c2a'
foreach($r in 0..7){
    foreach($c in 0..7){
        $x=$c*128+24; $y=$r*128+20; $col=$cols[($r*3+$c)%$cols.Count]
        Add-Disc ($x+26) ($y+18) 22 $col
        Add-Round ($x+10) ($y+32) 32 42 8 $col
        Add-Stroke ($x+18) ($y+74) ($x+16) ($y+92) 8 $col
        Add-Stroke ($x+34) ($y+74) ($x+36) ($y+92) 8 $col
    }
}
Save-Art 'moquette_priority'

# Seat cushion pads & cab seat fabric.
foreach($v in @('pad','1d4236','234c3f','17372d'),@('pad_dark','1b1f1d','242826','141716'),@('cab_fabric','243a60','2c4673','1c2e4d')){
    New-Canvas 512 512 $v[1]
    foreach($i in 0..9000){Add-Block $rng.Next(0,512) $rng.Next(0,512) 3 2 $v[2+$i%2]}
    Save-Art $v[0]
}

# Dark speckled grey vinyl floor + yellow tactile door threshold strip.
New-Canvas 512 512 '4b4e52'
foreach($i in 0..6400){Add-Block $rng.Next(0,512) $rng.Next(0,512) 2 2 @('55585c','424549','5d6065','3d4044')[$i%4]}
Save-Art 'floor'

New-Canvas 512 512 'e4be16'
foreach($i in 0..7){foreach($j in 0..15){
    $x=64*$i+$(if($j%2){32}else{0}); $y=32*$j
    foreach($dx in 0,-512){Add-Round ($x+$dx+5) ($y+5) 54 22 6 'bc9606'; Add-Round ($x+$dx+7) ($y+6) 50 18 5 'f2cb24'}
}}
Save-Art 'door_yellow'

# ---- Opaque labels atlas (2048x2048) ----
New-Canvas 2048 2048 'f1f3f4'
# Door header 19-bar vertical stripe [0,0,1024,160]: 8 smooth red->orange gradients + 3 yellow center + 8 gradients.
Add-Block 0 0 1024 160 'c8cfd6'
$bw=1024.0/19.0
foreach($i in 0..18){
    $x=$i*$bw+5
    $w=$bw-10
    if($i -ge 8 -and $i -le 10){
        Add-Block $x 8 $w 144 'f8d22e'
    }else{
        $steps=18
        for($k=0; $k -lt $steps; $k++){
            $t=$k/($steps-1.0)
            $r=[int](214+(240-214)*$t)
            $gg=[int](46+(130-46)*$t)
            $b=[int](74+(34-74)*$t)
            $hex='{0:x2}{1:x2}{2:x2}' -f $r,$gg,$b
            Add-Block $x (8+$k*(144.0/$steps)) $w (144.0/$steps+1) $hex
        }
    }
}

# Priority seat sign [0,256,1024,256]
Add-Block 0 256 1024 256 '1e8648'
Write-Centered '優先座席' 0 268 700 144 $paper; Write-Centered 'Priority Seat' 0 434 700 52 $paper
foreach($i in 0..2){Add-Round (712+100*$i) 306 88 150 12 $paper; Add-Disc (756+100*$i) 340 34 '2457a8'; Add-Stroke (756+100*$i) 370 (756+100*$i) 416 34 '2457a8'}

# Door caution [0,512,1024,256]
Add-Block 0 512 1024 256 'f4c418'
Write-Centered 'ドアにご注意' 240 522 760 110 $ink; Write-Centered 'Watch your hands' 240 676 760 48 $ink
Add-Disc 126 640 190 'd03421'; Add-Disc 126 640 156 $paper; Add-Stroke 100 676 150 596 26 $ink; Add-Stroke 66 580 186 700 18 'd03421'

# SOS intercom [0,768,1024,256]
Add-Block 0 768 1024 256 $paper
Add-Block 312 768 400 256 'd6302a'
Write-Centered 'SOS' 312 778 400 120 $paper; Write-Centered '非常通報装置' 312 924 400 56 $paper

# Door inner vertical yellow edge strip [1024,1152,32,896]
Add-Block 1024 1152 32 896 'f2ca20'
foreach($y in 1160,1560){Add-Block 1024 $y 32 12 'd6302a'; Add-Round 1030 ($y+18) 20 26 5 $ink}
$chars='ドアにご注意ください'.ToCharArray()
foreach($i in 0..($chars.Count-1)){Write-Centered "$($chars[$i])" 1014 (1260+$i*24) 52 18 $ink}
foreach($i in 0..($chars.Count-1)){Write-Centered "$($chars[$i])" 1014 (1680+$i*24) 52 18 $ink}

# End-wall plates (cars 1, 2, 3, 4, 5, 8) [1024, 192*i, 1024, 192]
$codes='クモハ322-21','モハ323-21','モハ322-5','モハ322-7','モハ323-503','クモハ323-21'
$cars='1','2','3','4','5','8'
foreach($i in 0..5){
    $y=192*$i
    Add-Block 1024 $y 1024 192 '6a7076'
    Write-Centered $cars[$i] 1044 ($y+8) 200 118 $paper
    Add-Disc 1340 ($y+58) 84 'd8322a'; Add-Disc 1340 ($y+58) 64 $paper; Add-Stroke 1318 ($y+58) 1362 ($y+58) 11 $ink; Add-Stroke 1314 ($y+32) 1366 ($y+84) 9 'd8322a'
    Write-Label $codes[$i] 1270 ($y+100) 70 $paper
}

# Fire extinguisher icon [0,1024,256,256]
Add-Block 0 1024 256 256 'c82a24'
Add-Round 92 1084 72 152 24 $paper; Add-Stroke 128 1082 128 1054 14 $paper; Add-Stroke 128 1062 172 1088 10 $paper

# Emergency door cock notice [256,1024,384,256]
Add-Block 256 1024 384 256 'f3f1ea'
Write-Label '非常用ドアコック' 286 1044 38 'c23a2a'
foreach($i in 0..3){Add-Block 286 (1110+24*$i) (310-48*($i%3)) 7 'c98a80'}
Add-Poly @(426,1222,466,1222,446,1256) 'c23a2a'

# Women-only car magenta plaque [0,1344,768,384] — wider magenta margins matching side_m322_7.jpg
Add-Block 0 1344 768 384 $women
Add-Round 84 1396 600 280 24 $paper
Add-Round 96 1408 576 256 18 $women
Write-Centered '女性専用車' 96 1432 576 98 $paper
Write-Centered 'Women Only' 96 1564 576 56 $paper

Save-Art 'labels'

# ---- Clipped decals atlas (2048x2048 transparent) ----
New-ClearCanvas 2048 2048

# Exterior car codes on skirt (no JR mark) [0, 128*i, 768, 128]
foreach($i in 0..5){
    $y=128*$i
    Write-Label $codes[$i] 14 ($y+14) 84 '262a2e'
}

# Paired wheelchair + stroller dark-grey rounded-square plaques w/ white border [1024, 0, 512, 256]
Add-Round 1030 8 240 240 26 'f4f6f8'
Add-Round 1042 20 216 216 20 '383d44'
Add-Wheelchair 1054 32 192 'ffffff' '383d44'
Add-Round 1286 8 240 240 26 'f4f6f8'
Add-Round 1298 20 216 216 20 '383d44'
Add-Pram 1310 32 192 'ffffff' '383d44'

# Priority seat window sticker (green top + red bottom bar) [1024, 288, 512, 256]
Add-Round 1024 288 512 256 16 'f4f6f8'
Add-Block 1038 302 484 114 '28946e'
Add-Block 1038 416 484 114 'd64834'
Write-Centered '優先席' 1038 310 484 82 'ffffff'
Write-Centered 'Priority Seat' 1038 432 484 54 'ffffff'

# Front apron white set numeral "21" [1024, 576, 384, 256]
Write-Centered '21' 1024 584 384 210 'f2f4f6'

# Front windscreen white sticker "LS21" (no JR logo!) [1024, 864, 512, 192]
Write-Centered 'LS21' 1024 878 512 150 'f2f4f6'

# Right windscreen car number WITHOUT JR mark [1024, 1088, 768, 128] and [1024, 1248, 768, 128]
Write-Centered 'Mc 322-21' 1024 1098 768 100 'f2f4f6'
Write-Centered 'Mc 323-21' 1024 1258 768 100 'f2f4f6'

# Interior floor wheelchair/pram icons [0, 1024, 512, 512] and [512, 1024, 512, 512]
Add-Wheelchair 0 1024 512 'ffffff' 'clear'
Add-Pram 512 1024 512 'ffffff' 'clear'

# Small capacity stencil "定員153" [0, 800, 512, 128]
Write-Label '定員 153' 12 820 72 '262a2e'

Save-Art 'decals'
