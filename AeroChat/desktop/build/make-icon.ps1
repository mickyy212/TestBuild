# Draws the AeroChat icon (glossy aqua orb + chat balloon) and writes icon.png + icon.ico + tray.png
Add-Type -AssemblyName System.Drawing
$out = Split-Path -Parent $MyInvocation.MyCommand.Path

function New-Icon([int]$S) {
  $bmp = New-Object System.Drawing.Bitmap $S, $S
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = 'AntiAlias'
  $g.InterpolationMode = 'HighQualityBicubic'
  $f = $S / 256.0
  function New-Rect($x, $y, $w, $h) { New-Object System.Drawing.RectangleF ($x*$f), ($y*$f), ($w*$f), ($h*$f) }

  # soft drop shadow
  $sh = New-Object System.Drawing.Drawing2D.GraphicsPath
  $sh.AddEllipse((New-Rect 22 34 216 216))
  $shb = New-Object System.Drawing.Drawing2D.PathGradientBrush $sh
  $shb.CenterColor = [System.Drawing.Color]::FromArgb(110, 0, 50, 100)
  $shb.SurroundColors = @([System.Drawing.Color]::FromArgb(0, 0, 50, 100))
  $g.FillPath($shb, $sh)

  # orb body: aqua sphere, lit from upper left
  $orb = New-Rect 16 14 224 224
  $op = New-Object System.Drawing.Drawing2D.GraphicsPath
  $op.AddEllipse($orb)
  $ob = New-Object System.Drawing.Drawing2D.PathGradientBrush $op
  $ob.CenterPoint = New-Object System.Drawing.PointF (100*$f), (80*$f)
  $ob.CenterColor = [System.Drawing.Color]::FromArgb(255, 140, 225, 255)
  $ob.SurroundColors = @([System.Drawing.Color]::FromArgb(255, 8, 100, 190))
  $g.FillPath($ob, $op)

  # green "hill" glow at the bottom of the orb
  $g.SetClip($op)
  $hp = New-Object System.Drawing.Drawing2D.GraphicsPath
  $hp.AddEllipse((New-Rect -10 170 276 150))
  $hb = New-Object System.Drawing.Drawing2D.PathGradientBrush $hp
  $hb.CenterPoint = New-Object System.Drawing.PointF (128*$f), (200*$f)
  $hb.CenterColor = [System.Drawing.Color]::FromArgb(255, 170, 245, 110)
  $hb.SurroundColors = @([System.Drawing.Color]::FromArgb(255, 50, 160, 30))
  $g.FillPath($hb, $hp)
  $g.ResetClip()

  # rim
  $pen = New-Object System.Drawing.Pen ([System.Drawing.Color]::FromArgb(200, 255, 255, 255)), ([Math]::Max(1, 4*$f))
  $g.DrawEllipse($pen, $orb)

  # chat balloon
  $bp = New-Object System.Drawing.Drawing2D.GraphicsPath
  $r = 30
  $x = 62; $y = 72; $w = 132; $h = 88
  $bp.AddArc((New-Rect $x $y ($r*2) ($r*2)), 180, 90)
  $bp.AddArc((New-Rect ($x+$w-2*$r) $y ($r*2) ($r*2)), 270, 90)
  $bp.AddArc((New-Rect ($x+$w-2*$r) ($y+$h-2*$r) ($r*2) ($r*2)), 0, 90)
  $bp.AddLine((116*$f), (($y+$h)*$f), (92*$f), (182*$f))
  $bp.AddLine((92*$f), (182*$f), (94*$f), (($y+$h)*$f))
  $bp.AddArc((New-Rect $x ($y+$h-2*$r) ($r*2) ($r*2)), 90, 90)
  $bp.CloseFigure()
  $g.FillPath([System.Drawing.Brushes]::White, $bp)

  # three dots in the balloon
  $dot = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(255, 20, 130, 210))
  foreach ($dx in 94, 128, 162) { $g.FillEllipse($dot, (New-Rect ($dx-11) 105 22 22)) }

  # top gloss
  $gp = New-Object System.Drawing.Drawing2D.GraphicsPath
  $gp.AddEllipse((New-Rect 44 22 168 96))
  $gb = New-Object System.Drawing.Drawing2D.LinearGradientBrush (New-Rect 44 20 168 102), ([System.Drawing.Color]::FromArgb(200, 255, 255, 255)), ([System.Drawing.Color]::FromArgb(0, 255, 255, 255)), 90
  $g.FillPath($gb, $gp)

  $g.Dispose()
  return $bmp
}

$big = New-Icon 256
$big.Save("$out\icon.png", [System.Drawing.Imaging.ImageFormat]::Png)
$tray = New-Icon 32
$tray.Save("$out\tray.png", [System.Drawing.Imaging.ImageFormat]::Png)

# ICO with PNG-compressed entries
$sizes = 256, 64, 48, 32, 24, 16
$pngs = foreach ($s in $sizes) {
  $b = New-Icon $s; $ms = New-Object System.IO.MemoryStream
  $b.Save($ms, [System.Drawing.Imaging.ImageFormat]::Png); ,$ms.ToArray()
}
$fs = [System.IO.File]::Create("$out\icon.ico")
$bw = New-Object System.IO.BinaryWriter $fs
$bw.Write([UInt16]0); $bw.Write([UInt16]1); $bw.Write([UInt16]$sizes.Count)
$offset = 6 + 16 * $sizes.Count
for ($i = 0; $i -lt $sizes.Count; $i++) {
  $s = $sizes[$i]; $d = $pngs[$i]
  $bw.Write([byte]($s % 256)); $bw.Write([byte]($s % 256)); $bw.Write([byte]0); $bw.Write([byte]0)
  $bw.Write([UInt16]1); $bw.Write([UInt16]32); $bw.Write([UInt32]$d.Length); $bw.Write([UInt32]$offset)
  $offset += $d.Length
}
foreach ($d in $pngs) { $bw.Write($d) }
$bw.Close()
"done"
