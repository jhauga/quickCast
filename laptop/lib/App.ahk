; Starts quickCast, answers the screen's messages, and builds the state it shows.
; Options: --test-mode turns on test mode for this run, --windowed shows a small
; window instead of full screen, --dev allows developer tools, and --self-test
; runs the screen's own checks, prints the result and exits.

class App {
    static version := ""
    static dev := false
    static windowed := false
    static forceTest := false
    static selfTest := false

    static Start(args) {
        for arg in args {
            switch arg {
                case "--dev": App.dev := true
                case "--windowed": App.windowed := true
                case "--test-mode": App.forceTest := true
                case "--self-test": App.selfTest := true, App.windowed := true
            }
        }
        Paths.Init()
        OnError(ObjBindMethod(App, "OnUnexpected"))
        Log.Write("starting")
        package := Store.Load(Paths.root "\package.json")
        App.version := package.ok ? package.data["version"] : ""
        try {
            Os.Detect()
            Bridge.Load(Paths.laptop "\bridge-messages.json")
        } catch as e {
            App.Fail(e.Message)
        }
        if !Config.LoadAll()
            App.Fail("quickCast cannot start: " Config.problems[1])
        Setup.FindNode()
        try Opener.WriteConfig()
        catch as e
            Config.problems.Push(e.Message)

        Overlays.Init()
        Keys.Init(ObjBindMethod(Actions, "Event"))
        Keys.Register()
        Keys.SetTestMode(App.forceTest || Json.IsTrue(Config.settings["testMode"]))
        App.Tray()
        OnExit(ObjBindMethod(App, "OnExitApp"))

        try Screen.Create(App.windowed)
        catch as e
            App.Fail("The quickCast screen could not start. WebView2 may be missing: " e.Message)

        Tv.state := Os.DisplayState()
        SetTimer(ObjBindMethod(Tv, "Poll"), 2000)
        SetTimer(ObjBindMethod(BrowserPage, "Track"), 2000)
        Log.Write("ready on " Os.name)

        if App.selfTest {
            SetTimer(() => App.Out("self-test: timed out") || ExitApp(3), -30000)
            Screen.Show(false)
        } else {
            for problem in Config.problems
                Note(problem, 8000)
        }
    }

    static Fail(message) {
        Log.Write("cannot start: " message)
        if App.selfTest {
            App.Out("self-test: " message)
            ExitApp(2)
        }
        MsgBox(message, "quickCast", "Iconx")
        ExitApp(1)
    }

    static Out(text) => FileAppend(text "`n", "*", "UTF-8")

    ; A dialog cannot be answered with the remote, so errors are logged and shown as a note.
    static OnUnexpected(e, mode) {
        Log.Write("error: " e.Message " (" e.What ", " e.File ", line " e.Line ")")
        if App.selfTest {
            App.Out("self-test: error: " e.Message " (" e.What ", line " e.Line ")")
            ExitApp(2)
        }
        try Note("Something went wrong: " e.Message, 8000)
        return 1
    }

    static Tray() {
        try TraySetIcon(Paths.brand "\icon.ico")
        A_IconTip := "quickCast"
        tray := A_TrayMenu
        tray.Delete()
        tray.Add("Open quickCast", (*) => App.Home())
        tray.Add("Setup check", (*) => (Screen.Show(), Screen.Go("setup")))
        tray.Add("Test mode", (*) => App.SaveSetting("testMode", Json.Bool(!Keys.testModeOn)))
        tray.Add()
        tray.Add("Exit", (*) => ExitApp())
        tray.Default := "Open quickCast"
    }

    static OnExitApp(*) {
        Keys.ReleaseAll()
        try Screen.wvc.Close()
        Log.Write("stopped")
    }

    ; Home pressed: open quickCast, then connect the TV.
    static Home() {
        if Screen.IsActive() {
            Screen.Go("home")
            return
        }
        Screen.Show()
        Screen.Go("home")
        App.ConnectAndShow()
    }

    static ConnectAndShow() {
        if !Tv.Connect()
            return
        Os.CloseCastPanel()
        if Config.settings["afterConnect"] = "desktop" {
            Screen.Hide()
            Note("Connected to the TV")
        } else {
            Screen.Show()
            Screen.Go("home")
        }
    }

    static Later(fn) => SetTimer(fn, -1)

    static OnPageMessage(msg) {
        switch msg["type"] {
            case "ready":
                Screen.OnReady()
                if App.selfTest
                    App.StartSelfTest()
            case "openApp":
                found := Config.FindById(Config.apps, msg["id"])
                if IsObject(found)
                    App.Later(() => App.Report(Opener.OpenApp(found), found["name"]))
            case "openBookmark":
                bookmark := Config.FindById(Config.bookmarks, msg["id"])
                if IsObject(bookmark)
                    App.Later(() => App.Report(Opener.OpenUrl(bookmark["url"]), bookmark["title"]))
            case "renameBookmark":
                Library.Rename(msg["id"], msg["title"])
                Screen.SendState()
            case "deleteBookmark":
                Library.Delete(msg["id"])
                Screen.SendState()
            case "runPreset":
                slot := msg["slot"]
                App.Later(() => Presets.Run(slot))
            case "stopPreset":
                Presets.Stop()
            case "savePreset":
                if (problem := Presets.Save(msg["preset"])) != ""
                    Note(problem, 8000)
                Screen.SendState()
            case "saveSetting":
                App.SaveSetting(msg["key"], msg["value"])
            case "runSetupCheck":
                App.Later(() => Screen.Post(Map("type", "setup", "items", Setup.Run())))
            case "applyFix", "undoFix":
                id := msg["id"], token := msg["token"], undo := msg["type"] = "undoFix"
                App.Later(() => App.FinishFix(undo ? Setup.UndoFix(id, token) : Setup.ApplyFix(id, token)))
            case "connectTv":
                App.Later(() => App.ConnectAndShow())
            case "cancelConnect":
                Tv.cancel := true
            case "pickTv":
                App.Later(() => Tv.PickAnother() && App.ConnectAndShow())
            case "disconnectTv":
                App.Later(() => Tv.Disconnect())
            case "continueOnLaptop":
                Tv.SetPhase("idle")
                Screen.Go("home")
            case "showDesktop":
                Screen.Hide()
            case "testButton":
                if Keys.testModeOn
                    msg["phase"] = "down" ? Keys.Down(msg["button"], true) : Keys.Up(msg["button"])
            case "selfTestResult":
                App.FinishSelfTest(msg["result"])
        }
    }

    static Report(result, name) {
        if !result.ok
            Note("Could not open " name ": " result.why, 8000)
    }

    static FinishFix(problem) {
        if problem != ""
            Note(problem, 8000)
        Screen.Post(Map("type", "setup", "items", Setup.Run()))
        Screen.SendState()
    }

    static SaveSetting(key, value) {
        ; Start with Windows lives in the Startup folder, not in settings.json.
        if key = "startWithWindows" {
            if !(value == Json.True || value == Json.False)
                Note("That setting was not changed")
            else if !Startup.Set(Json.IsTrue(value))
                Note("Windows did not accept the change. See the log for details", 8000)
            Screen.SendState()
            return
        }
        s := Config.settings
        old := Json.Stringify(s, "")
        switch key {
            case "displayMode":
                ok := Validate.InList(value, "automatic,castOnly,hdmiOnly")
                if ok
                    s["displayMode"] := value
            case "afterConnect":
                ok := Validate.InList(value, "home,desktop")
                if ok
                    s["afterConnect"] := value
            case "homeHoldMs":
                ok := Validate.IsInt(value, 800, 5000)
                if ok
                    s["homeHoldMs"] := value
            case "mouseSpeed":
                ok := Validate.IsInt(value, 1, 100)
                if ok
                    s["mouse"]["speed"] := value
            case "testMode":
                ok := value == Json.True || value == Json.False
                if ok
                    s["testMode"] := value
            default:
                ok := false
        }
        if !ok {
            Note("That setting was not changed")
            return
        }
        try {
            Config.Save("settings")
        } catch as e {
            Config.settings := Json.Parse(old)
            Note(e.Message, 8000)
        }
        if key = "testMode"
            Keys.SetTestMode(App.forceTest || Json.IsTrue(Config.settings["testMode"]))
        Screen.SendState()
    }

    static State() {
        s := Config.settings
        apps := []
        for item in Config.apps
            apps.Push(Map("id", item["id"], "name", item["name"], "type", item["type"],
                "available", Json.Bool(item["type"] = "web" || Opener.programs.Has(item["id"]))))
        buttons := []
        for id in Config.buttonOrder {
            button := Config.buttons[id]
            entry := Map("id", id, "name", button["name"], "key", button["key"], "press", button["action"]["press"])
            if button["action"].Has("hold")
                entry["hold"] := button["action"]["hold"]
            buttons.Push(entry)
        }
        programs := []
        for program in Config.programs
            programs.Push(Map("id", program["id"], "name", program["name"]))
        return Map(
            "type", "state",
            "version", App.version,
            "os", Os.name,
            "testMode", Json.Bool(Keys.testModeOn),
            "mouseMode", Json.Bool(Mouse.active),
            "tv", Map("cast", Json.Bool(Tv.state.cast), "cable", Json.Bool(Tv.state.cable),
                "phase", Tv.phase, "detail", Tv.detail, "lastTv", Tv.LastName()),
            "settings", Map("displayMode", s["displayMode"], "afterConnect", s["afterConnect"],
                "homeHoldMs", s["homeHoldMs"], "mouseSpeed", s["mouse"]["speed"], "testMode", s["testMode"],
                "startWithWindows", Json.Bool(Startup.IsOn())),
            "apps", apps,
            "bookmarks", Config.bookmarks,
            "presets", Config.presets,
            "buttons", buttons,
            "programs", programs,
            "problems", Config.problems)
    }

    ; --self-test: the screen checks every button on every screen with this laptop's
    ; real files, and sends a few bad messages that the host must ignore.
    static StartSelfTest() {
        loop 3
            Screen.Nav("move.right")
        Screen.Post(Map("type", "selfTest"))
    }

    static FinishSelfTest(result) {
        ok := result.Has("ok") && Json.IsTrue(result["ok"])
        bridgeOk := Bridge.ignored >= 3
        App.Out("self-test: screen " (ok ? "passed" : "FAILED") ", " Bridge.ignored " bad messages ignored by the host")
        App.Out(Json.Stringify(result))
        ; Exit from a timer, not from inside the WebView2 callback, so the process closes cleanly.
        code := ok && bridgeOk ? 0 : 1
        SetTimer(() => ExitApp(code), -200)
    }
}
