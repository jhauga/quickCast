; Turns the remote's keys into button events: down, repeat, up, press and hold.
; Where the laptop is, and so whether the button has a hold, is read once, when the
; button goes down. A button with a hold there acts on release for a press, or once
; its hold time passes, so a hold never also runs the press action, and it does not
; repeat. Home's hold time is settings.homeHoldMs.
; Reading where the laptop is can take longer than a tap, as the address of the page in
; front is read from the browser. So a button counts as down before that reading
; starts, and a release that arrives during it is kept and acted on once it ends.
; Hotkeys have no * prefix: F23 sent with Windows + Shift by a Copilot key does
; not match, so it never runs Preset 2. The $ prefix stops quickCast's own key
; presses from triggering its hotkeys.

class Keys {
    static state := Map()
    static sink := ""
    static planner := ""
    static testModeOn := false
    static polling := Map()

    ; Ordinary keys that stand in for the remote in test mode, with Ctrl + Alt held.
    static TEST_KEYS := Map("up", "Up", "down", "Down", "left", "Left", "right", "Right",
        "ok", "Enter", "back", "Backspace", "home", "h", "mouse", "m", "bookmark", "b",
        "preset1", "1", "preset2", "2", "preset3", "3", "playPause", "p",
        "close", "PgUp", "minimize", "PgDn")

    ; sink is called as sink(buttonId, kind, where). planner(buttonId) returns {where,
    ; holdMs}, with holdMs 0 for no hold. Without a planner, the key map's hold is used.
    static Init(sink, planner := "") {
        Keys.sink := sink
        Keys.planner := IsObject(planner) ? planner : (id) => { where: "", holdMs: Keys.HasHold(id) ? Config.settings["homeHoldMs"] : 0 }
        Keys.state := Map()
        for id in Config.buttonOrder
            Keys.state[id] := { down: false, held: false, timer: "", where: "", holdMs: 0, planned: false, released: false }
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
            if s.planned && !s.holdMs
                Keys.sink.Call(id, "repeat", s.where)
            return
        }
        s.down := true, s.held := false, s.planned := false, s.released := false
        try plan := Keys.planner.Call(id)
        catch as e {
            s.down := false
            throw e
        }
        s.where := plan.where, s.holdMs := plan.holdMs, s.planned := true
        if s.released {
            ; Let go while the place was being read: a tap, never a hold.
            s.down := false, s.released := false
            if s.holdMs {
                Keys.sink.Call(id, "press", s.where)
            } else {
                Keys.sink.Call(id, "down", s.where)
                Keys.sink.Call(id, "up", s.where)
            }
            return
        }
        if s.holdMs {
            s.timer := ObjBindMethod(Keys, "HoldReached", id)
            SetTimer(s.timer, -s.holdMs)
        } else {
            Keys.sink.Call(id, "down", s.where)
        }
    }

    static Up(id) {
        if !Keys.state.Has(id)
            return
        s := Keys.state[id]
        if !s.down
            return
        if !s.planned {
            s.released := true
            return
        }
        s.down := false
        if s.timer != "" {
            SetTimer(s.timer, 0)
            s.timer := ""
        }
        if s.holdMs {
            if !s.held
                Keys.sink.Call(id, "press", s.where)
        } else {
            Keys.sink.Call(id, "up", s.where)
        }
    }

    static HoldReached(id) {
        s := Keys.state[id]
        s.timer := ""
        if !s.down
            return
        s.held := true
        Keys.sink.Call(id, "hold", s.where)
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
            s.down := false, s.held := false, s.timer := "", s.where := "", s.holdMs := 0
            s.planned := false, s.released := false
        }
    }
}
