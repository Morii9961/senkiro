# Builds a contact sheet from PNG files for side-by-side review (output stays in ignored dirs).
# Usage: pwsh apps/web/tests/mvpr-vehicles/contact-sheet.ps1 -Out sheet.png -Columns 3 -Width 480 a.png b.png ...
param(
  [Parameter(Mandatory = $true)][string]$Out,
  [int]$Columns = 3,
  [int]$Width = 480,
  [Parameter(ValueFromRemainingArguments = $true)][string[]]$Files
)
Add-Type -AssemblyName System.Drawing
$images = $Files | ForEach-Object { [System.Drawing.Image]::FromFile((Resolve-Path $_)) }
$cellH = ($images | ForEach-Object { [int]($_.Height * $Width / $_.Width) } | Measure-Object -Maximum).Maximum
$rows = [math]::Ceiling($images.Count / $Columns)
$label = 18
$sheet = New-Object System.Drawing.Bitmap ($Columns * $Width), ($rows * ($cellH + $label))
$g = [System.Drawing.Graphics]::FromImage($sheet)
$g.Clear([System.Drawing.Color]::White)
$g.InterpolationMode = 'HighQualityBicubic'
$font = New-Object System.Drawing.Font 'Segoe UI', 9
for ($i = 0; $i -lt $images.Count; $i++) {
  $img = $images[$i]
  $x = ($i % $Columns) * $Width
  $y = [math]::Floor($i / $Columns) * ($cellH + $label)
  $h = [int]($img.Height * $Width / $img.Width)
  $g.DrawString([System.IO.Path]::GetFileName($Files[$i]), $font, [System.Drawing.Brushes]::Black, $x + 4, $y + 1)
  $g.DrawImage($img, $x, $y + $label, $Width, $h)
}
$sheet.Save($Out, [System.Drawing.Imaging.ImageFormat]::Png)
$g.Dispose(); $sheet.Dispose(); $images | ForEach-Object { $_.Dispose() }
