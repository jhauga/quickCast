; Checks every message from the quickCast screen against laptop/bridge-messages.json.
; A message with an unknown type, a missing or extra field, or a value of the wrong
; kind is ignored and logged.

class Bridge {
    static spec := Map()
    static settingKeys := ""
    static ignored := 0

    static Load(path) {
        loaded := Store.Load(path)
        if !loaded.ok
            throw Error("bridge-messages.json " (loaded.missing ? "is missing" : loaded.error))
        Bridge.spec := loaded.data["messages"]
        names := ""
        for key in loaded.data["settingKeys"]
            names .= (names = "" ? "" : ",") key
        Bridge.settingKeys := names
    }

    ; Returns "" for an allowed message, or why it was ignored.
    static Check(msg) {
        if !(msg is Map) || !msg.Has("type") || IsObject(msg["type"]) || !Bridge.spec.Has(msg["type"])
            return Bridge.Ignore("unknown message")
        fields := Bridge.spec[msg["type"]]
        for name, kind in fields
            if !msg.Has(name) || !Bridge.FieldOk(kind, msg[name])
                return Bridge.Ignore(msg["type"] ": " name " missing or not allowed")
        for name in msg
            if name != "type" && !fields.Has(name)
                return Bridge.Ignore(msg["type"] ": unexpected field " name)
        return ""
    }

    static Ignore(why) {
        Bridge.ignored += 1
        Log.Write("ignored a screen message: " why)
        return why
    }

    static FieldOk(kind, value) {
        switch kind {
            case "id": return Validate.IsId(value)
            case "text": return Validate.IsText(value, 200)
            case "url": return Validate.IsHttpUrl(value)
            case "slot": return Validate.IsInt(value, 1, 3)
            case "button": return Validate.IsId(value) && Config.buttons.Has(value)
            case "phase": return Validate.InList(value, "down,up")
            case "settingKey": return Validate.InList(value, Bridge.settingKeys)
            case "settingValue": return !IsObject(value) || value == Json.True || value == Json.False
            case "token": return !IsObject(value) && RegExMatch(value, "^[0-9a-f]{16}$")
            case "preset", "object": return value is Map
            case "place": return Validate.InList(value, ButtonMap.PLACE_IDS)
            case "buttonSlot": return Validate.InList(value, "press,hold")
            case "action": return Validate.IsAction(value)
        }
        return false
    }
}
