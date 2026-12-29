; Picks the operating system layer. Every connect, disconnect, display and
; setup-check reading goes through Os, so another system can be added as one
; more file beside Windows.ahk without changing the rest of quickCast.
#Include Windows.ahk

class Os {
    static impl := ""
    static name := ""

    static Detect() {
        if !InStr(A_OSVersion, ".") {
            ; AutoHotkey v2 reports a dotted version on Windows 10 and 11.
            throw Error("quickCast needs Windows 10 or Windows 11. This system reports " A_OSVersion ".")
        }
        parts := StrSplit(A_OSVersion, ".")
        build := parts.Length >= 3 ? Integer(parts[3]) : 0
        if Integer(parts[1]) < 10
            throw Error("quickCast needs Windows 10 or Windows 11. This system reports " A_OSVersion ".")
        Os.impl := WindowsOs(build)
        Os.name := Os.impl.name
        return Os.name
    }

    static DisplayState() => Os.impl.DisplayState()
    static OpenCastPanel() => Os.impl.OpenCastPanel()
    static CloseCastPanel() => Os.impl.CloseCastPanel()
    static IsCastPanelActive() => Os.impl.IsCastPanelActive()
    static ConnectByName(name, timeoutMs) => Os.impl.ConnectByName(name, timeoutMs)
    static ReadConnectedSinkName() => Os.impl.ReadConnectedSinkName()
    static TvName(deviceId) => Os.impl.TvName(deviceId)
    static NewestKnownTv() => Os.impl.NewestKnownTv()
    static Disconnect(timeoutMs) => Os.impl.Disconnect(timeoutMs)
    static DefaultBrowser() => Os.impl.DefaultBrowser()
    static WirelessDisplaySupport() => Os.impl.WirelessDisplaySupport()
    static BluetoothState() => Os.impl.BluetoothState()
    static LidAction() => Os.impl.LidAction()
    static SetLidAction(value) => Os.impl.SetLidAction(value)
    static FindNode() => Os.impl.FindNode()
    static ResolveProgram(path) => Os.impl.ResolveProgram(path)
    static Playback(request, program, waitSeconds) => Os.impl.Playback(request, program, waitSeconds)
    static WindowsOf(exe) => Os.impl.WindowsOf(exe)
    static WindowExists(hwnd) => Os.impl.WindowExists(hwnd)
    static CloseWindow(hwnd) => Os.impl.CloseWindow(hwnd)
    static EndProgramOf(hwnd) => Os.impl.EndProgramOf(hwnd)
    static MinimizeWindow(hwnd) => Os.impl.MinimizeWindow(hwnd)
    static IsShellWindow(hwnd) => Os.impl.IsShellWindow(hwnd)
    static IsMinimized(hwnd) => Os.impl.IsMinimized(hwnd)
    static RestoreWindow(hwnd) => Os.impl.RestoreWindow(hwnd)
    static WindowPicture(hwnd, width, height) => Os.impl.WindowPicture(hwnd, width, height)
}
