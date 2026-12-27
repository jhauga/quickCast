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
        if url != ""
            BrowserPage.cache[hwnd] := page
        return page
    }

    ; Edge titles end with the profile name, then the browser name.
    static CleanTitle(title) {
        if RegExMatch(title, "^(.*?)\s+-\s+(?:[^-]+?\s+-\s+)?Microsoft\W*Edge$", &m)
            title := m[1]
        else
            title := RegExReplace(title, BrowserPage.BROWSER_SUFFIX)
        return RegExReplace(title, "\s+and \d+ more pages?$")
    }

    ; Runs every 2 seconds so the address is known before a video goes full screen.
    static Track() {
        try {
            if Opener.browser.exeName != "" && WinGetProcessName("A") = Opener.browser.exeName
                BrowserPage.Read()
        }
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
