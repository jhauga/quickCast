; Minimize and Close: what the buttons at the top right of a window do, for the window in
; front. Then quickCast's Home comes forward, without starting a TV connection. On
; quickCast's own screen the screen decides: Close on a Quick Streaming tile closes that
; window, and anything else shows a note. The desktop and the taskbar are never
; minimized or closed.

class FrontWindow {
    ; How long Close waits for the window to go before Home comes forward. A window that
    ; asks a question first, such as whether to save, stays in front so it can be answered.
    static CLOSE_WAIT_MS := 2000

    ; A streaming window gets its picture taken after the pause and before it goes down,
    ; and Home opens with its tile highlighted.
    static Minimize() {
        if FrontWindow.OnQuickCast("minimize")
            return
        hwnd := FrontWindow.Front()
        focus := ""
        if hwnd && !Os.IsShellWindow(hwnd) {
            if FrontWindow.IsBrowser(hwnd) {
                ; The helper pauses only a video that is playing, and never starts one.
                Playback.Ask("pause")
                page := BrowserPage.Read(hwnd)
                if IsObject(Services.ForUrl(page.url)) {
                    Streams.Seen(hwnd, page, FrontWindow.Picture(hwnd))
                    focus := "stream-" Streams.Id(hwnd)
                }
            }
            Os.MinimizeWindow(hwnd)
            Streams.Minimized(hwnd)
            Log.Write("minimize: the window in front")
        }
        FrontWindow.ShowHome(focus)
    }

    ; A blank picture, as a protected video can give, is not kept: the tile then shows the
    ; service's name and the page's title.
    static Picture(hwnd) {
        shot := Os.WindowPicture(hwnd, Streams.PICTURE_WIDTH, Streams.PICTURE_HEIGHT)
        if !IsObject(shot) {
            Log.Write("minimize: no picture of the window could be taken")
            return ""
        }
        if shot.blank {
            Log.Write("minimize: the picture of the window came out blank, so its tile shows the service's name")
            return ""
        }
        return shot.data
    }

    static Close() {
        if FrontWindow.OnQuickCast("close")
            return
        hwnd := FrontWindow.Front()
        if !hwnd || Os.IsShellWindow(hwnd) {
            FrontWindow.ShowHome()
            return
        }
        Os.CloseWindow(hwnd)
        deadline := A_TickCount + FrontWindow.CLOSE_WAIT_MS
        while Os.WindowExists(hwnd) && A_TickCount < deadline
            Sleep(100)
        if Os.WindowExists(hwnd) {
            Log.Write("close: the window in front is still open after " FrontWindow.CLOSE_WAIT_MS " ms")
            FrontWindow.Tell("The window is still open. It may be asking something first", 6000)
            return
        }
        Log.Write("close: the window in front closed")
        FrontWindow.ShowHome()
    }

    static OnQuickCast(button) {
        if !Screen.IsActive()
            return false
        Screen.Post(Map("type", "windowButton", "button", button))
        return true
    }

    ; Brings quickCast's Home screen forward, with the item focus highlighted if given.
    ; Unlike the Home button, it starts no TV connection.
    static ShowHome(focus := "") {
        Screen.Show()
        Screen.Go("home", focus)
    }

    ; The window in front, the default browser test and the note. Tests replace them.
    static Front() => WinExist("A")

    static IsBrowser(hwnd) {
        exe := ""
        try exe := WinGetProcessName(hwnd)
        return exe != "" && exe = Opener.browser.exeName
    }

    static Tell(text, ms := 4000) => Note(text, ms)
}
