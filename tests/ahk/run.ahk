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
Config.buttons := buttons
for name in ["settings", "apps", "bookmarks", "presets", "buttons"] {
    example := Store.Load(Paths.examples "\" name ".json").data
    Check("the example " name ".json passes", !Validate.%name%(example).Length)
}

bad := Json.Parse(Json.Stringify(keymap))
bad["buttons"][2]["pin"] := bad["buttons"][1]["pin"]
Check("a pin used twice is rejected", Validate.Keymap(bad).Length)
bad := Json.Parse(Json.Stringify(keymap))
bad["buttons"][7]["action"].Delete("hold")
Check("Home without the hold that ends the session is rejected", Validate.Keymap(bad).Length)
bad["buttons"][7]["action"]["hold"] := "tv.disconnect"
Check("Home with a hold that only disconnects is rejected", Validate.Keymap(bad).Length)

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

; ---- Streaming services ----
servicesData := Store.Load(Paths.config "\services.json").data
Check("the shipped services.json passes", !Validate.Services(servicesData).Length)
bad := Json.Parse(Json.Stringify(servicesData))
bad["services"][1]["keys"]["playPause"].Delete("source")
Check("a service key without its source is rejected", Validate.Services(bad).Length)
bad := Json.Parse(Json.Stringify(servicesData))
bad["services"][1]["keys"]["playPause"]["send"] := "LWin"
Check("a service key cannot be the Windows key", Validate.Services(bad).Length)
bad := Json.Parse(Json.Stringify(servicesData))
bad["general"]["skipIntro"] := Map("send", "s")
Check("a video action that is not on the list is rejected", Validate.Services(bad).Length)
Services.Use(servicesData["services"], servicesData["general"])

netflixVideo := "https://www.netflix.com/watch/12345?trackId=1"
youtubeVideo := "https://www.youtube.com/watch?v=abcdefghijk"
otherVideo := "https://video.example.com/watch/1"
keyFor(action, url) {
    found := Services.Key(action, url)
    return IsObject(found) ? Services.KeyString(found) : ""
}
Check("OK plays or pauses with each service's own key", keyFor("playPause", netflixVideo) == "{Space}"
    && keyFor("playPause", youtubeVideo) == "k", keyFor("playPause", netflixVideo) " " keyFor("playPause", youtubeVideo))
Check("Left jumps back with each service's own key", keyFor("jumpBack", netflixVideo) == "{Left}" && keyFor("jumpBack", youtubeVideo) == "j")
Check("a site with no entry gets the general keys", keyFor("playPause", otherVideo) == "{Space}" && keyFor("jumpForward", otherVideo) == "{Right}"
    && !Services.Key("playPause", otherVideo).documented && Services.Key("playPause", netflixVideo).documented)
Check("a key a service documents is marked so, with its source", InStr(Services.Key("playPause", youtubeVideo).key["source"], "https://support.google.com/") = 1)
Check("next episode uses the key a service documents", keyFor("nextEpisode", youtubeVideo) == "+n" && keyFor("previousEpisode", youtubeVideo) == "+p")
Check("next episode has no key where none is documented, and no general key", keyFor("nextEpisode", netflixVideo) == ""
    && keyFor("nextEpisode", otherVideo) == "")
Check("a video address is a service's video address", Services.IsVideoUrl(netflixVideo) && Services.IsVideoUrl(youtubeVideo))
Check("a service page with no video is not a video address", !Services.IsVideoUrl("https://www.netflix.com/browse")
    && !Services.IsVideoUrl("https://www.youtube.com/"))
Check("a page that is not a service has no service", Services.ForUrl(otherVideo) = "" && !Services.IsVideoUrl(otherVideo)
    && Services.ForUrl("") = "")
testApps := [Map("id", "exampleVideo", "name", "Example Video", "type", "web", "url", "https://video.example.com/home")
    , Map("id", "notepad", "name", "Notepad", "type", "program", "path", "notepad.exe")]
Check("Back's home page is the service's own", Services.HomeFor(netflixVideo, testApps) == "https://www.netflix.com/browse"
    && Services.HomeFor(youtubeVideo, testApps) == "https://www.youtube.com/")
Check("on another site Back's home page is the Watch tile on the same site", Services.HomeFor(otherVideo, testApps) == "https://video.example.com/home")
Check("on a site with no tile Back's home page is the site's root", Services.HomeFor("https://news.example.org:8443/live/today?a=1", testApps) == "https://news.example.org:8443/"
    && Services.HomeFor("https://news.example.org/live", []) == "https://news.example.org/")
Check("with no address there is no home page", Services.HomeFor("", testApps) = "")

; ---- Which program is in front ----
programs := Store.Load(Paths.config "\programs.json").data["programs"]
reads := 0, fullChecks := 0
readUrl(url) {
    global reads
    reads += 1
    return url
}
full(answer) {
    global fullChecks
    fullChecks += 1
    return answer
}
m := Context.Match(programs, "chrome.exe", "Netflix", "chrome.exe", () => readUrl(netflixVideo), () => full(false))
Check("a Netflix video matches the streaming video block", m.kind = "program" && m.program["id"] = "streamingVideo")
m := Context.Match(programs, "chrome.exe", "YouTube", "chrome.exe", () => readUrl(youtubeVideo), () => full(false))
Check("a YouTube video matches the same block", m.kind = "program" && m.program["id"] = "streamingVideo")
fullChecks := 0
m := Context.Match(programs, "chrome.exe", "Netflix", "chrome.exe", () => readUrl(netflixVideo), () => full(false))
Check("full screen is not checked when the address is a video address", fullChecks = 0)
m := Context.Match(programs, "chrome.exe", "Example", "chrome.exe", () => readUrl(otherVideo), () => full(true))
Check("any site full screen matches the streaming video block", m.kind = "program" && m.program["id"] = "streamingVideo")
reads := 0
m := Context.Match(programs, "chrome.exe", "Example", "chrome.exe", () => readUrl("https://www.example.com/"), () => full(false))
Check("another page matches the browser block", m.kind = "program" && m.program["id"] = "browser")
Check("the address is read once for all the blocks", reads = 1)
m := Context.Match(programs, "chrome.exe", "Netflix", "chrome.exe", () => readUrl("https://www.netflix.com/browse"), () => full(false))
Check("a service page with no video matches the browser block", m.kind = "program" && m.program["id"] = "browser")
reads := 0
m := Context.Match(programs, "notepad.exe", "Untitled", "chrome.exe", () => readUrl(""), () => full(true))
Check("another program matches no block", m.kind = "other")
Check("the address is only read for the browser", reads = 0)
streaming := programs[1]
browserBlock := programs[2]
Check("in a video the arrows, OK and Back name video actions", Actions.Resolve("ok", { kind: "program", program: streaming }) = "video.playPause"
    && Actions.Resolve("left", { kind: "program", program: streaming }) = "video.jumpBack"
    && Actions.Resolve("up", { kind: "program", program: streaming }) = "video.fullScreen"
    && Actions.Resolve("down", { kind: "program", program: streaming }) = "video.exitFullScreen"
    && Actions.Resolve("back", { kind: "program", program: streaming }) = "video.serviceHome")
Check("on any other page Back stays the browser's own back", Actions.Resolve("back", { kind: "program", program: browserBlock }) = "browser.back")
Check("Home keeps its action in every program", Actions.Resolve("home", { kind: "program", program: streaming }) = "home")
Check("inside quickCast Up moves the highlight", Actions.Resolve("up", { kind: "quickcast" }) = "move.up")
Check("the jumps and the video volume repeat while held", Validate.InList("video.jumpBack", Actions.REPEATS)
    && Validate.InList("video.volumeDown", Actions.REPEATS) && !Validate.InList("video.playPause", Actions.REPEATS)
    && !Validate.InList("video.nextEpisode", Actions.REPEATS))

; ---- Video actions and Back, with stand-ins: no key is pressed and no page opens ----
savedVideo := Map()
for name in ["Press", "Tell", "OpenInTab", "IsFullScreen", "LeaveFullScreen", "EnterFullScreen"]
    savedVideo[name] := Video.GetOwnPropDesc(name)
savedRead := BrowserPage.GetOwnPropDesc("Read")
pageNow := [netflixVideo], isFull := [false], did := []
BrowserPage.DefineProp("Read", { call: (cls, hwnd := 0) => { title: "Example Show", url: pageNow[1], at: A_TickCount } })
Video.DefineProp("Press", { call: (cls, keys) => did.Push("press " keys) })
Video.DefineProp("Tell", { call: (cls, text, ms := 4000) => did.Push("note " text) })
Video.DefineProp("OpenInTab", { call: (cls, hwnd, url) => (did.Push("open " url), { ok: true, why: "" }) })
Video.DefineProp("IsFullScreen", { call: (cls, hwnd := 0) => isFull[1] })
Video.DefineProp("LeaveFullScreen", { call: (cls, hwnd, keys := "{Escape}") => (did.Push("leave " keys), isFull[1] := false) })
Video.DefineProp("EnterFullScreen", { call: (cls, ms, key := "") => (did.Push("enter " key), true) })
; The playback helper is replaced too, so no request ever reaches this computer's browser.
savedQuery := Playback.GetOwnPropDesc("Query")
asked := [], reply := [""]
Playback.DefineProp("Query", { call: (cls, request, program, waitSeconds) => (asked.Push(request " " program " " waitSeconds), reply[1]) })
Config.apps := testApps

Actions.Run("video.playPause")
pageNow[1] := youtubeVideo
Actions.Run("video.playPause")
pageNow[1] := otherVideo
Actions.Run("video.playPause")
Check("the same button presses each service's own key, and the general key elsewhere", did.Length = 3 && did[1] == "press {Space}"
    && did[2] == "press k" && did[3] == "press {Space}", Json.Stringify(did, ""))
did.Length := 0
pageNow[1] := netflixVideo
Actions.Run("video.nextEpisode")
Check("with no episode key a note names the service and nothing is pressed", did.Length = 1 && did[1] == "note quickCast has no way to change the episode on Netflix", Json.Stringify(did, ""))
did.Length := 0
pageNow[1] := youtubeVideo
Actions.Run("video.nextEpisode")
Check("with an episode key it is pressed", did.Length = 1 && did[1] == "press +n", Json.Stringify(did, ""))
did.Length := 0
Actions.Run("video.fullScreen")
pageNow[1] := otherVideo
Actions.Run("video.fullScreen")
Check("full screen uses the service's key, and F11 elsewhere", did.Length = 2 && did[1] == "enter f" && did[2] == "enter ", Json.Stringify(did, ""))
did.Length := 0, isFull[1] := true
pageNow[1] := netflixVideo
Actions.Run("video.serviceHome")
Check("Back in a full screen video leaves full screen, then opens the service's home page", did.Length = 2
    && did[1] == "leave {Escape}" && did[2] == "open https://www.netflix.com/browse", Json.Stringify(did, ""))
did.Length := 0
pageNow[1] := youtubeVideo
Actions.Run("video.serviceHome")
Check("Back in a video that is not full screen opens the home page only", did.Length = 1 && did[1] == "open https://www.youtube.com/", Json.Stringify(did, ""))
did.Length := 0
pageNow[1] := ""
Actions.Run("video.serviceHome")
Check("Back with no address goes back a page", did.Length = 1 && did[1] == "press !{Left}", Json.Stringify(did, ""))
did.Length := 0
Video.DefineProp("OpenInTab", { call: (cls, hwnd, url) => { ok: false, why: "the browser's address bar could not be used" } })
pageNow[1] := otherVideo
Actions.Run("video.serviceHome")
Check("Back says so when the home page cannot open", did.Length = 1 && InStr(did[1], "note Back could not open the home page"), Json.Stringify(did, ""))
Video.DefineProp("OpenInTab", { call: (cls, hwnd, url) => (did.Push("open " url), { ok: true, why: "" }) })

; ---- The playback helper, with a stand-in for its answers: nothing on this computer is asked ----
answer := Playback.Parse("session Chrome playing pause yes next no previous yes`r`nother Spotify.exe paused`r`nresult paused 1234`r`n")
Check("the helper's answer is read", answer.session == "Chrome" && answer.status == "playing" && answer.pause && !answer.next
    && answer.previous && answer.result == "paused" && answer.ms = 1234 && answer.others.Length = 1 && answer.others[1] == "Spotify.exe paused")
answer := Playback.Parse("session none`nresult none 8000")
Check("no session for the browser is read as none", answer.session == "none" && answer.result == "none" && !answer.pause)
Check("a helper that printed nothing is unknown", Playback.Parse("").result == "unknown" && Playback.Parse("garbage`nresult").result == "unknown")
Check("the answer is described in one line", Playback.Describe(Playback.Parse("session Chrome paused pause yes next no previous no`nresult reported 90"))
    == "session Chrome paused, offers pause yes, next no, previous no, result reported after 90 ms")

savedBrowser := Opener.browser
Opener.browser := { progId: "", exe: "", exeName: "" }
Check("with no default browser the helper is not run", Playback.Ask("report").result == "no-browser" && asked.Length = 0)
Opener.browser := { progId: "", exe: "", exeName: "chrome.exe" }
reply[1] := "session Chrome paused pause yes next no previous no`nresult reported 90"
Playback.Ask("report")
Check("every use of the helper writes a log line", asked.Length = 1 && asked[1] == "report chrome.exe 0"
    && InStr(FileRead(Paths.log, "UTF-8"), "playback report: session Chrome paused, offers pause yes"))

Check("pauseWhenPlaying is an allowed step, with or without a key", Validate.StepProblem(Map("do", "pauseWhenPlaying", "key", "Space", "timeoutSeconds", 8)) = ""
    && Validate.StepProblem(Map("do", "pauseWhenPlaying")) = "")
Check("pauseWhenPlaying cannot press the Windows key or take other fields", Validate.StepProblem(Map("do", "pauseWhenPlaying", "key", "LWin")) != ""
    && Validate.StepProblem(Map("do", "pauseWhenPlaying", "modifiers", ["ctrl"])) != "")
Check("the step is named by what it does", Presets.Label(Map("do", "pauseWhenPlaying")) == "pause when the video starts")

pauseCase(text, key, seconds := 8) {
    global asked, did, reply
    asked.Length := 0, did.Length := 0, reply[1] := text
    return Presets.Step(key = "" ? Map("do", "pauseWhenPlaying", "timeoutSeconds", seconds)
        : Map("do", "pauseWhenPlaying", "key", key, "timeoutSeconds", seconds))
}
result := pauseCase("session Chrome paused pause yes next no previous no`nresult paused 2100", "Space")
Check("a video reported playing is paused and no key is pressed", result.ok && did.Length = 0 && asked.Length = 1
    && asked[1] == "waitPause chrome.exe 8", Json.Stringify(did, "") " " Json.Stringify(asked, ""))
result := pauseCase("session none`nresult none 8000", "Space")
Check("with no video reported the key is pressed once", result.ok && did.Length = 1 && did[1] == "press {Space}", Json.Stringify(did, ""))
result := pauseCase("session none`nresult none 8000", "")
Check("with no video reported and no key nothing is pressed", result.ok && did.Length = 0, Json.Stringify(did, ""))
result := pauseCase("session Chrome playing pause no next no previous no`nresult not-offered 900", "Space")
Check("a playing video that cannot be paused gets the key", result.ok && did.Length = 1 && did[1] == "press {Space}", Json.Stringify(did, ""))
result := pauseCase("session Chrome playing pause yes next no previous no`nresult refused 900", "Space")
Check("a refused pause gets the key", result.ok && did.Length = 1 && did[1] == "press {Space}", Json.Stringify(did, ""))
result := pauseCase("session Chrome paused pause yes next no previous no`nresult never-playing 8000", "Space")
Check("a video reported but never playing is left alone, so Space cannot start it", result.ok && did.Length = 0, Json.Stringify(did, ""))
started := A_TickCount
result := pauseCase("", "Space", 1)
Check("a helper with no answer still waits for the time limit, then presses the key", result.ok && did.Length = 1
    && did[1] == "press {Space}" && A_TickCount - started >= 900, (A_TickCount - started) " ms, " Json.Stringify(did, ""))

; ---- Changing the episode, with the stand-in helper ----
window := A_ScriptHwnd
episode(forward, page, text) {
    global asked, did, reply, pageNow, window
    asked.Length := 0, did.Length := 0, reply[1] := text, pageNow[1] := page
    Video.Episode(forward, window)
}
playPauseKeys := "press {Space},press k,press {Media_Play_Pause}"
pressedPlayPause() {
    global did, playPauseKeys
    for item in did
        if Validate.InList(item, playPauseKeys)
            return true
    return false
}
episode(true, netflixVideo, "session Chrome playing pause yes next yes previous no`nresult done 700")
Check("next episode asks the browser through Windows first, and presses nothing when it is done", asked.Length = 1
    && asked[1] == "next chrome.exe 0" && did.Length = 0, Json.Stringify(did, ""))
episode(true, youtubeVideo, "session none`nresult none 300")
Check("with no session, next episode presses the key the service documents", did.Length = 1 && did[1] == "press +n", Json.Stringify(did, ""))
episode(true, youtubeVideo, "session Chrome playing pause yes next yes previous no`nresult refused 700")
Check("a refused request falls back to the documented key", did.Length = 1 && did[1] == "press +n", Json.Stringify(did, ""))
episode(true, netflixVideo, "session Chrome playing pause yes next no previous no`nresult not-offered 400")
Check("with nothing offered and no key, a note names the service and nothing is pressed", did.Length = 1
    && did[1] == "note quickCast has no way to change the episode on Netflix", Json.Stringify(did, ""))
episode(true, otherVideo, "session none`nresult none 300")
Check("on a site with no entry the note names the site", did.Length = 1
    && did[1] == "note quickCast has no way to change the episode on video.example.com", Json.Stringify(did, ""))

episode1 := "https://www.netflix.com/watch/1001?trackId=5", episode2 := "https://www.netflix.com/watch/1002"
episode3 := "https://www.netflix.com/watch/1003"
Episodes.byWindow := Map()
Episodes.Seen(window, episode1), Episodes.Seen(window, episode2), Episodes.Seen(window, episode2 "?t=30")
Check("a video seen twice in a row is kept once", Episodes.byWindow[window].Length = 2)
Episodes.Seen(window, "https://www.netflix.com/browse")
Check("a page that is not a video is not kept", Episodes.byWindow[window].Length = 2)
episode(false, episode2, "session none`nresult none 300")
Check("previous episode opens the video seen before, in the same tab", did.Length = 1 && did[1] == "open " episode1, Json.Stringify(did, ""))
Episodes.Seen(window, episode3), Episodes.Seen(window, episode1)
Check("coming back to a video drops what came after it", Episodes.byWindow[window].Length = 1 && Episodes.Before(window, episode1) = "")
episode(false, episode1, "session none`nresult none 300")
Check("with no video before it, previous episode shows the note", did.Length = 1
    && did[1] == "note quickCast has no way to change the episode on Netflix", Json.Stringify(did, ""))
Episodes.Seen(window, youtubeVideo)
Check("a video on another service is not the previous episode", Episodes.Before(window, youtubeVideo) = "")
episode(false, youtubeVideo, "session none`nresult none 300")
Check("on YouTube previous episode presses its documented key", did.Length = 1 && did[1] == "press +p", Json.Stringify(did, ""))
Check("no episode change pressed a play or pause key", !pressedPlayPause())
Episodes.byWindow := Map()

Playback.DefineProp("Query", savedQuery)
Opener.browser := savedBrowser
for name, desc in savedVideo
    Video.DefineProp(name, desc)
BrowserPage.DefineProp("Read", savedRead)
Check("key strings are built safely", Actions.KeyString("Tab", ["shift"]) == "+{Tab}" && Actions.KeyString("f", []) == "f"
    && Actions.KeyString("Tab", ["ctrl", "alt"]) == "^!{Tab}")

; ---- Press and hold ----
Config.buttons := buttons
Config.buttonOrder := []
for button in keymap["buttons"]
    Config.buttonOrder.Push(button["id"])
Config.settings := Map("homeHoldMs", 300)
events := []
Keys.Init((id, kind, *) => events.Push(id ":" kind))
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

; ---- A button let go while the place is still being read ----
; Reading where the laptop is can take longer than a tap. The stand-in planner lets the
; button go from inside the reading, as a release arriving at that moment does.
early := [true]
earlyPlanner(id) {
    global early
    if early[1]
        Keys.Up(id)
    return { where: "", holdMs: id = "home" ? 300 : 0 }
}
Keys.Init((id, kind, *) => events.Push(id ":" kind), earlyPlanner)
Keys.Down("home", true), Sleep(500)
Check("Home let go while the place is read is a press, and never becomes a hold", events.Length = 1 && events[1] = "home:press", Json.Stringify(events, ""))
events.Length := 0
early[1] := false
Keys.Down("home", true), Sleep(100), Keys.Up("home")
Check("and the next Home press works as usual", events.Length = 1 && events[1] = "home:press", Json.Stringify(events, ""))
events.Length := 0
early[1] := true
Keys.Down("ok", true)
early[1] := false
Keys.Down("ok", true), Keys.Up("ok")
Check("a button without a hold let go that early acts once, and is not left down", events.Length = 4 && events[1] = "ok:down"
    && events[2] = "ok:up" && events[3] = "ok:down" && events[4] = "ok:up", Json.Stringify(events, ""))
events.Length := 0
failingPlanner(id) {
    throw Error("the place could not be read")
}
Keys.Init((id, kind, *) => events.Push(id ":" kind), failingPlanner)
Check("a button is not left down when the place cannot be read", Throws(() => Keys.Down("ok", true)) && !Keys.state["ok"].down && events.Length = 0)
Keys.Init((id, kind, *) => events.Push(id ":" kind))

; ---- Holds per place, read once when the button goes down ----
Check("a press and a hold in programs.json pass", Validate.IsButtonAction(Map("press", "video.jumpBack", "hold", "video.previousEpisode", "holdMs", 2000))
    && Validate.IsButtonAction(Map("press", Map("send", "Left"), "hold", "video.previousEpisode")))
Check("a hold shorter than 800 ms is rejected", !Validate.IsButtonAction(Map("press", "video.jumpBack", "hold", "video.previousEpisode", "holdMs", 600)))
Check("a hold with an unknown field or no hold action is rejected", !Validate.IsButtonAction(Map("press", "select", "hold", "none", "repeat", 1))
    && !Validate.IsButtonAction(Map("press", "select")))
; A copy of the video block with 800 ms holds, so the checks below run quickly.
fastVideo := Json.Parse(Json.Stringify(programs[1]))
fastVideo["buttons"]["left"]["holdMs"] := 800, fastVideo["buttons"]["right"]["holdMs"] := 800
videoWhere := { kind: "program", program: fastVideo }
browserWhere := { kind: "program", program: programs[2] }
whereNow := [videoWhere]
savedCurrent := Context.GetOwnPropDesc("Current")
Context.DefineProp("Current", { call: (*) => whereNow[1] })
Config.settings := Map("homeHoldMs", 300)
events := []
recordEvent(id, kind, where) {
    global events
    if where.kind = "mouse"
        what := "mouse"
    else if kind = "up"
        what := ""
    else {
        action := Actions.Resolve(id, where, kind = "hold" ? "hold" : "press")
        what := IsObject(action) ? "keys" : action
    }
    events.Push(id ":" kind ":" what)
}
Keys.Init(recordEvent, ObjBindMethod(Actions, "Plan"))
Check("in a video Left and Right have a hold, and their own time", Actions.PlanAt("left", videoWhere).holdMs = 800
    && Actions.PlanAt("right", { kind: "program", program: programs[1] }).holdMs = 2000 && Actions.PlanAt("up", videoWhere).holdMs = 0)
Check("Home's hold time is the setting everywhere", Actions.PlanAt("home", videoWhere).holdMs = 300 && Actions.PlanAt("home", { kind: "quickcast" }).holdMs = 300)
Keys.Down("left", true), Sleep(100), Keys.Down("left", true), Keys.Up("left")
Check("in a video a short Left jumps back when let go, once", events.Length = 1 && events[1] == "left:press:video.jumpBack", Json.Stringify(events, ""))
events.Length := 0
Keys.Down("right", true), Sleep(1000), Keys.Down("right", true), Keys.Up("right")
Check("in a video a long Right changes the episode and does not jump", events.Length = 1 && events[1] == "right:hold:video.nextEpisode", Json.Stringify(events, ""))
events.Length := 0
Keys.Down("left", true), Keys.Down("home", true), Sleep(500), Keys.Up("home"), Keys.Up("left")
Check("Home's hold uses homeHoldMs and the arrows use their own time", events.Length = 2 && events[1] == "home:hold:session.end"
    && events[2] == "left:press:video.jumpBack", Json.Stringify(events, ""))
events.Length := 0
whereNow[1] := { kind: "quickcast" }
Keys.Down("left", true), Keys.Down("left", true), Keys.Up("left")
whereNow[1] := browserWhere
Keys.Down("right", true), Keys.Down("right", true), Keys.Up("right")
Check("outside a video the arrows act at once and repeat", events.Length = 6 && events[1] == "left:down:move.left"
    && events[2] == "left:repeat:move.left" && events[3] == "left:up:" && events[4] == "right:down:keys" && events[5] == "right:repeat:keys", Json.Stringify(events, ""))
events.Length := 0
Keys.Down("left", true)
whereNow[1] := videoWhere
Keys.Down("left", true), Keys.Up("left")
Check("where the laptop is, is read once, when the button goes down", events.Length = 3 && events[2] == "left:repeat:keys", Json.Stringify(events, ""))
events.Length := 0

savedTicker := Mouse.ticker
Mouse.ticker := () => 0   ; the pointer is never moved here
Mouse.active := true
for place in [videoWhere, { kind: "quickcast" }] {
    whereNow[1] := place
    Keys.Down("left", true), Keys.Down("left", true), Keys.Up("left")
}
Check("mouse mode gets the arrows' down and up, in a video and in quickCast", events.Length = 6 && events[1] == "left:down:mouse"
    && events[3] == "left:up:mouse" && events[4] == "left:down:mouse", Json.Stringify(events, ""))
Actions.Event("left", "down", { kind: "mouse" })
movingNow := Mouse.held.Has("left")
Actions.Event("left", "up", { kind: "mouse" })
Check("in mouse mode an arrow held down moves the pointer until it is let go", movingNow && !Mouse.held.Has("left"))
SetTimer(Mouse.ticker, 0)
Mouse.active := false, Mouse.held := Map(), Mouse.ticker := savedTicker
events.Length := 0

; The whole path, with the real actions: stand-ins press nothing and ask nothing.
savedVideo := Map()
for name in ["Press", "Tell", "OpenInTab"]
    savedVideo[name] := Video.GetOwnPropDesc(name)
savedRead := BrowserPage.GetOwnPropDesc("Read")
savedQuery := Playback.GetOwnPropDesc("Query")
did := [], order := [], reply := ["session none`nresult none 300"]
BrowserPage.DefineProp("Read", { call: (cls, hwnd := 0) => { title: "Example Show", url: netflixVideo, at: A_TickCount } })
Video.DefineProp("Press", { call: (cls, keys) => did.Push("press " keys) })
Video.DefineProp("Tell", { call: (cls, text, ms := 4000) => did.Push("note " text) })
Video.DefineProp("OpenInTab", { call: (cls, hwnd, url) => (did.Push("open " url), { ok: true, why: "" }) })
Playback.DefineProp("Query", { call: (cls, request, program, waitSeconds) => (order.Push(request), reply[1]) })
savedBrowser := Opener.browser
Opener.browser := { progId: "", exe: "", exeName: "chrome.exe" }
Episodes.byWindow := Map()
whereNow[1] := videoWhere
Keys.Init(ObjBindMethod(Actions, "Event"), ObjBindMethod(Actions, "Plan"))
Keys.Down("left", true), Sleep(100), Keys.Up("left")
Check("a short Left on Netflix presses Netflix's key for jumping back", did.Length = 1 && did[1] == "press {Left}", Json.Stringify(did, ""))
did.Length := 0
Keys.Down("left", true), Sleep(1000), Keys.Up("left")
Check("a long Left on Netflix asks the browser, then shows the note, and does not jump", did.Length = 1
    && did[1] == "note quickCast has no way to change the episode on Netflix" && order.Length = 1 && order[1] == "previous", Json.Stringify(did, ""))

; ---- Ending the session: pause, close the browser, then disconnect ----
savedOs := Map()
for name in ["WindowsOf", "WindowExists", "CloseWindow", "EndProgramOf", "DisplayState", "Disconnect"]
    savedOs[name] := Os.GetOwnPropDesc(name)
savedTell := Session.GetOwnPropDesc("Tell")
savedWait := Session.CLOSE_WAIT_MS
Session.CLOSE_WAIT_MS := 300
Paths.config := temp "\session"   ; nothing here may write to the real config folder
DirCreate(Paths.config)
laptopScreen := { vot: 0x80000000, parent: "PCI\VEN_1002&DEV_0001\4&1&0&0041" }
tvScreen := { vot: 16, parent: "SWD\WiFiDirect\00:00:5E:00:53:01#Miracast" }
open := Map(), refuses := Map(), tvOn := [true], told := []
Os.DefineProp("WindowsOf", { call: (cls, exe) => (order.Push("list " exe), [open*]) })
Os.DefineProp("WindowExists", { call: (cls, hwnd) => open.Has(hwnd) })
Os.DefineProp("CloseWindow", { call: (cls, hwnd) => (order.Push("close " hwnd), refuses.Has(hwnd) ? 0 : open.Delete(hwnd)) })
Os.DefineProp("EndProgramOf", { call: (cls, hwnd) => (order.Push("force " hwnd), open.Delete(hwnd)) })
Os.DefineProp("DisplayState", { call: (*) => WindowsOs.Classify(tvOn[1] ? [laptopScreen, tvScreen] : [laptopScreen]) })
Os.DefineProp("Disconnect", { call: (cls, ms) => (order.Push("disconnect"), tvOn[1] := false, { ok: true, method: "a stand-in" }) })
Session.DefineProp("Tell", { call: (cls, text, ms := 4000) => told.Push(text) })
endCase(windows, refusing, withTv) {
    global open, refuses, order, told, tvOn
    open := Map(), refuses := Map(), order.Length := 0, told.Length := 0, tvOn[1] := withTv
    for hwnd in windows
        open[hwnd] := true
    for hwnd in refusing
        refuses[hwnd] := true
    Session.End()
}
endCase([101, 102], [], true)
Check("holding Home pauses, closes every browser window, then disconnects", Json.Stringify(order, "")
    == '["pause","list chrome.exe","close 101","close 102","disconnect"]', Json.Stringify(order, ""))
Check("one note says what happened", told.Length = 1 && told[1] == "Closed the web browser. Disconnected from the TV", Json.Stringify(told, ""))
endCase([201, 202], [202], false)
Check("with no TV the browser is still closed, and only the window left is forced", Json.Stringify(order, "")
    == '["pause","list chrome.exe","close 201","close 202","force 202"]', Json.Stringify(order, ""))
Check("with no TV the note says so", told.Length = 1 && told[1] == "Closed the web browser. No TV is connected", Json.Stringify(told, ""))
Check("a forced close is logged", InStr(FileRead(Paths.log, "UTF-8"), "session end: asked 2 windows of chrome.exe to close, and forced 1 still open"))
endCase([], [], true)
Check("with no browser window open it only pauses and disconnects", Json.Stringify(order, "") == '["pause","list chrome.exe","disconnect"]'
    && told[1] == "Disconnected from the TV", Json.Stringify(order, "") " " Json.Stringify(told, ""))
Opener.browser := { progId: "", exe: "", exeName: "" }
endCase([301], [], true)
Check("with no default browser known nothing is closed", Json.Stringify(order, "") == '["disconnect"]', Json.Stringify(order, ""))
order.Length := 0, tvOn[1] := true, open := Map(301, true)
Tv.Disconnect(15000, false)
Check("disconnecting alone, as the Disconnect tile does, closes nothing", Json.Stringify(order, "") == '["disconnect"]'
    && Tv.outcome == "done" && open.Has(301), Json.Stringify(order, ""))
Paths.config := Paths.root "\config"

; ---- Minimize and Close, with stand-ins: no window here is minimized, closed or shown ----
for name in ["MinimizeWindow", "IsShellWindow", "WindowPicture", "IsMinimized", "RestoreWindow"]
    savedOs[name] := Os.GetOwnPropDesc(name)
savedFront := Map()
for name in ["Front", "IsBrowser", "Tell"]
    savedFront[name] := FrontWindow.GetOwnPropDesc(name)
savedScreen := Map()
for name in ["IsActive", "Show", "Go", "Post", "SendState"]
    savedScreen[name] := Screen.GetOwnPropDesc(name)
savedConnect := Tv.GetOwnPropDesc("Connect")
savedCloseWait := FrontWindow.CLOSE_WAIT_MS
FrontWindow.CLOSE_WAIT_MS := 300
onQuickCast := [false], frontIs := [501], browserInFront := [true], shell := Map(), stays := Map()
Opener.browser := { progId: "", exe: "", exeName: "chrome.exe" }
FrontWindow.DefineProp("Front", { call: (*) => frontIs[1] })
FrontWindow.DefineProp("IsBrowser", { call: (cls, hwnd) => browserInFront[1] })
FrontWindow.DefineProp("Tell", { call: (cls, text, ms := 4000) => order.Push("note " text) })
Screen.DefineProp("IsActive", { call: (*) => onQuickCast[1] })
Screen.DefineProp("Show", { call: (cls, activate := true) => order.Push("show quickCast") })
Screen.DefineProp("Go", { call: (cls, id, focus := "") => order.Push("go " id (focus != "" ? " " focus : "")) })
Screen.DefineProp("Post", { call: (cls, msg) => order.Push("post " msg["type"] (msg.Has("button") ? " " msg["button"] : msg.Has("id") ? " " msg["id"] : "")) })
Screen.DefineProp("SendState", { call: (*) => order.Push("state") })
pictureNow := [""], minimizedNow := Map()
Os.DefineProp("WindowPicture", { call: (cls, hwnd, w, h) => (order.Push("picture " hwnd), pictureNow[1]) })
Os.DefineProp("IsMinimized", { call: (cls, hwnd) => minimizedNow.Has(hwnd) })
Os.DefineProp("RestoreWindow", { call: (cls, hwnd) => order.Push("restore " hwnd) })
Streams.list := Map()
Tv.DefineProp("Connect", { call: (*) => (order.Push("connect the TV"), true) })
Os.DefineProp("IsShellWindow", { call: (cls, hwnd) => shell.Has(hwnd) })
Os.DefineProp("MinimizeWindow", { call: (cls, hwnd) => order.Push("minimize " hwnd) })
Os.DefineProp("CloseWindow", { call: (cls, hwnd) => (order.Push("close " hwnd), stays.Has(hwnd) ? 0 : open.Delete(hwnd)) })
Os.DefineProp("WindowExists", { call: (cls, hwnd) => open.Has(hwnd) })
windowCase(action, reply1 := "session none`nresult none 200") {
    global order, reply, open
    order.Length := 0, reply[1] := reply1, open := Map(501, true, 502, true)
    Actions.Run(action)
}
windowCase("window.minimize", "session Chrome playing pause yes next no previous no`nresult paused 300")
Check("Minimize on a playing video asks for a pause first, takes its picture, minimizes and shows Home on its tile", Json.Stringify(order, "")
    == '["pause","picture 501","state","minimize 501","state","show quickCast","go home stream-w501"]', Json.Stringify(order, ""))
windowCase("window.minimize", "session Chrome paused pause yes next no previous no`nresult not-playing 300")
Check("Minimize on a paused video presses nothing: the helper only pauses what plays", Json.Stringify(order, "")
    == '["pause","picture 501","minimize 501","state","show quickCast","go home stream-w501"]', Json.Stringify(order, ""))
Streams.list := Map()
browserInFront[1] := false
windowCase("window.minimize")
Check("Minimize on another program asks nothing about video", Json.Stringify(order, "") == '["minimize 501","show quickCast","go home"]', Json.Stringify(order, ""))
browserInFront[1] := true
windowCase("window.close")
Check("Close closes the window in front, then shows Home", Json.Stringify(order, "") == '["close 501","show quickCast","go home"]', Json.Stringify(order, ""))
stays[501] := true
windowCase("window.close")
Check("a window that does not close stays in front, with a note, and Home does not cover it", order.Length = 2 && order[1] == "close 501"
    && InStr(order[2], "note The window is still open"), Json.Stringify(order, ""))
stays.Delete(501)
onQuickCast[1] := true
windowCase("window.minimize")
windowCase2 := Json.Stringify(order, "")
windowCase("window.close")
Check("on quickCast's own screen Minimize and Close are passed to the screen, which decides", windowCase2 == '["post windowButton minimize"]'
    && Json.Stringify(order, "") == '["post windowButton close"]', windowCase2 " " Json.Stringify(order, ""))
onQuickCast[1] := false
shell[501] := true
windowCase("window.close")
Check("the desktop and the taskbar are never closed", Json.Stringify(order, "") == '["show quickCast","go home"]', Json.Stringify(order, ""))
windowCase("window.minimize")
Check("Home comes forward without a TV connection being started", !InStr(Json.Stringify(order, ""), "connect the TV")
    && Json.Stringify(order, "") == '["show quickCast","go home"]', Json.Stringify(order, ""))
shell := Map()
Check("Minimize and Close do not repeat while held", !Validate.InList("window.minimize", Actions.REPEATS) && !Validate.InList("window.close", Actions.REPEATS))
Check("the volume actions are still there for any button", Validate.IsAction("media.volumeUp") && Validate.IsAction("media.volumeDown"))

; ---- Quick Streaming, with stand-in windows: no window is pictured, restored or closed ----
savedStreams := Map()
for name in ["WaitFront", "FullScreen", "Tell"]
    savedStreams[name] := Streams.GetOwnPropDesc(name)
Streams.DefineProp("WaitFront", { call: (cls, hwnd) => true })
Streams.DefineProp("FullScreen", { call: (cls, key) => order.Push("full screen " (key = "" ? "F11" : key)) })
Streams.DefineProp("Tell", { call: (cls, text) => order.Push("note " text) })
Streams.list := Map(), open := Map(601, true, 602, true, 603, true)
order.Length := 0
Streams.Seen(601, { title: "Example Show, Episode 2", url: "https://www.netflix.com/watch/1002" })
stateNow := Streams.State()
Check("a browser window on a streaming service is added", Streams.list.Count = 1 && stateNow.Length = 1 && stateNow[1]["id"] == "w601"
    && stateNow[1]["service"] == "Netflix" && stateNow[1]["title"] == "Example Show, Episode 2" && stateNow[1]["picture"] == Json.False
    && order.Length = 1 && order[1] == "state", Json.Stringify(stateNow, "") " " Json.Stringify(order, ""))
order.Length := 0
Streams.Seen(601, { title: "Example Show, Episode 2", url: "https://www.netflix.com/watch/1002" })
Check("seeing the same page again changes nothing", order.Length = 0, Json.Stringify(order, ""))
Streams.Seen(601, { title: "Example Show, Episode 3", url: "https://www.netflix.com/watch/1003" })
Check("a new page on the same service updates the window", Streams.State()[1]["title"] == "Example Show, Episode 3")
Streams.Seen(601, { title: "", url: "" })
Check("a page whose address cannot be read keeps the window", Streams.list.Has(601))
Streams.Seen(601, { title: "Example Domain", url: "https://www.example.com/" })
Check("a window whose page left the service is taken off", !Streams.list.Has(601))
Streams.Seen(602, { title: "Example Video", url: "https://www.youtube.com/watch?v=abcdefghijk" })
Streams.Seen(603, { title: "Netflix", url: "https://www.netflix.com/browse" })
Streams.Minimized(602)
Check("the window minimized last leads the row", Streams.State()[1]["id"] == "w602" && Streams.State()[2]["id"] == "w603")
minimizedNow[603] := true
open.Delete(602)
order.Length := 0
Streams.Sweep()
Check("a window that is gone leaves the list, and a minimized one is noted", !Streams.list.Has(602) && Streams.list[603].minimized
    && order.Length = 1 && order[1] == "state", Json.Stringify(order, ""))
minimizedNow := Map()

Screen.ready := true
order.Length := 0
Streams.Seen(603, { title: "Netflix", url: "https://www.netflix.com/browse" }, "data:image/jpeg;base64,/9j/AAAA")
Check("a picture is sent once, in a message of its own", Json.Stringify(order, "") == '["state","post streamPicture w603"]', Json.Stringify(order, ""))
order.Length := 0
Streams.Changed()
Check("a picture already sent is not sent again", Json.Stringify(order, "") == '["state"]', Json.Stringify(order, ""))
order.Length := 0
Streams.OnScreenReady()
Check("a screen that started again gets the pictures again", Json.Stringify(order, "") == '["post streamPicture w603"]', Json.Stringify(order, ""))
Check("the state says a window has a picture, without the picture", Streams.State()[1]["picture"] == Json.True
    && !InStr(Json.Stringify(Streams.State(), ""), "base64"))
Screen.ready := false
Check("no picture is written to the log", !InStr(FileRead(Paths.log, "UTF-8"), "base64"))

Streams.list := Map(), open := Map(501, true)
pictureNow[1] := { data: "data:image/jpeg;base64,/9j/BBBB", blank: true }
windowCase("window.minimize", "session Chrome playing pause yes next no previous no`nresult paused 300")
Check("a blank picture, as a protected video gives, is not kept, so the tile shows the service's name", Streams.list.Has(501)
    && Streams.list[501].picture = "" && Streams.State()[1]["picture"] == Json.False)
pictureNow[1] := { data: "data:image/jpeg;base64,/9j/CCCC", blank: false }
windowCase("window.minimize", "session Chrome paused pause yes next no previous no`nresult not-playing 300")
Check("a picture that is not blank is kept for the tile", Streams.list[501].picture == "data:image/jpeg;base64,/9j/CCCC"
    && Streams.list[501].minimized)
pictureNow[1] := ""

order.Length := 0
Streams.Open("w501")
Check("OK on a video's tile brings the window back, full screen with the service's own key", Json.Stringify(order, "")
    == '["restore 501","full screen f","state"]' && !Streams.list[501].minimized, Json.Stringify(order, ""))
Streams.Seen(501, { title: "Netflix", url: "https://www.netflix.com/browse" })
order.Length := 0
Streams.Open("w501")
Check("on a service page with no video it goes full screen with F11", Json.Stringify(order, "") == '["restore 501","full screen F11","state"]', Json.Stringify(order, ""))
order.Length := 0
Streams.Open("w999")
Check("a tile for a window that is gone only says so", Json.Stringify(order, "") == '["note That window is no longer open"]', Json.Stringify(order, ""))
order.Length := 0
Streams.RestoreLast()
Check("with no streaming window minimized, restoring says so", Json.Stringify(order, "") == '["note No streaming window is minimized"]', Json.Stringify(order, ""))
Streams.Minimized(501)
order.Length := 0
Actions.Run("window.restore")
Check("window.restore brings back the window minimized last", order.Length >= 1 && order[1] == "restore 501", Json.Stringify(order, ""))
order.Length := 0
Streams.Close("w501")
Check("Close on a tile closes that window and takes it off the row", order.Length >= 1 && order[1] == "close 501" && !Streams.list.Has(501), Json.Stringify(order, ""))
Check("the screen may ask to open or close a stream by its id", Bridge.Check(Map("type", "openStream", "id", "w501")) = ""
    && Bridge.Check(Map("type", "closeStream", "id", "w501")) = "")
Check("a stream id that is not an id is ignored", Bridge.Check(Map("type", "openStream", "id", "../x")) != "")
Check("an id the list does not have opens nothing", !IsObject(Streams.FromId("w12x")) && !IsObject(Streams.FromId("x501")))
for name, desc in savedStreams
    Streams.DefineProp(name, desc)
Streams.list := Map()

for name, desc in savedFront
    FrontWindow.DefineProp(name, desc)
for name, desc in savedScreen
    Screen.DefineProp(name, desc)
Tv.DefineProp("Connect", savedConnect)
FrontWindow.CLOSE_WAIT_MS := savedCloseWait

for name, desc in savedOs
    Os.DefineProp(name, desc)
Session.DefineProp("Tell", savedTell)
Session.CLOSE_WAIT_MS := savedWait
Opener.browser := savedBrowser
for name, desc in savedVideo
    Video.DefineProp(name, desc)
BrowserPage.DefineProp("Read", savedRead)
Playback.DefineProp("Query", savedQuery)
Context.DefineProp("Current", savedCurrent)
Episodes.byWindow := Map()
events := []
Keys.Init((id, kind, *) => events.Push(id ":" kind))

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

; ---- The Buttons screen: your changes, the mapping order, saving and restoring ----
Config.buttons := buttons
Config.buttonOrder := []
for button in keymap["buttons"]
    Config.buttonOrder.Push(button["id"])
Config.settings := Map("homeHoldMs", 2000)
Config.programs := programs
custom := (text) => Json.Parse(text)
Check("a change for a button in a place passes", !Validate.Buttons(custom('{"places":{"everywhere":{"bookmark":{"hold":"window.restore"}},"video":{"right":{"press":"video.nextEpisode","hold":"none"}}}}')).Length)
Check("Home's press cannot be changed in the file", Validate.Buttons(custom('{"places":{"everywhere":{"home":{"press":"preset.1"}}}}')).Length)
Check("Home's hold can be changed", !Validate.Buttons(custom('{"places":{"everywhere":{"home":{"hold":"tv.disconnect"}}}}')).Length)
Check("an unknown place, button, action or field is refused", Validate.Buttons(custom('{"places":{"kitchen":{}}}')).Length
    && Validate.Buttons(custom('{"places":{"video":{"jump":{"press":"select"}}}}')).Length
    && Validate.Buttons(custom('{"places":{"video":{"ok":{"press":"runCommand"}}}}')).Length
    && Validate.Buttons(custom('{"places":{"video":{"ok":{"press":"select","repeat":1}}}}')).Length)
Check("a hold shorter than 800 ms is refused", Validate.Buttons(custom('{"places":{"video":{"ok":{"hold":"none","holdMs":500}}}}')).Length)

videoWhere := { kind: "program", program: programs[1] }
browserWhere := { kind: "program", program: programs[2] }
Config.custom := custom('{"everywhere":{"bookmark":{"hold":"window.restore"},"up":{"press":"preset.1"},"right":{"hold":"tv.connect"},"home":{"press":"preset.2","hold":"tv.disconnect"}},'
    . '"video":{"left":{"hold":"none"},"ok":{"press":"video.fullScreen"}},"browser":{}}')
entryOf(id, where) => Json.Stringify(Actions.Entry(id, where), "")
Check("your change for the place comes first", Actions.Resolve("ok", videoWhere) = "video.fullScreen")
Check("then the block in programs.json", Actions.Resolve("up", videoWhere) = "video.fullScreen" && Actions.Resolve("right", videoWhere, "hold") = "video.nextEpisode")
Check("then your change for everywhere", Actions.Resolve("bookmark", videoWhere, "hold") = "window.restore" && Actions.Resolve("up", { kind: "other" }) = "preset.1")
Check("then keymap.json", Actions.Resolve("mouse", videoWhere) = "mouse.toggle" && Actions.Resolve("bookmark", { kind: "other" }) = "bookmark.save")
Check("a hold of none is no hold, so the button acts at once and repeats", !Actions.Entry("left", videoWhere).Has("hold")
    && Actions.PlanAt("left", videoWhere).holdMs = 0 && Actions.Resolve("left", videoWhere) = "video.jumpBack")
Check("Home's press always opens quickCast, and its hold can be changed", Actions.Resolve("home", { kind: "other" }) = "home"
    && Actions.Resolve("home", videoWhere, "hold") = "tv.disconnect")
Check("in quickCast the arrows, OK and Back always move through the screen", Actions.Resolve("up", { kind: "quickcast" }) = "move.up"
    && Actions.Resolve("bookmark", { kind: "quickcast" }, "hold") = "window.restore")
Check("a hold added everywhere gets the 2 second hold time", Actions.PlanAt("bookmark", { kind: "other" }).holdMs = 2000)

state := ButtonMap.State()
videoPlace := "", browserPlace := ""
for place in state {
    if place["id"] = "video"
        videoPlace := place
    if place["id"] = "browser"
        browserPlace := place
}
buttonIn(place, id) {
    for b in place["buttons"]
        if b["id"] = id
            return b
}
Check("the screen gets three places, each with all 15 buttons", state.Length = 3 && videoPlace["buttons"].Length = 15 && browserPlace["buttons"].Length = 15)
Check("the screen gets each button's press and hold in the place", buttonIn(videoPlace, "right")["press"] == "video.jumpForward"
    && buttonIn(videoPlace, "right")["hold"] == "video.nextEpisode" && buttonIn(state[1], "right")["hold"] == "tv.connect")
Check("a key press reaches the screen as its keys", buttonIn(browserPlace, "left")["press"] == "keys:Shift + Tab")
Check("the screen is told which slots you changed", Json.Stringify(buttonIn(videoPlace, "ok")["changed"], "") == '["press"]'
    && Json.Stringify(buttonIn(videoPlace, "mouse")["changed"], "") == "[]")

Paths.config := temp "\buttons"
DirCreate(Paths.config)
Config.custom := Map("everywhere", Map(), "video", Map(), "browser", Map())
Check("Home's press is refused on the screen too", InStr(ButtonMap.Save("everywhere", "home", "press", "preset.1"), "Home's press always opens quickCast")
    && !FileExist(Paths.config "\buttons.json"))
Check("a change is saved to buttons.json", ButtonMap.Save("video", "bookmark", "press", "window.restore") = ""
    && Store.Load(Paths.config "\buttons.json").data["places"]["video"]["bookmark"]["press"] == "window.restore")
ButtonMap.Save("everywhere", "mouse", "hold", "window.minimize")
Check("restoring a button puts it back as it was", ButtonMap.Restore("video", "bookmark") = ""
    && !Store.Load(Paths.config "\buttons.json").data["places"]["video"].Has("bookmark")
    && Store.Load(Paths.config "\buttons.json").data["places"]["everywhere"].Has("mouse"))
Check("restoring everything leaves no change in any place", ButtonMap.RestoreAll() = ""
    && Json.Stringify(Store.Load(Paths.config "\buttons.json").data, "") == '{"places":{"browser":{},"everywhere":{},"video":{}}}',
    Json.Stringify(Store.Load(Paths.config "\buttons.json").data, ""))
FileDelete(Paths.config "\buttons.json")
FileAppend('{"places": {"everywhere": {"home": {"press": "preset.1"}}}}', Paths.config "\buttons.json", "UTF-8")
Config.problems := []
Config.LoadPersonal("buttons")
Check("a damaged buttons.json falls back to the buttons as they came, and says so", Config.custom.Count = 3
    && !Config.custom["everywhere"].Count && Config.problems.Length = 1 && InStr(Config.problems[1], "buttons.json has a problem"),
    Json.Stringify(Config.problems, ""))
Check("the damaged file is kept as it is", InStr(FileRead(Paths.config "\buttons.json", "UTF-8"), '"preset.1"'))
Paths.config := Paths.root "\config"
Config.custom := Map()
Check("the screen may save a choice, restore a button or restore everything", Bridge.Check(Map("type", "saveButton", "place", "video", "button", "ok", "slot", "hold", "action", "video.nextEpisode")) = ""
    && Bridge.Check(Map("type", "restoreButton", "place", "everywhere", "button", "bookmark")) = "" && Bridge.Check(Map("type", "restoreButtons")) = "")
Check("an unknown place, slot or action from the screen is ignored", Bridge.Check(Map("type", "saveButton", "place", "kitchen", "button", "ok", "slot", "hold", "action", "none")) != ""
    && Bridge.Check(Map("type", "saveButton", "place", "video", "button", "ok", "slot", "twice", "action", "none")) != ""
    && Bridge.Check(Map("type", "saveButton", "place", "video", "button", "ok", "slot", "hold", "action", "runCommand")) != "")

; ---- The config folder, loaded as quickCast loads it when it starts ----
loadDir := temp "\config-load"
DirCreate(loadDir "\examples")
for name in ["keymap", "programs", "services"]
    FileCopy(Paths.root "\config\" name ".json", loadDir "\" name ".json")
FileCopy(Paths.root "\config\examples\*.*", loadDir "\examples")
savedConfig := Paths.config, savedExamples := Paths.examples
Paths.config := loadDir, Paths.examples := loadDir "\examples"
loadedAll := false, loadError := ""
try loadedAll := Config.LoadAll()
catch as e
    loadError := e.Message " (" e.What ", line " e.Line ")"
Check("the config folder loads as it does when quickCast starts", loadedAll && loadError = "" && !Config.problems.Length,
    loadError != "" ? loadError : Json.Stringify(Config.problems, ""))
Check("loading puts every streaming service in services.json to use", Services.list.Length > 0
    && Services.list.Length = Json.Parse(FileRead(loadDir "\services.json", "UTF-8"))["services"].Length)
Check("loading makes the personal files from the examples", FileExist(loadDir "\settings.json") && FileExist(loadDir "\buttons.json"))
Paths.config := savedConfig, Paths.examples := savedExamples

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
