; Asks Windows about the web browser's media session, through
; laptop\os\windows-playback.ps1: whether it plays, and whether it offers pause, next
; and previous. It never asks for play. Every request writes one log line with what the
; session reported and offered. The browser may ignore a request.

class Playback {
    ; The helper's printed answer. Tests replace it.
    static Query(request, program, waitSeconds) => Os.Playback(request, program, waitSeconds)

    ; Returns {session, status, pause, next, previous, result, ms, others}. session is
    ; the session's app id, or "none". result is the helper's word: reported, paused,
    ; done, refused, not-offered, not-playing, never-playing, none or error. It is
    ; no-browser when no default browser is known, and unknown when the helper printed
    ; no result.
    static Ask(request, waitSeconds := 0) {
        program := Opener.browser.exeName
        if Validate.IsExeName(program) {
            answer := Playback.Parse(Playback.Query(request, program, waitSeconds))
        } else {
            answer := Playback.Parse("")
            answer.result := "no-browser"
        }
        Log.Write("playback " request ": " Playback.Describe(answer))
        return answer
    }

    static Parse(text) {
        answer := { session: "none", status: "", pause: false, next: false, previous: false,
            result: "unknown", ms: -1, others: [] }
        for line in StrSplit(text, "`n", "`r") {
            if RegExMatch(line, "^session (\S+) ([a-z]+) pause (yes|no) next (yes|no) previous (yes|no)$", &m) {
                answer.session := m[1], answer.status := m[2]
                answer.pause := m[3] = "yes", answer.next := m[4] = "yes", answer.previous := m[5] = "yes"
            } else if RegExMatch(line, "^other (\S+) ([a-z]+)$", &m) {
                answer.others.Push(m[1] " " m[2])
            } else if RegExMatch(line, "^result ([a-z-]+) (\d+)$", &m) {
                answer.result := m[1], answer.ms := Integer(m[2])
            }
        }
        return answer
    }

    static Describe(answer) {
        if answer.session = "none"
            text := "no session for the browser"
        else
            text := Format("session {1} {2}, offers pause {3}, next {4}, previous {5}", answer.session, answer.status
                , answer.pause ? "yes" : "no", answer.next ? "yes" : "no", answer.previous ? "yes" : "no")
        text .= ", result " answer.result (answer.ms >= 0 ? " after " answer.ms " ms" : "")
        if answer.others.Length {
            others := ""
            for item in answer.others
                others .= (others = "" ? "" : ", ") item
            text .= ", other sessions: " others
        }
        return text
    }
}

; The video addresses quickCast saw in each browser window, for the previous episode on
; a service that offers no other way. Like a browser's history: coming back to an
; address drops what came after it. Kept in memory only.
class Episodes {
    static byWindow := Map()   ; window -> [addresses]
    static MAX := 20

    static Seen(hwnd, url) {
        if !hwnd || !Services.IsVideoUrl(url)
            return
        if !Episodes.byWindow.Has(hwnd) {
            Episodes.Prune()
            Episodes.byWindow[hwnd] := []
        }
        list := Episodes.byWindow[hwnd]
        key := Bookmarklet.PageKey(url)
        for index, address in list {
            if Bookmarklet.PageKey(address) == key {
                list.Length := index
                return
            }
        }
        list.Push(url)
        if list.Length > Episodes.MAX
            list.RemoveAt(1)
    }

    ; The video seen before url in the window, on the same service, or "".
    static Before(hwnd, url) {
        if !Episodes.byWindow.Has(hwnd)
            return ""
        list := Episodes.byWindow[hwnd]
        key := Bookmarklet.PageKey(url)
        for index, address in list
            if Bookmarklet.PageKey(address) == key
                return index > 1 && Services.ForUrl(list[index - 1]) == Services.ForUrl(url) ? list[index - 1] : ""
        return ""
    }

    ; Forgets windows that are gone.
    static Prune() {
        for hwnd in [Episodes.byWindow*]
            if !WinExist("ahk_id " hwnd)
                Episodes.byWindow.Delete(hwnd)
    }
}
