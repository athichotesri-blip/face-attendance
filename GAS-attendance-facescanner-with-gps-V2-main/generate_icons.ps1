Add-Type -AssemblyName System.Drawing

function Generate-Icon([int]$size, [string]$filePath, [string]$bannerText) {
    $bmp = New-Object System.Drawing.Bitmap $size, $size
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
    $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
    $g.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::AntiAliasGridFit

    $scale = $size / 512.0

    # 1. Background: Rich Agricultural Sugarcane Green Gradient
    $bgBrush = New-Object System.Drawing.Drawing2D.LinearGradientBrush(
        (New-Object System.Drawing.PointF 0, 0),
        (New-Object System.Drawing.PointF 0, $size),
        [System.Drawing.Color]::FromArgb(255, 21, 128, 61),
        [System.Drawing.Color]::FromArgb(255, 6, 60, 25)
    )
    $g.FillRectangle($bgBrush, 0, 0, $size, $size)
    $bgBrush.Dispose()

    # Corner subtle glow border
    $cornerPen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(120, 52, 211, 153), (4 * $scale))
    $g.DrawRectangle($cornerPen, (2 * $scale), (2 * $scale), ($size - 4 * $scale), ($size - 4 * $scale))
    $cornerPen.Dispose()

    # 2. Central Circular Emblem (White/Cream with Gold Rim)
    $emblemCenterX = $size / 2.0
    $emblemCenterY = 210.0 * $scale
    $emblemRadius  = 175.0 * $scale

    $emblemRect = New-Object System.Drawing.RectangleF ($emblemCenterX - $emblemRadius), ($emblemCenterY - $emblemRadius), ($emblemRadius * 2), ($emblemRadius * 2)

    # Gold rim
    $goldRimPen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(255, 245, 158, 11), (12 * $scale))
    $g.DrawEllipse($goldRimPen, $emblemRect)
    $goldRimPen.Dispose()

    $innerRimPen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(255, 217, 119, 6), (4 * $scale))
    $g.DrawEllipse($innerRimPen, ($emblemCenterX - $emblemRadius + 6 * $scale), ($emblemCenterY - $emblemRadius + 6 * $scale), (($emblemRadius - 6 * $scale) * 2), (($emblemRadius - 6 * $scale) * 2))
    $innerRimPen.Dispose()

    # Emblem fill: Clean bright warm gradient
    $emblemBrush = New-Object System.Drawing.Drawing2D.LinearGradientBrush(
        (New-Object System.Drawing.PointF 0, ($emblemCenterY - $emblemRadius)),
        (New-Object System.Drawing.PointF 0, ($emblemCenterY + $emblemRadius)),
        [System.Drawing.Color]::FromArgb(255, 240, 253, 244),
        [System.Drawing.Color]::FromArgb(255, 254, 249, 195)
    )
    $g.FillEllipse($emblemBrush, ($emblemCenterX - $emblemRadius + 8 * $scale), ($emblemCenterY - $emblemRadius + 8 * $scale), (($emblemRadius - 8 * $scale) * 2), (($emblemRadius - 8 * $scale) * 2))
    $emblemBrush.Dispose()

    # 3. Sugarcane Stalks on Left and Right Inside Emblem
    $canePen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(255, 22, 101, 52), (6 * $scale))
    # Left stalk
    $g.DrawCurve($canePen, @(
        (New-Object System.Drawing.PointF (130 * $scale), (310 * $scale)),
        (New-Object System.Drawing.PointF (145 * $scale), (190 * $scale)),
        (New-Object System.Drawing.PointF (125 * $scale), (90 * $scale))
    ))
    # Right stalk
    $g.DrawCurve($canePen, @(
        (New-Object System.Drawing.PointF (382 * $scale), (310 * $scale)),
        (New-Object System.Drawing.PointF (367 * $scale), (190 * $scale)),
        (New-Object System.Drawing.PointF (387 * $scale), (90 * $scale))
    ))

    # Leaves
    $leafBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(230, 34, 197, 94))
    $g.FillPolygon($leafBrush, @(
        (New-Object System.Drawing.PointF (145 * $scale), (190 * $scale)),
        (New-Object System.Drawing.PointF (100 * $scale), (150 * $scale)),
        (New-Object System.Drawing.PointF (140 * $scale), (170 * $scale))
    ))
    $g.FillPolygon($leafBrush, @(
        (New-Object System.Drawing.PointF (367 * $scale), (190 * $scale)),
        (New-Object System.Drawing.PointF (412 * $scale), (150 * $scale)),
        (New-Object System.Drawing.PointF (372 * $scale), (170 * $scale))
    ))
    $leafBrush.Dispose()
    $canePen.Dispose()

    # 4. Roof / Logo Badge at Top of Emblem ("PS" Sugar logo)
    $logoBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 120, 53, 15))
    $g.FillPolygon($logoBrush, @(
        (New-Object System.Drawing.PointF (256 * $scale), (78 * $scale)),
        (New-Object System.Drawing.PointF (205 * $scale), (115 * $scale)),
        (New-Object System.Drawing.PointF (220 * $scale), (115 * $scale)),
        (New-Object System.Drawing.PointF (256 * $scale), (90 * $scale)),
        (New-Object System.Drawing.PointF (292 * $scale), (115 * $scale)),
        (New-Object System.Drawing.PointF (307 * $scale), (115 * $scale))
    ))
    # Badge Box "PS"
    $g.FillRectangle($logoBrush, (216 * $scale), (120 * $scale), (80 * $scale), (30 * $scale))
    $fontBadge = New-Object System.Drawing.Font("Arial", (17 * $scale), [System.Drawing.FontStyle]::Bold)
    $whiteBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::White)
    $sf = New-Object System.Drawing.StringFormat
    $sf.Alignment = [System.Drawing.StringAlignment]::Center
    $sf.LineAlignment = [System.Drawing.StringAlignment]::Center
    $g.DrawString("PS", $fontBadge, $whiteBrush, (New-Object System.Drawing.RectangleF (216 * $scale), (120 * $scale), (80 * $scale), (30 * $scale)), $sf)
    $fontBadge.Dispose()
    $logoBrush.Dispose()

    # 5. Sugarcane Harvester Machine in Center
    # Cabin Glass
    $glassBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(200, 147, 197, 253))
    $g.FillPolygon($glassBrush, @(
        (New-Object System.Drawing.PointF (220 * $scale), (185 * $scale)),
        (New-Object System.Drawing.PointF (280 * $scale), (185 * $scale)),
        (New-Object System.Drawing.PointF (295 * $scale), (240 * $scale)),
        (New-Object System.Drawing.PointF (205 * $scale), (240 * $scale))
    ))
    $glassBrush.Dispose()

    # Machine Body (Agricultural John Deere / PS Green)
    $harvesterBodyBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 34, 139, 34))
    $g.FillRectangle($harvesterBodyBrush, (190 * $scale), (235 * $scale), (145 * $scale), (55 * $scale))
    $harvesterBodyBrush.Dispose()

    # Cutting Boom Elevator (Yellow)
    $boomBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 234, 179, 8))
    $boomPen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(255, 202, 138, 4), (3 * $scale))
    $g.FillPolygon($boomBrush, @(
        (New-Object System.Drawing.PointF (310 * $scale), (240 * $scale)),
        (New-Object System.Drawing.PointF (360 * $scale), (170 * $scale)),
        (New-Object System.Drawing.PointF (375 * $scale), (180 * $scale)),
        (New-Object System.Drawing.PointF (325 * $scale), (255 * $scale))
    ))
    $g.DrawPolygon($boomPen, @(
        (New-Object System.Drawing.PointF (310 * $scale), (240 * $scale)),
        (New-Object System.Drawing.PointF (360 * $scale), (170 * $scale)),
        (New-Object System.Drawing.PointF (375 * $scale), (180 * $scale)),
        (New-Object System.Drawing.PointF (325 * $scale), (255 * $scale))
    ))
    $boomBrush.Dispose()
    $boomPen.Dispose()

    # Heavy Duty Tires
    $tireBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 30, 41, 59))
    $rimBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 234, 179, 8))
    
    # Front Big Tire
    $g.FillEllipse($tireBrush, (200 * $scale), (260 * $scale), (50 * $scale), (50 * $scale))
    $g.FillEllipse($rimBrush, (215 * $scale), (275 * $scale), (20 * $scale), (20 * $scale))

    # Rear Tire
    $g.FillEllipse($tireBrush, (275 * $scale), (265 * $scale), (44 * $scale), (44 * $scale))
    $g.FillEllipse($rimBrush, (288 * $scale), (278 * $scale), (18 * $scale), (18 * $scale))
    $tireBrush.Dispose()
    $rimBrush.Dispose()

    # Ground Dirt/Field
    $dirtBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 180, 83, 9))
    $g.FillEllipse($dirtBrush, (160 * $scale), (302 * $scale), (200 * $scale), (20 * $scale))
    $dirtBrush.Dispose()

    # 6. Bottom Ribbon / Banner
    # Slightly raised so it balances nicely
    $bannerBrush = New-Object System.Drawing.Drawing2D.LinearGradientBrush(
        (New-Object System.Drawing.PointF 0, (380 * $scale)),
        (New-Object System.Drawing.PointF 0, (475 * $scale)),
        [System.Drawing.Color]::FromArgb(255, 245, 158, 11),
        [System.Drawing.Color]::FromArgb(255, 180, 83, 9)
    )
    $bannerRect = New-Object System.Drawing.RectangleF (46 * $scale), (388 * $scale), (420 * $scale), (88 * $scale)
    $bannerPen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(255, 254, 240, 138), (4 * $scale))
    
    # Rounded banner with 3D drop shadow
    $shadowBannerBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(100, 0, 0, 0))
    $bannerPathShadow = New-Object System.Drawing.Drawing2D.GraphicsPath
    $rad = 24 * $scale
    $bannerPathShadow.AddArc(($bannerRect.X + 2 * $scale), ($bannerRect.Y + 4 * $scale), $rad, $rad, 180, 90)
    $bannerPathShadow.AddArc(($bannerRect.Right + 2 * $scale - $rad), ($bannerRect.Y + 4 * $scale), $rad, $rad, 270, 90)
    $bannerPathShadow.AddArc(($bannerRect.Right + 2 * $scale - $rad), ($bannerRect.Bottom + 4 * $scale - $rad), $rad, $rad, 0, 90)
    $bannerPathShadow.AddArc(($bannerRect.X + 2 * $scale), ($bannerRect.Bottom + 4 * $scale - $rad), $rad, $rad, 90, 90)
    $bannerPathShadow.CloseFigure()
    $g.FillPath($shadowBannerBrush, $bannerPathShadow)
    $bannerPathShadow.Dispose()
    $shadowBannerBrush.Dispose()

    $bannerPath = New-Object System.Drawing.Drawing2D.GraphicsPath
    $bannerPath.AddArc($bannerRect.X, $bannerRect.Y, $rad, $rad, 180, 90)
    $bannerPath.AddArc($bannerRect.Right - $rad, $bannerRect.Y, $rad, $rad, 270, 90)
    $bannerPath.AddArc($bannerRect.Right - $rad, $bannerRect.Bottom - $rad, $rad, $rad, 0, 90)
    $bannerPath.AddArc($bannerRect.X, $bannerRect.Bottom - $rad, $rad, $rad, 90, 90)
    $bannerPath.CloseFigure()
    
    $g.FillPath($bannerBrush, $bannerPath)
    $g.DrawPath($bannerPen, $bannerPath)
    $bannerPath.Dispose()
    $bannerBrush.Dispose()
    $bannerPen.Dispose()

    # Banner Text rendered clearly in Tahoma Bold with drop shadow
    $fontBanner = New-Object System.Drawing.Font("Tahoma", (46 * $scale), [System.Drawing.FontStyle]::Bold)
    $shadowBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(160, 0, 0, 0))
    $textRectShadow = New-Object System.Drawing.RectangleF ((46 + 2) * $scale), ((388 + 3) * $scale), (420 * $scale), (88 * $scale)
    $textRect = New-Object System.Drawing.RectangleF (46 * $scale), (388 * $scale), (420 * $scale), (88 * $scale)
    
    $g.DrawString($bannerText, $fontBanner, $shadowBrush, $textRectShadow, $sf)
    $g.DrawString($bannerText, $fontBanner, $whiteBrush, $textRect, $sf)
    
    $fontBanner.Dispose()
    $whiteBrush.Dispose()
    $sf.Dispose()

    # Save PNG
    $bmp.Save($filePath, [System.Drawing.Imaging.ImageFormat]::Png)
    $g.Dispose()
    $bmp.Dispose()
    Write-Output "Generated: $filePath ($size x $size)"
}

# Construct Unicode strings safely so no encoding distortion can occur
$thaiScanStandard = [string][char]0x0E2A + [char]0x0E41 + [char]0x0E01 + [char]0x0E19 + [char]0x0E2B + [char]0x0E19 + [char]0x0E49 + [char]0x0E32
# $thaiScanStandard is สแกนหน้า

Generate-Icon 180 "apple-touch-icon.png" $thaiScanStandard
Generate-Icon 180 "icons\apple-touch-icon.png" $thaiScanStandard
Generate-Icon 192 "icons\icon-192.png" $thaiScanStandard
Generate-Icon 512 "icons\icon-512.png" $thaiScanStandard
