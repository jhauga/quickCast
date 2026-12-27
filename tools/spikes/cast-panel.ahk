; Spike: open the Cast panel, list what UI Automation can see in it, then close it.
; Optional: connect to a TV whose name is given in the QUICKCAST_TV environment variable,
; or press Disconnect when QUICKCAST_DISCONNECT=1. The name is never put on a command line,
; so a quote mark in it needs no escaping.
; Usage: AutoHotkey64.exe /ErrorStdOut tools/spikes/cast-panel.ahk
#Requires AutoHotkey v2.0
#SingleInstance Force
#Include ..\..\laptop\vendor\UIA-v2\UIA.ahk

Out(text) => FileAppend(text "`n", "*", "UTF-8")

tvName := EnvGet("QUICKCAST_TV")
wantDisconnect := EnvGet("QUICKCAST_DISCONNECT") = "1"

before := WinExist("A")
Send("#k")
panel := 0
loop 30 {
    Sleep(100)
    hwnd := WinExist("A")
    if hwnd && hwnd != before {
        panel := hwnd
        break
    }
}
if !panel {
    Out("Cast panel did not take focus")
    ExitApp(1)
}
Out("window: class=" WinGetClass(panel) " exe=" WinGetProcessName(panel) " title=" WinGetTitle(panel))
root := UIA.ElementFromHandle(panel)
; The TV list can take a few seconds to fill in.
loop 20 {
    try if root.FindElements({ Type: "ListItem" }).Length
        break
    Sleep(500)
}
found := 0
for el in root.FindElements(UIA.TrueCondition) {
    try {
        name := el.Name, kind := el.LocalizedControlType, id := el.AutomationId
        if name = "" && id = ""
            continue
        Out(Format("  {1} | name={2} | id={3}", kind, name, id))
        if tvName != "" && name == tvName
            found := el
    }
}

if tvName != "" {
    if found {
        Out("TV found by exact name. Invoking it.")
        found.Invoke()
        Sleep(3000)
    } else {
        Out("TV not found by exact name")
    }
}

if wantDisconnect {
    try {
        button := root.FindElement({ Name: "Disconnect", Type: "Button" })
        Out("Disconnect button found. Invoking it.")
        button.Invoke()
        Sleep(2000)
    } catch {
        Out("No Disconnect button found")
    }
}

; Close the panel only if it is still the active window, so no other window gets the key.
if WinActive("ahk_id " panel)
    Send("{Esc}")
Out("done")
ExitApp(0)
