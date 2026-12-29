; Key viewer for testing the remote: lists every key it sends, with the time, so each
; button can be checked and the reconnect delay after sleep can be timed.
; Close quickCast first, because it takes the same keys.
; Run: double-click this file, or AutoHotkey64.exe tools\firmware\key-viewer.ahk
#Requires AutoHotkey v2.0
#SingleInstance Force

; The keys the remote can send, from config/keymap.json.
KEYS := ["F13", "F14", "F15", "F16", "F17", "F18", "F19", "F20", "F21", "F22", "F23", "F24",
    "Media_Play_Pause", "Volume_Up", "Volume_Down", "Volume_Mute", "Pause", "Browser_Stop"]

g := Gui("+AlwaysOnTop +Resize", "quickCast key viewer")
g.SetFont("s11", "Segoe UI")
g.Add("Text", , "Press buttons on the remote. Each key it sends appears below.")
list := g.Add("ListView", "w560 r18 NoSortHdr", ["Time", "Key", "Down or up", "Since last"])
g.Add("Button", "Default", "Clear").OnEvent("Click", ClearList)
g.OnEvent("Close", (*) => ExitApp())
g.Show()

last := 0
for key in KEYS {
    ; The ~ prefix lets media and volume keys still work while the viewer listens.
    Hotkey("~*" key, Record.Bind(key, "down"))
    Hotkey("~*" key " up", Record.Bind(key, "up"))
}

ClearList(*) {
    global last
    list.Delete()
    last := 0
}

Record(key, phase, *) {
    global last
    now := A_TickCount
    since := last ? Format("{:.2f} s", (now - last) / 1000) : ""
    last := now
    list.Insert(1, , FormatTime(, "HH:mm:ss") "." Format("{:03}", A_MSec), key, phase, since)
    list.ModifyCol()
}
