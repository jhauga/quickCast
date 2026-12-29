; The Buttons screen's side of the laptop: what you changed, for each place, kept in
; config/buttons.json, and what each button does in each place, for the screen to show.

class ButtonMap {
    static PLACE_IDS := "everywhere,video,browser"
    static PLACES := [["everywhere", "Everywhere"], ["video", "Streaming video"], ["browser", "Web browser"]]
    ; The block in programs.json that each place stands for.
    static BLOCKS := Map("streamingVideo", "video", "browser", "browser")

    static PlaceOf(program) => ButtonMap.BLOCKS.Get(program["id"], "")

    ; Your change for a button in a place: a Map with press, hold or holdMs, empty if none.
    static Changed(place, id) {
        if Config.custom.Has(place) && Config.custom[place].Has(id)
            return Config.custom[place][id]
        return Map()
    }

    ; Where a button is pressed for a place, as Context.Current gives it.
    static Where(place) {
        if place = "everywhere"
            return { kind: "other" }
        for program in Config.programs
            if ButtonMap.PlaceOf(program) = place
                return { kind: "program", program: program }
        for blockId, name in ButtonMap.BLOCKS
            if name = place
                return { kind: "program", program: Map("id", blockId, "buttons", Map()) }
        return { kind: "other" }
    }

    ; For the screen: each place, and for each button what its press and hold do there,
    ; and which of them you changed.
    static State() {
        list := []
        for place in ButtonMap.PLACES {
            where := ButtonMap.Where(place[1])
            buttons := []
            for id in Config.buttonOrder {
                entry := Actions.Entry(id, where)
                changed := ButtonMap.Changed(place[1], id)
                slots := []
                for slot in ["press", "hold"]
                    if changed.Has(slot)
                        slots.Push(slot)
                buttons.Push(Map("id", id, "press", ButtonMap.Text(entry["press"]),
                    "hold", entry.Has("hold") ? ButtonMap.Text(entry["hold"]) : "", "changed", slots))
            }
            list.Push(Map("id", place[1], "name", place[2], "buttons", buttons))
        }
        return list
    }

    ; An action's name, or "keys:" and the keys of a key press, such as "keys:Shift + Tab".
    static Text(action) {
        if !IsObject(action)
            return action
        modifiers := ""
        if action.Has("modifiers")
            for name in action["modifiers"]
                modifiers .= StrUpper(SubStr(name, 1, 1)) SubStr(name, 2) " + "
        return "keys:" modifiers action["send"]
    }

    ; Returns "" when saved, or why nothing changed. Home's press always opens quickCast.
    static Save(place, id, slot, action) {
        if id = Config.HomeId() && slot = "press"
            return "Home's press always opens quickCast, so it cannot be changed"
        old := Json.Parse(Json.Stringify(Config.custom, ""))
        if !Config.custom.Has(place)
            Config.custom[place] := Map()
        if !Config.custom[place].Has(id)
            Config.custom[place][id] := Map()
        Config.custom[place][id][slot] := action
        return ButtonMap.Store(old, Format("buttons: {1} {2} in {3} is now {4}", id, slot, place, action))
    }

    ; Puts one button in one place back as it was.
    static Restore(place, id) {
        if !Config.custom.Has(place) || !Config.custom[place].Has(id)
            return ""
        old := Json.Parse(Json.Stringify(Config.custom, ""))
        Config.custom[place].Delete(id)
        return ButtonMap.Store(old, "buttons: " id " in " place " is back as it was")
    }

    ; Puts every button in every place back as it was.
    static RestoreAll() {
        old := Json.Parse(Json.Stringify(Config.custom, ""))
        Config.custom := Map("everywhere", Map(), "video", Map(), "browser", Map())
        return ButtonMap.Store(old, "buttons: every button is back as it was")
    }

    static Store(old, what) {
        try Config.Save("buttons")
        catch as e {
            Config.custom := old
            return e.Message
        }
        Log.Write(what)
        return ""
    }
}
