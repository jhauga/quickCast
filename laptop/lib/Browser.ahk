; Reads the address and title of the default browser's page with UI Automation.
; The clipboard is never used. Full screen hides the address bar, so the page's
; document element is read instead, and the last address seen for the same page
; is kept as a fallback.

class BrowserPage {
    static cache := Map()   ; window -> {title, url, at}
    static BROWSER_SUFFIX := "\s+-\s+(?:Microsoft\W*Edge|Google Chrome|Brave|Mozilla Firefox|Opera|Vivaldi)$"

    static Read(hwnd := 0) {
        hwnd := hwnd || WinExist("A")
        cached := BrowserPage.cache.Get(hwnd, 0)
        if cached && A_TickCount - cached.at < 1000
            return cached
        title := "", url := ""
        try {
            doc := UIA.ElementFromHandle(hwnd).FindElement({ Type: "Document" })
            url := doc.Value
            title := doc.Name
        }
        if title = ""
            try title := BrowserPage.CleanTitle(WinGetTitle(hwnd))
        if !Validate.IsHttpUrl(url)
            url := cached && cached.title == title ? cached.url : ""
        page := { title: title, url: url, at: A_TickCount }
        if url != "" {
            BrowserPage.cache[hwnd] := page
            Episodes.Seen(hwnd, url)
        }
        return page
    }

    ; The address and title read at this moment, never an older address kept for a page
    ; with the same title: two episodes of a show can share one. url is "" if unreadable.
    static ReadNow(hwnd) {
        title := "", url := ""
        try {
            doc := UIA.ElementFromHandle(hwnd).FindElement({ Type: "Document" })
            url := doc.Value
            title := doc.Name
        }
        if title = ""
            try title := BrowserPage.CleanTitle(WinGetTitle(hwnd))
        return { title: title, url: Validate.IsHttpUrl(url) ? url : "" }
    }

    ; The default browser's window: the one in front, or else its most recent one,
    ; brought to the front. 0 if the browser has no window.
    static Window() {
        exe := Opener.browser.exeName
        if exe = ""
            return 0
        hwnd := WinExist("A")
        try if WinGetProcessName(hwnd) = exe
            return hwnd
        if !(hwnd := WinExist("ahk_exe " exe))
            return 0
        try WinActivate(hwnd)
        return hwnd
    }

    ; Waits for the default browser's window until the tick count in deadline. A browser
    ; that was closed takes a few seconds to show its first window. 0 if none appeared.
    static WaitWindow(deadline) {
        if Opener.browser.exeName = ""
            return 0
        loop {
            if hwnd := BrowserPage.Window()
                return hwnd
            if A_TickCount >= deadline
                return 0
            Sleep(250)
        }
    }

    ; The site of an http or https address: its host name in lower case, without a port.
    static Host(url) => RegExMatch(url, "i)^https?://(?:[^/?#@]*@)?([^/?#:]+)", &m) ? StrLower(m[1]) : ""

    static SameSite(a, b) => BrowserPage.Host(a) != "" && BrowserPage.Host(a) == BrowserPage.Host(b)

    ; Closes the tab in front of the default browser while it shows a page on the same site
    ; as url, so a site never has two tabs: some streaming sites refuse to play in the second.
    ; Only the tab in front is closed, at most MAX_CLOSE times, and only while the browser's
    ; window is the active one, so Ctrl+W reaches nothing else. Returns how many it closed.
    static MAX_CLOSE := 3

    static CloseSameSite(url) {
        exe := Opener.browser.exeName
        closed := 0
        loop BrowserPage.MAX_CLOSE {
            if exe = "" || !(hwnd := WinExist("ahk_exe " exe))
                break
            if !BrowserPage.SameSite(BrowserPage.ReadNow(hwnd).url, url)
                break
            try WinActivate(hwnd)
            if !WinWaitActive("ahk_id " hwnd, , 2)
                break
            ; Read again now that the window is in front: a covered window can report an older page.
            Sleep(150)
            page := BrowserPage.ReadNow(hwnd)
            if !BrowserPage.SameSite(page.url, url)
                break
            SendInput("^w")
            closed += 1
            gone := A_TickCount + 3000
            while A_TickCount < gone {
                Sleep(150)
                if !WinExist("ahk_id " hwnd) || BrowserPage.ReadNow(hwnd).url != page.url
                    break
            }
        }
        if closed
            Log.Write("closed " closed " tab" (closed = 1 ? "" : "s") " on the same site before opening the page")
        return closed
    }

    ; Puts text into the address bar of the browser window hwnd with UI Automation's
    ; ValuePattern and presses Enter in that window only. The bar is looked for until
    ; waitMs has passed: it comes back a moment after the window leaves full screen.
    ; Returns {ok, why}.
    static TypeAddress(hwnd, text, waitMs := 0) {
        deadline := A_TickCount + waitMs
        loop {
            try {
                bar := UIA.ElementFromHandle(hwnd).FindElement({ Type: "Edit", Name: "Address and search bar" })
            } catch as e {
                if A_TickCount >= deadline
                    return { ok: false, why: "the browser's address bar could not be used: " e.Message }
                Sleep(200)
                continue
            }
            try {
                bar.Value := text
                ControlSend("{Enter}", , "ahk_id " hwnd)
            } catch as e {
                return { ok: false, why: "the browser's address bar could not be used: " e.Message }
            }
            return { ok: true, why: "" }
        }
    }

    ; Edge titles end with the profile name, then the browser name.
    static CleanTitle(title) {
        if RegExMatch(title, "^(.*?)\s+-\s+(?:[^-]+?\s+-\s+)?Microsoft\W*Edge$", &m)
            title := m[1]
        else
            title := RegExReplace(title, BrowserPage.BROWSER_SUFFIX)
        return RegExReplace(title, "\s+and \d+ more pages?$")
    }

    ; Runs every 2 seconds so the address is known before a video goes full screen, and
    ; keeps the Quick Streaming list up to date.
    static Track() {
        try {
            if Opener.browser.exeName != "" && WinGetProcessName("A") = Opener.browser.exeName {
                hwnd := WinExist("A")
                Streams.Seen(hwnd, BrowserPage.Read(hwnd))
            }
        }
        Streams.Sweep()
    }
}

class Library {
    static SaveCurrentPage() {
        hwnd := WinExist("A")
        exe := ""
        try exe := WinGetProcessName(hwnd)
        if exe = "" || exe != Opener.browser.exeName {
            Note("Bookmark saves the page open in your web browser")
            return
        }
        page := BrowserPage.Read(hwnd)
        if page.url = "" {
            Note("Leave full screen, then press Bookmark again")
            return
        }
        title := Library.CleanText(page.title, 200)
        bookmark := Map("id", Library.NewId(), "title", title != "" ? title : SubStr(page.url, 1, 200),
            "url", page.url, "savedAt", NowUtc())
        Config.bookmarks.InsertAt(1, bookmark)
        try {
            Config.Save("bookmarks")
            Note("Bookmark saved: " bookmark["title"])
        } catch as e {
            Config.bookmarks.RemoveAt(1)
            Note(e.Message, 8000)
        }
        Screen.SendState()
    }

    ; The play bookmark: the page Preset 1 opens. Saved as the bookmark with this id,
    ; in its old place, or first if it is new.
    static PLAY := "playBookmark"

    static SetPlay(title, url) {
        if !Validate.IsHttpUrl(url)
            return "only http and https addresses can be the play bookmark"
        title := Library.CleanText(title, 200)
        bookmark := Map("id", Library.PLAY, "title", title != "" ? title : SubStr(url, 1, 200), "url", url, "savedAt", NowUtc())
        old := Config.bookmarks.Clone()
        for index, existing in Config.bookmarks {
            if existing["id"] == Library.PLAY {
                Config.bookmarks[index] := bookmark
                bookmark := ""
                break
            }
        }
        if IsObject(bookmark)
            Config.bookmarks.InsertAt(1, bookmark)
        try Config.Save("bookmarks")
        catch as e {
            Config.bookmarks := old
            return e.Message
        }
        Screen.SendState()
        return ""
    }

    static CleanText(text, max) {
        text := Trim(RegExReplace(text, "[\x00-\x1F\x7F]+", " "))
        return SubStr(RegExReplace(text, "\s{2,}", " "), 1, max)
    }

    static NewId() {
        loop {
            id := "b" FormatTime(A_NowUTC, "yyyyMMddHHmmss") A_MSec (A_Index > 1 ? A_Index : "")
            if !IsObject(Config.FindById(Config.bookmarks, id))
                return id
        }
    }

    static Rename(id, title) {
        bookmark := Config.FindById(Config.bookmarks, id)
        title := Library.CleanText(title, 200)
        if !IsObject(bookmark) || title = ""
            return false
        old := bookmark["title"]
        bookmark["title"] := title
        try Config.Save("bookmarks")
        catch as e {
            bookmark["title"] := old
            Note(e.Message, 8000)
            return false
        }
        return true
    }

    static Delete(id) {
        for index, bookmark in Config.bookmarks {
            if bookmark["id"] == id {
                Config.bookmarks.RemoveAt(index)
                try Config.Save("bookmarks")
                catch as e {
                    Config.bookmarks.InsertAt(index, bookmark)
                    Note(e.Message, 8000)
                    return false
                }
                return true
            }
        }
        return false
    }
}

; Runs the bookmarklet in config/bookmarklet.txt on the page in the default browser, by
; putting its text in the address bar with UI Automation and pressing Enter in that
; window only. A bookmarklet runs on the page that is open, so this cannot open a
; javascript: address in a new page, and to-explorer still refuses those.
; With filterBadge, the bookmarklet is a filter that shows the badge below once it is on.
; Such a filter turns itself off when run a second time, so it runs only if its badge is
; not on the page yet, and the step fails if the badge never appears.
class Bookmarklet {
    static MAX := 200000
    static BADGE := "Profanity filter on"
    static BADGE_BUTTON := "i)^(Open|Fold) the profanity filter, muted \d+ times?$"
    static CAPTIONS_HINT := "Turn captions on (CC) so the filter can read them."

    static Path() => Paths.config "\bookmarklet.txt"

    ; {ok, text, why}. The text is passed on exactly as the file holds it, so an escape
    ; such as %27 reaches the browser, which turns it into a quote mark.
    static Load() {
        path := Bookmarklet.Path()
        if !FileExist(path)
            return { ok: false, text: "", why: "there is no config\bookmarklet.txt. See docs\play-with-a-filter.md" }
        try text := FileRead(path, "UTF-8-RAW")
        catch as e
            return { ok: false, text: "", why: "config\bookmarklet.txt cannot be read: " e.Message }
        return { ok: Bookmarklet.Problem(text) = "", text: text, why: Bookmarklet.Problem(text) }
    }

    static Problem(text) {
        if SubStr(text, 1, 11) !== "javascript:"
            return "config\bookmarklet.txt must start with javascript:"
        if StrLen(text) > Bookmarklet.MAX
            return "config\bookmarklet.txt is longer than " Bookmarklet.MAX " characters"
        if RegExMatch(text, "[\r\n]")
            return "config\bookmarklet.txt must be one line"
        return ""
    }

    ; Whether one of the names UI Automation reads on a page is the filter's badge.
    static IsBadge(name) => name == Bookmarklet.BADGE || RegExMatch(name, Bookmarklet.BADGE_BUTTON)

    static BadgeOn(root) {
        for name in [Bookmarklet.BADGE, "the profanity filter, muted"] {
            try {
                el := root.FindElement({ Name: name, mm: name == Bookmarklet.BADGE ? 3 : 2 })
                if Bookmarklet.IsBadge(el.Name)
                    return true
            }
        }
        return false
    }

    static HintShown(root) {
        try return root.FindElement({ Name: Bookmarklet.CAPTIONS_HINT }) != ""
        return false
    }

    ; The address without its query or fragment: a page keeps it while it loads, and
    ; often adds to the rest.
    static PageKey(url) => RegExReplace(url, "[?#].*$")

    ; Returns {ok, why}. With expectUrl, the page just opened, it waits for that page, so
    ; an earlier page that already has the badge is not taken for it. With filterBadge it
    ; also waits for the filter's badge, and leaves a page that already has it alone.
    static Run(timeoutMs, expectUrl := "", filterBadge := false) {
        loaded := Bookmarklet.Load()
        if !loaded.ok
            return { ok: false, why: loaded.why }
        deadline := A_TickCount + timeoutMs
        ; The browser may still be starting: the page was opened a moment ago.
        if !(hwnd := BrowserPage.WaitWindow(deadline))
            return { ok: false, why: "the web browser has no window open" }

        ; Wait for an http or https page that has finished loading.
        want := expectUrl != "" ? Bookmarklet.PageKey(expectUrl) : ""
        loop {
            ; A window that closed, such as the last tab of an earlier page, is looked for again.
            if !WinExist("ahk_id " hwnd) && !(hwnd := BrowserPage.WaitWindow(deadline))
                return { ok: false, why: "the web browser has no window open" }
            page := BrowserPage.ReadNow(hwnd)
            if page.url != "" && (want = "" || InStr(page.url, want) = 1) && Bookmarklet.Loaded(hwnd)
                break
            if A_TickCount > deadline
                return { ok: false, why: want != "" ? "the page did not finish opening" : "no web page finished loading in the browser" }
            Sleep(500)
        }
        root := UIA.ElementFromHandle(hwnd)
        if filterBadge && Bookmarklet.BadgeOn(root) {
            Log.Write("bookmarklet: its badge is already on the page, so it was not run again")
            return { ok: true, why: "" }
        }
        typed := BrowserPage.TypeAddress(hwnd, loaded.text)
        if !typed.ok
            return typed
        Log.Write("bookmarklet: run on the page")
        if !filterBadge
            return { ok: true, why: "" }
        loop {
            Sleep(250)
            if Bookmarklet.BadgeOn(root)
                break
            if A_TickCount > deadline
                return { ok: false, why: "the filter did not start: its badge, " Bookmarklet.BADGE ", never appeared, so the filter is off" }
        }
        ; The filter asks for captions after 4 seconds without any.
        hintBy := A_TickCount + 5000
        while A_TickCount < hintBy {
            if Bookmarklet.HintShown(root) {
                Note("Turn captions on (CC) in the player, so the filter can hear the words", 10000)
                break
            }
            Sleep(500)
        }
        return { ok: true, why: "" }
    }

    ; Once a page has loaded, Chrome shows its Reload button and Edge its Refresh button,
    ; in place of the button that stops loading.
    static Loaded(hwnd) {
        root := UIA.ElementFromHandle(hwnd)
        for name in ["Reload", "Refresh"] {
            try {
                root.FindElement({ Type: "Button", Name: name })
                return true
            }
        }
        return false
    }
}
