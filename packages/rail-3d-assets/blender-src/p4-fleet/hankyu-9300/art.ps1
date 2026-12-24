# Original printable graphics for the Hankyu 9300. No company marks or emblems. Atlas rectangles match spec.json.
# -FrameSheet <file> draws every frame of displays.json on one review sheet and stops.
param([Parameter(Mandatory)][string]$OutputDir,[string]$FrameSheet)
. (Join-Path $PSScriptRoot '../common/artkit.ps1')
Read-Displays (Join-Path $PSScriptRoot 'displays.json')
if($FrameSheet){Save-FrameSheet $FrameSheet; return}
$rng=[Random]::new(9300)
Save-DefaultFrames

# ---- Car numbers: broad figures with flat stroke ends, after photographs of 9303 and 9410 ----
function Get-Points($v){for($i=0;$i -lt $v.Count;$i+=2){[Drawing.PointF]::new([float]$v[$i],[float]$v[$i+1])}}
function Add-Numeral($d,$x,$y,$h,$c){
    $old=$g.Transform
    $m=[Drawing.Drawing2D.Matrix]::new([float]$h,0,0,[float]$h,[float]$x,[float]$y); $g.Transform=$m
    $color=[Drawing.ColorTranslator]::FromHtml("#$c")
    $pen=[Drawing.Pen]::new($color,.205); $brush=[Drawing.SolidBrush]::new($color)
    $p=[Drawing.Drawing2D.GraphicsPath]::new()
    switch("$d"){
        '0'{$g.DrawEllipse($pen,.1025,.1025,.615,.795)}
        '1'{$g.FillRectangle($brush,.30,0,.215,1)}
        '3'{
            $p.AddArc(.155,.1025,.47,.375,200,235); $g.DrawPath($pen,$p); $p.Reset()
            $p.AddArc(.085,.4875,.60,.41,-80,232); $g.DrawPath($pen,$p)
            $g.FillRectangle($brush,.355,.405,.14,.165)
        }
        '4'{
            $p.FillMode='Alternate'
            $p.AddPolygon(([Drawing.PointF[]](Get-Points @(.46,0,.725,0,.725,.645,.80,.645,.80,.86,.725,.86,.725,1,.50,1,.50,.86,0,.86,0,.70))))
            $p.AddPolygon(([Drawing.PointF[]](Get-Points @(.50,.27,.50,.645,.235,.645)))); $g.FillPath($brush,$p)
        }
        '5'{
            $g.FillPolygon($brush,([Drawing.PointF[]](Get-Points @(.13,0,.70,0,.70,.205,.325,.205,.30,.42,.10,.55,.075,.55))))
            $p.AddArc(.065,.4425,.61,.455,-125,277); $g.DrawPath($pen,$p)
        }
        '7'{$g.FillPolygon($brush,([Drawing.PointF[]](Get-Points @(.02,0,.77,0,.77,.17,.40,1,.145,1,.49,.205,.02,.205))))}
        '8'{$g.DrawEllipse($pen,.165,.1025,.49,.345); $g.DrawEllipse($pen,.1025,.4475,.615,.45)}
        '9'{
            $p.AddArc(.09,.1025,.655,.795,143,-233)
            $p.AddBezier(.4175,.1025,.22,.1025,.1025,.20,.1025,.325); $p.AddBezier(.1025,.325,.1025,.46,.24,.53,.40,.53); $p.AddBezier(.40,.53,.56,.53,.69,.47,.735,.39)
            $g.DrawPath($pen,$p)
        }
        default{throw "no numeral $d"}
    }
    $g.Transform=$old; $pen.Dispose(); $brush.Dispose(); $p.Dispose(); $m.Dispose()
}
New-ClearCanvas 2048 2048
$at=@{'9304'=@(0,0);'9404'=@(1024,0);'9874'=@(0,336);'9854'=@(1024,336);'9804'=@(0,672)}
foreach($n in $at.Keys){for($i=0;$i -lt 4;$i++){Add-Numeral $n[$i] ($at[$n][0]+256*$i+128-91) ($at[$n][1]+52) 222 'f1f0ea'}}
# Triangle below the sill, car position tiles.
Add-Poly @(1048,712,1212,712,1130,852) 'f1f0ea'
foreach($i in 1..8){
    $x=1240+170*(($i-1)%4); $y=700+170*[math]::Floor(($i-1)/4)
    Add-Round $x $y 160 160 14 'f4f3ee'
    Write-Ink "$i" 'en' @(($x+$(if($i -eq 1){62}else{48})),($y+34),$(if($i -eq 1){34}else{64}),92) '2a2a2c'
}
Save-Art 'decals'

# ---- Saloon materials ----
function Add-Grain($base,$tones,$n,$w,$h){
    New-Canvas $w $h $base
    foreach($i in 1..$n){
        # Straight vertical figure, wrapped at the seams.
        $x=$rng.Next(0,$w); $t=$rng.Next(1,7); $c=$tones[$rng.Next(0,$tones.Count)]
        $b=[Drawing.SolidBrush]::new([Drawing.Color]::FromArgb($rng.Next(26,96),[Drawing.ColorTranslator]::FromHtml("#$c")))
        $a=$rng.Next(0,$h); $l=$rng.Next([int]($h*.25),$h)
        foreach($dx in 0,(-$w)){foreach($dy in 0,(-$h)){$g.FillRectangle($b,$x+$dx,$a+$dy,$t,$l)}}
        $b.Dispose()
    }
}
Add-Grain 'bd8a55' @('a87343','cf9f68','9b683a','d8ab76','b17d49') 900 1024 1024
Save-Art 'wood'
Add-Grain '7d4f33' @('6b4029','8f6040','5c3522','9a6a47','744930') 900 1024 1024
Save-Art 'wood_dark'
foreach($v in @('velour','2c5a36','316440','264f2f','1f4327'),@('velour_priority','7d6a78','877483','70606c','655460')){
    New-Canvas 512 512 $v[1]
    foreach($i in 0..16000){Add-Block $rng.Next(0,512) $rng.Next(0,512) 1 $rng.Next(2,6) $v[2+$i%3]}
    Save-Art $v[0]
}
# Centre panels: the same green with a fine lozenge figure.
New-Canvas 512 512 '3b6b41'
foreach($i in 0..12000){Add-Block $rng.Next(0,512) $rng.Next(0,512) 1 $rng.Next(2,5) @('437648','345f39','2d5532')[$i%3]}
foreach($r in 0..31){foreach($q in 0..15){
    $x=32*$q+$(if($r%2){16}else{0}); $y=16*$r
    foreach($dx in 0,-512){Add-Poly @(($x+$dx+8),($y+2),($x+$dx+14),($y+8),($x+$dx+8),($y+14),($x+$dx+2),($y+8)) '6a8f5b'}
}}
Save-Art 'velour_dot'
New-Canvas 1024 1024 '8b7f73'
foreach($i in 0..26000){Add-Block $rng.Next(0,1024) $rng.Next(0,1024) $rng.Next(1,4) $rng.Next(1,4) @('94887b','81756a','9c9084','786d62')[$i%4]}
Save-Art 'floor'
# Aisle: square tiles, six across.
New-Canvas 1024 1024 'b3a48f'
foreach($r in 0..5){foreach($q in 0..5){
    $s=1024/6
    Add-Block ($q*$s) ($r*$s) $s $s @('b9ab96','b0a18c','bfb19c','b5a691')[$rng.Next(0,4)]
}}
foreach($i in 0..20000){Add-Block $rng.Next(0,1024) $rng.Next(0,1024) 2 2 @('c2b5a1','a89983','bcae99','aea08b')[$i%4]}
foreach($q in 0..5){Add-Block ($q*1024/6) 0 3 1024 '94866f'; Add-Block 0 ($q*1024/6) 1024 3 '94866f'}
Save-Art 'aisle'

# Travel sheets with made-up motifs.
foreach($k in 0..2){
    $p=@(@('19402f','d9b45a','f6f0de'),@('5b2331','e9d9b8','ffffff'),@('24476b','e8895a','fbf5e8'))[$k]
    New-Canvas 1456 1028 $p[0]
    Add-Disc 1060 (330+70*$k) 440 $p[1]
    foreach($i in 0..5){
        $pen=[Drawing.Pen]::new([Drawing.ColorTranslator]::FromHtml("#$($p[2])"),(20-2*$i))
        $g.DrawBezier($pen,0,(640+70*$i),(420+40*$k),(450+60*$i),(820-60*$k),(860+40*$i),1456,(600+70*$i)); $pen.Dispose()
    }
    Write-Label @('京の朝、特急で。','嵐山もみじ道','淀川を渡る風')[$k] 60 60 120 $p[2]
    Write-Label @('MORNING IN KYOTO','MAPLE WALK, ARASHIYAMA','WIND OVER THE YODO')[$k] 66 220 52 $p[2]
    Save-Art "poster$($k+1)"
}
foreach($s in 'lcd_info','lcd_ad'){if(-not (Test-Path (Join-Path $OutputDir "$s.png"))){New-Canvas 64 48 '20303a'; Save-Art $s}}
