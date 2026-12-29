; The quickCast screen: a borderless window showing laptop/gui/ in WebView2.
; Pages load only from https://quickcast.local/, mapped to laptop/gui/. Any other
; navigation and any new window are blocked, so a streaming site never loads here.

class Screen {
    static HOST := "quickcast.local"
    static ORIGIN := "https://quickcast.local/"
    static gui := ""
    static wvc := ""
    static wv := ""
    static handlers := []
    static ready := false
    static visible := false
    static windowed := false
    static offScreen := false

    ; offScreen puts a windowed screen past the right edge of every monitor: WebView2
    ; runs the page as it does in a window that shows, and nothing shows.
    static Create(windowed := false, offScreen := false) {
        Screen.windowed := windowed
        Screen.offScreen := windowed && offScreen
        g := Gui("-Caption -DPIScale" (windowed ? " +ToolWindow" : ""), "quickCast")
        g.BackColor := "0B1E3A"
        g.OnEvent("Close", (*) => Screen.Hide())
        g.OnEvent("Size", (*) => Screen.Fit())
        Screen.gui := g
        g.Show("Hide " Screen.Geometry())
        Screen.wvc := WebView2.CreateControllerAsync(g.Hwnd, , Paths.webview).await2()
        try Screen.wvc.DefaultBackgroundColor := 0x3A1E0BFF   ; #0B1E3A, opaque
        Screen.wv := Screen.wvc.CoreWebView2
        s := Screen.wv.Settings
        s.AreDevToolsEnabled := App.dev
        s.AreDefaultContextMenusEnabled := App.dev
        s.IsStatusBarEnabled := false
        s.IsZoomControlEnabled := false
        s.AreHostObjectsAllowed := false
        try s.AreBrowserAcceleratorKeysEnabled := App.dev
        Screen.wv.SetVirtualHostNameToFolderMapping(Screen.HOST, Paths.gui, 2)   ; deny cross-origin access
        Screen.handlers.Push(Screen.wv.NavigationStarting(ObjBindMethod(Screen, "OnNavigation")))
        Screen.handlers.Push(Screen.wv.NewWindowRequested(ObjBindMethod(Screen, "OnNewWindow")))
        Screen.handlers.Push(Screen.wv.WebMessageReceived(ObjBindMethod(Screen, "OnMessage")))
        Screen.handlers.Push(Screen.wv.NavigationCompleted(ObjBindMethod(Screen, "OnLoaded")))
        Screen.wv.Navigate(Screen.ORIGIN "index.html")
        Screen.Fit()
    }

    static Geometry() {
        if Screen.offScreen   ; 76 to 78: the left, top and width of all monitors together
            return Format("x{1} y{2} w960 h540", SysGet(76) + SysGet(78) + 200, SysGet(77))
        if Screen.windowed
            return "x0 y0 w960 h540"
        MonitorGet(MonitorGetPrimary(), &left, &top, &right, &bottom)
        return Format("x{1} y{2} w{3} h{4}", left, top, right - left, bottom - top)
    }

    static OnNavigation(sender, args) {
        uri := args.Uri
        if InStr(uri, Screen.ORIGIN) != 1 {
            args.Cancel := true
            Log.Write("blocked navigation away from quickCast")
        }
    }

    static OnLoaded(sender, args) {
        if !args.IsSuccess
            Log.Write("the quickCast screen did not load, error " args.WebErrorStatus)
    }

    static OnNewWindow(sender, args) {
        args.Handled := true
        Log.Write("blocked a new window")
    }

    static OnMessage(sender, args) {
        if InStr(args.Source, Screen.ORIGIN) != 1
            return
        try msg := Json.Parse(args.WebMessageAsJson)
        catch {
            Bridge.Ignore("not JSON")
            return
        }
        if Bridge.Check(msg) != ""
            return
        ; Errors inside a WebView2 callback are otherwise lost, so log them.
        try App.OnPageMessage(msg)
        catch as e
            Log.Write("error handling " msg["type"] ": " e.Message " (" e.What ", line " e.Line ")")
    }

    static OnReady() {
        Screen.ready := true
        Screen.SendState()
    }

    static Post(msg) {
        if !Screen.ready
            return
        try Screen.wv.PostWebMessageAsJson(Json.Stringify(msg, ""))
    }

    static SendState() {
        if Screen.ready
            Screen.Post(App.State())
    }

    static Nav(action) => Screen.Post(Map("type", "nav", "action", action))

    ; focus, if given, is the key of the item to highlight there.
    static Go(screenName, focus := "") => Screen.Post(focus = "" ? Map("type", "go", "screen", screenName)
        : Map("type", "go", "screen", screenName, "focus", focus))

    ; The controller is made while the window is hidden, so WebView2 starts out not
    ; visible and draws nothing until it is told the window is showing.
    static Show(activate := true) {
        Screen.gui.Show(Screen.Geometry() (activate ? "" : " NoActivate"))
        Screen.visible := true
        try Screen.wvc.IsVisible := true
        if activate
            try WinActivate("ahk_id " Screen.gui.Hwnd)
        Screen.Fit()
    }

    static Hide() {
        try Screen.wvc.IsVisible := false
        if Screen.gui
            Screen.gui.Hide()
        Screen.visible := false
    }

    static Fit() {
        try Screen.wvc.Fill()
    }

    static IsVisible() => Screen.visible

    static IsActive() => Screen.gui && Screen.visible && WinActive("ahk_id " Screen.gui.Hwnd)
}
