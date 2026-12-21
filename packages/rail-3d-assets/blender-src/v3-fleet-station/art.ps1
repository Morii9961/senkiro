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
foreach($type in 'front','door'){
    New-Canvas 512 1024 $(if($type -eq 'front'){'151e22'}else{'abb2b9'})
    for($y=0;$y -le 1024;$y+=16){
        $d=[math]::Min(24.0,[math]::Max(2.0,($y-60)*0.045))
        if($type -eq 'door'){$d=[math]::Min(24.0,[math]::Min(($y+20)*0.11,(1060-$y)*0.11))}
        for($x=0;$x -le 512;$x+=16){
            Add-Disc $x $y $d '89c52e'
        }
    }
    Save-Art $type
}
New-Canvas 1024 256 '101719'
Write-Label '試 運 転' 270 -14 128 'fff3d9'
Write-Label 'T E S T    R U N' 347 157 39 'a5df5f'
Write-Label '00' 30 53 74 'ffad55'
for($x=0;$x -lt 1024;$x+=6){Add-Block $x 0 1 256 '141d24'}
for($y=0;$y -lt 256;$y+=6){Add-Block 0 $y 1024 1 '141d24'}
Save-Art 'destination'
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
New-Canvas 512 512 'cbd1d6'
for($i=0;$i -lt 512;$i++){
    $v=201+[int](9*[math]::Sin($i*2.4)+5*[math]::Cos($i*1.131))
    $g.DrawLine([Drawing.Pens]::Silver,0,$i,511,$i)
    Add-Block 0 $i 512 1 ('{0:x2}{1:x2}{2:x2}' -f $v,($v+5),($v+9))
}
Save-Art 'brushed'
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
