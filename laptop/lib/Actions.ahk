; Decides what a button does where you are, and does it.
; Inside quickCast, buttons use their keymap.json action. Elsewhere, the first
; matching block in programs.json wins, and other buttons keep their keymap.json
; action. Outside quickCast the move, select and back actions press the arrow
; keys, Enter and Escape.

class Actions {
    ; Actions that repeat while their button is held down.
    static REPEATS := "move.up,move.down,move.left,move.right,media.volumeUp,media.volumeDown"
    static KEYS_OUTSIDE := Map("move.up", "{Up}", "move.down", "{Down}", "move.left", "{Left}",
        "move.right", "{Right}", "select", "{Enter}", "back", "{Escape}")

    static Event(id, kind) {
        if Mouse.active && Mouse.Handles(id) {
            Mouse.Event(id, kind)
            return
        }
        if kind = "up"
            return
        action := kind = "hold" ? Config.buttons[id]["action"]["hold"] : Actions.Resolve(id, Context.Current())
        if kind = "repeat" && !IsObject(action) && !Validate.InList(action, Actions.REPEATS)
            return
        Actions.Run(action)
    }

    static Resolve(id, where) {
        if where.kind = "program" && where.program["buttons"].Has(id)
            return where.program["buttons"][id]
        return Config.buttons[id]["action"]["press"]
    }

    static Run(action) {
        if IsObject(action) {
            SendInput(Actions.KeyString(action["send"], action.Has("modifiers") ? action["modifiers"] : []))
            return
        }
        switch action {
            case "move.up", "move.down", "move.left", "move.right", "select", "back":
                if Screen.IsActive()
                    Screen.Nav(action)
                else
                    SendInput(Actions.KEYS_OUTSIDE[action])
            case "home": App.Home()
            case "tv.connect": Tv.Connect()
            case "tv.disconnect": Tv.Disconnect()
            case "mouse.toggle": Mouse.Toggle()
            case "bookmark.save": Library.SaveCurrentPage()
            case "preset.1", "preset.2", "preset.3": Presets.Run(Integer(SubStr(action, 8)))
            case "media.playPause": SendInput("{Media_Play_Pause}")
            case "media.volumeUp": SendInput("{Volume_Up}")
            case "media.volumeDown": SendInput("{Volume_Down}")
            case "browser.back": SendInput("!{Left}")
            case "browser.nextTab": SendInput("^{Tab}")
            case "video.exitFullScreenThenBack": Video.ExitFullScreenThenBack()
        }
    }

    static KeyString(key, modifiers) {
        prefix := ""
        for name in modifiers
            prefix .= name = "ctrl" ? "^" : name = "shift" ? "+" : "!"
        return prefix (StrLen(key) = 1 ? key : "{" key "}")
    }
}

class Context {
    ; {kind: "quickcast"}, {kind: "program", program}, or {kind: "other"}.
    static Current() {
        if Screen.IsActive()
            return { kind: "quickcast" }
        hwnd := WinExist("A")
        exe := "", title := ""
        try exe := WinGetProcessName(hwnd)
        try title := WinGetTitle(hwnd)
        return Context.Match(Config.programs, exe, title, Opener.browser.exeName, () => BrowserPage.Read(hwnd).url)
    }

    ; readUrl is only called when a block needs the page address.
    static Match(programs, exe, title, browserExe, readUrl) {
        isBrowser := exe != "" && exe = browserExe
        url := ""
        for program in programs {
            match := program["match"]
            if match.Has("browser") && !isBrowser
                continue
            if match.Has("exe") && exe != match["exe"]
                continue
            if match.Has("titleContains") && !InStr(title, match["titleContains"])
                continue
            if match.Has("urlStartsWith") {
                if !isBrowser
                    continue
                if url = ""
                    url := readUrl()
                if InStr(url, match["urlStartsWith"]) != 1
                    continue
            }
            return { kind: "program", program: program }
        }
        return { kind: "other" }
    }
}

class Video {
    static IsFullScreen(hwnd := 0) {
        hwnd := hwnd || WinExist("A")
        try WinGetPos(&x, &y, &w, &h, hwnd)
        catch
            return false
        loop MonitorGetCount() {
            MonitorGet(A_Index, &left, &top, &right, &bottom)
            if x <= left && y <= top && x + w >= right && y + h >= bottom
                return true
        }
        return false
    }

    ; Leaves full screen if the video is full screen, otherwise goes back a page.
    static ExitFullScreenThenBack() {
        hwnd := WinExist("A")
        if !Video.IsFullScreen(hwnd) {
            SendInput("!{Left}")
            return
        }
        Video.LeaveFullScreen(hwnd)
    }

    ; Escape leaves a video player's own full screen. If the window is still full screen
    ; after it, F11 is pressed.
    static LeaveFullScreen(hwnd) {
        SendInput("{Escape}")
        Sleep(400)
        if Video.IsFullScreen(hwnd)
            SendInput("{F11}")
    }

    ; Full screen on or off, for the window in front: leaves full screen if the window is
    ; full screen, and enters it otherwise, as EnterFullScreen does.
    static ToggleFullScreen(timeoutMs, key := "") {
        hwnd := WinExist("A")
        if !Video.IsFullScreen(hwnd)
            return Video.EnterFullScreen(timeoutMs, key)
        Video.LeaveFullScreen(hwnd)
        return Video.WaitFullScreen(hwnd, Max(timeoutMs - 400, 1000), false)
    }

    ; With a key, such as f for a video player, the page gets the keyboard and the key goes
    ; to it. If the window is not full screen after that, or with no key, F11 is pressed.
    ; Keys go only to the window that was in front when the step began.
    static EnterFullScreen(timeoutMs, key := "") {
        hwnd := WinExist("A")
        if Video.IsFullScreen(hwnd)
            return true
        deadline := A_TickCount + timeoutMs
        if key != "" {
            try UIA.ElementFromHandle(hwnd).FindElement({ Type: "Document" }).SetFocus()
            ControlSend(Actions.KeyString(key, []), , "ahk_id " hwnd)
            if Video.WaitFullScreen(hwnd, Min(3000, timeoutMs))
                return true
            Log.Write("full screen: " key " did not do it, so F11 is pressed")
        }
        ControlSend("{F11}", , "ahk_id " hwnd)
        return Video.WaitFullScreen(hwnd, Max(deadline - A_TickCount, 1000))
    }

    ; Waits until the window is full screen, or, with want false, until it no longer is.
    static WaitFullScreen(hwnd, timeoutMs, want := true) {
        deadline := A_TickCount + timeoutMs
        while A_TickCount < deadline {
            Sleep(200)
            if (Video.IsFullScreen(hwnd) ? 1 : 0) = (want ? 1 : 0)
                return true
        }
        return false
    }
}
