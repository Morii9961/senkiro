# Original printable graphics for the Keihan 8000 series (set 8001F).
# No corporate logos, pigeon/dove Limited Express emblem, or Premium Car trademarks are reproduced.
# -FrameSheet <file> draws every frame of displays.json on one review sheet and stops.
param([Parameter(Mandatory)][string]$OutputDir,[string]$FrameSheet)
. (Join-Path $PSScriptRoot '../common/artkit.ps1')
Read-Displays (Join-Path $PSScriptRoot 'displays.json')
if($FrameSheet){Save-FrameSheet $FrameSheet; return}
$rng=[Random]::new(8001)
Save-DefaultFrames

# ---- Exterior car number atlas (2048x2048 alpha-clipped, NO corporate logos or bird emblems) ----
New-ClearCanvas 2048 2048
$nums = @{
    '8001'=@(0,0); '8051'=@(1024,0);
    '8101'=@(0,320); '8501'=@(1024,320);
    '8801'=@(0,640); '8751'=@(1024,640);
    '8551'=@(0,960); '8151'=@(1024,960);
}
foreach($n in $nums.Keys){
    $ox,$oy=$nums[$n]
    Write-Ink $n 'en' @(($ox+90),($oy+50),844,210) 'f4f3ed'
}
# Dark ink numbers for yellow lower body panels (8001..8151 excluding 8551 all-red car)
$numsDark = @{
    '8001'=@(0,1280); '8051'=@(512,1280);
    '8101'=@(1024,1280); '8501'=@(1536,1280);
    '8801'=@(0,1536); '8751'=@(512,1536);
    '8151'=@(1024,1536);
}
foreach($n in $numsDark.Keys){
    $ox,$oy=$numsDark[$n]
    Write-Ink $n 'en' @(($ox+44),($oy+36),424,148) '242220'
}
# Gold car number 8551 + neutral car markers (1..8)
Write-Ink '8551' 'en' @(1580,1572,424,148) 'd6b858'
for($i=1;$i -le 8;$i++){
    $ox = ($i - 1) * 256
    Write-Ink "$i" 'en' @(($ox+58),1800,140,200) 'f4e3a8'
}
Save-Art 'decals'

# ---- Saloon wood grain (dark vertical grain for door-side privacy screens and end doors) ----
function Add-Grain($base,$tones,$n,$w,$h){
    New-Canvas $w $h $base
    foreach($i in 1..$n){
        $x=$rng.Next(0,$w); $t=$rng.Next(1,6); $c=$tones[$rng.Next(0,$tones.Count)]
        $b=[Drawing.SolidBrush]::new([Drawing.Color]::FromArgb($rng.Next(26,90),[Drawing.ColorTranslator]::FromHtml("#$c")))
        $a=$rng.Next(0,$h); $l=$rng.Next([int]($h*.25),$h)
        foreach($dx in 0,(-$w)){foreach($dy in 0,(-$h)){$g.FillRectangle($b,$x+$dx,$a+$dy,$t,$l)}}
        $b.Dispose()
    }
}
Add-Grain '2e2b2c' @('3a3638','242224','444042','1d1c1e','353234') 850 1024 1024
Save-Art 'wood_dark'

# ---- Premium Car gold 45-degree diamond-lattice door panel (no text, no bird emblem) ----
New-Canvas 1024 1024 '8c722c'
$step = 128
for($r=-1;$r -lt 10;$r++){
    for($c=-1;$c -lt 10;$c++){
        $cx = $c * $step; $cy = $r * $step
        $light = (($r + $c) % 2 -eq 0)
        Add-Poly @($cx,($cy-$step/2),($cx+$step/2),$cy,$cx,($cy+$step/2),($cx-$step/2),$cy) $(if($light){'c8ab56'}else{'8e732b'})
        Add-Poly @($cx,($cy-$step/2+10),($cx+$step/2-10),$cy,$cx,($cy+$step/2-10),($cx-$step/2+10),$cy) $(if($light){'d9be6a'}else{'7d6423'})
        Add-Stroke $cx ($cy-$step/2) ($cx+$step/2) $cy 3 '6e571c'
        Add-Stroke ($cx+$step/2) $cy $cx ($cy+$step/2) 3 '6e571c'
        Add-Stroke $cx ($cy+$step/2) ($cx-$step/2) $cy 3 '6e571c'
        Add-Stroke ($cx-$step/2) $cy $cx ($cy-$step/2) 3 '6e571c'
    }
}
# Brushed horizontal metallic sheen streaks
for($i=0;$i -lt 4000;$i++){
    $c = @('e0c87a','6b541b','b39744')[$i % 3]
    $b=[Drawing.SolidBrush]::new([Drawing.Color]::FromArgb(22,[Drawing.ColorTranslator]::FromHtml("#$c")))
    $g.FillRectangle($b,$rng.Next(0,1024),$rng.Next(0,1024),$rng.Next(12,64),2)
    $b.Dispose()
}
Save-Art 'gold_lattice'

# ---- Dark charcoal floral-patterned moquette (ordinary cars & double-decker) ----
New-Canvas 512 512 '29282c'
for($i=0;$i -lt 18000;$i++){
    Add-Block $rng.Next(0,512) $rng.Next(0,512) 2 2 @('343238','222126','3c3940','2d2a30')[$i % 4]
}
for($r=0;$r -lt 8;$r++){
    for($c=0;$c -lt 8;$c++){
        $cx = $c * 64 + $(if($r % 2){32}else{0}); $cy = $r * 64 + 32
        foreach($dx in 0,-512){
            foreach($dy in 0,-512){
                $px=$cx+$dx; $py=$cy+$dy
                Add-Poly @(($px-14),($py),($px),($py-20),($px+14),($py),($px),($py+16)) '453e42'
                Add-Disc $px ($py-4) 10 '564a4c'
                Add-Disc ($px+20) ($py+18) 8 '3d3a42'
            }
        }
    }
}
Save-Art 'velour'

# ---- Premium Car black-charcoal dotted velvet ----
New-Canvas 512 512 '1c1d21'
for($i=0;$i -lt 16000;$i++){
    Add-Block $rng.Next(0,512) $rng.Next(0,512) 2 2 @('24262c','17181c','292b32')[$i % 3]
}
for($r=0;$r -lt 16;$r++){
    for($c=0;$c -lt 16;$c++){
        $x = $c * 32 + $(if($r % 2){16}else{0}); $y = $r * 32
        Add-Disc $x $y 5 '3c3f4a'
        Add-Disc ($x+16) ($y+16) 3 '533d3a'
    }
}
Save-Art 'velour_prem'

# ---- Slate-grey tiled ordinary car floor (after saloon_8505.jpg) ----
New-Canvas 1024 1024 '4f535a'
$tile = 1024 / 4
for($r=0;$r -lt 4;$r++){
    for($c=0;$c -lt 4;$c++){
        Add-Block ($c*$tile) ($r*$tile) $tile $tile @('52565e','4b4f57','565a62','4e5259')[($r*3+$c)%4]
    }
}
for($i=0;$i -lt 22000;$i++){
    Add-Block $rng.Next(0,1024) $rng.Next(0,1024) 2 2 @('5e626a','44484f','62666e','40434a')[$i%4]
}
for($k=0;$k -le 4;$k++){
    Add-Block ($k*$tile-2) 0 4 1024 '767b82'
    Add-Block 0 ($k*$tile-2) 1024 4 '767b82'
}
Save-Art 'floor'

# ---- Double-decker warm taupe/brown patterned carpet (after dd_1f.jpg / dd_2f.jpg) ----
New-Canvas 512 512 '6c5e50'
for($i=0;$i -lt 16000;$i++){
    Add-Block $rng.Next(0,512) $rng.Next(0,512) 2 2 @('786858','5e5144','837260','574b3f')[$i%4]
}
for($r=0;$r -lt 8;$r++){
    for($c=0;$c -lt 8;$c++){
        $cx = $c * 64 + $(if($r % 2){32}else{0}); $cy = $r * 64 + 32
        Add-Disc $cx $cy 24 '8d7963'
        Add-Disc $cx $cy 12 '514438'
    }
}
Save-Art 'carpet_dd'

# ---- Premium Car concentric beige/taupe carpet & grey runner (after premium_seat.jpg) ----
New-Canvas 512 512 '9b8873'
for($i=0;$i -lt 14000;$i++){
    Add-Block $rng.Next(0,512) $rng.Next(0,512) 2 2 @('a8957e','8a7864','b3a089','7f6f5b')[$i%4]
}
for($rad=460;$rad -ge 60;$rad-=48){
    $pen=[Drawing.Pen]::new([Drawing.ColorTranslator]::FromHtml($(if(($rad/48)%2 -eq 0){'#75634f'}else{'#c2b19a'})),10)
    $g.DrawEllipse($pen,[float](256-$rad/2),[float](256-$rad/2),[float]$rad,[float]$rad)
    $pen.Dispose()
}
Save-Art 'carpet_prem'

New-Canvas 512 512 '5b6067'
for($i=0;$i -lt 12000;$i++){
    Add-Block $rng.Next(0,512) $rng.Next(0,512) 2 2 @('666c74','4e5359','70767e')[$i%3]
}
Add-Block 0 0 18 512 'a09a8f'
Add-Block 494 0 18 512 'a09a8f'
Save-Art 'aisle_prem'

# ---- Gold curtain pleated texture ----
New-Canvas 256 512 'b59a4a'
for($x=0;$x -lt 256;$x+=16){
    Add-Block $x 0 6 512 'caa956'
    Add-Block ($x+6) 0 4 512 '9e8438'
    Add-Block ($x+10) 0 6 512 'b09444'
}
Save-Art 'curtain'

# ---- Original travel posters (no real operator branding) ----
foreach($k in 0..2){
    $p=@(@('691b22','e5c668','f8f3e6'),@('223d35','d9a44a','f6f0de'),@('24385c','e8c870','f8f6ee'))[$k]
    New-Canvas 1456 1028 $p[0]
    Add-Disc 1080 (320+60*$k) 420 $p[1]
    foreach($i in 0..5){
        $pen=[Drawing.Pen]::new([Drawing.ColorTranslator]::FromHtml("#$($p[2])"),(18-2*$i))
        $g.DrawBezier($pen,0,(640+65*$i),(400+40*$k),(460+60*$i),(840-60*$k),(850+40*$i),1456,(600+65*$i)); $pen.Dispose()
    }
    Write-Label @('鴨川の朝','東山の秋','水辺の旅')[$k] 64 60 110 $p[2]
    Write-Label @('MORNING RIVER','AUTUMN HILLS','RIVERSIDE EXPRESS')[$k] 68 206 50 $p[2]
    Save-Art "poster$($k+1)"
}

# ---- Lit white headlight LED bar texture ----
New-Canvas 64 32 'f7faff'
Add-Block 32 0 32 32 'fff9ed'
Save-Art 'head'

# ---- Driving cab circular analog dial gauges (after cab_8059.jpg) ----
function Save-AnalogGauge($id,$title,$unit,$maxVal,$step,$needleDeg,$redFrom){
    New-Canvas 512 512 '1c1d20'
    $cx=256;$cy=256;$r=228
    Add-Disc $cx $cy ($r*2+18) '3b3f44'
    Add-Disc $cx $cy ($r*2) 'f4f3ee'
    for($i=0;$i -le ($maxVal/$step);$i++){
        $v=$i*$step
        $ang=(225 - $v/$maxVal * 270) * [math]::PI / 180
        $x0=$cx+($r-26)*[math]::Cos($ang); $y0=$cy-($r-26)*[math]::Sin($ang)
        $x1=$cx+($r-6)*[math]::Cos($ang);  $y1=$cy-($r-6)*[math]::Sin($ang)
        $col=if($v -ge $redFrom){'c82028'}else{'1c1d20'}
        Add-Stroke $x0 $y0 $x1 $y1 $(if($i%2 -eq 0){6}else{3}) $col
        if($i%2 -eq 0){
            $tx=$cx+($r-58)*[math]::Cos($ang)-28; $ty=$cy-($r-58)*[math]::Sin($ang)-16
            Write-Centered "$v" $tx $ty 56 26 $col
        }
    }
    Write-Centered $title 156 152 200 28 '24262a'
    Write-Centered $unit  156 320 200 26 '444850'
    $na=$needleDeg * [math]::PI / 180
    $nx=$cx+($r-48)*[math]::Cos($na); $ny=$cy-($r-48)*[math]::Sin($na)
    Add-Stroke $cx $cy $nx $ny 9 'd42024'
    Add-Disc $cx $cy 34 '282a2d'
    Save-Art $id
}
Save-AnalogGauge 'speed' 'SPEED' 'km/h' 140 10 225 110
Save-AnalogGauge 'monitor' 'MR / BC' 'kPa x100' 10 1 20 8
