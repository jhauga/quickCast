; Quick Streaming: the web browser's windows that show a streaming service, minimized or
; not, with a small picture taken when Minimize was pressed. The list and its pictures
; stay in memory. A picture is never written to a file or to the log.

class Streams {
    static list := Map()   ; window -> {hwnd, service, title, url, minimized, picture, sent, order}
    static counter := 0
    static PICTURE_WIDTH := 320
    static PICTURE_HEIGHT := 180

    static Id(hwnd) => "w" hwnd

    ; The entry for a stream id from the screen, or "".
    static FromId(id) {
        if IsObject(id) || !RegExMatch(id, "^w(\d{1,12})$", &m)
            return ""
        return Streams.list.Get(Integer(m[1]), "")
    }

    ; A browser window seen showing page {title, url}: added or updated while the page is
    ; on a streaming service, and taken off the list once it shows another site. A
    ; picture given here replaces the window's picture.
    static Seen(hwnd, page, picture := "") {
        service := Services.ForUrl(page.url)
        if !IsObject(service) {
            if page.url != "" && Streams.list.Has(hwnd)
                Streams.Remove(hwnd, "its page left the streaming service")
            return
        }
        changed := false
        if !Streams.list.Has(hwnd) {
            Streams.counter += 1
            Streams.list[hwnd] := { hwnd: hwnd, service: "", title: "", url: "", minimized: false, picture: "", sent: false, order: Streams.counter }
            Log.Write("quick streaming: a " service["name"] " window was added")
            changed := true
        }
        entry := Streams.list[hwnd]
        title := Library.CleanText(page.title, 200)
        if entry.service != service["name"] || entry.title != title || entry.url != page.url
            changed := true
        entry.service := service["name"], entry.title := title, entry.url := page.url
        if picture != "" {
            entry.picture := picture, entry.sent := false
            changed := true
        }
        if changed
            Streams.Changed()
    }

    ; After the window was minimized: it moves to the front of the row.
    static Minimized(hwnd) {
        if !Streams.list.Has(hwnd)
            return
        Streams.counter += 1
        entry := Streams.list[hwnd]
        entry.minimized := true, entry.order := Streams.counter
        Streams.Changed()
    }

    ; Runs with the browser check every 2 seconds: drops windows that are gone, and notes
    ; which are minimized.
    static Sweep() {
        changed := false
        for hwnd in [Streams.list*] {
            entry := Streams.list[hwnd]
            if !Os.WindowExists(hwnd) {
                Streams.list.Delete(hwnd)
                Log.Write("quick streaming: a " entry.service " window is gone")
                changed := true
                continue
            }
            minimized := Os.IsMinimized(hwnd)
            if minimized != entry.minimized
                entry.minimized := minimized, changed := true
        }
        if changed
            Streams.Changed()
    }

    static Remove(hwnd, why) {
        entry := Streams.list[hwnd]
        Streams.list.Delete(hwnd)
        Log.Write("quick streaming: a " entry.service " window was taken off, as " why)
        Streams.Changed()
    }

    static Changed() {
        Screen.SendState()
        Streams.SendPictures()
    }

    ; Newest first: the window minimized last leads the row.
    static Ordered() {
        entries := []
        for hwnd, entry in Streams.list
            entries.Push(entry)
        loop entries.Length - 1 {
            loop entries.Length - A_Index {
                if entries[A_Index].order < entries[A_Index + 1].order {
                    swap := entries[A_Index]
                    entries[A_Index] := entries[A_Index + 1]
                    entries[A_Index + 1] := swap
                }
            }
        }
        return entries
    }

    ; For the state message. The pictures travel in messages of their own.
    static State() {
        list := []
        for entry in Streams.Ordered()
            list.Push(Map("id", Streams.Id(entry.hwnd), "service", entry.service, "title", entry.title,
                "minimized", Json.Bool(entry.minimized), "picture", Json.Bool(entry.picture != "")))
        return list
    }

    ; Sends each picture the screen does not have yet, in a streamPicture message.
    static SendPictures() {
        if !Screen.ready
            return
        for hwnd, entry in Streams.list {
            if entry.picture = "" || entry.sent
                continue
            Screen.Post(Map("type", "streamPicture", "id", Streams.Id(hwnd), "picture", entry.picture))
            entry.sent := true
        }
    }

    ; The screen started again, so it has no pictures.
    static OnScreenReady() {
        for hwnd, entry in Streams.list
            entry.sent := false
        Streams.SendPictures()
    }

    ; OK on a tile: the window comes back, full screen, with the service's own full screen
    ; key on a video page and F11 elsewhere. The key does not start the video.
    static Open(id) {
        entry := Streams.FromId(id)
        if !IsObject(entry) {
            Streams.Tell("That window is no longer open")
            return
        }
        Os.RestoreWindow(entry.hwnd)
        if !Streams.WaitFront(entry.hwnd) {
            Streams.Tell("The " entry.service " window did not come to the front")
            return
        }
        found := Services.IsVideoUrl(entry.url) ? Services.Key("fullScreen", entry.url) : ""
        Streams.FullScreen(IsObject(found) && !found.key.Has("modifiers") ? found.key["send"] : "")
        Log.Write("quick streaming: a " entry.service " window was brought back")
        entry.minimized := false
        Screen.SendState()
    }

    ; Close on a tile: the window is asked to close, as its own Close button does.
    static Close(id) {
        entry := Streams.FromId(id)
        if !IsObject(entry)
            return
        Os.CloseWindow(entry.hwnd)
        Streams.Remove(entry.hwnd, "Close was pressed on its tile")
    }

    ; window.restore: the window minimized last comes back, as OK on its tile does.
    static RestoreLast() {
        for entry in Streams.Ordered() {
            if entry.minimized {
                Streams.Open(Streams.Id(entry.hwnd))
                return
            }
        }
        Streams.Tell("No streaming window is minimized")
    }

    ; Tests replace these three.
    static WaitFront(hwnd) => WinWaitActive("ahk_id " hwnd, , 2) != 0
    static FullScreen(key) => Video.EnterFullScreen(5000, key)
    static Tell(text) => Note(text)
}
