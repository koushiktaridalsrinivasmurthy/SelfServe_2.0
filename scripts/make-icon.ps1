# Builds build/icon.ico (Windows app icon) from the AmiT logo.
# Style: navy rounded tile, white band with the "AmiT" lettering, yellow accent bar.
# Usage: .\scripts\make-icon.ps1 -Logo src\assets\amit-logo.jpg -OutIco build\icon.ico -OutPng build\icon.png -OutMacPng build\icon-mac.png
# icon-mac.png (1024 px) is the macOS app icon: electron-builder turns it into .icns when building on a Mac.
param([string]$Logo, [string]$OutIco, [string]$OutPng, [string]$OutMacPng)
Add-Type -AssemblyName System.Drawing
$src = [System.Drawing.Image]::FromFile((Resolve-Path $Logo).Path)
$navy = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(27, 42, 107))
$yellow = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(244, 180, 0))
$crop = New-Object System.Drawing.RectangleF 60, 38, 285, 102   # "AmiT" lettering inside the 420x199 logo
$sizes = 1024, 256, 128, 64, 48, 32, 24, 16   # 1024 = macOS only (not in the .ico)
$pngs = @()
foreach ($s in $sizes) {
  $bmp = New-Object System.Drawing.Bitmap $s, $s, ([System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = 'AntiAlias'; $g.InterpolationMode = 'HighQualityBicubic'; $g.PixelOffsetMode = 'HighQuality'
  $g.Clear([System.Drawing.Color]::Transparent)
  # navy rounded tile
  $r = [Math]::Max(2, [int]($s * 0.2)); $d = 2 * $r; $w = $s - 1
  $p = New-Object System.Drawing.Drawing2D.GraphicsPath
  $p.AddArc(0, 0, $d, $d, 180, 90); $p.AddArc($w - $d, 0, $d, $d, 270, 90)
  $p.AddArc($w - $d, $w - $d, $d, $d, 0, 90); $p.AddArc(0, $w - $d, $d, $d, 90, 90); $p.CloseFigure()
  $g.FillPath($navy, $p)
  # white band with the lettering (wider band at tiny sizes so the text stays readable)
  $m = if ($s -le 24) { 1 } else { $s * 0.07 }
  $bh = if ($s -le 24) { $s * 0.5 } else { $s * 0.46 }
  $by = ($s - $bh) / 2
  $g.FillRectangle([System.Drawing.Brushes]::White, [float]$m, [float]$by, [float]($s - 2 * $m), [float]$bh)
  $lw = ($s - 2 * $m) * 0.96; $lh = $lw * $crop.Height / $crop.Width
  if ($lh -gt $bh * 0.92) { $lh = $bh * 0.92; $lw = $lh * $crop.Width / $crop.Height }
  $g.DrawImage($src, (New-Object System.Drawing.RectangleF ([float](($s - $lw) / 2)), ([float](($s - $lh) / 2)), ([float]$lw), ([float]$lh)), $crop, [System.Drawing.GraphicsUnit]::Pixel)
  # yellow accent bar under the band
  if ($s -ge 24) { $g.FillRectangle($yellow, [float]$m, [float]($by + $bh + $s * 0.06), [float]($s - 2 * $m), [float][Math]::Max(1, $s * 0.05)) }
  $g.Dispose()
  $ms = New-Object System.IO.MemoryStream; $bmp.Save($ms, [System.Drawing.Imaging.ImageFormat]::Png)
  if ($s -eq 256 -and $OutPng) { $bmp.Save($OutPng, [System.Drawing.Imaging.ImageFormat]::Png) }
  if ($s -eq 1024) { if ($OutMacPng) { $bmp.Save($OutMacPng, [System.Drawing.Imaging.ImageFormat]::Png) }; $bmp.Dispose(); continue }
  $bmp.Dispose(); $pngs += , $ms.ToArray()
}
$src.Dispose()
# ICO container with PNG-compressed entries
$fs = [System.IO.File]::Create($OutIco); $bw = New-Object System.IO.BinaryWriter $fs
$sizes = $sizes | Where-Object { $_ -ne 1024 }
$bw.Write([UInt16]0); $bw.Write([UInt16]1); $bw.Write([UInt16]$sizes.Count)
$off = 6 + 16 * $sizes.Count
for ($i = 0; $i -lt $sizes.Count; $i++) {
  $s = $sizes[$i]; $b = if ($s -ge 256) { 0 } else { $s }
  $bw.Write([byte]$b); $bw.Write([byte]$b); $bw.Write([byte]0); $bw.Write([byte]0)
  $bw.Write([UInt16]1); $bw.Write([UInt16]32); $bw.Write([UInt32]$pngs[$i].Length); $bw.Write([UInt32]$off)
  $off += $pngs[$i].Length
}
foreach ($d in $pngs) { $bw.Write($d) }
$bw.Close()
"ok: $OutIco"
