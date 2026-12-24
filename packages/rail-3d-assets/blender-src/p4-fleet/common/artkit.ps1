# Drawing helpers shared by every series art.ps1. Dot-source after setting $OutputDir.
[void][IO.Directory]::CreateDirectory($OutputDir)
# Fonts are rasterised into the textures and never distributed.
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
function Get-Paint($c){if($c -eq 'clear'){return [Drawing.SolidBrush]::new([Drawing.Color]::FromArgb(0,255,255,255))};[Drawing.SolidBrush]::new([Drawing.ColorTranslator]::FromHtml("#$c"))}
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
function Add-Stroke($x,$y,$u,$v,$t,$c){
    $pen=[Drawing.Pen]::new([Drawing.ColorTranslator]::FromHtml("#$c"),$t)
    $pen.StartCap='Round'
    $pen.EndCap='Round'
    $g.DrawLine($pen,[float]$x,[float]$y,[float]$u,[float]$v)
    $pen.Dispose()
}
function New-ClearCanvas($w,$h){
    # Transparent sheet for the alpha-clipped decal atlas.
    $script:image=[Drawing.Bitmap]::new($w,$h,[Drawing.Imaging.PixelFormat]::Format32bppArgb)
    $script:g=[Drawing.Graphics]::FromImage($image)
    $g.Clear([Drawing.Color]::FromArgb(0,255,255,255))
    $g.SmoothingMode='AntiAlias'
    $g.TextRenderingHint='AntiAlias'
}
function Add-Round($x,$y,$w,$h,$r,$c){
    if($w -le 0 -or $h -le 0){return}
    $r=[math]::Min($r,[math]::Min($w,$h)/2-.01)
    $b=Get-Paint $c
    if($r -lt .5){$g.FillRectangle($b,[float]$x,[float]$y,[float]$w,[float]$h)}
    else{
        $p=[Drawing.Drawing2D.GraphicsPath]::new()
        $d=[float](2*$r)
        $p.AddArc([float]$x,[float]$y,$d,$d,180,90)
        $p.AddArc([float]($x+$w-$d),[float]$y,$d,$d,270,90)
        $p.AddArc([float]($x+$w-$d),[float]($y+$h-$d),$d,$d,0,90)
        $p.AddArc([float]$x,[float]($y+$h-$d),$d,$d,90,90)
        $p.CloseFigure()
        $g.FillPath($b,$p)
        $p.Dispose()
    }
    $b.Dispose()
}
function Add-Poly($points,$c){
    $b=Get-Paint $c
    $list=[Drawing.PointF[]]@(for($i=0;$i -lt $points.Count;$i+=2){[Drawing.PointF]::new([float]$points[$i],[float]$points[$i+1])})
    $g.FillPolygon($b,$list)
    $b.Dispose()
}
function Write-Centered($s,$x,$y,$w,$size,$c){
    $font=[Drawing.Font]::new('Meiryo',$size,[Drawing.FontStyle]::Bold,[Drawing.GraphicsUnit]::Pixel)
    $b=Get-Paint $c
    $f=[Drawing.StringFormat]::new()
    $f.Alignment='Center'
    $f.FormatFlags='NoWrap'
    $g.DrawString($s,$font,$b,[float]($x+$w/2),[float]$y,$f)
    $font.Dispose(); $b.Dispose(); $f.Dispose()
}
function Add-LedGrid($w,$h,$pitch,$c){
    for($x=0;$x -lt $w;$x+=$pitch){Add-Block $x 0 1 $h $c}
    for($y=0;$y -lt $h;$y+=$pitch){Add-Block 0 $y $w 1 $c}
}
function Add-Wheelchair($x,$y,$s,$c,$bg){
    # Generic accessibility pictogram drawn from strokes on an s x s tile.
    $k=$s/256
    Add-Disc ($x+104*$k) ($y+36*$k) (44*$k) $c
    Add-Disc ($x+112*$k) ($y+166*$k) (136*$k) $c
    # 'clear' punches through to the floor or steel below.
    if($bg -eq 'clear'){$g.CompositingMode='SourceCopy'}
    Add-Disc ($x+112*$k) ($y+166*$k) (100*$k) $bg
    Add-Block ($x+116*$k) ($y+84*$k) (80*$k) (74*$k) $bg
    $g.CompositingMode='SourceOver'
    Add-Stroke ($x+106*$k) ($y+74*$k) ($x+116*$k) ($y+140*$k) (24*$k) $c
    Add-Stroke ($x+114*$k) ($y+96*$k) ($x+168*$k) ($y+96*$k) (16*$k) $c
    Add-Stroke ($x+116*$k) ($y+138*$k) ($x+176*$k) ($y+138*$k) (22*$k) $c
    Add-Stroke ($x+176*$k) ($y+138*$k) ($x+202*$k) ($y+202*$k) (20*$k) $c
    Add-Stroke ($x+202*$k) ($y+202*$k) ($x+224*$k) ($y+194*$k) (16*$k) $c
}
function Add-Pram($x,$y,$s,$c,$bg){
    $k=$s/256
    Add-Disc ($x+82*$k) ($y+40*$k) (44*$k) $c
    Add-Stroke ($x+84*$k) ($y+78*$k) ($x+76*$k) ($y+150*$k) (30*$k) $c
    Add-Stroke ($x+76*$k) ($y+150*$k) ($x+52*$k) ($y+224*$k) (18*$k) $c
    Add-Stroke ($x+82*$k) ($y+150*$k) ($x+100*$k) ($y+224*$k) (18*$k) $c
    Add-Stroke ($x+92*$k) ($y+92*$k) ($x+136*$k) ($y+116*$k) (14*$k) $c
    Add-Stroke ($x+134*$k) ($y+112*$k) ($x+160*$k) ($y+176*$k) (12*$k) $c
    Add-Poly @(($x+150*$k),($y+124*$k),($x+226*$k),($y+124*$k),($x+212*$k),($y+178*$k),($x+162*$k),($y+178*$k)) $c
    Add-Disc ($x+168*$k) ($y+206*$k) (34*$k) $c
    Add-Disc ($x+212*$k) ($y+206*$k) (34*$k) $c
}

# ---- Screens described in a series displays.json ----
function Read-Displays($path){
    $script:displays=Get-Content -Raw -Encoding utf8 $path|ConvertFrom-Json -AsHashtable
}
function Get-InkPath($s,$font,$em){
    $name,$style=$displays.fonts[$font]
    $family=[Drawing.FontFamily]::new($name)
    $p=[Drawing.Drawing2D.GraphicsPath]::new()
    $format=[Drawing.StringFormat]::GenericTypographic
    $p.AddString($s,$family,[int]$(if($style -eq 'bold'){1}else{0}),[float]$em,[Drawing.PointF]::new(0,0),$format)
    # The baseline, so rotated or running text can be placed on it.
    $script:inkBase=$em*$family.GetCellAscent(0)/$family.GetEmHeight(0)
    $family.Dispose()
    # The comma keeps PowerShell from unrolling the path.
    return ,$p
}
# Fits the outline of a text to box [x, y, width, height]. slant leans it to the right.
function Get-FittedInk($s,$font,$box,$slant){
    $p=Get-InkPath $s $font 200
    if($slant){$p.Transform([Drawing.Drawing2D.Matrix]::new(1,0,[float](-$slant),1,0,0))}
    $b=$p.GetBounds()
    $kx=$box[2]/$b.Width; $ky=$box[3]/$b.Height
    $p.Transform([Drawing.Drawing2D.Matrix]::new([float]$kx,0,0,[float]$ky,[float]($box[0]-$b.X*$kx),[float]($box[1]-$b.Y*$ky)))
    return ,$p
}
function Write-Ink($s,$font,$box,$c,$slant){
    $p=Get-FittedInk $s $font $box $slant
    $b=Get-Paint $c; $g.FillPath($b,$p); $b.Dispose(); $p.Dispose()
}
function Get-Mix($from,$to,$t){
    $a=[Convert]::FromHexString($from); $b=[Convert]::FromHexString($to)
    return -join(0..2|ForEach-Object{([int]($a[$_]+($b[$_]-$a[$_])*$t)).ToString('x2')})
}
function Add-Symbol($top,$bottom,$x,$y,$s,$blue,$edge,$code){
    # Station number mark: coloured ring, white field, dark lettering. edge draws an outer rim;
    # code puts the ring into a dark frame with a three-letter station code on top.
    if($edge){Add-Round ($x-$s*.035) ($y-$s*.035) ($s*1.07) ($s*1.07) ($s*.12) $edge}
    if($code){
        Add-Round ($x-$s*.11) ($y-$s*.34) ($s*1.22) ($s*1.45) ($s*.16) '1b1d22'
        Write-Ink $code 'en' @(($x+$s*.12),($y-$s*.25),($s*.76),($s*.19)) 'ffffff'
    }
    Add-Round $x $y $s $s ($s*.10) $blue
    $t=[math]::Max(1.6,$s*.085)
    Add-Round ($x+$t) ($y+$t) ($s-2*$t) ($s-2*$t) ($s*.03) 'ffffff'
    Write-Ink $top 'sym' @(($x+$s*.30),($y+$s*.17),($s*.40),($s*.23)) '1b1d22'
    Write-Ink $bottom 'sym' @(($x+$s*.21),($y+$s*.48),($s*.58),($s*.35)) '1b1d22'
}

# Dot matrix frame to a grid of colours, one entry per dot; $null is an unlit dot.
function Get-LedGrid($screen,$frame){
    $w,$h=[int[]]$screen.dots
    $grid=[object[]]::new($w*$h)
    foreach($z in $frame.zones){
        $x0,$y0,$zw,$zh=$z.rect
        for($y=$y0;$y -lt $y0+$zh;$y++){
            $c=if($z.to){Get-Mix $z.color $z.to (($y-$y0+1)/$zh)}else{$z.color}
            for($x=$x0;$x -lt $x0+$zw;$x++){$grid[$y*$w+$x]=$c}
        }
    }
    if($frame.symbol){
        $sx,$sy=$frame.symbol.at; $sw,$sh=$frame.symbol.size
        for($y=0;$y -lt $sh;$y++){for($x=0;$x -lt $sw;$x++){
            $edge=[math]::Min([math]::Min($x,$sw-1-$x),[math]::Min($y,$sh-1-$y))
            $corner=[math]::Min($x,$sw-1-$x)+[math]::Min($y,$sh-1-$y)
            if($corner -ge 2){$grid[($sy+$y)*$w+$sx+$x]=if($edge -eq 0 -or $corner -eq 2 -or $edge -ge 4){'f2f5ff'}else{'1c58d8'}}
        }}
    }
    $texts=@($frame.text|Where-Object{$_})
    if($frame.symbol -and -not $frame.symbol.bottom){$texts+=@{s=$frame.symbol.top;box=@(($sx+5),($sy+9),($sw-10),14);font='sym';ink='k'}}
    if($frame.symbol.bottom){
        # Small lettering is placed dot by dot; outline fonts break up at this size.
        foreach($row in @($frame.symbol.top,7),@($frame.symbol.bottom,16)){
            $cells=@($row[0].ToCharArray()|ForEach-Object{,$screen.symbolGlyphs["$_"]})
            $ox=$sx+[math]::Floor(($sw-($cells|ForEach-Object{$_[0].Length}|Measure-Object -Sum).Sum-($cells.Count-1))/2)
            foreach($cell in $cells){
                for($y=0;$y -lt $cell.Count;$y++){for($x=0;$x -lt $cell[0].Length;$x++){if($cell[$y].Substring($x,1) -eq 'X'){$grid[($sy+$row[1]+$y)*$w+$ox+$x]=$null}}}
                $ox+=$cell[0].Length+1
            }
        }
    }
    foreach($t in $texts){
        $bmp=[Drawing.Bitmap]::new($w,$h); $q=[Drawing.Graphics]::FromImage($bmp); $q.Clear([Drawing.Color]::Black)
        $q.SmoothingMode='AntiAlias'; $q.PixelOffsetMode='Half'
        $p=Get-FittedInk $t.s $t.font $t.box 0
        $q.FillPath([Drawing.Brushes]::White,$p)
        $on=[bool[]]::new($w*$h); $color=$displays.inks[$t.ink]; if($color -eq 'off'){$color=$null}
        $bx,$by,$bw,$bh=$t.box
        for($y=[math]::Max(0,[math]::Floor($by)-1);$y -lt [math]::Min($h,$by+$bh+1);$y++){for($x=[math]::Max(0,[math]::Floor($bx)-1);$x -lt [math]::Min($w,$bx+$bw+1);$x++){if($bmp.GetPixel($x,$y).R -gt 118){$on[$y*$w+$x]=$true}}}
        if($t.halo){for($i=0;$i -lt $on.Length;$i++){if($on[$i]){$x=$i%$w; $y=[math]::Floor($i/$w); foreach($a in -1,0,1){foreach($e in -1,0,1){$u=$x+$a; $v=$y+$e; if($u -ge 0 -and $v -ge 0 -and $u -lt $w -and $v -lt $h){$grid[$v*$w+$u]=$null}}}}}}
        for($i=0;$i -lt $on.Length;$i++){if($on[$i]){$grid[$i]=$color}}
        $p.Dispose(); $q.Dispose(); $bmp.Dispose()
    }
    if($frame.dots){for($y=0;$y -lt $h;$y++){for($x=0;$x -lt $w;$x++){
        $c=$frame.dots[$y].Substring($x,1)
        if($c -ne '.'){$v=$displays.inks[$c]; $grid[$y*$w+$x]=if($v -eq 'off'){$null}else{$v}}
    }}}
    if($frame.number){
        $gw,$gh=$screen.glyphs.size; $n=$frame.number.Length
        $x0=($w-($n-1)*$screen.glyphs.advance-$gw)/2
        for($i=0;$i -lt $n;$i++){
            $rows=$screen.glyphs.map[$frame.number.Substring($i,1)]; $ox=[math]::Floor($x0+$i*$screen.glyphs.advance)
            for($y=0;$y -lt $gh;$y++){for($x=0;$x -lt $gw;$x++){if($rows[$y].Substring($x,1) -eq 'X'){$grid[$y*$w+$ox+$x]=$displays.inks['W']}}}
        }
    }
    return ,$grid
}
function Add-LedFrame($screen,$frame){
    $w,$h=[int[]]$screen.dots; $k=[int]$screen.dotPx; $grid=Get-LedGrid $screen $frame
    # margin: plain window around the dot field, in dots: [each side, above and below].
    $mx,$my=[int[]]($screen.margin ?? @(0,0))
    New-Canvas (($w+2*$mx)*$k) (($h+2*$my)*$k) '040506'
    $g.TranslateTransform($mx*$k,$my*$k)
    $paint=@{}
    $dark=Get-Paint '15171a'
    $d=[float]($k*.86); $o=[float]($k*.07); $s=[float]($k*.5); $so=[float]($k*.25)
    for($y=0;$y -lt $h;$y++){for($x=0;$x -lt $w;$x++){
        $c=$grid[$y*$w+$x]
        if($null -eq $c){$g.FillEllipse($dark,[float]($x*$k+$so),[float]($y*$k+$so),$s,$s); continue}
        if(-not $paint.ContainsKey($c)){$paint[$c]=@((Get-Paint (Get-Mix '040506' $c .42)),(Get-Paint $c))}
        # The gap around a lit dot glows a little, as it does through the cover glass.
        $g.FillRectangle($paint[$c][0],$x*$k,$y*$k,$k,$k)
        $g.FillEllipse($paint[$c][1],$x*$k+$o,$y*$k+$o,$d,$d)
    }}
    $g.ResetTransform()
    $dark.Dispose(); foreach($v in $paint.Values){$v[0].Dispose(); $v[1].Dispose()}
}
function Add-LcdFrame($screen,$frame){
    New-Canvas ([int]$screen.canvas[0]) ([int]$screen.canvas[1]) '000000'
    foreach($e in $frame.elements){
        switch($e.t){
            'rect'{
                $x,$y,$w,$h=$e.box
                if($e.to){
                    $r=[Drawing.RectangleF]::new($x-.5,$y-.5,$w+1,$h+1)
                    $b=[Drawing.Drawing2D.LinearGradientBrush]::new($r,[Drawing.ColorTranslator]::FromHtml("#$($e.color)"),[Drawing.ColorTranslator]::FromHtml("#$($e.to)"),[float]$(if($e.along -eq 'x'){0}else{90}))
                    $g.FillRectangle($b,[float]$x,[float]$y,[float]$w,[float]$h); $b.Dispose()
                }elseif($e.radius){Add-Round $x $y $w $h $e.radius $e.color}else{Add-Block $x $y $w $h $e.color}
            }
            'round'{Add-Round $e.box[0] $e.box[1] $e.box[2] $e.box[3] $e.radius $e.color}
            'disc'{Add-Disc $e.at[0] $e.at[1] $e.d $e.color}
            'poly'{Add-Poly $e.points $e.color}
            'symbol'{Add-Symbol $e.top $e.bottom $e.box[0] $e.box[1] $e.box[2] ($e.ring ?? '1f55e0') $e.edge $e.code}
            'text'{
                if($e.box){Write-Ink $e.s $e.font $e.box $e.color $e.slant}
                else{
                    $p=Get-InkPath $e.s $e.font $e.size
                    $m=[Drawing.Drawing2D.Matrix]::new(); $m.Translate([float]$e.at[0],[float]$e.at[1])
                    if($e.rotate){$m.Rotate([float]$e.rotate)}
                    $m.Translate(0,[float](-$inkBase)); $p.Transform($m)
                    $b=Get-Paint $e.color; $g.FillPath($b,$p); $b.Dispose(); $p.Dispose()
                }
            }
            'mark'{
                $x,$y,$s=$e.box
                if($e.shape -eq 'ring'){Add-Disc ($x+$s/2) ($y+$s/2) $s $e.color; Add-Disc ($x+$s/2) ($y+$s/2) ($s*.62) 'ffffff'}
                elseif($e.shape -eq 'box'){Add-Round $x $y $s $s 2 $e.color; Add-Block ($x+2) ($y+2) ($s-4) ($s-4) 'ffffff'; Write-Ink $e.s 'en' @(($x+3),($y+4),($s-6),($s-8)) '17171d'}
                else{Add-Round $x $y $s $s 2 $e.color; Add-Round ($x+3.5) ($y+2.5) ($s-7) ($s-6) 2 'ffffff'; Add-Block ($x+5) ($y+4) ($s-10) 3 $e.color}
            }
            'clover'{foreach($q in @(-1,-1),@(1,-1),@(-1,1),@(1,1)){Add-Round ($e.box[0]+$e.box[2]*(.27+.23*$q[0])) ($e.box[1]+$e.box[2]*(.27+.23*$q[1])) ($e.box[2]*.46) ($e.box[2]*.46) ($e.box[2]*.14) '1f9a3c'}}
            'pict'{
                $x,$y,$s=$e.box
                if($e.s -eq 'stairs'){
                    foreach($i in 0..4){Add-Block ($x+$s*(.12+.16*$i)) ($y+$s*(.86-.13*$i)) ($s*.17) ($s*.07) '17171d'; Add-Block ($x+$s*(.12+.16*$i)) ($y+$s*(.86-.13*$i)) ($s*.03) ($s*.13) '17171d'}
                    foreach($o in @(.26,.30),@(.62,.02)){Add-Disc ($x+$s*($o[0]+.06)) ($y+$s*($o[1]+.06)) ($s*.12) '17171d'; Add-Stroke ($x+$s*($o[0]+.05)) ($y+$s*($o[1]+.16)) ($x+$s*($o[0]+.05)) ($y+$s*($o[1]+.32)) ($s*.10) '17171d'; Add-Stroke ($x+$s*($o[0]+.05)) ($y+$s*($o[1]+.32)) ($x+$s*($o[0]+.14)) ($y+$s*($o[1]+.44)) ($s*.05) '17171d'; Add-Stroke ($x+$s*($o[0]+.05)) ($y+$s*($o[1]+.32)) ($x+$s*($o[0]-.04)) ($y+$s*($o[1]+.46)) ($s*.05) '17171d'}
                }else{
                    Add-Poly @(($x+$s*.24),($y+$s*.24),($x+$s*.34),($y+$s*.06),($x+$s*.44),($y+$s*.24)) '17171d'; Add-Poly @(($x+$s*.56),($y+$s*.08),($x+$s*.76),($y+$s*.08),($x+$s*.66),($y+$s*.26)) '17171d'
                    Add-Block ($x+$s*.14) ($y+$s*.34) ($s*.72) ($s*.60) '17171d'; Add-Block ($x+$s*.19) ($y+$s*.39) ($s*.62) ($s*.50) 'ffffff'
                    foreach($i in 0..2){Add-Disc ($x+$s*(.32+.18*$i)) ($y+$s*.50) ($s*.11) '17171d'; Add-Block ($x+$s*(.26+.18*$i)) ($y+$s*.58) ($s*.12) ($s*.26) '17171d'}
                }
            }
            default{throw "unknown element $($e.t)"}
        }
    }
}
# Draws one frame of a screen on a new canvas; the caller saves it.
function Add-DisplayFrame($screenName,$frameName){
    $screen=$displays.screens[$screenName]
    if(-not $frameName){$frameName=$screen.default}
    $frame=$screen.frames[$frameName]
    if(-not $frame){throw "$screenName has no frame $frameName"}
    if($screen.kind -eq 'led'){Add-LedFrame $screen $frame}else{Add-LcdFrame $screen $frame}
}
# Saves the default frame of every screen under its material name.
function Save-DefaultFrames{
    foreach($name in $displays.screens.Keys){
        $screen=$displays.screens[$name]
        if($screen.frames[$screen.default].art){continue}
        Add-DisplayFrame $name $null
        Save-Art $screen.material
    }
}
# One sheet with every frame of every screen, for review only.
function Save-FrameSheet($path){
    $cells=foreach($name in $displays.screens.Keys){$screen=$displays.screens[$name]; foreach($f in $screen.frames.Keys){if(-not $screen.frames[$f].art){
        Add-DisplayFrame $name $f
        $k=[math]::Min(1200/$image.Width,560/$image.Height); $g.Dispose()
        @{im=$image;w=[int]($image.Width*$k);h=[int]($image.Height*$k);label="$name / $f$(if($f -eq $screen.default){'   (default)'})";source=($screen.frames[$f].source -join ', ')}
    }}}
    $x=20; $y=20; $row=0; $places=foreach($c in $cells){if($x+$c.w -gt 2500){$x=20; $y+=$row+70; $row=0}; ,@($x,$y); $x+=$c.w+30; $row=[math]::Max($row,$c.h)}
    New-Canvas 2500 ($y+$row+80) 'f3f3f0'
    for($i=0;$i -lt $cells.Count;$i++){
        $c=$cells[$i]; $px,$py=$places[$i]
        $g.InterpolationMode='HighQualityBicubic'
        $g.DrawImage($c.im,$px,$py+30,$c.w,$c.h); $c.im.Dispose()
        Write-Label "$($c.label)   [$($c.source)]" $px $py 18 '23262b'
    }
    $image.Save($path,[Drawing.Imaging.ImageFormat]::Png); $g.Dispose(); $image.Dispose()
}
