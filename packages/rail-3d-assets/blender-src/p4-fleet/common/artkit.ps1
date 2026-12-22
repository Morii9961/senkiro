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
