# Spike: what Windows reports about each screen, to tell no TV, HDMI and casting apart,
# and to find where the name of a wireless display can be read.
# Run it three times: with no TV, with an HDMI cable, and while casting.
# Usage: powershell -NoProfile -ExecutionPolicy Bypass -File tools/spikes/display-state.ps1
# Read only: it changes nothing.

$names = @{
  4 = 'DVI'; 5 = 'HDMI'; 6 = 'LVDS (built in)'; 10 = 'DisplayPort'; 11 = 'DisplayPort (built in)'
  13 = 'UDI (built in)'; 15 = 'Miracast (wireless)'; 16 = 'Indirect wired'; 17 = 'Indirect virtual'; 2147483648 = 'Internal'
}

'Screens (WmiMonitorConnectionParams):'
Get-CimInstance -Namespace root\wmi -ClassName WmiMonitorConnectionParams | ForEach-Object {
  $vot = [uint32]$_.VideoOutputTechnology
  $label = if ($names.ContainsKey([long]$vot)) { $names[[long]$vot] } else { 'other' }
  '  {0}  value {1} = {2}, active {3}' -f $_.InstanceName, $vot, $label, $_.Active
}

''
'Screen names from their own data (WmiMonitorID):'
Get-CimInstance -Namespace root\wmi -ClassName WmiMonitorID | ForEach-Object {
  $name = ($_.UserFriendlyName | Where-Object { $_ -ne 0 } | ForEach-Object { [char]$_ }) -join ''
  '  {0}  name "{1}"' -f $_.InstanceName, $name
}

''
'Devices whose name mentions a display, a TV or Miracast:'
Get-PnpDevice -PresentOnly -ErrorAction SilentlyContinue |
  Where-Object { $_.FriendlyName -match 'display|TV|Miracast|Wireless' -and $_.Class -ne 'Monitor' } |
  ForEach-Object { '  {0}  [{1}]  {2}' -f $_.FriendlyName, $_.Class, $_.InstanceId }
