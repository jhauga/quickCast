; Loads config/ into memory. The key map, programs.json and services.json are shared files.
; settings, apps, bookmarks, presets and buttons are personal files, created from
; config/examples/ on first run.

class Config {
    static keymap := Map()
    static buttons := Map()      ; id -> button Map from keymap.json
    static buttonOrder := []
    static programs := []
    static settings := Map()
    static apps := []
    static bookmarks := []
    static presets := []
    static custom := Map()       ; place -> button id -> {press, hold, holdMs}, from buttons.json
    static problems := []        ; messages to show on screen

    static PERSONAL := ["settings", "apps", "bookmarks", "presets", "buttons"]

    static Path(name) => Paths.config "\" name ".json"

    ; Returns false if quickCast cannot run, with the reason in Config.problems.
    static LoadAll() {
        Config.problems := []
        keymap := Store.Load(Config.Path("keymap"))
        if !keymap.ok {
            Config.problems.Push("keymap.json " (keymap.missing ? "is missing" : keymap.error))
            return false
        }
        if (errors := Validate.Keymap(keymap.data)).Length {
            Config.problems.Push("keymap.json: " errors[1])
            return false
        }
        Config.keymap := keymap.data
        Config.buttons := Map(), Config.buttonOrder := []
        for button in keymap.data["buttons"] {
            Config.buttons[button["id"]] := button
            Config.buttonOrder.Push(button["id"])
        }

        Config.programs := []
        programs := Store.Load(Config.Path("programs"))
        if programs.ok {
            errors := Validate.Programs(programs.data, Config.buttons, Config.HomeId())
            if errors.Length
                Config.problems.Push("programs.json: " errors[1] ". Buttons use their usual actions.")
            else
                Config.programs := programs.data["programs"]
        } else if !programs.missing {
            Config.problems.Push("programs.json " programs.error ". Buttons use their usual actions.")
        }

        ; AutoHotkey reads names without regard to case, so a variable named services here
        ; would hide the Services class for the whole function.
        Services.Use([], Map())
        loaded := Store.Load(Config.Path("services"))
        if loaded.ok {
            errors := Validate.Services(loaded.data)
            if errors.Length
                Config.problems.Push("services.json: " errors[1] ". The video buttons press no keys.")
            else
                Services.Use(loaded.data["services"], loaded.data["general"])
        } else {
            Config.problems.Push("services.json " (loaded.missing ? "is missing" : loaded.error) ". The video buttons press no keys.")
        }

        for name in Config.PERSONAL
            Config.LoadPersonal(name)
        return true
    }

    static LoadPersonal(name) {
        path := Config.Path(name)
        example := Paths.examples "\" name ".json"
        Store.EnsureFromExample(path, example)
        loaded := Store.Load(path)
        if loaded.ok {
            errors := Validate.%name%(loaded.data)
            if !errors.Length {
                Config.Use(name, loaded.data)
                return
            }
            Store.MarkDamaged(path, "has a problem: " errors[1])
            Config.problems.Push(name ".json has a problem and was kept as it is: " errors[1])
        } else if loaded.damaged {
            Config.problems.Push(name ".json " loaded.error ". It was kept as it is.")
        }
        ; Fall back to the example in memory so quickCast still works.
        fallback := Store.Load(example)
        Config.Use(name, fallback.ok ? fallback.data : Config.Empty(name))
    }

    static Use(name, data) {
        switch name {
            case "settings": Config.settings := data
            case "apps": Config.apps := data["apps"]
            case "bookmarks": Config.bookmarks := data["bookmarks"]
            case "presets": Config.presets := data["presets"]
            case "buttons": Config.custom := data["places"]
        }
    }

    static Empty(name) {
        switch name {
            case "settings":
                return Map("displayMode", "automatic", "afterConnect", "home", "homeHoldMs", 2000,
                    "connectTimeoutSeconds", 30, "mouse", Map("speed", 12, "fastAfterMs", 800),
                    "testMode", Json.False, "lastTv", Json.Null, "restore", Map())
            case "buttons":
                return Map("places", Map())
            default:
                return Map(name, [])
        }
    }

    static Save(name) {
        switch name {
            case "settings": data := Config.settings
            case "apps": data := Map("apps", Config.apps)
            case "bookmarks": data := Map("bookmarks", Config.bookmarks)
            case "presets": data := Map("presets", Config.presets)
            case "buttons": data := Map("places", Config.custom)
        }
        Store.Save(Config.Path(name), data)
    }

    static HomeId() {
        for id, button in Config.buttons
            if button["action"]["press"] = "home"
                return id
        return ""
    }

    static Setting(key) => Config.settings[key]

    static FindById(list, id) {
        for item in list
            if item["id"] = id
                return item
        return ""
    }

    static FindPreset(slot) {
        for preset in Config.presets
            if preset["slot"] = slot
                return preset
        return ""
    }
}
