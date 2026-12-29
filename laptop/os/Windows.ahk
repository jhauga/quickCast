; Windows 10 and Windows 11. They share this file and branch on the build number.
; Strings read from the Cast panel are the English ones; see docs/developers.md.

class WindowsOs {
    ; D3DKMDT_VIDEO_OUTPUT_TECHNOLOGY values reported by WmiMonitorConnectionParams.
    static VOT_MIRACAST := 15
    static VOT_INTERNAL := [6, 11, 13, 0x80000000]   ; LVDS, embedded DisplayPort, embedded UDI, internal
    static VOT_IGNORED := [17, 0xFFFFFFFF, 0xFFFFFFFE]  ; virtual, other, uninitialized
    ; A TV's screen is a monitor device under the TV's own device, SWD\WiFiDirect\<address>#Miracast.
    ; That device is in the Miracast class and is named as the Cast panel names the TV.
    static MIRACAST_DEVICE := "i)^SWD\\WiFiDirect\\[^\\]+#Miracast$"
    ; DllCall frees a DLL it loaded after each call, and a device node from cfgmgr32 is
    ; only good while cfgmgr32 stays loaded, so it is loaded once and kept.
    static CFGMGR := DllCall("LoadLibrary", "Str", "cfgmgr32", "Ptr")
    ; Device properties read through the Configuration Manager (devpkey.h).
    static KEYS := Map(
        "Name", ["{b725f130-47ef-101a-a5f1-02608c9eebac}", 10],             ; DEVPKEY_NAME
        "Parent", ["{4340a6c5-93fa-4706-972c-7b648008a5a7}", 8],            ; DEVPKEY_Device_Parent
        "LastArrivalDate", ["{83da6326-97a6-4088-9453-a1923f573b29}", 102]) ; DEVPKEY_Device_LastArrivalDate

    __New(build) {
        this.build := build
        this.name := build >= 22000 ? "Windows 11" : "Windows 10"
        this.panel := 0
    }

    ; Runs a fixed command line (never one built from user data) and returns its output.
    RunCapture(command, timeoutSeconds := 10) {
        temp := A_Temp "\quickcast-" A_TickCount "-" Random(1000, 9999) ".txt"
        try {
            Run(A_ComSpec ' /c ' command ' > "' temp '" 2>&1', , "Hide", &pid)
            ProcessWaitClose(pid, timeoutSeconds)
            text := FileExist(temp) ? FileRead(temp) : ""
        } catch {
            text := ""
        }
        try FileDelete(temp)
        return text
    }

    ; The screens Windows shows on now, each as {vot, parent}: its VideoOutputTechnology
    ; and the device ID of its monitor device's parent.
    DisplayState() {
        screens := []
        try {
            query := "SELECT InstanceName, VideoOutputTechnology, Active FROM WmiMonitorConnectionParams"
            for item in ComObjGet("winmgmts:\\.\root\wmi").ExecQuery(query) {
                if !item.Active
                    continue
                ; The instance name is the monitor's device ID with _0 added.
                monitor := RegExReplace(item.InstanceName, "_\d+$")
                screens.Push({ vot: item.VideoOutputTechnology & 0xFFFFFFFF,
                    parent: WindowsOs.Property(WindowsOs.Locate(monitor), "Parent") })
            }
        } catch {
            return WindowsOs.Classify([], false)
        }
        return WindowsOs.Classify(screens)
    }

    ; {cable, cast, internal, count, readable, castVot, castTv}. cable covers HDMI and any
    ; other wired screen. A screen is casting when its parent is a Miracast device, or when it
    ; reports VideoOutputTechnology 15. castVot is the value a casting screen reports, and
    ; castTv the ID of its Miracast device, if it has one.
    static Classify(screens, readable := true) {
        state := { cable: false, cast: false, internal: false, count: 0, readable: readable, castVot: -1, castTv: "" }
        for display in screens {
            miracast := RegExMatch(display.parent, WindowsOs.MIRACAST_DEVICE)
            if !miracast && WindowsOs.Has(WindowsOs.VOT_IGNORED, display.vot)
                continue
            state.count += 1
            if miracast || display.vot = WindowsOs.VOT_MIRACAST {
                state.cast := true
                if state.castTv = "" {
                    state.castVot := display.vot
                    state.castTv := miracast ? display.parent : ""
                }
            } else if WindowsOs.Has(WindowsOs.VOT_INTERNAL, display.vot) {
                state.internal := true
            } else {
                state.cable := true
            }
        }
        return state
    }

    ; The device node for a device ID, including a device that is not connected now, or 0.
    static Locate(deviceId) {
        if deviceId = ""
            return 0
        ; CM_LOCATE_DEVNODE_PHANTOM finds a device Windows remembers but is not present.
        if DllCall("cfgmgr32\CM_Locate_DevNodeW", "UInt*", &node := 0, "Str", deviceId, "UInt", 1, "UInt") != 0
            return 0
        return node
    }

    ; A device property as text, or a date as a FILETIME number. "" or 0 if it has none.
    static Property(node, keyName) {
        if !node
            return ""
        spec := WindowsOs.KEYS[keyName]
        key := Buffer(20, 0)
        DllCall("ole32\CLSIDFromString", "Str", spec[1], "Ptr", key, "Int")
        NumPut("UInt", spec[2], key, 16)
        size := 1024
        data := Buffer(size, 0)
        if DllCall("cfgmgr32\CM_Get_DevNode_PropertyW", "UInt", node, "Ptr", key, "UInt*", &propType := 0
            , "Ptr", data, "UInt*", &size, "UInt", 0, "UInt") != 0
            return keyName = "LastArrivalDate" ? 0 : ""
        switch propType {
            case 0x12: return StrGet(data, "UTF-16")              ; DEVPROP_TYPE_STRING
            case 0x10: return NumGet(data, "Int64")               ; DEVPROP_TYPE_FILETIME
        }
        return keyName = "LastArrivalDate" ? 0 : ""
    }

    ; Device IDs Windows knows under one enumerator, such as DISPLAY, present or not.
    static DeviceIds(enumerator) {
        ids := []
        if DllCall("cfgmgr32\CM_Get_Device_ID_List_SizeW", "UInt*", &length := 0, "Str", enumerator, "UInt", 1, "UInt") != 0
            return ids
        list := Buffer(length * 2 + 2, 0)
        if DllCall("cfgmgr32\CM_Get_Device_ID_ListW", "Str", enumerator, "Ptr", list, "UInt", length, "UInt", 1, "UInt") != 0
            return ids
        offset := 0
        while (id := StrGet(list.Ptr + offset, "UTF-16")) != "" {
            ids.Push(id)
            offset += (StrLen(id) + 1) * 2
        }
        return ids
    }

    ; The name of a TV from its Miracast device ID, the same text the Cast panel shows.
    TvName(deviceId) => WindowsOs.Property(WindowsOs.Locate(deviceId), "Name")

    ; Every TV this laptop has cast to, as [{name, id, arrival}]: each Miracast device with
    ; a monitor device under it. A TV only found in the Cast panel has none. Windows keeps
    ; both after the TV disconnects. arrival is when the TV's screen last appeared.
    KnownTvs() {
        found := Map()
        for monitor in WindowsOs.DeviceIds("DISPLAY") {
            node := WindowsOs.Locate(monitor)
            parent := WindowsOs.Property(node, "Parent")
            if !RegExMatch(parent, WindowsOs.MIRACAST_DEVICE)
                continue
            arrival := WindowsOs.Property(node, "LastArrivalDate")
            if !found.Has(parent) || arrival > found[parent]
                found[parent] := arrival
        }
        tvs := []
        for id, arrival in found {
            name := this.TvName(id)
            if name != ""
                tvs.Push({ name: name, id: id, arrival: arrival })
        }
        return tvs
    }

    ; The name of the TV whose screen appeared most recently, or "".
    static NewestTv(tvs) {
        newest := ""
        for known in tvs
            if !IsObject(newest) || known.arrival > newest.arrival
                newest := known
        return IsObject(newest) ? newest.name : ""
    }

    NewestKnownTv() => WindowsOs.NewestTv(this.KnownTvs())

    static Has(list, value) {
        for item in list
            if item = value
                return true
        return false
    }

    ; The Cast panel (Windows 11) or Connect panel (Windows 10), opened with Win + K.
    IsCastPanel(hwnd) {
        if !hwnd
            return false
        try exe := WinGetProcessName(hwnd)
        catch
            return false
        return exe = "ShellHost.exe" || exe = "ShellExperienceHost.exe"
    }

    IsCastPanelActive() => this.IsCastPanel(WinExist("A"))

    OpenCastPanel() {
        if this.IsCastPanelActive()
            return this.panel := WinExist("A")
        Send("#k")
        loop 30 {
            Sleep(100)
            if this.IsCastPanelActive()
                return this.panel := WinExist("A")
        }
        return this.panel := 0
    }

    CloseCastPanel() {
        ; Escape goes only to the panel, never to another window.
        if this.IsCastPanelActive()
            Send("{Esc}")
    }

    ListDevices(panel) {
        root := UIA.ElementFromHandle(panel)
        try container := root.FindElement({ AutomationId: "ListViewDevices" })
        catch
            container := root
        return container.FindElements({ Type: "ListItem" })
    }

    ; Exact match on the item's name or on one of its text lines. A quote mark in
    ; the name needs no escaping, because the name is compared, never parsed.
    static ItemMatches(itemName, lines, name) {
        if itemName == name
            return true
        for line in lines
            if line == name
                return true
        return false
    }

    ItemLines(item) {
        lines := []
        try for child in item.FindElements({ Type: "Text" })
            lines.Push(child.Name)
        return lines
    }

    ConnectByName(name, timeoutMs) {
        panel := this.OpenCastPanel()
        if !panel
            return { ok: false, why: "the Cast panel did not open" }
        deadline := A_TickCount + timeoutMs
        loop {
            try for item in this.ListDevices(panel) {
                if WindowsOs.ItemMatches(item.Name, this.ItemLines(item), name) {
                    item.Click()
                    Log.Write("cast panel: chose " name)
                    return { ok: true, why: "" }
                }
            }
            if A_TickCount > deadline || !WinExist("ahk_id " panel)
                break
            Sleep(500)
        }
        return { ok: false, why: '"' name '" did not appear in the Cast panel' }
    }

    ; Reads the name of the connected TV from the Cast panel, if it is open.
    ; TODO: confirm on a real connection that the connected item shows the text "Connected".
    ReadConnectedSinkName() {
        hwnd := this.panel && WinExist("ahk_id " this.panel) ? this.panel : 0
        if !hwnd && this.IsCastPanelActive()
            hwnd := WinExist("A")
        if !hwnd
            return ""
        try for item in this.ListDevices(hwnd) {
            lines := this.ItemLines(item)
            for line in lines
                if RegExMatch(line, "i)^Connected\b")
                    return lines.Length ? lines[1] : item.Name
        }
        return ""
    }

    ; Presses Disconnect in the Cast panel. If there is none, switches to
    ; "PC screen only", which also ends a wireless display connection.
    ; The panel can take a few seconds to fill in its list, so the button is looked for
    ; for up to 4 seconds.
    ; TODO: confirm the Disconnect button on a real connection, with the lid open and closed.
    ; "PC screen only" did disconnect the TV.
    Disconnect(timeoutMs) {
        method := ""
        if panel := this.OpenCastPanel() {
            deadline := A_TickCount + 4000
            while method = "" && A_TickCount < deadline && WinExist("ahk_id " panel) {
                try {
                    UIA.ElementFromHandle(panel).FindElement({ Name: "Disconnect", Type: "Button" }).Click()
                    method := "Cast panel"
                } catch {
                    Sleep(500)
                }
            }
        }
        if method = "" {
            this.CloseCastPanel()
            Run(A_WinDir "\System32\DisplaySwitch.exe /internal", , "Hide")
            method := "PC screen only"
        }
        deadline := A_TickCount + timeoutMs
        while A_TickCount < deadline && this.DisplayState().cast
            Sleep(500)
        this.CloseCastPanel()
        return { ok: !this.DisplayState().cast, method: method }
    }

    ; The program Windows uses for https links, asked the same way the shell asks.
    DefaultBrowser() {
        result := { progId: "", exe: "", exeName: "" }
        for kind in [20, 2] {   ; ASSOCSTR_PROGID, ASSOCSTR_EXECUTABLE
            size := 1024
            buf := Buffer(size * 2, 0)
            if DllCall("shlwapi\AssocQueryStringW", "UInt", 0x1000, "Int", kind, "Str", "https", "Ptr", 0
                , "Ptr", buf, "UInt*", &size, "UInt") = 0 {
                if kind = 20
                    result.progId := StrGet(buf)
                else
                    result.exe := StrGet(buf)
            }
        }
        result.exeName := RegExReplace(result.exe, ".*\\")
        return result
    }

    WirelessDisplaySupport() {
        text := this.RunCapture("netsh wlan show drivers")
        if RegExMatch(text, "i)Wireless Display Supported\s*:\s*(Yes|No)", &m)
            return StrLower(m[1])
        return "unknown"
    }

    ; The web browser's media session, through windows-playback.ps1. request is one of
    ; report, pause, waitPause, next and previous, and program a checked file name.
    Playback(request, program, waitSeconds) {
        script := Paths.laptop "\os\windows-playback.ps1"
        return this.RunCapture(Format('powershell.exe -NoProfile -ExecutionPolicy Bypass -File "{1}" -Request {2} -Program "{3}" -WaitSeconds {4}'
            , script, request, program, waitSeconds), waitSeconds + 15)
    }

    ; The visible windows of a program, by its file name, that have a title.
    WindowsOf(exe) {
        list := []
        for hwnd in WinGetList("ahk_exe " exe)
            try if WinGetTitle(hwnd) != ""
                list.Push(hwnd)
        return list
    }

    WindowExists(hwnd) => WinExist("ahk_id " hwnd) != 0

    ; Asks a window to close, as its own Close button does: WM_SYSCOMMAND with SC_CLOSE.
    CloseWindow(hwnd) {
        try PostMessage(0x0112, 0xF060, 0, , "ahk_id " hwnd)
    }

    ; Minimizes a window, as its own Minimize button does: WM_SYSCOMMAND with SC_MINIMIZE.
    MinimizeWindow(hwnd) {
        try PostMessage(0x0112, 0xF020, 0, , "ahk_id " hwnd)
    }

    ; The desktop and the taskbar. Closing the desktop window would ask to shut Windows down.
    IsShellWindow(hwnd) {
        try return Validate.InList(WinGetClass("ahk_id " hwnd), "Progman,WorkerW,Shell_TrayWnd,Shell_SecondaryTrayWnd")
        return true
    }

    ; Ends the program a window belongs to, without asking.
    EndProgramOf(hwnd) {
        try ProcessClose(WinGetPID("ahk_id " hwnd))
    }

    IsMinimized(hwnd) {
        try return WinGetMinMax("ahk_id " hwnd) = -1
        return false
    }

    ; Brings a minimized window back and puts it in front.
    RestoreWindow(hwnd) {
        try WinRestore("ahk_id " hwnd)
        try WinActivate("ahk_id " hwnd)
    }

    ; A small picture of a window as a data: address holding a JPEG, width x height.
    ; PrintWindow draws the window into memory, StretchBlt makes it small, and GDI+
    ; encodes it. No file is written. blank is true when the picture is nearly all dark,
    ; or nearly one color, as a protected video comes out. "" if none could be taken.
    WindowPicture(hwnd, width, height) {
        static started := false
        if !started {
            DllCall("LoadLibrary", "Str", "gdiplus", "Ptr")
            input := Buffer(24, 0)   ; GdiplusStartupInput, version 1
            NumPut("UInt", 1, input)
            token := 0
            if DllCall("gdiplus\GdiplusStartup", "Ptr*", &token, "Ptr", input, "Ptr", 0) != 0
                return ""
            started := true
        }
        try WinGetPos(, , &w, &h, "ahk_id " hwnd)
        catch
            return ""
        if w < 1 || h < 1
            return ""
        screenDc := DllCall("GetDC", "Ptr", 0, "Ptr")
        fullDc := DllCall("CreateCompatibleDC", "Ptr", screenDc, "Ptr")
        full := DllCall("CreateCompatibleBitmap", "Ptr", screenDc, "Int", w, "Int", h, "Ptr")
        oldFull := DllCall("SelectObject", "Ptr", fullDc, "Ptr", full, "Ptr")
        printed := DllCall("PrintWindow", "Ptr", hwnd, "Ptr", fullDc, "UInt", 2)   ; PW_RENDERFULLCONTENT
        smallDc := DllCall("CreateCompatibleDC", "Ptr", screenDc, "Ptr")
        small := DllCall("CreateCompatibleBitmap", "Ptr", screenDc, "Int", width, "Int", height, "Ptr")
        oldSmall := DllCall("SelectObject", "Ptr", smallDc, "Ptr", small, "Ptr")
        DllCall("SetStretchBltMode", "Ptr", smallDc, "Int", 4)   ; HALFTONE
        DllCall("SetBrushOrgEx", "Ptr", smallDc, "Int", 0, "Int", 0, "Ptr", 0)
        DllCall("StretchBlt", "Ptr", smallDc, "Int", 0, "Int", 0, "Int", width, "Int", height
            , "Ptr", fullDc, "Int", 0, "Int", 0, "Int", w, "Int", h, "UInt", 0x00CC0020)   ; SRCCOPY
        DllCall("SelectObject", "Ptr", smallDc, "Ptr", oldSmall)
        DllCall("SelectObject", "Ptr", fullDc, "Ptr", oldFull)
        DllCall("DeleteObject", "Ptr", full)
        DllCall("DeleteDC", "Ptr", fullDc)
        DllCall("DeleteDC", "Ptr", smallDc)
        DllCall("ReleaseDC", "Ptr", 0, "Ptr", screenDc)
        result := ""
        bitmap := 0
        if printed && DllCall("gdiplus\GdipCreateBitmapFromHBITMAP", "Ptr", small, "Ptr", 0, "Ptr*", &bitmap) = 0 {
            blank := WindowsOs.IsBlank(bitmap, width, height)
            data := WindowsOs.Jpeg(bitmap)
            if data != ""
                result := { data: "data:image/jpeg;base64," data, blank: blank }
            DllCall("gdiplus\GdipDisposeImage", "Ptr", bitmap)
        }
        DllCall("DeleteObject", "Ptr", small)
        return result
    }

    ; Samples every 8th pixel each way. Blank: 95% of the samples are dark, or 98% are
    ; within a few steps of the first one's color.
    static IsBlank(bitmap, width, height) {
        first := -1, dark := 0, same := 0, total := 0
        y := 0
        while y < height {
            x := 0
            while x < width {
                argb := 0
                DllCall("gdiplus\GdipBitmapGetPixel", "Ptr", bitmap, "Int", x, "Int", y, "UInt*", &argb)
                r := (argb >> 16) & 0xFF, g := (argb >> 8) & 0xFF, b := argb & 0xFF
                if first = -1
                    first := argb
                if Max(r, g, b) <= 24
                    dark += 1
                if Abs(r - ((first >> 16) & 0xFF)) <= 12 && Abs(g - ((first >> 8) & 0xFF)) <= 12 && Abs(b - (first & 0xFF)) <= 12
                    same += 1
                total += 1
                x += 8
            }
            y += 8
        }
        return total > 0 && (dark / total >= 0.95 || same / total >= 0.98)
    }

    ; A GDI+ bitmap as JPEG, in base64, encoded in a stream in memory.
    static Jpeg(bitmap) {
        clsid := Buffer(16)
        DllCall("ole32\CLSIDFromString", "Str", "{557CF401-1A04-11D3-9A73-0000F81EF32E}", "Ptr", clsid)   ; the JPEG encoder
        stream := 0
        if DllCall("ole32\CreateStreamOnHGlobal", "Ptr", 0, "Int", true, "Ptr*", &stream) != 0
            return ""
        text := ""
        if DllCall("gdiplus\GdipSaveImageToStream", "Ptr", bitmap, "Ptr", stream, "Ptr", clsid, "Ptr", 0) = 0 {
            size := 0
            ComCall(5, stream, "Int64", 0, "UInt", 2, "Int64*", &size)   ; IStream::Seek to the end gives the size
            hGlobal := 0
            DllCall("ole32\GetHGlobalFromStream", "Ptr", stream, "Ptr*", &hGlobal)
            bytes := DllCall("GlobalLock", "Ptr", hGlobal, "Ptr")
            flags := 0x40000001   ; CRYPT_STRING_BASE64 | CRYPT_STRING_NOCRLF
            chars := 0
            DllCall("crypt32\CryptBinaryToStringW", "Ptr", bytes, "UInt", size, "UInt", flags, "Ptr", 0, "UInt*", &chars)
            out := Buffer(chars * 2, 0)
            if DllCall("crypt32\CryptBinaryToStringW", "Ptr", bytes, "UInt", size, "UInt", flags, "Ptr", out, "UInt*", &chars)
                text := StrGet(out, "UTF-16")
            DllCall("GlobalUnlock", "Ptr", hGlobal)
        }
        ObjRelease(stream)
        return text
    }

    BluetoothState() {
        script := Paths.laptop "\os\windows-radios.ps1"
        text := this.RunCapture('powershell.exe -NoProfile -ExecutionPolicy Bypass -File "' script '"', 15)
        if RegExMatch(text, "im)^Bluetooth (\w+)", &m)
            return m[1] = "On" ? "on" : "off"
        return InStr(text, "WiFi") ? "none" : "unknown"
    }

    ; The lid close action. ac is plugged in, dc is on battery: 0 do nothing, 1 sleep,
    ; 2 hibernate, 3 shut down. Read with /qh because Modern Standby hides the setting.
    LidAction() => WindowsOs.ParseLid(this.RunCapture("powercfg /qh SCHEME_CURRENT SUB_BUTTONS LIDACTION"))

    ; The two current values are the only 0x numbers in the output, plugged in first.
    static ParseLid(text) {
        values := []
        pos := 1
        while pos := RegExMatch(text, ":\s*0x([0-9A-Fa-f]{8})", &m, pos) {
            values.Push(Integer("0x" m[1]))
            pos += m.Len[0]
        }
        if values.Length < 2
            return { readable: false, ac: -1, dc: -1 }
        return { readable: true, ac: values[values.Length - 1], dc: values[values.Length] }
    }

    ; Changes only the plugged-in lid action. Returns true if Windows reports the new value.
    SetLidAction(value) {
        if !(value is Integer) || value < 0 || value > 3
            throw ValueError("lid action must be 0 to 3")
        RunWait("powercfg /setacvalueindex SCHEME_CURRENT SUB_BUTTONS LIDACTION " value, , "Hide")
        RunWait("powercfg /setactive SCHEME_CURRENT", , "Hide")
        return this.LidAction().ac = value
    }

    FindNode() {
        text := this.RunCapture("where node")
        path := Trim(StrSplit(text, "`n")[1], " `r`t")
        if path = "" || !FileExist(path)
            return { found: false, path: "", version: "" }
        version := Trim(this.RunCapture('"' path '" --version'), " `r`n`t")
        return { found: true, path: path, version: version }
    }

    ; Turns notepad.exe into a full path, from App Paths or the PATH folders.
    ResolveProgram(path) {
        if InStr(path, "\")
            return FileExist(path) ? path : ""
        for root in ["HKCU", "HKLM"] {
            found := RegRead(root "\SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\" path, "", "")
            found := Trim(found, '"')
            if found != "" && FileExist(found)
                return found
        }
        for folder in StrSplit(EnvGet("PATH"), ";") {
            folder := Trim(folder, ' "')
            if folder != "" && FileExist(folder "\" path)
                return folder "\" path
        }
        return ""
    }
}
