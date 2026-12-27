; Small notes shown on top of every window: the mouse mode indicator and short messages.
; They never take focus and clicks pass through them.

class Overlay {
    __New(place) {
        this.place := place
        this.timer := ObjBindMethod(this, "Hide")
        height := A_ScreenHeight
        g := Gui("+AlwaysOnTop -Caption +ToolWindow +E0x20 +E0x08000000 -DPIScale")
        g.BackColor := place = "top" ? "1450A3" : "0B1E3A"
        g.MarginX := Round(height / 45), g.MarginY := Round(height / 70)
        g.SetFont("s" Round(height / 48) " cF0F2F3 w600", "Segoe UI")
        this.width := Round(A_ScreenWidth * 0.6)
        this.text := g.Add("Text", "Center w" this.width, "")
        this.gui := g
    }

    Show(message, ms := 0) {
        this.text.Value := message
        this.gui.Show("AutoSize NoActivate Hide")
        this.gui.GetPos(, , &w, &h)
        x := Round((A_ScreenWidth - w) / 2)
        y := this.place = "top" ? Round(A_ScreenHeight * 0.04) : Round(A_ScreenHeight * 0.88 - h)
        this.gui.Show("x" x " y" y " NoActivate")
        WinSetTransparent(235, this.gui)
        SetTimer(this.timer, ms ? -ms : 0)
    }

    Hide(*) {
        SetTimer(this.timer, 0)
        this.gui.Hide()
    }
}

class Overlays {
    static mouse := ""
    static note := ""

    static Init() {
        Overlays.mouse := Overlay("top")
        Overlays.note := Overlay("bottom")
    }
}

; A short message on screen, and in the quickCast screen if it is showing.
Note(message, ms := 4000) {
    Log.Write("note: " message)
    if Screen.IsActive()
        Screen.Post(Map("type", "toast", "text", message))
    else
        Overlays.note.Show(message, ms)
}
