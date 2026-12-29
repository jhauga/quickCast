; Connecting and disconnecting the TV, and the note of the last TV used.
; quickCast checks the screens every 2 seconds. When a wireless display appears,
; however it was connected, its name is written to settings.lastTv.

class Tv {
    static state := { cable: false, cast: false, internal: false, count: 0, readable: true, castVot: -1, castTv: "" }
    static phase := "idle"      ; idle, connecting, picking, connected, failed, disconnecting
    static detail := ""
    static pendingName := ""
    static busy := false
    static cancel := false
    static outcome := ""        ; of the last Disconnect: none, done or failed

    static Poll() => Tv.Update(Os.DisplayState())

    static Update(st) {
        if st.cast && !Tv.state.cast
            Tv.OnCastConnected(st)
        changed := st.cast != Tv.state.cast || st.cable != Tv.state.cable
        Tv.state := st
        if changed
            Screen.SendState()
    }

    ; The name comes from the TV's Miracast device, read once as it appears. If there
    ; is none, it is the name quickCast chose, or the one the Cast panel shows.
    static OnCastConnected(st) {
        Log.Write("a wireless display connected, reporting VideoOutputTechnology " st.castVot
            (st.castTv != "" ? ", under a Miracast device" : ", with no Miracast device"))
        name := st.castTv != "" ? Os.TvName(st.castTv) : ""
        if name = ""
            name := Tv.pendingName != "" ? Tv.pendingName : Os.ReadConnectedSinkName()
        if name = "" {
            Log.Write("a wireless display connected, but its name could not be read")
            return
        }
        Tv.Remember(name)
    }

    static Remember(name) {
        Config.settings["lastTv"] := Map("name", name, "connectedAt", NowUtc())
        Log.Write("noted the last TV")
        try Config.Save("settings")
        catch as e
            Note(e.Message, 8000)
    }

    static LastName() {
        last := Config.settings["lastTv"]
        return last is Map ? last["name"] : ""
    }

    ; Whether a TV counts as connected in the current display mode.
    static IsConnected(st := 0) {
        st := st ? st : Os.DisplayState()
        switch Config.settings["displayMode"] {
            case "hdmiOnly": return st.cable
            case "castOnly": return st.cast
        }
        return st.cast || st.cable
    }

    static SetPhase(phase, detail := "") {
        Tv.phase := phase, Tv.detail := detail
        Log.Write("tv: " phase (detail != "" ? " (" detail ")" : ""))
        Screen.Post(Map("type", "connect", "phase", phase, "detail", detail))
    }

    ; Connecting failed or was stopped. The Cast panel is closed if it is still in front, so
    ; the remote's buttons reach the quickCast screen and its choices, not the panel's list.
    static Fail(detail) {
        Os.CloseCastPanel()
        if Screen.IsVisible()
            Screen.Show()
        Tv.SetPhase("failed", detail)
    }

    ; The startup flow from PLAN.md section 6.2. Returns true once a TV is connected.
    static Connect() {
        if Tv.busy
            return false
        Tv.busy := true, Tv.cancel := false
        try {
            st := Os.DisplayState()
            Tv.Update(st)
            if Tv.IsConnected(st) {
                Tv.SetPhase("connected")
                return true
            }
            mode := Config.settings["displayMode"]
            if mode = "hdmiOnly" {
                Tv.Fail("No HDMI cable is connected. Plug one in, or change the display mode in Settings.")
                return false
            }
            timeoutMs := Config.settings["connectTimeoutSeconds"] * 1000
            name := Tv.LastName()
            if name = "" && (name := Os.NewestKnownTv()) != ""
                Log.Write("no TV noted yet: using the TV this laptop cast to most recently")
            if name != "" {
                Tv.SetPhase("connecting", name)
                Tv.pendingName := name
                result := Os.ConnectByName(name, Min(timeoutMs, 15000))
                if !result.ok {
                    Tv.pendingName := ""
                    Tv.Fail(result.why)
                    return false
                }
            } else {
                Tv.SetPhase("picking")
                if !Os.OpenCastPanel() {
                    Tv.Fail("The Cast panel did not open")
                    return false
                }
            }
            ok := Tv.WaitFor(true, name != "" ? timeoutMs : timeoutMs * 4)
            Tv.pendingName := ""
            if ok
                Tv.SetPhase("connected")
            else
                Tv.Fail(Tv.cancel ? "Connecting was stopped" : "No TV connected in time")
            return ok
        } finally {
            Tv.busy := false
        }
    }

    ; Opens the Cast panel so a different TV can be chosen with the remote.
    static PickAnother() {
        if Tv.busy
            return false
        Tv.busy := true, Tv.cancel := false
        try {
            Tv.SetPhase("picking")
            if !Os.OpenCastPanel() {
                Tv.Fail("The Cast panel did not open")
                return false
            }
            ok := Tv.WaitFor(true, Config.settings["connectTimeoutSeconds"] * 4000)
            if ok
                Tv.SetPhase("connected")
            else
                Tv.Fail(Tv.cancel ? "Connecting was stopped" : "No TV connected in time")
            return ok
        } finally {
            Tv.busy := false
        }
    }

    static WaitFor(connected, timeoutMs) {
        deadline := A_TickCount + timeoutMs
        loop {
            st := Os.DisplayState()
            Tv.Update(st)
            if Tv.IsConnected(st) = connected
                return true
            if Tv.cancel || A_TickCount > deadline
                return false
            Sleep(500)
        }
    }

    static EnsureConnected(timeoutMs) => Tv.IsConnected() || Tv.Connect()

    ; The Disconnect tile, the disconnectTv step, and the end of a session: stop showing
    ; on the TV, then wait quietly. outcome is none, done or failed. With announce
    ; false, no note is shown, so the caller can show one of its own.
    static Disconnect(timeoutMs := 15000, announce := true) {
        st := Os.DisplayState()
        if !st.cast && !st.cable {
            Tv.outcome := "none"
            if announce
                Note("No TV is connected")
            Tv.SetPhase("idle")
            return true
        }
        Tv.SetPhase("disconnecting")
        if st.cast {
            result := Os.Disconnect(timeoutMs)
            ok := result.ok
            Log.Write("disconnect by " result.method ": " (ok ? "done" : "still connected"))
        } else {
            Run(A_WinDir "\System32\DisplaySwitch.exe /internal", , "Hide")
            ok := Tv.WaitFor(false, timeoutMs)
        }
        Tv.Update(Os.DisplayState())
        if !ok {
            Tv.outcome := "failed"
            Tv.SetPhase("failed", "The TV is still connected. Press Windows key + K and choose Disconnect.")
            return false
        }
        Tv.outcome := "done"
        Tv.SetPhase("idle")
        if announce
            Note("Disconnected from the TV")
        Screen.Hide()
        return true
    }
}
