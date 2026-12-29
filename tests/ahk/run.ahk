; Tests for the AutoHotkey host. Prints one line per check and exits 1 if any fail.
; Run: AutoHotkey64.exe /ErrorStdOut tests\ahk\run.ahk   (npm test runs it when AutoHotkey v2 is installed)
#Requires AutoHotkey v2.0
#SingleInstance Off
#Include ..\..\laptop\lib\All.ahk

global passed := 0, failed := 0

Check(name, condition, detail := "") {
    global passed, failed
    if condition {
        passed += 1
        FileAppend("ok - " name "`n", "*", "UTF-8")
    } else {
        failed += 1
        FileAppend("not ok - " name (detail != "" ? ": " detail : "") "`n", "*", "UTF-8")
    }
}

; A runtime error would otherwise open a dialog and stop the run.
OnError(Unexpected)
Unexpected(e, mode) {
    FileAppend("not ok - unexpected error: " e.Message " (" e.What ", line " e.Line ")`n", "*", "UTF-8")
    ExitApp(1)
}

Throws(fn) {
    try fn()
    catch
        return true
    return false
}

Paths.Init()
temp := A_Temp "\quickcast-ahk-test-" A_TickCount
DirCreate(temp)
; Keeps the files and log lines these tests write out of quickCast's real data folder.
Paths.data := temp, Paths.log := temp "\quickcast.log"

; ---- Json ----
data := Json.Parse('{"name":"Example 55\" TV","n":12,"f":1.5,"t":true,"x":false,"z":null,"list":[1,"two"],"nested":{"a":{}}}')
Check("Json reads a quote mark in a name", data["name"] == 'Example 55" TV')
Check("Json keeps numbers as numbers", data["n"] is Integer && data["f"] is Float)
Check("Json keeps true, false and null", data["t"] == Json.True && data["x"] == Json.False && data["z"] == Json.Null)
Check("Json.IsTrue reads false and null as no", Json.IsTrue(data["t"]) && !Json.IsTrue(data["x"]) && !Json.IsTrue(data["z"]))
Check("Json writes back what it read", Json.Stringify(Json.Parse(Json.Stringify(data)), "") == Json.Stringify(data, ""))
Check("Json reads unicode escapes", Json.Parse('"\u00e9\ud83d\ude00"') == Chr(0xE9) Chr(0xD83D) Chr(0xDE00))
Check("Json escapes control characters", Json.Quote("a`n" Chr(1)) == '"a\n\u0001"')
for bad in ['{"a":', '{"a" 1}', '{"a":1,}', '[1,2', '', 'nul', '{"a":1}x', '{"a":1,"a":2}', '"tab`tinside"', "{'a':1}"]
    Check("Json rejects damaged text " A_Index, Throws(() => Json.Parse(bad)), bad)
try {
    Json.Parse('{`n  "a": }')
    Check("Json reports the line of a mistake", false)
} catch JsonError as e {
    Check("Json reports the line of a mistake", InStr(e.Message, "line 2"), e.Message)
}

; ---- Store: safe saving ----
path := temp "\settings.json"
Store.Save(path, Map("a", 1))
loaded := Store.Load(path)
Check("Store saves and reads back", loaded.ok && loaded.data["a"] = 1)
Check("Store leaves no temporary file", !FileExist(temp "\settings.tmp.json"))
handle := FileOpen(path, "w", "UTF-8-RAW"), handle.Write('{"a": '), handle.Close()
loaded := Store.Load(path)
Check("Store marks a damaged file", !loaded.ok && loaded.damaged)
Check("Store refuses to overwrite a damaged file", Throws(() => Store.Save(path, Map("a", 2))))
Check("Store keeps the damaged text", FileRead(path, "UTF-8") == '{"a": ')
Check("Store does not replace a damaged file with the example", !Store.EnsureFromExample(path, Paths.examples "\settings.json"))
Check("Store reports a missing file", Store.Load(temp "\none.json").missing)
busy := temp "\busy.json"
Store.Save(busy, Map("a", 1))
pauses := []
savedPause := Store.GetOwnPropDesc("Pause")
lock := FileOpen(busy, "r -d")
Store.DefineProp("Pause", { call: (*) => (pauses.Push(1), lock.Close()) })
Store.Save(busy, Map("a", 2))
Check("Store waits for a file another program holds for a moment", pauses.Length = 1 && Store.Load(busy).data["a"] = 2, pauses.Length " waits")
lock := FileOpen(busy, "r -d")
Store.DefineProp("Pause", { call: (*) => 0 })
Check("Store gives up on a file another program keeps holding", Throws(() => Store.Save(busy, Map("a", 3))))
lock.Close()
Store.DefineProp("Pause", savedPause)
Check("Store keeps the old file when it gives up", Store.Load(busy).data["a"] = 2 && !FileExist(temp "\busy.tmp.json"))
Check("Store copies an example on first run", Store.EnsureFromExample(temp "\apps.json", Paths.examples "\apps.json") && FileExist(temp "\apps.json"))

; ---- Validate, with the shipped files ----
keymap := Store.Load(Paths.config "\keymap.json").data
Check("the shipped key map passes", !Validate.Keymap(keymap).Length)
buttons := Map()
for button in keymap["buttons"]
    buttons[button["id"]] := button
Check("the shipped programs.json passes", !Validate.Programs(Store.Load(Paths.config "\programs.json").data, buttons, "home").Length)
for name in ["settings", "apps", "bookmarks", "presets"] {
    example := Store.Load(Paths.examples "\" name ".json").data
    Check("the example " name ".json passes", !Validate.%name%(example).Length)
}

bad := Json.Parse(Json.Stringify(keymap))
bad["buttons"][2]["pin"] := bad["buttons"][1]["pin"]
Check("a pin used twice is rejected", Validate.Keymap(bad).Length)
bad := Json.Parse(Json.Stringify(keymap))
bad["buttons"][7]["action"].Delete("hold")
Check("Home without the disconnect hold is rejected", Validate.Keymap(bad).Length)

apps := Store.Load(Paths.examples "\apps.json").data
apps["apps"][1]["url"] := "file:///C:/Windows/System32/cmd.exe"
Check("an app that is not http or https is rejected", Validate.Apps(apps).Length)
apps := Store.Load(Paths.examples "\apps.json").data
apps["apps"][3]["path"] := "script.bat"
Check("a program that is not an .exe is rejected", Validate.Apps(apps).Length)
bookmarks := Store.Load(Paths.examples "\bookmarks.json").data
bookmarks["bookmarks"][1]["url"] := "javascript:alert(1)"
Check("a javascript: bookmark is rejected", Validate.Bookmarks(bookmarks).Length)

Check("an unknown preset step is rejected", Validate.StepProblem(Map("do", "runCommand", "command", "x")) != "")
Check("a time limit over 120 seconds is rejected", Validate.StepProblem(Map("do", "fullScreen", "timeoutSeconds", 600)) != "")
Check("the Windows key cannot be pressed", Validate.StepProblem(Map("do", "pressKey", "key", "LWin")) != "")
Check("Windows as a modifier is rejected", Validate.StepProblem(Map("do", "pressKey", "key", "r", "modifiers", ["win"])) != "")
Check("a message with a line break is rejected", Validate.StepProblem(Map("do", "showMessage", "text", "a`nb")) != "")
Check("an extra field in a step is rejected", Validate.StepProblem(Map("do", "openPage", "url", "https://example.com/", "exec", "x")) != "")
Check("an allowed step passes", Validate.StepProblem(Map("do", "pressKey", "key", "Tab", "modifiers", ["shift"])) = "")

settings := Store.Load(Paths.examples "\settings.json").data
settings["lastTv"] := Map("name", 'Example 55" TV', "connectedAt", "2026-01-01T20:00:00Z")
Check("a TV name with a quote mark is allowed", !Validate.Settings(settings).Length)
settings["tvs"] := []
Check("a TV list is rejected", Validate.Settings(settings).Length)

; ---- Bridge ----
Bridge.Load(Paths.laptop "\bridge-messages.json")
Config.buttons := buttons
Check("an allowed message passes", Bridge.Check(Map("type", "openApp", "id", "netflix")) = "")
Check("an unknown message is ignored", Bridge.Check(Map("type", "runCommand", "command", "x")) != "")
Check("a bad id is ignored", Bridge.Check(Map("type", "openApp", "id", "../x")) != "")
Check("an extra field is ignored", Bridge.Check(Map("type", "openApp", "id", "netflix", "extra", 1)) != "")
Check("an unknown button is ignored", Bridge.Check(Map("type", "testButton", "button", "jump", "phase", "down")) != "")
Check("an unknown setting is ignored", Bridge.Check(Map("type", "saveSetting", "key", "lastTv", "value", "x")) != "")
Check("a bad confirm token is ignored", Bridge.Check(Map("type", "applyFix", "id", "lidAction", "token", "nope")) != "")
Check("a title with a line break is ignored", Bridge.Check(Map("type", "renameBookmark", "id", "a", "title", "x`ny")) != "")

; ---- Which program is in front ----
programs := Store.Load(Paths.config "\programs.json").data["programs"]
reads := 0
readUrl(url) {
    global reads
    reads += 1
    return url
}
m := Context.Match(programs, "chrome.exe", "Netflix", "chrome.exe", () => readUrl("https://www.netflix.com/watch/123?trackId=1"))
Check("a Netflix video matches the Netflix block", m.kind = "program" && m.program["id"] = "netflixVideo")
m := Context.Match(programs, "chrome.exe", "Example", "chrome.exe", () => readUrl("https://www.example.com/"))
Check("another page matches the browser block", m.kind = "program" && m.program["id"] = "browser")
reads := 0
m := Context.Match(programs, "notepad.exe", "Untitled", "chrome.exe", () => readUrl(""))
Check("another program matches no block", m.kind = "other")
Check("the address is only read for the browser", reads = 0)
netflix := programs[1]
Check("Netflix sends the Up key for Up", Actions.Resolve("up", { kind: "program", program: netflix })["send"] = "Up")
Check("Home keeps its action in every program", Actions.Resolve("home", { kind: "program", program: netflix }) = "home")
Check("inside quickCast Up moves the highlight", Actions.Resolve("up", { kind: "quickcast" }) = "move.up")
Check("key strings are built safely", Actions.KeyString("Tab", ["shift"]) == "+{Tab}" && Actions.KeyString("f", []) == "f"
    && Actions.KeyString("Tab", ["ctrl", "alt"]) == "^!{Tab}")

; ---- Press and hold ----
Config.buttons := buttons
Config.buttonOrder := []
for button in keymap["buttons"]
    Config.buttonOrder.Push(button["id"])
Config.settings := Map("homeHoldMs", 300)
events := []
Keys.Init((id, kind) => events.Push(id ":" kind))
Keys.Down("home", true), Sleep(100), Keys.Up("home")
Check("a short Home press runs the press action only", events.Length = 1 && events[1] = "home:press", Json.Stringify(events, ""))
events.Length := 0
Keys.Down("home", true), Sleep(500), Keys.Up("home")
Check("holding Home runs the hold action only", events.Length = 1 && events[1] = "home:hold", Json.Stringify(events, ""))
events.Length := 0
Keys.Down("up", true), Keys.Down("up", true), Keys.Up("up")
Check("a held arrow repeats", events.Length = 3 && events[2] = "up:repeat", Json.Stringify(events, ""))
events.Length := 0
original := Keys.GetOwnPropDesc("ModifierHeld")
Keys.DefineProp("ModifierHeld", { call: (*) => true })
Keys.Down("preset2"), Keys.Up("preset2")
Check("F23 with Windows + Shift held (a Copilot key) does nothing", events.Length = 0, Json.Stringify(events, ""))
; Stubbed, not read from the keyboard, so a key pressed on this laptop during the run cannot change the result.
Keys.DefineProp("ModifierHeld", { call: (*) => false })
Keys.Down("preset2"), Keys.Up("preset2")
Keys.DefineProp("ModifierHeld", original)
Check("F23 alone still runs Preset 2", events.Length = 2 && events[1] = "preset2:down", Json.Stringify(events, ""))
events.Length := 0
source := FileRead(Paths.laptop "\lib\Keys.ahk")
Check("remote hotkeys have no * prefix", InStr(source, 'Hotkey("$" key,') && !InStr(source, 'Hotkey("*'))

; ---- Mouse mode speed ----
step := Mouse.Step(Map("right", 1000), 1500, 12, 800)
Check("mouse moves at the set speed", step[1] = 12 && step[2] = 0)
step := Mouse.Step(Map("right", 1000), 2000, 12, 800)
Check("mouse doubles speed after a long hold", step[1] = 24)
step := Mouse.Step(Map("up", 1000, "left", 1000), 1100, 12, 800)
Check("two arrows move on a slant", step[1] = -12 && step[2] = -12)

; ---- Setup check readings ----
Check("Node.js 18.17 or newer is accepted", Setup.NodeIsNewEnough("v26.12.1") && Setup.NodeIsNewEnough("v18.17.0"))
Check("older Node.js is not accepted", !Setup.NodeIsNewEnough("v18.16.1") && !Setup.NodeIsNewEnough("v16.0.0") && !Setup.NodeIsNewEnough(""))
sample := "Power Setting GUID: 5ca83367-6e45-459f-a27b-476b1d01c936  (Lid close action)`r`n"
    . "  Possible Setting Index: 000`r`n  Current AC Power Setting Index: 0x00000001`r`n  Current DC Power Setting Index: 0x00000000`r`n"
lid := WindowsOs.ParseLid(sample)
Check("the lid setting is read from powercfg", lid.readable && lid.ac = 1 && lid.dc = 0)
Check("an unreadable lid setting is reported", !WindowsOs.ParseLid("").readable)
Setup.tokens := Map()
token := Setup.Token("lidAction-fix")
Check("a wrong confirm token is refused", !Setup.TakeToken("lidAction-fix", "0000000000000000"))
Check("the right confirm token works once", Setup.TakeToken("lidAction-fix", token) && !Setup.TakeToken("lidAction-fix", token))
Check("a fix without confirmation changes nothing", Setup.ApplyFix("lidAction", "0000000000000000") != "")

; ---- The Cast panel, the browser and bookmarks ----
Check("a TV name with a quote mark matches exactly", WindowsOs.ItemMatches('Example 55" TV', [], 'Example 55" TV'))
Check("a TV name can match a text line", WindowsOs.ItemMatches("Device", ["Example TV", "Connected"], "Example TV"))
Check("a TV name must match exactly", !WindowsOs.ItemMatches("example tv", [], "Example TV"))
Check("an Edge title is cleaned", BrowserPage.CleanTitle("Example Domain and 2 more pages - Profile 1 - Microsoft" Chr(0x200B) " Edge") == "Example Domain")
Check("a Chrome title is cleaned", BrowserPage.CleanTitle("Example Video - Google Chrome") == "Example Video")
Check("bookmark titles lose line breaks", Library.CleanText("  Example`n  Show  ", 200) == "Example Show")
Config.bookmarks := []
Check("new bookmark ids are allowed ids", Validate.IsId(Library.NewId()))

; ---- Telling screens apart, with made-up screens ----
; The addresses are from 00:00:5E:00:53:00 to FF, kept for documentation (RFC 7042).
builtIn := { vot: 0x80000000, parent: "PCI\VEN_1002&DEV_0001\4&1&0&0041" }
hdmi := { vot: 5, parent: "PCI\VEN_1002&DEV_0001\4&1&0&0041" }
livingRoom := "SWD\WiFiDirect\00:00:5E:00:53:01#Miracast"
bedroom := "SWD\WiFiDirect\00:00:5E:00:53:02#Miracast"
wireless := { vot: 16, parent: livingRoom }
st := WindowsOs.Classify([builtIn])
Check("the built-in screen alone is no TV", !st.cast && !st.cable && st.internal && st.count = 1)
st := WindowsOs.Classify([builtIn, wireless])
Check("a screen under a Miracast device is casting, with a value other than 15", st.cast && !st.cable && st.castVot = 16 && st.castTv == livingRoom)
st := WindowsOs.Classify([builtIn, { vot: 0xFFFFFFFF, parent: livingRoom }])
Check("a screen under a Miracast device is casting, even with the value for other", st.cast && !st.cable && st.count = 2)
st := WindowsOs.Classify([builtIn, { vot: 15, parent: "" }])
Check("the value 15 alone still means casting", st.cast && !st.cable && st.castVot = 15 && st.castTv = "")
st := WindowsOs.Classify([builtIn, hdmi])
Check("HDMI is a cable, not casting", st.cable && !st.cast && st.castTv = "")
st := WindowsOs.Classify([builtIn, hdmi, wireless])
Check("HDMI and casting at once are both seen", st.cable && st.cast && st.internal && st.count = 3 && st.castTv == livingRoom)
st := WindowsOs.Classify([builtIn, { vot: 5, parent: "SWD\WiFiDirect\00:00:5E:00:53:01" }])
Check("only the #Miracast device counts, not the Wi-Fi Direct device above it", st.cable && !st.cast)
Check("screens that cannot be read are reported", !WindowsOs.Classify([], false).readable)

tvs := [{ name: "Bedroom TV", id: bedroom, arrival: 134000000000000000 }
    , { name: 'Living Room 55" TV', id: livingRoom, arrival: 134100000000000000 }]
Check("of two known TVs, the one whose screen appeared last is chosen", WindowsOs.NewestTv(tvs) == 'Living Room 55" TV')
tvs[1].arrival := 134200000000000000
Check("the other TV is chosen once its screen appeared last", WindowsOs.NewestTv(tvs) == "Bedroom TV")
Check("no known TV gives no name", WindowsOs.NewestTv([]) = "")

; ---- Noting and reconnecting the TV, with made-up screens ----
Paths.config := temp "\config"
DirCreate(Paths.config)
Config.settings := Store.Load(Paths.examples "\settings.json").data
names := Map(livingRoom, 'Living Room 55" TV', bedroom, "Bedroom TV")
screensNow := [builtIn]
chosen := []
stubs := Map()
for name in ["TvName", "ReadConnectedSinkName", "DisplayState", "NewestKnownTv", "ConnectByName", "OpenCastPanel", "CloseCastPanel"]
    stubs[name] := Os.GetOwnPropDesc(name)
Os.DefineProp("TvName", { call: (cls, id) => names.Get(id, "") })
Os.DefineProp("ReadConnectedSinkName", { call: (*) => "Cast Panel TV" })
Os.DefineProp("DisplayState", { call: (*) => WindowsOs.Classify(screensNow) })
Os.DefineProp("NewestKnownTv", { call: (*) => "Bedroom TV" })
Os.DefineProp("ConnectByName", { call: (cls, name, ms) => (chosen.Push(name)
    , screensNow.Push({ vot: 16, parent: name == "Bedroom TV" ? bedroom : livingRoom }), { ok: true, why: "" }) })
Os.DefineProp("OpenCastPanel", { call: (*) => 0 })
panelCloses := []
Os.DefineProp("CloseCastPanel", { call: (*) => panelCloses.Push(1) })

Tv.state := WindowsOs.Classify([builtIn])
Tv.Update(WindowsOs.Classify([builtIn, wireless]))
Check("a TV connected by hand is noted by its device name", Tv.LastName() == 'Living Room 55" TV'
    && Store.Load(Paths.config "\settings.json").data["lastTv"]["name"] == 'Living Room 55" TV')
Check("the value the TV reports is logged", InStr(FileRead(Paths.log, "UTF-8"), "reporting VideoOutputTechnology 16, under a Miracast device"))
Tv.Update(WindowsOs.Classify([builtIn]))
Tv.Update(WindowsOs.Classify([builtIn, { vot: 15, parent: "" }]))
Check("with no Miracast device, the name comes from the Cast panel", Tv.LastName() == "Cast Panel TV")
Tv.Update(WindowsOs.Classify([builtIn]))

Config.settings["lastTv"] := Json.Null
ok := Tv.Connect()
Check("Home with no TV noted connects to the TV this laptop cast to last", ok && chosen.Length = 1 && chosen[1] == "Bedroom TV"
    && Tv.LastName() == "Bedroom TV", Json.Stringify(chosen, ""))
screensNow := [builtIn], chosen.Length := 0
Tv.Update(WindowsOs.Classify(screensNow))
Tv.Remember('Living Room 55" TV')
ok := Tv.Connect()
Check("Home with a TV noted connects to that TV", ok && chosen.Length = 1 && chosen[1] == 'Living Room 55" TV')
screensNow := [builtIn], chosen.Length := 0
Tv.Update(WindowsOs.Classify(screensNow))
Config.settings["lastTv"] := Json.Null
Os.DefineProp("NewestKnownTv", { call: (*) => "" })
ok := Tv.Connect()
Check("with no TV noted or known, Home opens the Cast panel to choose", !ok && chosen.Length = 0
    && Tv.phase = "failed" && Tv.detail = "The Cast panel did not open")
Os.DefineProp("ConnectByName", { call: (cls, name, ms) => { ok: false, why: '"' name '" did not appear in the Cast panel' } })
Tv.Remember("Bedroom TV")
panelCloses := []
ok := Tv.Connect()
Check("a TV that is not found leaves the Cast panel closed, so the remote reaches the choices", !ok && panelCloses.Length = 1
    && Tv.phase = "failed" && Tv.detail == '"Bedroom TV" did not appear in the Cast panel', panelCloses.Length " closes, " Tv.detail)
for name, desc in stubs
    Os.DefineProp(name, desc)
Paths.config := Paths.root "\config"

; ---- Opening things ----
Check("only http and https pages open", !Opener.OpenUrl("file:///C:/Windows/System32/cmd.exe").ok)
Setup.nodePath := ""
Check("opening without Node.js says why", InStr(Opener.Run(["--chrome", "https://example.com/"], 5).why, "Node.js"))
Os.Detect()
if Setup.FindNode().found && FileExist(Paths.toExplorerCli) {
    Config.apps := Store.Load(Paths.examples "\apps.json").data["apps"]
    Opener.WriteConfig()
    Opener.dryRun := true
    result := Opener.OpenUrl("https://www.example.com/watch?a=1&b=" Chr(34) "x")
    Check("a page goes through to-explorer (dry run)", result.ok, result.why)
    result := Opener.OpenApp(Config.FindById(Config.apps, "notepad"))
    Check("a program on the app list goes through to-explorer (dry run)", result.ok, result.why)
    Opener.dryRun := false

    ; The setup check tries to-explorer instead of only looking for its files.
    item := Setup.ToExplorerItem(true)
    Check("the setup check passes to-explorer after a test run", item["status"] = "pass" && InStr(item["detail"], "Version ") = 1, item["detail"])
    Check("the setup check's test run puts dry run back as it was", !Opener.dryRun)
    ; A helper that ends without a result, as the old one did behind a folder link.
    realHelper := Paths.toExplorerRun
    Paths.toExplorerRun := temp "\silent-helper.mjs"
    FileAppend("// ends without writing a result`n", Paths.toExplorerRun, "UTF-8")
    item := Setup.ToExplorerItem(true)
    Check("the setup check fails to-explorer when its helper gives no result",
        item["status"] = "fix" && InStr(item["detail"], "a test run failed: to-explorer gave no result"), item["detail"])
    Check("a failed test run puts dry run back too", !Opener.dryRun)
    Paths.toExplorerRun := realHelper
    Check("without a usable Node.js the setup check does not try to-explorer", Setup.ToExplorerItem(false)["status"] = "pass")
} else {
    FileAppend("# skipped the to-explorer checks: Node.js or to-explorer is missing`n", "*", "UTF-8")
}

; ---- The play bookmark and the filter bookmarklet ----
Check("runBookmarklet is an allowed step", Validate.StepProblem(Map("do", "runBookmarklet", "timeoutSeconds", 45)) = "")
Check("savePlayBookmark is an allowed step", Validate.StepProblem(Map("do", "savePlayBookmark")) = "")
Check("runBookmarklet takes no address", Validate.StepProblem(Map("do", "runBookmarklet", "url", "javascript:alert(1)")) != "")
Check("full screen can press a key first", Validate.StepProblem(Map("do", "fullScreen", "key", "f")) = "")
Check("full screen cannot press the Windows key", Validate.StepProblem(Map("do", "fullScreen", "key", "LWin")) != "")
Check("the example presets use the new steps", !Validate.Presets(Store.Load(Paths.examples "\presets.json").data).Length)

Check("a bookmarklet must start with javascript:", Bookmarklet.Problem("alert(1)") != "" && Bookmarklet.Problem("JavaScript:alert(1)") != "")
Check("a bookmarklet must be one line", Bookmarklet.Problem("javascript:a()`nb()") != "")
Check("a one-line javascript: bookmarklet passes", Bookmarklet.Problem("javascript:(function(){})();") = "")
Check("the example bookmarklet passes", Bookmarklet.Problem(FileRead(Paths.examples "\bookmarklet.txt", "UTF-8-RAW")) = "")
Check("the filter's badge is recognised open and folded", Bookmarklet.IsBadge("Profanity filter on")
    && Bookmarklet.IsBadge("Fold the profanity filter, muted 0 times") && Bookmarklet.IsBadge("Open the profanity filter, muted 1 time"))
Check("other text is not the badge", !Bookmarklet.IsBadge("Profanity filter off") && !Bookmarklet.IsBadge("Fold the profanity filter")
    && !Bookmarklet.IsBadge("profanity filter on"))

Paths.config := temp "\play"
DirCreate(Paths.config)
Check("a missing config\bookmarklet.txt is reported", !Bookmarklet.Load().ok && InStr(Bookmarklet.Load().why, "no config\bookmarklet.txt"))
FileAppend("javascript:alert(%27Example%27);", Paths.config "\bookmarklet.txt", "UTF-8-RAW")
Check("the bookmarklet is passed on exactly as the file holds it", Bookmarklet.Load().ok && Bookmarklet.Load().text == "javascript:alert(%27Example%27);")

Config.bookmarks := [Map("id", "other", "title", "Example Movie", "url", "https://www.example.com/watch/67890", "savedAt", "2026-01-01T20:00:00Z")]
Check("a new play bookmark is saved first", Library.SetPlay("Example Show", "https://www.example.com/watch/12345") = ""
    && Config.bookmarks[1]["id"] == "playBookmark" && Config.bookmarks.Length = 2)
Library.SetPlay("Example Show, Episode 2", "https://www.example.com/watch/12346")
saved := Store.Load(Paths.config "\bookmarks.json").data["bookmarks"]
Check("a play bookmark is replaced in its place", saved.Length = 2 && saved[1]["url"] == "https://www.example.com/watch/12346"
    && saved[1]["title"] == "Example Show, Episode 2" && saved[2]["id"] == "other")
Check("a javascript: address cannot be the play bookmark", Library.SetPlay("x", "javascript:alert(1)") != ""
    && Config.FindById(Config.bookmarks, "playBookmark")["url"] == "https://www.example.com/watch/12346")
savedBrowser := Opener.browser
Opener.browser := { progId: "", exe: "", exeName: "example-browser.exe" }
result := Presets.SavePlayBookmark()
Check("Preset 2 changes nothing when the browser is not in front", !result.ok && InStr(result.why, "not in front")
    && Config.FindById(Config.bookmarks, "playBookmark")["url"] == "https://www.example.com/watch/12346", result.why)
Opener.browser := savedBrowser
Check("the screen may set the play bookmark to an https address", Bridge.Check(Map("type", "setPlayBookmarkUrl", "url", "https://www.example.com/watch/1")) = "")
Check("the screen may not set the play bookmark to a javascript: address", Bridge.Check(Map("type", "setPlayBookmarkUrl", "url", "javascript:alert(1)")) != "")
Check("the screen may copy another bookmark into the play bookmark", Bridge.Check(Map("type", "setPlayBookmarkFrom", "id", "other")) = "")

; ---- Waiting for the browser, one tab per site, and full screen on or off ----
; No window is opened and no key is pressed here: the parts that would are replaced.
savedBrowser := Opener.browser
Opener.browser := { progId: "", exe: "", exeName: "example-browser.exe" }
started := A_TickCount
result := Bookmarklet.Run(700, "https://www.example.com/watch/12345")
Check("the bookmarklet step waits for the browser's window before it gives up", !result.ok
    && InStr(result.why, "no window open") && A_TickCount - started >= 600, result.why " after " (A_TickCount - started) " ms")
savedWindow := BrowserPage.GetOwnPropDesc("Window")
looks := []
BrowserPage.DefineProp("Window", { call: (*) => (looks.Push(1), looks.Length > 2 ? 4242 : 0) })
Check("a browser window that appears a moment later is found", BrowserPage.WaitWindow(A_TickCount + 5000) = 4242 && looks.Length = 3)
BrowserPage.DefineProp("Window", savedWindow)
Opener.browser := { progId: "", exe: "", exeName: "" }
started := A_TickCount
Check("with no default browser known there is nothing to wait for", BrowserPage.WaitWindow(A_TickCount + 5000) = 0 && A_TickCount - started < 1000)
Opener.browser := savedBrowser

Check("a site is an address's host name", BrowserPage.Host("https://WWW.Example.com:8443/watch/1?a=b#c") == "www.example.com"
    && BrowserPage.Host("http://video.example.com") == "video.example.com" && BrowserPage.Host("javascript:alert(1)") = ""
    && BrowserPage.Host("") = "")
Check("two pages on one site are the same site", BrowserPage.SameSite("https://www.example.com/watch/12345?trackId=1", "https://www.example.com/watch/12346"))
Check("another site, or no address, is not the same site", !BrowserPage.SameSite("https://video.example.com/a", "https://www.example.com/a")
    && !BrowserPage.SameSite("", "https://www.example.com/a") && !BrowserPage.SameSite("", ""))
savedClose := BrowserPage.GetOwnPropDesc("CloseSameSite")
closes := []
BrowserPage.DefineProp("CloseSameSite", { call: (cls, url) => (closes.Push(url), 0) })
savedNode := Setup.nodePath, Setup.nodePath := ""
Opener.OpenUrl("https://www.example.com/watch/12345")
Check("opening a page first closes a tab in front on the same site", closes.Length = 1 && closes[1] == "https://www.example.com/watch/12345")
Opener.dryRun := true
Opener.OpenUrl("https://www.example.com/watch/12345")
Opener.dryRun := false
Check("a dry run closes nothing", closes.Length = 1)
Opener.OpenUrl("javascript:alert(1)")
Check("an address that cannot open closes nothing", closes.Length = 1)
Setup.nodePath := savedNode
BrowserPage.DefineProp("CloseSameSite", savedClose)

Check("toggleFullScreen is an allowed step, with or without a key", Validate.StepProblem(Map("do", "toggleFullScreen", "key", "f")) = ""
    && Validate.StepProblem(Map("do", "toggleFullScreen", "timeoutSeconds", 5)) = "")
Check("toggleFullScreen cannot press the Windows key", Validate.StepProblem(Map("do", "toggleFullScreen", "key", "LWin")) != "")
Check("runBookmarklet can ask for the filter's badge", Validate.StepProblem(Map("do", "runBookmarklet", "filterBadge", Json.True)) = ""
    && Validate.StepProblem(Map("do", "runBookmarklet", "filterBadge", Json.False)) = "")
Check("filterBadge must be true or false", Validate.StepProblem(Map("do", "runBookmarklet", "filterBadge", "yes")) != "")
Check("a step is named by what it does", Presets.Label(Map("do", "runBookmarklet")) == "run the bookmarklet"
    && Presets.Label(Map("do", "runBookmarklet", "filterBadge", Json.True)) == "run the filter"
    && Presets.Label(Map("do", "toggleFullScreen")) == "full screen on or off")
example := Store.Load(Paths.examples "\presets.json").data["presets"]
Check("example Preset 3 turns full screen on or off", example[3]["slot"] = 3 && example[3]["steps"].Length = 1
    && example[3]["steps"][1]["do"] == "toggleFullScreen" && example[3]["steps"][1]["key"] == "f")

savedVideo := Map()
for name in ["IsFullScreen", "EnterFullScreen", "LeaveFullScreen", "WaitFullScreen"]
    savedVideo[name] := Video.GetOwnPropDesc(name)
did := []
isFull := [false]
Video.DefineProp("IsFullScreen", { call: (*) => isFull[1] })
Video.DefineProp("EnterFullScreen", { call: (cls, ms, key := "") => (did.Push("enter " key), true) })
Video.DefineProp("LeaveFullScreen", { call: (cls, hwnd) => did.Push("leave") })
Video.DefineProp("WaitFullScreen", { call: (cls, hwnd, ms, want := true) => (did.Push("wait " (want ? "on" : "off")), true) })
Check("full screen on or off enters full screen from a normal window", Video.ToggleFullScreen(5000, "f")
    && did.Length = 1 && did[1] == "enter f", did.Length ? did[1] : "nothing")
did.Length := 0, isFull[1] := true
Check("full screen on or off leaves full screen", Video.ToggleFullScreen(5000, "f")
    && did.Length = 2 && did[1] == "leave" && did[2] == "wait off", did.Length ? did[1] : "nothing")
for name, desc in savedVideo
    Video.DefineProp(name, desc)
Paths.config := Paths.root "\config"

; ---- Start with Windows ----
Startup.folder := temp
Check("start with Windows begins off", !Startup.IsOn())
Check("turning it on creates the shortcut", Startup.Set(true) && FileExist(temp "\quickCast.lnk"))
FileGetShortcut(temp "\quickCast.lnk", &target, , &shortcutArgs)
Check("the shortcut starts quickCast.ahk with AutoHotkey", target = A_AhkPath && InStr(shortcutArgs, "quickCast.ahk"))
Check("turning it off deletes the shortcut", Startup.Set(false) && !FileExist(temp "\quickCast.lnk"))
Check("turning it off twice is fine", Startup.Set(false))

DirDelete(temp, 1)
FileAppend("# passed " passed ", failed " failed "`n", "*", "UTF-8")
ExitApp(failed ? 1 : 0)
