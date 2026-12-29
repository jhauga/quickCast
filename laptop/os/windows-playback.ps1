# Asks Windows about the web browser's media session, through Windows.Media.Control.
# It never asks for play and never toggles: pause asks for a pause, and next and
# previous are asked for only when the session offers them.
#
# Requests:
#   report     what the browser's session is doing and what it offers
#   pause      asks for a pause, if the session is playing
#   waitPause  waits, up to WaitSeconds, until the session is playing, then asks for a pause
#   next       asks for the next item, if the session offers it
#   previous   asks for the previous item, if the session offers it
#
# Prints lines that quickCast reads, with no titles or addresses:
#   session <id> <status> pause <yes|no> next <yes|no> previous <yes|no>
#   session none
#   other <id> <status>        a session of another program
#   result <word> <ms>         what happened, and the time since the helper started
#
# A session is the browser's when its app id is the program's file name, with or
# without .exe, ignoring case, or a path that ends with it.
# Usage: powershell -NoProfile -ExecutionPolicy Bypass -File windows-playback.ps1 -Request report -Program chrome.exe [-WaitSeconds 8]
param(
  [Parameter(Mandatory)][ValidateSet('report', 'pause', 'waitPause', 'next', 'previous')][string]$Request,
  [Parameter(Mandatory)][ValidatePattern('^[^\\/:*?"<>|]+\.exe$')][string]$Program,
  [ValidateRange(0, 120)][int]$WaitSeconds = 0
)
$ErrorActionPreference = 'Stop'
$clock = [Diagnostics.Stopwatch]::StartNew()
trap {
  'result error {0}' -f $clock.ElapsedMilliseconds
  exit 0
}

Add-Type -AssemblyName System.Runtime.WindowsRuntime
$asTask = [System.WindowsRuntimeSystemExtensions].GetMethods() |
  Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1' } |
  Select-Object -First 1

function Await($operation, [Type]$resultType) {
  $task = $asTask.MakeGenericMethod($resultType).Invoke($null, @($operation))
  $task.Wait(5000) | Out-Null
  $task.Result
}

[Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager, Windows.Media.Control, ContentType = WindowsRuntime] | Out-Null
$manager = Await ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager]::RequestAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager])

$base = [IO.Path]::GetFileNameWithoutExtension($Program)

function Test-Browser([string]$id) {
  $id -ieq $Program -or $id -ieq $base -or $id.EndsWith('\' + $Program, [StringComparison]::OrdinalIgnoreCase)
}

function Get-Status($session) {
  "$($session.GetPlaybackInfo().PlaybackStatus)".ToLowerInvariant()
}

# The browser's session, one that is playing if there is one. $null if it has none.
function Find-Session {
  $found = $null
  foreach ($session in $manager.GetSessions()) {
    if (-not (Test-Browser $session.SourceAppUserModelId)) { continue }
    if ((Get-Status $session) -eq 'playing') { return $session }
    if ($null -eq $found) { $found = $session }
  }
  $found
}

function Get-YesNo([bool]$value) {
  if ($value) { 'yes' } else { 'no' }
}

function Get-Id([string]$id) {
  $id -replace '\s', '_'
}

function Request-Pause($session) {
  if ($null -eq $session) { return 'none' }
  if ((Get-Status $session) -ne 'playing') { return 'not-playing' }
  if (-not $session.GetPlaybackInfo().Controls.IsPauseEnabled) { return 'not-offered' }
  if (Await ($session.TryPauseAsync()) ([bool])) { 'paused' } else { 'refused' }
}

function Request-Skip($session, [bool]$forward) {
  if ($null -eq $session) { return 'none' }
  $controls = $session.GetPlaybackInfo().Controls
  if ($forward) {
    if (-not $controls.IsNextEnabled) { return 'not-offered' }
    $done = Await ($session.TrySkipNextAsync()) ([bool])
  } else {
    if (-not $controls.IsPreviousEnabled) { return 'not-offered' }
    $done = Await ($session.TrySkipPreviousAsync()) ([bool])
  }
  if ($done) { 'done' } else { 'refused' }
}

$session = Find-Session
switch ($Request) {
  'report' { $result = 'reported' }
  'pause' { $result = Request-Pause $session }
  'next' { $result = Request-Skip $session $true }
  'previous' { $result = Request-Skip $session $false }
  'waitPause' {
    $seen = $null -ne $session
    while ($true) {
      if ($null -ne $session -and (Get-Status $session) -eq 'playing') {
        $result = Request-Pause $session
        break
      }
      if ($clock.ElapsedMilliseconds -ge $WaitSeconds * 1000) {
        $result = if ($seen) { 'never-playing' } else { 'none' }
        break
      }
      Start-Sleep -Milliseconds 50
      $session = Find-Session
      $seen = $seen -or $null -ne $session
    }
  }
}

if ($null -eq $session) {
  'session none'
} else {
  $controls = $session.GetPlaybackInfo().Controls
  'session {0} {1} pause {2} next {3} previous {4}' -f (Get-Id $session.SourceAppUserModelId), (Get-Status $session),
    (Get-YesNo $controls.IsPauseEnabled), (Get-YesNo $controls.IsNextEnabled), (Get-YesNo $controls.IsPreviousEnabled)
}
foreach ($other in $manager.GetSessions()) {
  if (-not (Test-Browser $other.SourceAppUserModelId)) {
    'other {0} {1}' -f (Get-Id $other.SourceAppUserModelId), (Get-Status $other)
  }
}
'result {0} {1}' -f $result, $clock.ElapsedMilliseconds
