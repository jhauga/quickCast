# Copies part of the screen to a PNG file with Graphics.CopyFromScreen, and prints how
# many colors it holds, from a sample every 4 pixels. quickCast's --screen-test uses it
# and fails on a picture of one flat color.
# Usage: powershell -NoProfile -ExecutionPolicy Bypass -File tools/screen-picture.ps1 X Y Width Height Path
param(
  [Parameter(Mandatory)][int]$X,
  [Parameter(Mandatory)][int]$Y,
  [Parameter(Mandatory)][ValidateRange(1, 10000)][int]$Width,
  [Parameter(Mandatory)][ValidateRange(1, 10000)][int]$Height,
  [Parameter(Mandatory)][ValidatePattern('\.png$')][string]$Path
)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
# Screen pixels, as AutoHotkey gives them, not sizes scaled for the display's zoom.
Add-Type -Namespace QuickCast -Name Dpi -MemberDefinition '[DllImport("user32.dll")] public static extern bool SetProcessDPIAware();'
[void][QuickCast.Dpi]::SetProcessDPIAware()

$bitmap = New-Object System.Drawing.Bitmap $Width, $Height
$graphics = [System.Drawing.Graphics]::FromImage($bitmap)
$graphics.CopyFromScreen($X, $Y, 0, 0, $bitmap.Size)
$graphics.Dispose()
$bitmap.Save($Path, [System.Drawing.Imaging.ImageFormat]::Png)

$colors = @{}
for ($py = 0; $py -lt $Height; $py += 4) {
  for ($px = 0; $px -lt $Width; $px += 4) {
    $colors[$bitmap.GetPixel($px, $py).ToArgb()] = $true
  }
}
$bitmap.Dispose()
"colors $($colors.Count)"
