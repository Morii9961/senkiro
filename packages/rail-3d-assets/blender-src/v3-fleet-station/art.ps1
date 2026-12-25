# Original printable graphics and surface patterns. Fonts are rasterised, never distributed.
param([Parameter(Mandatory)][string]$OutputDir)
$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Drawing
function New-Canvas($w,$h,$bg){
    $script:image=[Drawing.Bitmap]::new($w,$h)
    $script:g=[Drawing.Graphics]::FromImage($image)
    $g.Clear([Drawing.ColorTranslator]::FromHtml("#$bg"))
    $g.SmoothingMode='AntiAlias'
    $g.TextRenderingHint='AntiAliasGridFit'
}
function Save-Art($id){
    $image.Save((Join-Path $OutputDir "$id.png"),[Drawing.Imaging.ImageFormat]::Png)
    $g.Dispose()
    $image.Dispose()
}
function Get-Paint($c){[Drawing.SolidBrush]::new([Drawing.ColorTranslator]::FromHtml("#$c"))}
function Write-Label($s,$x,$y,$size,$c){
    $font=[Drawing.Font]::new('Meiryo',$size,[Drawing.FontStyle]::Bold,[Drawing.GraphicsUnit]::Pixel)
    $b=Get-Paint $c
    $g.DrawString($s,$font,$b,[float]$x,[float]$y)
    $font.Dispose()
    $b.Dispose()
}
function Add-Block($x,$y,$w,$h,$c){
    $b=Get-Paint $c
    $g.FillRectangle($b,[float]$x,[float]$y,[float]$w,[float]$h)
    $b.Dispose()
}
function Add-Disc($x,$y,$d,$c){
    $b=Get-Paint $c
    $g.FillEllipse($b,[float]($x-$d/2),[float]($y-$d/2),[float]$d,[float]$d)
    $b.Dispose()
}
# The dotted chin is mapped only between the windscreen sill and the lower lip.
New-Canvas 1024 256 '09131a'
for($y=0;$y -le 256;$y+=8){
    $d=[math]::Min(17.0,[math]::Max(0.0,($y-24)*.083))
    for($x=($y%16);$x -le 1024;$x+=16){
        Add-Disc $x $y $d '98d73d'
    }
}
Save-Art 'front'
New-Canvas 512 1024 'b7c0c5'
for($y=0;$y -le 1024;$y+=8){
    $d=[math]::Min(12.0,[math]::Min(($y+112)*.127,(1025-$y)*.054))
    for($x=0;$x -le 512;$x+=8){
        Add-Disc $x $y $d '98d73d'
    }
}
Save-Art 'door'
# A separate matrix with overscan for the very wide panel above the door.
New-Canvas 1024 256 'aeb7be'
for($y=0;$y -le 256;$y+=12){
    $d=[math]::Min(17.0,($y+4)*.096)
    for($x=0;$x -le 1030;$x+=10){
        Add-Disc $x $y $d '98d73d'
    }
}
Save-Art 'header'
# Independent matrices matching Wikimedia Commons E235-000 photos (no [JY] or [内回り] boxes).
foreach($id in 'destination','side_led'){
    $front=$id -eq 'destination'
    $width=if($front){1536}else{1024}
    New-Canvas $width 256 '030609'
    if($front){
        $fJp=[Drawing.Font]::new('Meiryo',144,[Drawing.FontStyle]::Bold,[Drawing.GraphicsUnit]::Pixel)
        $fEn=[Drawing.Font]::new('Meiryo',72,[Drawing.FontStyle]::Bold,[Drawing.GraphicsUnit]::Pixel)
        $wJp=$g.MeasureString('山手線',$fJp).Width
        $wEn=$g.MeasureString('Yamanote Line',$fEn).Width
        $gap=36.0
        $startX=($width-($wJp+$gap+$wEn))/2.0
        $bJp=Get-Paint 'f9ffff'
        $bEn=Get-Paint 'eef7ff'
        $g.DrawString('山手線',$fJp,$bJp,[float]$startX,[float]10)
        $g.DrawString('Yamanote Line',$fEn,$bEn,[float]($startX+$wJp+$gap),[float]92)
        $fJp.Dispose(); $fEn.Dispose(); $bJp.Dispose(); $bEn.Dispose()
        Add-Block 96 226 1344 16 '99ec34'
    }else{
        # Bottom ~35% full-width Yamanote green dot-matrix fade upward into pure black.
        $fade=@('091206','11210a','1a330e','244712','305e17','3d761b','4b8f20','5aa824','6abf29','7ad42d','8ae631','96f236','9ef83a')
        for($i=0;$i -lt $fade.Count;$i++){
            Add-Block 0 (166+7*$i) $width 7 $fade[$i]
        }
        $fJp=[Drawing.Font]::new('Meiryo',156,[Drawing.FontStyle]::Bold,[Drawing.GraphicsUnit]::Pixel)
        $fEn=[Drawing.Font]::new('Meiryo',62,[Drawing.FontStyle]::Bold,[Drawing.GraphicsUnit]::Pixel)
        $bJp=Get-Paint 'f9ffff'
        $bEn=Get-Paint 'eef7ff'
        $g.DrawString('山手線',$fJp,$bJp,[float]44,[float]16)
        $g.DrawString('Yamanote',$fEn,$bEn,[float]604,[float]46)
        $g.DrawString('Line',$fEn,$bEn,[float]604,[float]122)
        $fJp.Dispose(); $fEn.Dispose(); $bJp.Dispose(); $bEn.Dispose()
    }
    for($x=0;$x -lt $width;$x+=5){Add-Block $x 0 1 256 '030609'}
    for($y=0;$y -lt 256;$y+=5){Add-Block 0 $y $width 1 '030609'}
    Save-Art $id
}
foreach($id in 'speed','monitor'){
    New-Canvas 1024 768 '101a22'
    Add-Block 0 0 1024 80 '344653'
    Write-Label $(if($id -eq 'speed'){'運転情報    /    SPEED'}else{'車両状態    /    MONITOR'}) 18 7 42 'f1f9fe'
    Write-Label 'DEMO' 837 9 38 'ffb343'
    if($id -eq 'speed'){
        for($i=0;$i -le 60;$i++){
            $a=(145+4.1*$i)*[math]::PI/180
            $x=[math]::Cos($a); $y=[math]::Sin($a)
            Add-Disc (344+279*$x) (435+279*$y) $(if($i%5){6}else{15}) 'caedf7'
            if($i%10 -eq 0){Write-Label "$($i*2)" (311+224*$x) (408+224*$y) 34 'dcefff'}
        }
        Write-Label '0' 282 292 158 'ffffff'
        Write-Label 'km/h' 293 500 37 '8edceb'
        Write-Label 'B  7' 287 606 42 'ffad55'
        foreach($i in 0..2){
            Write-Label @('BC','MR','AC')[$i] (690+$i*105) 133 32 'd4e9fa'
            foreach($j in 0..18){
                Add-Block (699+$i*105) (630-$j*24) 48 18 $(if($j -lt (6+4*$i)){'55dcca'}else{'3c4d5a'})
            }
        }
    }else{
        Write-Label '戸閉    DOORS' 36 110 35 'a8cbd8'
        for($i=0;$i -lt 11;$i++){
            $x=33+$i*87
            Add-Block $x 211 76 107 'c3d0da'
            Write-Label "$($i+1)" ($x+10) 231 34 '1d3641'
            foreach($j in 0..3){Add-Block ($x+4+18*$j) 340 13 27 '75ea7a'}
        }
        foreach($i in 0..2){
            $y=420+$i*74
            Write-Label @('空調   HVAC','電源   POWER','照明   LIGHT')[$i] 40 $y 34 'c5dded'
            foreach($j in 0..10){Add-Block (400+51*$j) ($y+10) 40 34 '66d9ad'}
        }
    }
    foreach($i in 0..6){
        Add-Block (5+145*$i) 680 139 79 '354b60'
        Write-Label @('基本','状態','電力','空調','照明','記録','設定')[$i] (34+145*$i) 691 33 'dee9fb'
    }
    Save-Art $id
}
New-Canvas 1024 512 'f8f4e8'
Add-Disc 737 235 386 'ed754e'
foreach($i in 0..9){
    $p=[Drawing.Pen]::new([Drawing.ColorTranslator]::FromHtml('#116970'),14)
    $g.DrawBezier($p,0,(260+24*$i),420,(70+24*$i),512,(560+24*$i),1024,(218+24*$i))
    $p.Dispose()
}
Write-Label '海と光' 27 -4 85 '133a46'
Write-Label 'SEA   &   LIGHT   /   01' 33 123 28 '133a46'
Save-Art 'print'
New-Canvas 1024 512 'f6f7ee'
Write-Label 'ドアにご注意ください' 57 18 76 '173039'
Add-Block 0 158 1024 22 '82bb32'
Write-Label 'Please stand clear of the doors' 55 204 52 '2d4251'
foreach($i in 0..6){
    Add-Block (72+127*$i) 352 133 18 '83be3b'
    Add-Disc (102+127*$i) 361 48 '183643'
    Add-Disc (102+127*$i) 361 26 'ffffff'
}
Save-Art 'lcd'
New-Canvas 1024 256 'ffcc32'
Write-Label '↓  出口  /  のりかえ' 18 -4 91 '15212b'
Write-Label 'Exit                 Transfer' 168 131 50 '15212b'
Save-Art 'exit'
New-Canvas 256 256 '727980'
foreach($i in 0..7){foreach($j in 0..7){
    Add-Disc (8+32*$i) (8+32*$j) 8 '52565b'
    Add-Disc (24+32*$i) (24+32*$j) 5 'afb7bb'
}}
Save-Art 'grip'
foreach($id in 'moquette','pad'){
    New-Canvas 256 256 $(if($id -eq 'pad'){'77797c'}else{'6fa63f'})
    foreach($i in 0..31){foreach($j in 0..15){
        Add-Block (8*$i) (16*$j+4*($i%2)) 4 8 $(if($id -eq 'pad'){'a3a6a5'}else{'9dcb55'})
    }}
    Save-Art $id
}
# Route number and original print atlas. Pixel coordinates match trim.py.
New-Canvas 512 128 '050708'
Write-Label '1021G' 33 -11 111 'fcf6e2'
for($x=0;$x -lt 512;$x+=5){Add-Block $x 0 1 128 '030609'}
for($y=0;$y -lt 128;$y+=5){Add-Block 0 $y 512 1 '030609'}
Save-Art 'service_id'

New-Canvas 2048 2048 'f1f4f2'
function Add-Stroke($x,$y,$u,$v,$t,$c){
    $pen=[Drawing.Pen]::new([Drawing.ColorTranslator]::FromHtml("#$c"),$t)
    $pen.StartCap='Round'
    $pen.EndCap='Round'
    $g.DrawLine($pen,[float]$x,[float]$y,[float]$u,[float]$v)
    $pen.Dispose()
}
$ink='18212b'
$blue='10589e'
$paper='ffffff'
foreach($j in 0..2){
    $y=$j*256
    Add-Block 0 $y 1280 256 'b6bec2'
    Write-Label @('クハE235-1','モハE235-1','サハE235-4620')[$j] 25 ($y+13) 143 $ink
    Add-Block 1280 $y 768 256 '224039'
    Write-Label @('11号車','9号車','10号車')[$j] 1360 ($y-8) 184 $paper
}
foreach($j in 0..3){
    $x=$j*256
    Add-Block $x 768 256 256 '283436'
    Write-Label "$($j+1)" ($x+42) 750 210 $paper
}
Add-Block 1024 768 1024 256 $blue
Write-Label '弱冷房車' 1208 758 146 $paper
Write-Label 'MILD AIR CONDITIONING' 1235 938 46 $paper
Add-Block 0 1024 1024 256 '114d79'
Write-Label '優先席' 94 1050 134 $paper
Write-Label 'Priority' 609 1069 69 $paper
Write-Label 'Seats' 609 1146 69 $paper
Add-Block 1024 1024 1024 256 'e94b23'
Write-Label '非常用ドアコック' 1087 1036 106 $paper
Write-Label 'EMERGENCY DOOR RELEASE' 1115 1170 56 $paper
Add-Block 0 1280 1024 256 'ffc435'
Add-Block 0 1280 1024 14 $ink
Add-Block 0 1522 1024 14 $ink
Write-Label 'ドアにご注意' 252 1290 108 $ink
Write-Label 'KEEP HANDS CLEAR' 258 1421 64 $ink
Add-Disc 126 1407 186 'd03421'
Add-Disc 126 1407 157 $paper
Add-Block 90 1394 79 62 $ink
foreach($j in 0..3){Add-Stroke (99+$j*20) 1407 (99+$j*20) (1367+5*[math]::Abs(1-$j)) 13 $ink}
Add-Stroke 71 1409 105 1432 14 $ink
Add-Stroke 63 1346 188 1470 17 'd03421'
Add-Block 1024 1280 512 256 '10191f'
Write-Label '01' 1124 1267 198 'f0f3ef'
Add-Block 0 1536 1024 512 $blue
Add-Block 504 1536 8 512 $paper
Add-Disc 197 1640 85 $paper
Add-Disc 180 1859 262 $paper
Add-Disc 180 1859 195 $blue
Add-Block 190 1704 199 153 $blue
Add-Stroke 193 1714 214 1822 38 $paper
Add-Stroke 207 1763 310 1763 32 $paper
Add-Stroke 214 1821 335 1821 38 $paper
Add-Stroke 335 1821 397 1931 38 $paper
Add-Stroke 397 1931 445 1904 32 $paper
Add-Disc 838 1710 88 $paper
Add-Stroke 585 1645 641 1645 29 $paper
Add-Stroke 641 1645 777 1898 29 $paper
Add-Stroke 699 1907 879 1811 29 $paper
Add-Stroke 868 1907 724 1810 29 $paper
Add-Stroke 709 1794 878 1794 78 $paper
Add-Stroke 878 1794 936 1694 46 $paper
foreach($x in 697,874){
    Add-Disc $x 1940 99 $paper
    Add-Disc $x 1940 46 $blue
}
Save-Art 'labels'
