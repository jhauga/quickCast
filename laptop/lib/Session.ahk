; Holding Home ends the session: a video that is playing is paused, the web browser is
; closed, then the TV is disconnected, in that order, so no sound moves to the laptop's
; own speakers. The browser is closed even when no TV is connected, and every window
; of the default browser closes, not only the one with the video.

class Session {
    ; How long the browser's windows get to close before the ones left are forced.
    static CLOSE_WAIT_MS := 5000

    static End() {
        Log.Write("session end: started")
        Playback.Ask("pause")
        closed := Session.CloseBrowser()
        Tv.Disconnect(15000, false)
        switch Tv.outcome {
            case "done": result := "Disconnected from the TV"
            case "none": result := "No TV is connected"
            default: result := Tv.detail
        }
        Session.Tell(closed ? "Closed the web browser. " result : result, 6000)
    }

    ; Asks every window of the default browser to close, as its own Close button does,
    ; waits up to CLOSE_WAIT_MS, then ends the program of each window still open. A
    ; browser ended this way offers to restore its pages the next time it opens, so it
    ; is forced only when asking did not work. Returns how many windows there were.
    static CloseBrowser() {
        exe := Opener.browser.exeName
        if !Validate.IsExeName(exe)
            return 0
        windows := Os.WindowsOf(exe)
        if !windows.Length
            return 0
        for hwnd in windows
            Os.CloseWindow(hwnd)
        deadline := A_TickCount + Session.CLOSE_WAIT_MS
        loop {
            open := []
            for hwnd in windows
                if Os.WindowExists(hwnd)
                    open.Push(hwnd)
            if !open.Length || A_TickCount >= deadline
                break
            Sleep(250)
        }
        for hwnd in open
            Os.EndProgramOf(hwnd)
        Log.Write(Format("session end: asked {1} window{2} of {3} to close, {4}", windows.Length, windows.Length = 1 ? "" : "s", exe
            , open.Length ? "and forced " open.Length " still open after " Round(Session.CLOSE_WAIT_MS / 1000, 1) " seconds" : "and all closed"))
        return windows.Length
    }

    ; Shows a note. Tests replace it.
    static Tell(text, ms := 4000) => Note(text, ms)
}
