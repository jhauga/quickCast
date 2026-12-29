; Runs a preset: a short list of allowed steps, each with a time limit.
; If a step fails or runs out of time, the preset stops and says which step failed.

class Presets {
    static running := false
    static cancel := false
    static opened := ""   ; the page this run opened, which a later runBookmarklet waits for
    static DEFAULT_SECONDS := Map("openPage", 20, "openBookmark", 20, "openApp", 20,
        "waitForWindow", 20, "pressKey", 5, "fullScreen", 5, "toggleFullScreen", 5, "checkSubtitles", 10,
        "connectTv", 45, "disconnectTv", 15, "runBookmarklet", 45, "savePlayBookmark", 10, "pauseWhenPlaying", 20)

    static Run(slot) {
        if Presets.running {
            Note("A preset is already running")
            return
        }
        preset := Config.FindPreset(slot)
        if !IsObject(preset) {
            Note("Preset " slot " is empty. Add steps on the Presets screen")
            return
        }
        if (problems := Validate.Preset(preset)).Length {
            Note("Preset " slot " cannot run: " problems[1], 8000)
            return
        }
        Presets.running := true, Presets.cancel := false, Presets.opened := ""
        steps := preset["steps"]
        try {
            for index, step in steps {
                if Presets.cancel {
                    Presets.Report(slot, index, steps.Length, "stopped", "")
                    Note(preset["name"] " was stopped")
                    return
                }
                Presets.Report(slot, index, steps.Length, "running", "")
                result := Presets.Step(step)
                if !result.ok {
                    why := Format("{1} stopped at step {2}, {3}: {4}", preset["name"], index, Presets.Label(step), result.why)
                    Presets.Report(slot, index, steps.Length, "failed", why)
                    Note(why, 8000)
                    return
                }
            }
            Presets.Report(slot, steps.Length, steps.Length, "done", "")
        } finally {
            Presets.running := false
        }
    }

    static Stop() => Presets.cancel := true

    static Report(slot, step, total, status, why) {
        Screen.Post(Map("type", "preset", "slot", slot, "step", step, "total", total, "status", status, "why", why))
    }

    static Seconds(step) => step.Has("timeoutSeconds") ? step["timeoutSeconds"] : Presets.DEFAULT_SECONDS.Get(step["do"], 10)

    static Label(step) {
        switch step["do"] {
            case "openPage": return "open a page"
            case "openBookmark": return "open a bookmark"
            case "openApp": return "open an app"
            case "waitForWindow": return "wait for a window"
            case "pressKey": return "press a key"
            case "fullScreen": return "full screen"
            case "toggleFullScreen": return "full screen on or off"
            case "checkSubtitles": return "check subtitles"
            case "showMessage": return "show a message"
            case "connectTv": return "connect the TV"
            case "disconnectTv": return "disconnect the TV"
            case "runBookmarklet": return Presets.FilterBadge(step) ? "run the filter" : "run the bookmarklet"
            case "savePlayBookmark": return "save the play bookmark"
            case "pauseWhenPlaying": return "pause when the video starts"
        }
        return step["do"]
    }

    ; Whether a runBookmarklet step is for a filter that shows its badge once it is on.
    static FilterBadge(step) => step.Has("filterBadge") && Json.IsTrue(step["filterBadge"])

    ; Returns {ok, why}. Only the steps listed in PLAN.md section 6.4 exist.
    static Step(step) {
        seconds := Presets.Seconds(step)
        switch step["do"] {
            case "openPage":
                return Presets.Open(step["url"], seconds)
            case "openBookmark":
                bookmark := Config.FindById(Config.bookmarks, step["bookmark"])
                if !IsObject(bookmark)
                    return { ok: false, why: "the bookmark no longer exists" }
                return Presets.Open(bookmark["url"], seconds)
            case "openApp":
                found := Config.FindById(Config.apps, step["app"])
                if !IsObject(found)
                    return { ok: false, why: "the app is not on your app list" }
                return Opener.OpenApp(found, seconds)
            case "waitForWindow":
                target := step.Has("exe") ? "ahk_exe " step["exe"] : step["titleContains"]
                SetTitleMatchMode(2)
                if !WinWait(target, , seconds)
                    return { ok: false, why: "the window did not appear within " seconds " seconds" }
                WinActivate()
                return { ok: true, why: "" }
            case "pressKey":
                SendInput(Actions.KeyString(step["key"], step.Has("modifiers") ? step["modifiers"] : []))
                return { ok: true, why: "" }
            case "fullScreen":
                ok := Video.EnterFullScreen(seconds * 1000, step.Has("key") ? step["key"] : "")
                return { ok: ok, why: ok ? "" : "the window did not go full screen" }
            case "toggleFullScreen":
                if Screen.IsActive()
                    return { ok: false, why: "quickCast's own screen is in front. Open a page or a program first" }
                ok := Video.ToggleFullScreen(seconds * 1000, step.Has("key") ? step["key"] : "")
                return { ok: ok, why: ok ? "" : "the window did not change between full screen and a normal window" }
            case "checkSubtitles":
                ; TODO: detect Netflix subtitles once the Phase 2 spike is confirmed on a real episode.
                Note("Check that subtitles are on: the speech bubble in the player", seconds * 1000)
                return { ok: true, why: "" }
            case "showMessage":
                ms := (step.Has("seconds") ? step["seconds"] : 3) * 1000
                Note(step["text"], ms)
                Sleep(ms)
                return { ok: true, why: "" }
            case "connectTv":
                ok := Tv.EnsureConnected(seconds * 1000)
                return { ok: ok, why: ok ? "" : "no TV connected within " seconds " seconds" }
            case "disconnectTv":
                ok := Tv.Disconnect(seconds * 1000)
                return { ok: ok, why: ok ? "" : "the TV is still connected" }
            case "runBookmarklet":
                return Bookmarklet.Run(seconds * 1000, Presets.opened, Presets.FilterBadge(step))
            case "savePlayBookmark":
                return Presets.SavePlayBookmark()
            case "pauseWhenPlaying":
                return Presets.PauseWhenPlaying(seconds, step.Has("key") ? step["key"] : "")
        }
        return { ok: false, why: "not an allowed step" }
    }

    ; Waits up to seconds for Windows to report the browser's video playing, and asks
    ; for a pause at once. The key, if given, is pressed once at the end, and only when
    ; that keeps the video still: when Windows reported no video for the browser, or
    ; reported it playing and could not pause it. A video reported but never playing is
    ; left alone, because a key such as Space would start it. The step never fails.
    static PauseWhenPlaying(seconds, key) {
        started := A_TickCount
        answer := Playback.Ask("waitPause", seconds)
        if answer.result = "paused"
            return { ok: true, why: "" }
        if key = "" || !Validate.InList(answer.result, "none,refused,not-offered,unknown,error,no-browser")
            return { ok: true, why: "" }
        ; A helper that gave no answer may have ended early: the key still waits for the time limit.
        if Validate.InList(answer.result, "unknown,error,no-browser")
            Sleep(Max(seconds * 1000 - (A_TickCount - started), 0))
        Log.Write("pause when playing: pressed " key " (" answer.result ")")
        Video.Press(Actions.KeyString(key, []))
        return { ok: true, why: "" }
    }

    static Open(url, seconds) {
        result := Opener.OpenUrl(url, seconds)
        if result.ok
            Presets.opened := url
        return result
    }

    ; Makes the page in front of the default browser the play bookmark. Only an address
    ; read now counts. If there is none, nothing changes.
    static SavePlayBookmark() {
        hwnd := WinExist("A")
        exe := ""
        try exe := WinGetProcessName(hwnd)
        if exe = "" || exe != Opener.browser.exeName
            return { ok: false, why: "the web browser is not in front, so the play bookmark was not changed" }
        page := BrowserPage.ReadNow(hwnd)
        if page.url = ""
            return { ok: false, why: "the page's address could not be read, so the play bookmark was not changed" }
        if (problem := Library.SetPlay(page.title, page.url)) != ""
            return { ok: false, why: problem }
        Note("Play bookmark: " Config.FindById(Config.bookmarks, Library.PLAY)["title"])
        return { ok: true, why: "" }
    }

    ; Replaces one preset after checking it, then saves. Used by the Presets screen.
    static Save(preset) {
        if (problems := Validate.Preset(preset)).Length
            return problems[1]
        list := []
        for existing in Config.presets
            if existing["slot"] != preset["slot"]
                list.Push(existing)
        list.Push(preset)
        old := Config.presets
        Config.presets := list
        try Config.Save("presets")
        catch as e {
            Config.presets := old
            return e.Message
        }
        return ""
    }
}
