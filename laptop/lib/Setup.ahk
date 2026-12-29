; The setup check from PLAN.md section 6.7. It reads what quick connecting depends on.
; A Windows setting is changed only after the owner confirms on screen, and its
; previous value is stored in settings.restore first, so the change can be undone.

class Setup {
    static nodePath := ""
    static nodeVersion := ""
    static tokens := Map()
    static LID_NAMES := Map(0, "Do nothing", 1, "Sleep", 2, "Hibernate", 3, "Shut down")

    static FindNode() {
        found := Os.FindNode()
        Setup.nodePath := found.found ? found.path : ""
        Setup.nodeVersion := found.version
        return found
    }

    static NodeIsNewEnough(version) {
        if !RegExMatch(version, "^v?(\d+)\.(\d+)", &m)
            return false
        major := Integer(m[1]), minor := Integer(m[2])
        return major > 18 || (major = 18 && minor >= 17)
    }

    static Token(key) {
        token := Format("{:08x}{:08x}", Random(0, 0x7FFFFFFF), Random(0, 0x7FFFFFFF))
        Setup.tokens[key] := token
        return token
    }

    static Item(id, label, status, detail, action := "") {
        item := Map("id", id, "label", label, "status", status, "detail", detail)
        if IsObject(action)
            item["action"] := action
        return item
    }

    static Run() {
        Setup.tokens := Map()
        items := []

        support := Os.WirelessDisplaySupport()
        items.Push(Setup.Item("wirelessDisplay", "Wireless display",
            support = "yes" ? "pass" : support = "no" ? "fix" : "info",
            support = "yes" ? "This laptop can cast to a TV"
            : support = "no" ? "This laptop cannot cast. Use an HDMI cable"
            : "Windows did not say whether this laptop can cast"))

        bluetooth := Os.BluetoothState()
        items.Push(Setup.Item("bluetooth", "Bluetooth",
            bluetooth = "on" ? "pass" : bluetooth = "unknown" ? "info" : "fix",
            bluetooth = "on" ? "On, so the remote can connect"
            : bluetooth = "off" ? "Off. Turn it on in Settings, Bluetooth & devices"
            : bluetooth = "none" ? "No Bluetooth was found on this laptop"
            : "Windows did not say whether Bluetooth is on"))

        node := Setup.FindNode()
        nodeOk := node.found && Setup.NodeIsNewEnough(node.version)
        items.Push(Setup.Item("node", "Node.js", nodeOk ? "pass" : "fix",
            nodeOk ? "Version " LTrim(node.version, "v")
            : node.found ? "Version " node.version " is too old. Install 18.17 or newer from nodejs.org"
            : "Not found. Install it from nodejs.org, then restart quickCast"))

        items.Push(Setup.ToExplorerItem(nodeOk))

        browser := Opener.browser
        items.Push(Setup.Item("defaultBrowser", "Default browser", browser.exeName != "" ? "pass" : "fix",
            browser.exeName != "" ? browser.exeName " opens web pages and streaming services"
            : "No default browser was found. Choose one in Settings, Apps, Default apps"))

        items.Push(Setup.LidItem())

        name := Tv.LastName()
        items.Push(Setup.Item("lastTv", "Last TV", name != "" ? "pass" : "info",
            name != "" ? name : "None noted yet. Connect once with Windows key + K"))
        return items
    }

    ; to-explorer passes only after a test run: quickCast asks it to plan opening a page, the
    ; way it opens every page, and nothing opens. The files being there is not enough, as the
    ; helper can be in place and still give no result. Without a usable Node.js there is
    ; nothing to run, and the Node.js line already says so.
    static TEST_PAGE := "https://example.com/"

    static ToExplorerItem(nodeOk) {
        if !FileExist(Paths.toExplorerCli)
            return Setup.Item("toExplorer", "to-explorer", "fix", "Not installed. Run npm install in the quickCast folder")
        loaded := Store.Load(Paths.root "\node_modules\to-explorer\package.json")
        version := "Version " (loaded.ok ? loaded.data["version"] : "")
        if !nodeOk
            return Setup.Item("toExplorer", "to-explorer", "pass", version)
        result := { ok: false, why: "" }
        was := Opener.dryRun
        Opener.dryRun := true
        try
            result := Opener.Run(["--chrome", Setup.TEST_PAGE], 10)
        catch as e
            result := { ok: false, why: e.Message }
        finally
            Opener.dryRun := was
        if result.ok
            return Setup.Item("toExplorer", "to-explorer", "pass", version)
        return Setup.Item("toExplorer", "to-explorer", "fix", version ", but a test run failed: " result.why)
    }

    static LidItem() {
        lid := Os.LidAction()
        restore := Config.settings["restore"]
        undo := restore.Has("lidActionPluggedIn")
        if !lid.readable
            return Setup.Item("lidAction", "Closing the lid", "info", "Windows did not report this setting")
        plugged := Setup.LID_NAMES.Get(lid.ac, "Unknown"), battery := Setup.LID_NAMES.Get(lid.dc, "Unknown")
        detail := "Plugged in: " plugged ". On battery: " battery "."
        if lid.ac = 0 {
            action := ""
            if undo {
                previous := Setup.LID_NAMES.Get(restore["lidActionPluggedIn"]["previous"], "the old value")
                action := Map("kind", "undo", "label", "Undo: set back to " previous,
                    "confirm", "When plugged in, closing the lid will " StrLower(previous) " again.",
                    "token", Setup.Token("lidAction-undo"))
            }
            return Setup.Item("lidAction", "Closing the lid", "pass", detail " The laptop stays awake when closed.", action)
        }
        action := Map("kind", "fix", "label", "Keep the laptop awake when closed",
            "confirm", "Change 'Closing the lid while plugged in' from " plugged " to Do nothing? You can undo this here.",
            "token", Setup.Token("lidAction-fix"))
        return Setup.Item("lidAction", "Closing the lid", "fix", detail " The laptop sleeps when closed while plugged in.", action)
    }

    static TakeToken(key, token) {
        if !Setup.tokens.Has(key) || Setup.tokens[key] !== token
            return false
        Setup.tokens.Delete(key)
        return true
    }

    ; Returns "" when done, or what went wrong.
    static ApplyFix(id, token) {
        if id != "lidAction" || !Setup.TakeToken(id "-fix", token)
            return "That change was not confirmed on screen"
        lid := Os.LidAction()
        if !lid.readable
            return "Windows did not report the lid setting"
        if lid.ac = 0
            return ""
        restore := Config.settings["restore"]
        restore["lidActionPluggedIn"] := Map("previous", lid.ac, "changedAt", NowUtc())
        try Config.Save("settings")
        catch as e {
            restore.Delete("lidActionPluggedIn")
            return e.Message
        }
        if !Os.SetLidAction(0) {
            restore.Delete("lidActionPluggedIn")
            try Config.Save("settings")
            return "Windows did not accept the change. Use Control Panel, Power Options, Choose what closing the lid does"
        }
        Log.Write("lid action plugged in: " lid.ac " -> 0")
        return ""
    }

    static UndoFix(id, token) {
        if id != "lidAction" || !Setup.TakeToken(id "-undo", token)
            return "That change was not confirmed on screen"
        restore := Config.settings["restore"]
        if !restore.Has("lidActionPluggedIn")
            return "There is nothing to undo"
        previous := restore["lidActionPluggedIn"]["previous"]
        if !Os.SetLidAction(previous)
            return "Windows did not accept the change"
        restore.Delete("lidActionPluggedIn")
        try Config.Save("settings")
        catch as e
            return e.Message
        Log.Write("lid action plugged in restored to " previous)
        return ""
    }
}
