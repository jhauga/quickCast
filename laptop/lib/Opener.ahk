; Opens web pages and programs, only through to-explorer and always with --no-exec.

class Opener {
    static configPath := ""
    static browser := { progId: "", exe: "", exeName: "" }
    static programs := Map()   ; app id -> full path of an allowed program
    static dryRun := false     ; plan without opening anything, for tests

    ; Writes the to-explorer config: the default browser, and the programs on the app list.
    static WriteConfig() {
        Opener.browser := Os.DefaultBrowser()
        Opener.programs := Map()
        allowed := []
        for item in Config.apps {
            if item["type"] != "program"
                continue
            full := Os.ResolveProgram(item["path"])
            if full = "" {
                Log.Write("program not found for app " item["id"] ": " item["path"])
                continue
            }
            Opener.programs[item["id"]] := full
            allowed.Push(full)
        }
        browser := Map("command", Opener.browser.exe != "" ? Opener.browser.exe : "msedge",
            "args", [], "profilesDir", "auto", "profileArg", "--profile-directory")
        settings := Map("browser", browser, "runBinaries", allowed, "allowExec", Json.False,
            "defaultUrlScheme", "https", "overrides", Map())
        Opener.configPath := Paths.data "\to-explorer.config.json"
        Store.Save(Opener.configPath, settings)
    }

    static OpenUrl(url, timeoutSeconds := 20) {
        if !Validate.IsHttpUrl(url)
            return { ok: false, why: "only http and https addresses can open" }
        ; A tab in front on the same site is closed first, so the site has one tab, not two.
        if !Opener.dryRun
            BrowserPage.CloseSameSite(url)
        return Opener.Run(["--chrome", url], timeoutSeconds)
    }

    static OpenApp(item, timeoutSeconds := 20) {
        if item["type"] = "web"
            return Opener.OpenUrl(item["url"], timeoutSeconds)
        if !Opener.programs.Has(item["id"])
            return { ok: false, why: item["name"] " was not found on this laptop" }
        return Opener.Run([Opener.programs[item["id"]]], timeoutSeconds)
    }

    static Run(args, timeoutSeconds) {
        node := Setup.nodePath
        if node = ""
            return { ok: false, why: "Node.js was not found. Run the setup check" }
        stamp := A_TickCount "-" Random(1000, 9999)
        request := Paths.data "\open-" stamp ".json"
        result := Paths.data "\opened-" stamp ".json"
        Store.Save(request, Map("config", Opener.configPath, "args", args, "dryRun", Json.Bool(Opener.dryRun)))
        try {
            Run('"' node '" "' Paths.toExplorerRun '" "' request '" "' result '"', Paths.root, "Hide", &pid)
            ProcessWaitClose(pid, timeoutSeconds)
            if ProcessExist(pid) {
                ProcessClose(pid)
                return { ok: false, why: "opening took longer than " timeoutSeconds " seconds" }
            }
            loaded := Store.Load(result)
            if !loaded.ok
                return { ok: false, why: "to-explorer gave no result" }
            ok := Json.IsTrue(loaded.data["ok"])
            return { ok: ok, why: ok ? "" : loaded.data["error"] }
        } finally {
            try FileDelete(request)
            try FileDelete(result)
            Store.Forget(result)
        }
    }
}
