; Mouse mode: the arrows move the pointer while held, OK clicks, Back leaves.
; Holding an arrow longer than settings.mouse.fastAfterMs doubles the speed.

class Mouse {
    static active := false
    static held := Map()       ; arrow button id -> time it went down
    static ticker := ""
    static ARROWS := Map("up", [0, -1], "down", [0, 1], "left", [-1, 0], "right", [1, 0])

    static Handles(id) => Mouse.ARROWS.Has(id) || id = "ok" || id = "back"

    static Toggle() => Mouse.Set(!Mouse.active)

    static Set(on) {
        Mouse.active := on
        Mouse.held := Map()
        if Mouse.ticker = ""
            Mouse.ticker := ObjBindMethod(Mouse, "Tick")
        SetTimer(Mouse.ticker, 0)
        if on
            Overlays.mouse.Show("Mouse mode: arrows move, OK clicks, Back leaves")
        else
            Overlays.mouse.Hide()
        Screen.SendState()
    }

    static Event(id, kind) {
        if Mouse.ARROWS.Has(id) {
            if kind = "down" {
                Mouse.held[id] := A_TickCount
                SetTimer(Mouse.ticker, 16)
            } else if kind = "up" && Mouse.held.Has(id) {
                Mouse.held.Delete(id)
            }
            return
        }
        if kind != "down"
            return
        if id = "ok"
            Click()
        else if id = "back"
            Mouse.Set(false)
    }

    static Step(held, now, speed, fastAfterMs) {
        dx := 0, dy := 0, oldest := now
        for id, since in held {
            dx += Mouse.ARROWS[id][1], dy += Mouse.ARROWS[id][2]
            oldest := Min(oldest, since)
        }
        if now - oldest >= fastAfterMs
            speed *= 2
        return [dx * speed, dy * speed]
    }

    static Tick() {
        if !Mouse.held.Count {
            SetTimer(Mouse.ticker, 0)
            return
        }
        pointer := Config.settings["mouse"]
        move := Mouse.Step(Mouse.held, A_TickCount, pointer["speed"], pointer["fastAfterMs"])
        MouseMove(move[1], move[2], 0, "R")
    }
}
