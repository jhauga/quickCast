; Windows 10 and Windows 11. They share this file and branch on the build number.
; Strings read from the Cast panel are the English ones; see docs/developers.md.

class WindowsOs {
    ; D3DKMDT_VIDEO_OUTPUT_TECHNOLOGY values reported by WmiMonitorConnectionParams.
    static VOT_MIRACAST := 15
    static VOT_INTERNAL := [6, 11, 13, 0x80000000]   ; LVDS, embedded DisplayPort, embedded UDI, internal
    static VOT_IGNORED := [17, 0xFFFFFFFF, 0xFFFFFFFE]  ; virtual, other, uninitialized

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

    ; {cable, cast, internal, count, readable}. cable covers HDMI and any other wired screen.
    DisplayState() {
        state := { cable: false, cast: false, internal: false, count: 0, readable: true }
        try {
            query := "SELECT VideoOutputTechnology, Active FROM WmiMonitorConnectionParams"
            for item in ComObjGet("winmgmts:\\.\root\wmi").ExecQuery(query) {
                if !item.Active
                    continue
                vot := item.VideoOutputTechnology & 0xFFFFFFFF
                if WindowsOs.Has(WindowsOs.VOT_IGNORED, vot)
                    continue
                state.count += 1
                if vot = WindowsOs.VOT_MIRACAST
                    state.cast := true
                else if WindowsOs.Has(WindowsOs.VOT_INTERNAL, vot)
                    state.internal := true
                else
                    state.cable := true
            }
        } catch {
            state.readable := false
        }
        return state
    }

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
    ; TODO: confirm both ways on a real connection, with the lid open and closed.
    Disconnect(timeoutMs) {
        method := ""
        if panel := this.OpenCastPanel() {
            try {
                UIA.ElementFromHandle(panel).FindElement({ Name: "Disconnect", Type: "Button" }).Click()
                method := "Cast panel"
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
