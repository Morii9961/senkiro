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

# ---- Driving cab: plates, scales and stickers as read on the desks of 9304, 9300 and 9301; block starts at row 1060 ----
$o=1060
function Add-Plate($x,$y,$w,$h,$back,$ink,$text,$font='jp',$px=10,$py=10,$edge){
    Add-Block $x ($o+$y) $w $h $(if($edge){$edge}else{$back}); if($edge){Add-Block ($x+4) ($o+$y+4) ($w-8) ($h-8) $back}
    if($text){Write-Ink $text $font @(($x+$px),($o+$y+$py),($w-2*$px),($h-2*$py)) $ink}
}
# Formation card: numbers of the set, eight cars.
Add-Plate 0 0 1000 586 'e9e7dc' '2b2c2e' $null 'jp' 0 0 '8d8c86'
$i=0; foreach($n in '9304','9854','9874','9884','9894','9864'){Write-Ink $n 'enr' @((60+150*$i),($o+60),112,46) '2b2c2e'; Add-Block (60+150*$i) ($o+126) 112 3 '6b6a66'; $i++}
Write-Ink 'Mc   M' 'enr' @(60,($o+142),70,24) '4a4a4a'
$i=0; foreach($n in '9804','9404'){Write-Ink $n 'enr' @((60+150*$i),($o+210),112,46) '2b2c2e'; $i++}
Add-Block 40 ($o+190) 590 3 '55544f'; Add-Block 40 ($o+310) 590 3 '55544f'; Add-Block 40 ($o+190) 3 122 '55544f'; Add-Block 628 ($o+190) 3 122 '55544f'
Write-Ink '8' 'enr' @(700,($o+215),76,130) 'd2453c'
foreach($r in 0..6){foreach($q in 0..($r%3+2)){Add-Block (56+130*$q) ($o+350+30*$r) (84+($r*7)%30) 9 '9b9a93'}}
Write-Ink '車内情報表示付' 'jpr' @(680,($o+470),250,34) '4a4a4a'
# Stickers right of the running card.
Add-Round 1020 $o 200 300 10 'f4f1ea'; Add-Round 1020 $o 200 84 10 'cf2f33'; Add-Block 1020 ($o+60) 200 24 'cf2f33'
Write-Ink '種別変更時' 'jp' @(1030,($o+22),180,42) 'ffffff'
foreach($q in @('スタフ抜取',110,140),@('2駅停車後',158,140)){Add-Disc 1042 ($o+$q[1]+16) 14 'cf2f33'; Write-Ink $q[0] 'jp' @(1056,($o+$q[1]),$q[2],32) 'cf2f33'}
Write-Ink '途中駅から' 'jpr' @(1050,($o+212),150,26) 'cf2f33'; Write-Ink 'の場合' 'jpr' @(1080,($o+248),90,26) 'cf2f33'
Add-Round 1020 ($o+310) 200 154 10 '2f55a8'; Write-Ink 'スタフ' 'jp' @(1060,($o+328),120,46) 'ffffff'; Write-Ink '指差確認' 'jp' @(1034,($o+396),172,50) 'ffffff'
foreach($q in @(474,'列車種別'),@(602,'編成両数')){Add-Round 1020 ($o+$q[0]) 200 118 10 'd8c84e'; Add-Round 1027 ($o+$q[0]+7) 186 104 8 'f6f3e6'; Write-Ink $q[1] 'jp' @(1040,($o+$q[0]+32),160,54) '26272a'}
# Gauge face with a red sector.
Add-Disc 1440 ($o+200) 396 'd9ddd6'
foreach($i in 0..50){
    $a=(225-$i*270/50)*[math]::PI/180; $l=$(if($i%10){.90}else{.84})
    Add-Stroke (1440+190*[math]::Cos($a)) ($o+200-190*[math]::Sin($a)) (1440+190*$l*[math]::Cos($a)) ($o+200-190*$l*[math]::Sin($a)) $(if($i%10){2}else{4}) '2b2c2e'
}
foreach($i in 0..5){$a=(225-$i*54)*[math]::PI/180; $s="$($i*200)"; $w=17*$s.Length; Write-Ink $s 'enr' @((1440+128*[math]::Cos($a)-$w/2),($o+200-128*[math]::Sin($a)-14),$w,28) '2b2c2e'}
foreach($i in 0..10){$a=(225-(37+$i*.5)*270/50)*[math]::PI/180; Add-Stroke (1440+186*[math]::Cos($a)) ($o+200-186*[math]::Sin($a)) (1440+150*[math]::Cos($a)) ($o+200-150*[math]::Sin($a)) 6 'b7332f'}
# Reverser gate F N R.
Add-Plate 1240 420 330 420 '17191b' 'ffffff' $null 'jp' 0 0 'c9ccca'
Add-Round 1440 ($o+470) 78 320 39 'c9ccca'; Add-Round 1448 ($o+478) 62 304 31 '050607'
foreach($q in @('F',500),@('N',606),@('R',712)){Write-Ink $q[0] 'enr' @(1272,($o+$q[1]),46,54) 'eceeec'; if($q[0] -ne 'F'){Add-Round 1340 ($o+$q[1]+10) 76 34 12 'eceeec'; Add-Round 1346 ($o+$q[1]+16) 64 22 8 '17191b'}}
# Controller scales; the drum covers angles .735 to -1.62 rad, row 0 is the far end.
function Get-Notch($a){[int](2+836*(.735-$a)/2.355)}
foreach($c in 1660,1800){
    Add-Block $c $o 130 840 '17191b'; Add-Block ($c+4) $o 3 820 'd9dbd8'; Add-Block ($c+123) $o 3 820 'd9dbd8'; Add-Block ($c+4) ($o+820) 122 3 'd9dbd8'
    $k=0; foreach($a in .62,.50,.42,.34,.26,.18,.10){$w=$(if($k){62}else{84}); Add-Block ($c+22) ($o+(Get-Notch $a)) $w $(if($k){6}else{12}) $(if($k){'eceeec'}else{'d8342e'}); $k++}
    Add-Round ($c+18) ($o+(Get-Notch -.04)) 92 24 10 'eceeec'; Add-Round ($c+24) ($o+(Get-Notch -.04)+6) 80 12 5 '17191b'
    foreach($a in -.30,-.46,-.62,-.78,-.94){Add-Block ($c+22) ($o+(Get-Notch $a)) 56 7 'eceeec'}
    Add-Disc ($c+66) ($o+790) 18 'a9adab'
}
Write-Ink 'E' 'enr' @(1886,($o+(Get-Notch .62)-14),30,34) 'd8342e'
$k=6; foreach($a in .50,.42,.34,.26,.18,.10){Write-Ink "$k" 'enr' @(1894,($o+(Get-Notch $a)-8),14,22) 'eceeec'; $k--}
Write-Ink 'N' 'enr' @(1896,($o+(Get-Notch -.04)+30),24,30) 'eceeec'
$k=1; foreach($a in -.30,-.46,-.62,-.78,-.94){Write-Ink "$k" 'enr' @(1886,($o+(Get-Notch $a)-10),16,26) 'eceeec'; $k++}
Write-Ink 'P' 'enr' @(1880,($o+(Get-Notch -1.14)),32,44) 'eceeec'
# Small plates.
Add-Plate 0 640 160 98 'dcdad0' '2a2b2c' $null; Write-Ink 'モニタ' 'jp' @(18,($o+650),124,34) '2a2b2c'; Write-Ink 'ブザー切' 'jp' @(14,($o+692),132,34) '2a2b2c'
Add-Plate 170 640 130 80 'dcdad0' '2a2b2c' '輝度' 'jp' 26 12
Add-Plate 350 640 280 40 '15171a' 'eceeec' '電流指示計' 'jpr' 20 7
Add-Plate 660 600 340 84 'f2f0e8' '1c1d1f' '9304' 'enr' 40 14
Add-Plate 660 690 340 84 'f2f0e8' '1c1d1f' '9404' 'enr' 40 14
Add-Plate 0 760 420 76 '25282a' 'd9dcda' 'ATS表示器' 'jpr' 10 10
Add-Plate 440 760 210 81 '25282a' 'd9dcda' $null; Write-Ink 'ATS' 'enr' @(505,($o+764),80,30) 'd9dcda'; Write-Ink 'リセット' 'jpr' @(480,($o+804),130,30) 'd9dcda'
Add-Plate 0 850 480 106 '25282a' 'd9dcda' $null; Write-Ink 'モニタ表示' 'jpr' @(14,($o+858),200,40) 'd9dcda'; Write-Ink 'リセット' 'jpr' @(34,($o+908),160,40) 'd9dcda'; Write-Ink '低加速' 'jpr' @(280,($o+858),150,40) 'd9dcda'; Write-Ink '高加速' 'jpr' @(280,($o+908),150,40) 'd9dcda'
Add-Plate 490 850 330 76 '101213' 'eceeec' 'パンタグラフ下' 'jpr' 14 16 'c9ccca'
Add-Plate 830 850 360 88 '101213' 'eceeec' 'バイパスブレーキスイッチ' 'jpr' 16 20 'c9ccca'
Add-Plate 1200 850 300 80 '101213' 'eceeec' '前照灯スイッチ' 'jpr' 16 18 'c9ccca'
Add-Plate 1510 850 220 67 '101213' 'eceeec' '電気笛' 'jpr' 26 13 'c9ccca'
Add-Round 1740 ($o+850) 230 132 12 'd23a35'; Add-Block 1746 ($o+896) 218 80 'f7f4ee'; Write-Ink '基本動作の励行' 'jp' @(1752,($o+858),206,30) 'ffffff'; Write-Ink '信号確認' 'jp' @(1766,($o+902),178,32) 'd23a35'; Write-Ink 'スタフ確認' 'jp' @(1760,($o+940),190,32) 'd23a35'
# PRiVACE 2359 rotated 90 deg CW into unused right strip (1940, 1060, 104, 444) so existing atlas stays intact.
$oldT=$g.Transform
$g.TranslateTransform(2044,1060)
$g.RotateTransform(90)
Write-Ink '2359' 'en' @(24,14,396,76) 'f1f0ea'
$g.Transform=$oldT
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
Add-Grain 'c29b62' @('ad854c','d2b077','a07a45','dcc08a','b88f58') 900 1024 1024
Save-Art 'wood'
Add-Grain '7d4f33' @('6b4029','8f6040','5c3522','9a6a47','744930') 900 1024 1024
Save-Art 'wood_dark'
foreach($v in @('velour','1f4a30','25553a','1a4029','16361f'),@('velour_priority','7d6a78','877483','70606c','655460')){
    New-Canvas 512 512 $v[1]
    foreach($i in 0..16000){Add-Block $rng.Next(0,512) $rng.Next(0,512) 1 $rng.Next(2,6) $v[2+$i%3]}
    Save-Art $v[0]
}
# Centre panels: the same green with a fine lozenge figure.
New-Canvas 512 512 '2a4538'
foreach($i in 0..12000){Add-Block $rng.Next(0,512) $rng.Next(0,512) 1 $rng.Next(2,5) @('30503f','253d31','2d4a3b')[$i%3]}
foreach($r in 0..31){foreach($q in 0..15){
    $x=32*$q+$(if($r%2){16}else{0}); $y=16*$r
    $c=@('587868','5f8070','52705f')[($r*3+$q*5)%3]; foreach($dx in 0,-512){foreach($dy in 0,-512){Add-Poly @(($x+$dx+16),($y+$dy+3),($x+$dx+29),($y+$dy+16),($x+$dx+16),($y+$dy+29),($x+$dx+3),($y+$dy+16)) $c}}
}}
Save-Art 'velour_dot'
New-Canvas 1024 1024 '7f7271'
foreach($i in 0..26000){Add-Block $rng.Next(0,1024) $rng.Next(0,1024) $rng.Next(1,4) $rng.Next(1,4) @('897c7a','756867','918482','6d6160')[$i%4]}
Save-Art 'floor'
# Aisle: square tiles, six across.
New-Canvas 1024 1024 'b6aaa1'
foreach($r in 0..5){foreach($q in 0..5){
    $s=1024/6
    Add-Block ($q*$s) ($r*$s) $s $s @('bbb0a7','b1a59c','c0b5ad','b6aaa2')[$rng.Next(0,4)]
}}
foreach($i in 0..20000){Add-Block $rng.Next(0,1024) $rng.Next(0,1024) 2 2 @('c4bab2','a99d94','beb3aa','afa39a')[$i%4]}
foreach($q in 0..5){Add-Block ($q*1024/6) 0 3 1024 '93877f'; Add-Block 0 ($q*1024/6) 1024 3 '93877f'}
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
# Lit lenses: warm white of the upper lamps on the left half, cold white of the lower ones on the right.
New-Canvas 64 32 'fff1cc'
Add-Block 32 0 32 32 'f3f8ff'
Save-Art 'head'

# Left door screen: own motif in the wide format of the photographed page, dark above and below.
New-Canvas 1280 960 '1c2026'
Add-Block 0 120 1280 640 'bfe0ea'
Add-Block 0 330 1280 200 'dcebe6'
Add-Disc 1035 255 150 'fff3cf'
$ridge={param($y,$h,$f,$p,$c) $q=@(0,780); foreach($i in 0..40){$q+=@((32*$i),($y-$h*[math]::Sin($i*$f+$p)-$h*.35*[math]::Sin($i*$f*2.7+$p*3)))}; Add-Poly ($q+@(1280,780)) $c}
& $ridge 380 62 .13 .6 '8fb9ae'
& $ridge 450 44 .19 2.1 '6ba08c'
& $ridge 520 26 .11 4.0 '4d8a6b'
Add-Poly @(0,760,0,650,420,560,760,548,1280,590,1280,760) '8fc4d6'
Add-Poly @(0,700,430,590,760,572,430,610,0,740) 'd8eef3'
Add-Poly @(0,760,0,720,300,690,640,700,1280,650,1280,760) '7fae5a'
foreach($t in @(110,560,1.0),@(330,560,.8),@(520,556,.62),@(1130,540,1.05),@(930,548,.72)){
    $x,$y,$k=$t
    Add-Poly @(($x-9*$k),($y+130*$k),($x-5*$k),$y,($x+5*$k),$y,($x+9*$k),($y+130*$k)) '6b4a3c'
    foreach($d in @(0,-40,96),@(-52,-8,78),@(54,-6,80),@(-26,18,70),@(30,22,68)){Add-Disc ($x+$d[0]*$k) ($y+$d[1]*$k) ($d[2]*$k) 'efa9bd'}
    foreach($d in @(-6,-52,60),@(-54,-20,48),@(46,-20,50),@(8,2,44)){Add-Disc ($x+$d[0]*$k) ($y+$d[1]*$k) ($d[2]*$k) 'f7cdd8'}
}
Write-Label '沿線さんぽ' 56 150 40 '2d5a48'
Write-Label '川べりの桜をたずねて' 54 200 76 '1f4437'
Add-Block 0 760 1280 74 'f4f6f2'
Add-Disc 58 797 26 '4d8a6b'
Write-Label '歩きやすい靴でお出かけください' 88 776 38 '1f2a2c'
Save-Art 'lcd_ad'

# ---- PRiVACE car 2359 striped carpet (car number placed in unused strip of decals.png) ----
New-Canvas 512 512 '594c3d'
foreach($i in 0..31){
    $y=$i*16
    Add-Block 0 $y 512 4 @('6b5c47','4e4234','7d6b4f','55493a')[$i%4]
    Add-Block 0 ($y+8) 512 2 '8a7554'
}
foreach($i in 0..8000){Add-Block $rng.Next(0,512) $rng.Next(0,512) 2 1 @('665745','4a3e31','75644a')[$i%3]}
Save-Art 'carpet'

