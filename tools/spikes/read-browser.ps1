# Spike: read the address and title of a browser tab with UI Automation,
# in a normal window and in full screen, without touching the clipboard
# or sending any keys. Uses a throwaway Edge profile so no open window is disturbed.
# Usage: powershell -NoProfile -File tools/spikes/read-browser.ps1 -Browser <path to msedge.exe> -ProfileDir <empty folder>
param(
  [Parameter(Mandatory)] [string]$Browser,
  [Parameter(Mandatory)] [string]$ProfileDir,
  [string]$Url = 'https://example.com/'
)

Add-Type -AssemblyName UIAutomationClient, UIAutomationTypes
Add-Type @'
using System;
using System.Runtime.InteropServices;
public static class Win {
  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr hWnd);
  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] public static extern void keybd_event(byte vk, byte scan, uint flags, UIntPtr extra);
}
'@
$AE = [System.Windows.Automation.AutomationElement]
$TS = [System.Windows.Automation.TreeScope]

function Find-Window($processIds) {
  $windows = $AE::RootElement.FindAll($TS::Children, [System.Windows.Automation.Condition]::TrueCondition)
  foreach ($w in $windows) {
    if ($w.Current.ClassName -eq 'Chrome_WidgetWin_1' -and $processIds -contains $w.Current.ProcessId) { return $w }
  }
  return $null
}

function Read-DocumentUrl($window) {
  $condition = New-Object System.Windows.Automation.PropertyCondition($AE::ControlTypeProperty, [System.Windows.Automation.ControlType]::Document)
  $doc = $window.FindFirst($TS::Descendants, $condition)
  $pattern = $null
  if ($doc -and $doc.TryGetCurrentPattern([System.Windows.Automation.ValuePattern]::Pattern, [ref]$pattern)) { return $pattern.Current.Value }
  return ''
}

function Read-Address($window) {
  $condition = New-Object System.Windows.Automation.PropertyCondition($AE::ControlTypeProperty, [System.Windows.Automation.ControlType]::Edit)
  foreach ($e in $window.FindAll($TS::Descendants, $condition)) {
    $pattern = $null
    if ($e.TryGetCurrentPattern([System.Windows.Automation.ValuePattern]::Pattern, [ref]$pattern)) {
      return [pscustomobject]@{ Name = $e.Current.Name; Value = $pattern.Current.Value; Offscreen = $e.Current.IsOffscreen }
    }
  }
  return $null
}

function Test-Mode([string]$label, [string[]]$extraArgs, [switch]$PressF11) {
  $args = @("--user-data-dir=$ProfileDir", '--no-first-run', '--new-window') + $extraArgs + @($Url)
  $process = Start-Process -FilePath $Browser -ArgumentList $args -PassThru
  try {
    $window = $null
    for ($i = 0; $i -lt 40 -and -not $window; $i++) {
      Start-Sleep -Milliseconds 250
      $ids = @(Get-CimInstance Win32_Process -Filter "Name = 'msedge.exe'" | Where-Object { $_.CommandLine -like "*$ProfileDir*" } | ForEach-Object { [int]$_.ProcessId })
      $window = Find-Window $ids
    }
    if (-not $window) { return [pscustomobject]@{ State = $label; Title = '(no window)'; Field = ''; Address = ''; Offscreen = '' } }
    for ($i = 0; $i -lt 60 -and $window.Current.Name -notlike '*Example*'; $i++) { Start-Sleep -Milliseconds 250 }
    Start-Sleep -Milliseconds 500
    if ($PressF11) {
      # Press F11 only when the throwaway window is in front, so no other window gets the key.
      $hwnd = [IntPtr]$window.Current.NativeWindowHandle
      [Win]::SetForegroundWindow($hwnd) | Out-Null
      Start-Sleep -Milliseconds 400
      if ([Win]::GetForegroundWindow() -ne $hwnd) { return [pscustomobject]@{ State = $label; Title = '(window not in front, F11 not sent)' } }
      [Win]::keybd_event(0x7A, 0, 0, [UIntPtr]::Zero); [Win]::keybd_event(0x7A, 0, 2, [UIntPtr]::Zero)
      Start-Sleep -Milliseconds 1500
    }
    $address = Read-Address $window
    $documentUrl = Read-DocumentUrl $window
    $rect = $window.Current.BoundingRectangle
    [pscustomobject]@{
      State     = $label
      Title     = $window.Current.Name
      Size      = "$([int]$rect.Width)x$([int]$rect.Height)"
      Field     = if ($address) { $address.Name } else { '(no address field found)' }
      Address   = if ($address) { $address.Value } else { '' }
      Offscreen = if ($address) { $address.Offscreen } else { '' }
      Document  = $documentUrl
    }
  }
  finally {
    Get-CimInstance Win32_Process -Filter "Name = 'msedge.exe'" | Where-Object { $_.CommandLine -like "*$ProfileDir*" } |
      ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
    Start-Sleep -Milliseconds 800
  }
}

$clipBefore = Get-Clipboard -Raw -ErrorAction SilentlyContinue
$results = @(
  Test-Mode 'normal' @()
  Test-Mode 'F11 full screen' @() -PressF11
)
$clipAfter = Get-Clipboard -Raw -ErrorAction SilentlyContinue
$results | Format-List | Out-String -Width 200
"Clipboard unchanged: $($clipBefore -eq $clipAfter)"
