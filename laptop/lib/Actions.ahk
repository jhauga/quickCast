; Decides what a button does where you are, and does it.
; Inside quickCast, buttons use their keymap.json action. Elsewhere, the first
; matching block in programs.json wins, and other buttons keep their keymap.json
; action. A block may give a button a press and a hold. Where you are is read once,
; when the button goes down, and every event of that press uses it. Outside quickCast the move, select and back actions press the arrow
; keys, Enter and Escape. A video action presses the key that the streaming
; service in front documents, from services.json, or else the general key.

class Actions {
    ; Actions that repeat while their button is held down.
    static REPEATS := "move.up,move.down,move.left,move.right,media.volumeUp,media.volumeDown,"
        . "video.jumpBack,video.jumpForward,video.volumeUp,video.volumeDown"
    static KEYS_OUTSIDE := Map("move.up", "{Up}", "move.down", "{Down}", "move.left", "{Left}",
        "move.right", "{Right}", "select", "{Enter}", "back", "{Escape}")

    ; The hold time of a button with a hold, other than Home, when its block gives none.
    static HOLD_MS := 2000

    ; where is the place Keys read when the button went down. Without it, it is read now.
    static Event(id, kind, where := "") {
        if !IsObject(where)
            where := Actions.Plan(id).where
        if where.kind = "mouse" {
            Mouse.Event(id, kind)
            return
        }
        if kind = "up"
            return
        action := Actions.Resolve(id, where, kind = "hold" ? "hold" : "press")
        if kind = "repeat" && !IsObject(action) && !Validate.InList(action, Actions.REPEATS)
            return
        Actions.Run(action)
    }

    ; Where the laptop is as the button goes down, and how long it must be held for its
    ; hold there: {where, holdMs}, holdMs 0 for no hold. Mouse mode gets every down and
    ; up of the buttons it handles.
    static Plan(id) {
        if Mouse.active && Mouse.Handles(id)
            return { where: { kind: "mouse" }, holdMs: 0 }
        return Actions.PlanAt(id, Context.Current())
    }

    static PlanAt(id, where) {
        entry := Actions.Entry(id, where)
        if !entry.Has("hold")
            return { where: where, holdMs: 0 }
        if id = Config.HomeId()
            return { where: where, holdMs: Config.settings["homeHoldMs"] }
        return { where: where, holdMs: entry.Has("holdMs") ? entry["holdMs"] : Actions.HOLD_MS }
    }

    ; What the button does where you are: a Map with press, and maybe hold and holdMs.
    ; Each of press and hold comes from the first of these that gives it: your change for
    ; this place on the Buttons screen, the block in programs.json, your change for
    ; everywhere, then keymap.json. In quickCast the arrows, OK and Back always move
    ; through the screen, and Home's press always opens quickCast. A hold of "none" is no
    ; hold.
    static Entry(id, where) {
        keymap := Config.buttons[id]["action"]
        sources := []
        if where.kind = "program" {
            place := ButtonMap.PlaceOf(where.program)
            if place != ""
                sources.Push(ButtonMap.Changed(place, id))
            if where.program["buttons"].Has(id) {
                value := where.program["buttons"][id]
                sources.Push(value is Map && value.Has("press") ? value : Map("press", value))
            }
        }
        if !(where.kind = "quickcast" && Validate.InList(keymap["press"], "move.up,move.down,move.left,move.right,select,back"))
            sources.Push(ButtonMap.Changed("everywhere", id))
        sources.Push(keymap)
        entry := Map()
        for source in sources {
            if !entry.Has("press") && source.Has("press") && !(id = Config.HomeId() && source != keymap)
                entry["press"] := source["press"]
            if !entry.Has("hold") && source.Has("hold") {
                entry["hold"] := source["hold"]
                if source.Has("holdMs")
                    entry["holdMs"] := source["holdMs"]
            }
        }
        if entry.Has("hold") && entry["hold"] == "none" {
            entry.Delete("hold")
            if entry.Has("holdMs")
                entry.Delete("holdMs")
        }
        return entry
    }

    ; The press or the hold action of the button where you are.
    static Resolve(id, where, slot := "press") {
        entry := Actions.Entry(id, where)
        return entry.Has(slot) ? entry[slot] : "none"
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
            case "session.end": Session.End()
            case "window.minimize": FrontWindow.Minimize()
            case "window.close": FrontWindow.Close()
            case "window.restore": Streams.RestoreLast()
            case "mouse.toggle": Mouse.Toggle()
            case "bookmark.save": Library.SaveCurrentPage()
            case "preset.1", "preset.2", "preset.3": Presets.Run(Integer(SubStr(action, 8)))
            case "media.playPause": SendInput("{Media_Play_Pause}")
            case "media.volumeUp": SendInput("{Volume_Up}")
            case "media.volumeDown": SendInput("{Volume_Down}")
            case "browser.back": SendInput("!{Left}")
            case "browser.nextTab": SendInput("^{Tab}")
            case "video.exitFullScreenThenBack": Video.ExitFullScreenThenBack()
            case "video.serviceHome": Video.ServiceHome()
            case "video.playPause", "video.jumpBack", "video.jumpForward", "video.volumeUp", "video.volumeDown",
                "video.fullScreen", "video.exitFullScreen":
                Video.Act(SubStr(action, 7))
            case "video.nextEpisode": Video.Episode(true)
            case "video.previousEpisode": Video.Episode(false)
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
        return Context.Match(Config.programs, exe, title, Opener.browser.exeName, () => BrowserPage.Read(hwnd).url,
            () => Video.IsFullScreen(hwnd))
    }

    ; readUrl is only called when a block needs the page address, and isFullScreen only
    ; when a block needs a video and the address is not a service's video address.
    static Match(programs, exe, title, browserExe, readUrl, isFullScreen := "") {
        isBrowser := exe != "" && exe = browserExe
        url := "", urlRead := false
        for program in programs {
            match := program["match"]
            if match.Has("browser") && !isBrowser
                continue
            if match.Has("exe") && exe != match["exe"]
                continue
            if match.Has("titleContains") && !InStr(title, match["titleContains"])
                continue
            if (match.Has("urlStartsWith") || match.Has("video")) && !isBrowser
                continue
            if (match.Has("urlStartsWith") || match.Has("video")) && !urlRead
                url := readUrl(), urlRead := true
            if match.Has("urlStartsWith") && InStr(url, match["urlStartsWith"]) != 1
                continue
            if match.Has("video") && !Services.IsVideoUrl(url) && !(isFullScreen && isFullScreen())
                continue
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

    ; Escape, or the key given, leaves a video player's own full screen. If the window is
    ; still full screen after it, F11 is pressed.
    static LeaveFullScreen(hwnd, send := "{Escape}") {
        SendInput(send)
        Sleep(400)
        if Video.IsFullScreen(hwnd)
            SendInput("{F11}")
    }

    ; A video action on the page in front: playPause, jumpBack, jumpForward, volumeUp,
    ; volumeDown, fullScreen or exitFullScreen. Presses the key the page's service
    ; documents, or else the general key. Full screen falls back to F11. With no key,
    ; nothing is pressed and a note says so.
    static Act(name) {
        hwnd := WinExist("A")
        url := BrowserPage.Read(hwnd).url
        found := Services.Key(name, url)
        switch name {
            case "fullScreen":
                Video.EnterFullScreen(5000, IsObject(found) && !found.key.Has("modifiers") ? found.key["send"] : "")
                return
            case "exitFullScreen":
                if Video.IsFullScreen(hwnd)
                    Video.LeaveFullScreen(hwnd, IsObject(found) ? Services.KeyString(found) : "{Escape}")
                return
        }
        if !IsObject(found) {
            Video.Tell("quickCast knows no key for this on " Services.NameFor(url))
            Log.Write("video: no key for " name " on " Services.NameFor(url))
            return
        }
        Video.Press(Services.KeyString(found))
    }

    ; The next or the previous episode, never guessed. In order: what the browser offers
    ; through Windows, a key the service documents, and for the previous episode the
    ; video quickCast saw before this one in the same window. Otherwise a note, and
    ; nothing is pressed.
    static Episode(forward, hwnd := 0) {
        hwnd := hwnd || WinExist("A")
        url := BrowserPage.Read(hwnd).url
        if Playback.Ask(forward ? "next" : "previous").result = "done"
            return
        found := Services.Key(forward ? "nextEpisode" : "previousEpisode", url)
        if IsObject(found) {
            Log.Write("video: " (forward ? "next" : "previous") " episode by the key " found.service["name"] " documents")
            Video.Press(Services.KeyString(found))
            return
        }
        if !forward && (earlier := Episodes.Before(hwnd, url)) != "" {
            typed := Video.OpenInTab(hwnd, earlier)
            Log.Write("video: previous episode by the address seen before" (typed.ok ? "" : ", which failed: " typed.why))
            if typed.ok
                return
        }
        Log.Write("video: no way to change the episode on " Services.NameFor(url))
        Video.Tell("quickCast has no way to change the episode on " Services.NameFor(url), 6000)
    }

    ; Presses keys in the window in front, and shows a note. Tests replace both.
    static Press(send) => SendInput(send)
    static Tell(text, ms := 4000) => Note(text, ms)

    ; Back in a video: leaves full screen, then opens the home page of the page's
    ; service in the same tab, through the address bar. If the address cannot be read,
    ; it goes back a page instead.
    static ServiceHome() {
        hwnd := WinExist("A")
        home := Services.HomeFor(BrowserPage.Read(hwnd).url, Config.apps)
        if Video.IsFullScreen(hwnd)
            Video.LeaveFullScreen(hwnd)
        if home = "" {
            Log.Write("video: the page's address could not be read, so Back went back a page")
            Video.Press("!{Left}")
            return
        }
        typed := Video.OpenInTab(hwnd, home)
        Log.Write("video: Back opens " home (typed.ok ? "" : ", which failed: " typed.why))
        if !typed.ok
            Video.Tell("Back could not open the home page: " typed.why, 8000)
    }

    ; Opens an address in the tab in front. Tests replace it.
    static OpenInTab(hwnd, url) => BrowserPage.TypeAddress(hwnd, url, 2000)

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
