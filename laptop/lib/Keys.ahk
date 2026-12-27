; Turns the remote's keys into button events: down, repeat, up, press and hold.
; A button with a hold action (Home) acts on release for a press, or once the
; hold time passes, so a hold never also runs the press action.
; Hotkeys have no * prefix: F23 sent with Windows + Shift by a Copilot key does
; not match, so it never runs Preset 2. The $ prefix stops quickCast's own key
; presses from triggering its hotkeys.

class Keys {
    static state := Map()
    static sink := ""
    static testModeOn := false
    static polling := Map()

    ; Ordinary keys that stand in for the remote in test mode, with Ctrl + Alt held.
    static TEST_KEYS := Map("up", "Up", "down", "Down", "left", "Left", "right", "Right",
        "ok", "Enter", "back", "Backspace", "home", "h", "mouse", "m", "bookmark", "b",
        "preset1", "1", "preset2", "2", "preset3", "3", "playPause", "p",
        "volumeUp", "PgUp", "volumeDown", "PgDn")

    ; sink is called as sink(buttonId, kind).
    static Init(sink) {
        Keys.sink := sink
        Keys.state := Map()
        for id in Config.buttonOrder
            Keys.state[id] := { down: false, held: false, timer: "" }
    }

    static Register() {
        for id in Config.buttonOrder {
            key := Config.buttons[id]["key"]
            Hotkey("$" key, ObjBindMethod(Keys, "OnHotkey", id, "down"), "On")
            Hotkey("$" key " up", ObjBindMethod(Keys, "OnHotkey", id, "up"), "On")
        }
    }

    static OnHotkey(id, phase, *) => phase = "down" ? Keys.Down(id) : Keys.Up(id)

    static HasHold(id) => Config.buttons[id]["action"].Has("hold")

    static ModifierHeld() {
        for name in ["LWin", "RWin", "Shift", "Ctrl", "Alt"]
            if GetKeyState(name)
                return true
        return false
    }

    static Down(id, fromTest := false) {
        if !Keys.state.Has(id)
            return
        if !fromTest && Keys.ModifierHeld()
            return
        s := Keys.state[id]
        if s.down {
            if !Keys.HasHold(id)
                Keys.sink.Call(id, "repeat")
            return
        }
        s.down := true, s.held := false
        if Keys.HasHold(id) {
            s.timer := ObjBindMethod(Keys, "HoldReached", id)
            SetTimer(s.timer, -Config.settings["homeHoldMs"])
        } else {
            Keys.sink.Call(id, "down")
        }
    }

    static Up(id) {
        if !Keys.state.Has(id)
            return
        s := Keys.state[id]
        if !s.down
            return
        s.down := false
        if s.timer != "" {
            SetTimer(s.timer, 0)
            s.timer := ""
        }
        if Keys.HasHold(id) {
            if !s.held
                Keys.sink.Call(id, "press")
        } else {
            Keys.sink.Call(id, "up")
        }
    }

    static HoldReached(id) {
        s := Keys.state[id]
        s.timer := ""
        if !s.down
            return
        s.held := true
        Keys.sink.Call(id, "hold")
    }

    static SetTestMode(on) {
        for id, key in Keys.TEST_KEYS
            if Config.buttons.Has(id)
                Hotkey("^!" key, ObjBindMethod(Keys, "TestDown", id, key), on ? "On" : "Off")
        Keys.testModeOn := on
    }

    static TestDown(id, key, *) {
        Keys.Down(id, true)
        if Keys.polling.Has(id)
            return
        poll := ObjBindMethod(Keys, "TestPoll", id, key)
        Keys.polling[id] := poll
        SetTimer(poll, 30)
    }

    static TestPoll(id, key) {
        if GetKeyState(key, "P")
            return
        SetTimer(Keys.polling[id], 0)
        Keys.polling.Delete(id)
        Keys.Up(id)
    }

    ; Releases every button, for example when quickCast is closing.
    static ReleaseAll() {
        for id, s in Keys.state {
            if s.timer != ""
                SetTimer(s.timer, 0)
            s.down := false, s.held := false, s.timer := ""
        }
    }
}
