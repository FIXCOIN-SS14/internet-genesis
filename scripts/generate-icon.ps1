Add-Type -AssemblyName System.Drawing
$root = Split-Path -Parent $PSScriptRoot
$web = Join-Path $root 'web\assets'
$build = Join-Path $root 'build'
New-Item -ItemType Directory -Force -Path $web | Out-Null
New-Item -ItemType Directory -Force -Path $build | Out-Null

$S = 256
$bmp = New-Object System.Drawing.Bitmap($S, $S)
$g = [System.Drawing.Graphics]::FromImage($bmp)
$g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
$g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
$g.Clear([System.Drawing.Color]::Transparent)

# rounded square
$path = New-Object System.Drawing.Drawing2D.GraphicsPath
$r = 58; $x = 8; $y = 8; $w = 240; $h = 240
$path.AddArc($x, $y, 2*$r, 2*$r, 180, 90)
$path.AddArc($x+$w-2*$r, $y, 2*$r, 2*$r, 270, 90)
$path.AddArc($x+$w-2*$r, $y+$h-2*$r, 2*$r, 2*$r, 0, 90)
$path.AddArc($x, $y+$h-2*$r, 2*$r, 2*$r, 90, 90)
$path.CloseFigure()

$bg = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 8, 14, 26))
$g.FillPath($bg, $path)
$borderPen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(90, 37, 230, 195), 2)
$g.DrawPath($borderPen, $path)

# globe ring gradient
$ringRect = New-Object System.Drawing.Rectangle(46, 46, 164, 164)
$ringBrush = New-Object System.Drawing.Drawing2D.LinearGradientBrush(
  (New-Object System.Drawing.Point(46, 46)),
  (New-Object System.Drawing.Point(210, 210)),
  [System.Drawing.Color]::FromArgb(255, 37, 230, 195),
  [System.Drawing.Color]::FromArgb(255, 90, 169, 255))
$ringPen = New-Object System.Drawing.Pen($ringBrush, 9)
$g.DrawEllipse($ringPen, $ringRect)

# latitude / longitude arcs
$arcPen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(120, 90, 169, 255), 4)
$g.DrawArc($arcPen, 46, 92, 164, 72, 0, 180)
$g.DrawArc($arcPen, 46, 92, 164, 72, 180, 180)
$g.DrawArc($arcPen, 84, 46, 88, 164, 0, 360)
$g.DrawArc($arcPen, 126, 46, 88, 164, 0, 360)
$g.DrawLine($arcPen, 128, 56, 128, 200)

# network nodes
$nodeBrush = New-Object System.Drawing.Drawing2D.LinearGradientBrush(
  (New-Object System.Drawing.Point(60, 60)),
  (New-Object System.Drawing.Point(200, 200)),
  [System.Drawing.Color]::FromArgb(255, 37, 230, 195),
  [System.Drawing.Color]::FromArgb(255, 90, 169, 255))
$g.FillEllipse($nodeBrush, 112, 38, 32, 32)
$g.FillEllipse($nodeBrush, 34, 112, 26, 26)
$g.FillEllipse($nodeBrush, 196, 118, 26, 26)
$g.FillEllipse($nodeBrush, 118, 190, 24, 24)

# center core
$core = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 7, 18, 30))
$g.FillEllipse($core, 104, 104, 48, 48)
$g.DrawEllipse((New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(255, 37, 230, 195), 3)), 104, 104, 48, 48)
$g.FillEllipse((New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 37, 230, 195))), 121, 121, 14, 14)

$png = Join-Path $web 'icon.png'
$bmp.Save($png, [System.Drawing.Imaging.ImageFormat]::Png)

$icon = [System.Drawing.Icon]::FromHandle($bmp.GetHicon())
$fs = [System.IO.File]::Create((Join-Path $build 'icon.ico'))
$icon.Save($fs)
$fs.Close()

$ringPen.Dispose(); $arcPen.Dispose(); $ringBrush.Dispose(); $nodeBrush.Dispose(); $core.Dispose(); $bg.Dispose(); $borderPen.Dispose(); $path.Dispose(); $g.Dispose(); $bmp.Dispose(); $icon.Dispose()
Write-Output "icon written: $png"
