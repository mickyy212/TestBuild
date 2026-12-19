param($out)
Add-Type -AssemblyName System.Drawing
$enc=[System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders()|?{$_.MimeType -eq 'image/jpeg'}
$ep=New-Object System.Drawing.Imaging.EncoderParameters 1
$ep.Param[0]=[System.Drawing.Imaging.EncoderParameter]::new([System.Drawing.Imaging.Encoder]::Quality,[int64]82)
$set=@{15=1700;61=1700;99=1700;6=1600;28=1700;79=900;84=800;43=700;87=700;27=800;59=800;58=800;57=700;19=700;21=700;44=900;53=900;108=900;5=900;36=900;96=700;76=700;105=700;12=700}
foreach($k in $set.Keys){
 $src="C:\Users\Fekre\Downloads\asadal_stock_$k (1).jpg"; $im=[System.Drawing.Image]::FromFile($src)
 $w=[Math]::Min($set[$k],$im.Width); $h=[int]($im.Height*$w/$im.Width)
 $bm=New-Object System.Drawing.Bitmap $w,$h; $g=[System.Drawing.Graphics]::FromImage($bm)
 $g.InterpolationMode='HighQualityBicubic'; $g.DrawImage($im,0,0,$w,$h)
 $bm.Save("$out\a$k.jpg",$enc,$ep); $g.Dispose(); $bm.Dispose(); $im.Dispose()
}
