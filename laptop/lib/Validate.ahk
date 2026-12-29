; Checks on data that quickCast reads from disk or receives from its screen.
; These repeat the safety rules of the JSON schemas in config/schemas/, so a hand-edited
; or damaged file can never open an address or program that is not allowed.

class Validate {
    static ACTIONS := "move.up,move.down,move.left,move.right,select,back,home,tv.connect,tv.disconnect,session.end,window.minimize,window.close,window.restore,"
        . "mouse.toggle,bookmark.save,preset.1,preset.2,preset.3,media.playPause,media.volumeUp,"
        . "media.volumeDown,browser.back,browser.nextTab,video.exitFullScreenThenBack,video.playPause,video.jumpBack,"
        . "video.jumpForward,video.volumeUp,video.volumeDown,video.fullScreen,video.exitFullScreen,video.nextEpisode,"
        . "video.previousEpisode,video.serviceHome,none"
    static KEY_PATTERN := "^([a-z0-9]|Space|Enter|Escape|Tab|Backspace|Up|Down|Left|Right|Home|End|PgUp|PgDn|F([1-9]|1[0-2])|Media_Play_Pause|Volume_Up|Volume_Down|Volume_Mute)$"
    static REMOTE_KEYS := "F13,F14,F15,F16,F17,F18,F19,F20,F21,F22,F23,F24,Media_Play_Pause,Volume_Up,Volume_Down,Volume_Mute,Pause,Browser_Stop"
    static STEPS := "openPage,openBookmark,openApp,waitForWindow,pressKey,fullScreen,toggleFullScreen,checkSubtitles,showMessage,connectTv,disconnectTv,runBookmarklet,savePlayBookmark,pauseWhenPlaying"

    static IsId(value) => !IsObject(value) && RegExMatch(value, "^[a-z][A-Za-z0-9]*$")
    static IsHttpUrl(value) => !IsObject(value) && RegExMatch(value, "^https?://\S+$") && StrLen(value) <= 2048
    static IsExe(value) => !IsObject(value) && RegExMatch(value, "i)^[^<>|?*`"]+\.exe$")
    static IsExeName(value) => !IsObject(value) && RegExMatch(value, "i)^[^\\/:*?`"<>|]+\.exe$")
    static IsText(value, max := 200) => !IsObject(value) && value != "" && StrLen(value) <= max && !RegExMatch(value, "[\x00-\x1F\x7F]")
    static IsInt(value, low, high) => value is Integer && value >= low && value <= high
    static IsAction(value) => !IsObject(value) && Validate.InList(value, Validate.ACTIONS)
    static IsKeyName(value) => !IsObject(value) && RegExMatch(value, Validate.KEY_PATTERN)
    static InList(value, list) => !IsObject(value) && value != "" && InStr("," list ",", "," value ",", true)

    static IsModifiers(value) {
        if !(value is Array) || value.Length > 3
            return false
        seen := Map()
        for name in value {
            if !Validate.InList(name, "ctrl,shift,alt") || seen.Has(name)
                return false
            seen[name] := true
        }
        return true
    }

    ; What a button does in programs.json: an action, or a press and a hold:
    ; {press, hold, holdMs}, with holdMs from 800 to 5000.
    static IsButtonAction(value) {
        if !(value is Map) || !value.Has("press")
            return Validate.IsSingleAction(value)
        for key in value
            if !Validate.InList(key, "press,hold,holdMs")
                return false
        return value.Has("hold") && Validate.IsSingleAction(value["press"]) && Validate.IsSingleAction(value["hold"])
            && (!value.Has("holdMs") || Validate.IsInt(value["holdMs"], 800, 5000))
    }

    ; One action: a name, or {send, modifiers}.
    static IsSingleAction(value) {
        if !IsObject(value)
            return Validate.IsAction(value)
        if !(value is Map) || !value.Has("send") || !Validate.IsKeyName(value["send"])
            return false
        for key in value
            if !Validate.InList(key, "send,modifiers")
                return false
        return !value.Has("modifiers") || Validate.IsModifiers(value["modifiers"])
    }

    static Keymap(data) {
        errors := []
        if !(data is Map) || !data.Has("buttons") || !(data["buttons"] is Array)
            return ["keymap.json has no button list"]
        ids := Map(), keysSeen := Map(), pins := Map(), homes := 0
        for button in data["buttons"] {
            where := "button " A_Index
            if !(button is Map) {
                errors.Push(where " is not an object")
                continue
            }
            for field in ["id", "name", "key", "pin", "action"]
                if !button.Has(field)
                    errors.Push(where " has no " field)
            if errors.Length
                continue
            if !Validate.IsId(button["id"]) || ids.Has(button["id"])
                errors.Push(where ": id missing, badly formed or used twice")
            if !Validate.InList(button["key"], Validate.REMOTE_KEYS) || keysSeen.Has(button["key"])
                errors.Push(where ": key not allowed or used twice")
            if !(button["pin"] is Integer) || pins.Has(button["pin"])
                errors.Push(where ": pin not a number or used twice")
            action := button["action"]
            if !(action is Map) || !action.Has("press") || !Validate.IsAction(action["press"])
                errors.Push(where ": press action not allowed")
            else if action.Has("hold") && !Validate.IsAction(action["hold"])
                errors.Push(where ": hold action not allowed")
            else if action["press"] = "home" {
                homes += 1
                if !action.Has("hold") || action["hold"] != "session.end"
                    errors.Push(where ": Home must end the session when held")
            }
            ids[button["id"]] := true, keysSeen[button["key"]] := true, pins[button["pin"]] := true
        }
        if homes != 1
            errors.Push("exactly one button must open quickCast")
        return errors
    }

    static Programs(data, buttonIds, homeId) {
        errors := []
        if !(data is Map) || !data.Has("programs") || !(data["programs"] is Array)
            return ["programs.json has no program list"]
        for program in data["programs"] {
            where := "program " A_Index
            if !(program is Map) || !program.Has("id") || !program.Has("match") || !program.Has("buttons")
                || !(program["match"] is Map) || !(program["buttons"] is Map) {
                errors.Push(where " is missing id, match or buttons")
                continue
            }
            match := program["match"]
            if !match.Count
                errors.Push(where ": match is empty")
            for key, value in match {
                ok := key = "browser" || key = "video" ? value == Json.True
                    : key = "exe" ? Validate.IsExeName(value)
                    : key = "urlStartsWith" ? Validate.IsHttpUrl(value) || RegExMatch(value, "^https?://$")
                    : key = "titleContains" ? Validate.IsText(value)
                    : false
                if !ok
                    errors.Push(where ": match " key " not allowed")
            }
            for id, action in program["buttons"] {
                if !buttonIds.Has(id)
                    errors.Push(where ": no button " id)
                else if id = homeId
                    errors.Push(where ": Home cannot be changed per program")
                else if !Validate.IsButtonAction(action)
                    errors.Push(where ": action for " id " not allowed")
            }
        }
        return errors
    }

    ; services.json: a key goes in only with the help page it came from and the day it was read.
    static Services(data) {
        if !(data is Map) || !data.Has("services") || !(data["services"] is Array) || !data.Has("general") || !(data["general"] is Map)
            return ["services.json has no service list or no general keys"]
        errors := []
        for action, key in data["general"]
            if !Validate.InList(action, Services.ACTIONS) || !Validate.IsServiceKey(key, false)
                errors.Push("general key for " action " not allowed")
        ids := Map()
        for service in data["services"] {
            where := "service " A_Index
            if !(service is Map) || !service.Has("id") || !Validate.IsId(service["id"]) || ids.Has(service["id"])
                || !service.Has("name") || !Validate.IsText(service["name"], 40) {
                errors.Push(where ": id or name missing, badly formed or used twice")
                continue
            }
            ids[service["id"]] := true
            if !service.Has("hosts") || !(service["hosts"] is Array) || !service["hosts"].Length
                errors.Push(where ": no hosts")
            else
                for host in service["hosts"]
                    if IsObject(host) || !RegExMatch(host, "^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$")
                        errors.Push(where ": host not allowed")
            if !service.Has("home") || !Validate.IsHttpUrl(service["home"])
                errors.Push(where ": home must be an http or https address")
            if !service.Has("video") || !(service["video"] is Array) || !service["video"].Length
                errors.Push(where ": no video addresses")
            else
                for start in service["video"]
                    if !Validate.IsHttpUrl(start)
                        errors.Push(where ": video address not allowed")
            if !service.Has("keys") || !(service["keys"] is Map) {
                errors.Push(where ": no keys")
                continue
            }
            for action, key in service["keys"]
                if !Validate.InList(action, Services.ACTIONS) || !Validate.IsServiceKey(key, true)
                    errors.Push(where ": key for " action " not allowed, or without its source")
            for name in service
                if !Validate.InList(name, "id,name,hosts,home,video,videoSource,keys")
                    errors.Push(where ": unknown field " name)
        }
        return errors
    }

    ; {send, modifiers}, and with documented also source, read and an optional note.
    static IsServiceKey(key, documented) {
        if !(key is Map) || !key.Has("send") || !Validate.IsKeyName(key["send"])
            return false
        if key.Has("modifiers") && !Validate.IsModifiers(key["modifiers"])
            return false
        if documented && (!key.Has("source") || IsObject(key["source"]) || !RegExMatch(key["source"], "^https://\S+$")
            || !key.Has("read") || IsObject(key["read"]) || !RegExMatch(key["read"], "^\d{4}-\d{2}-\d{2}$"))
            return false
        if key.Has("note") && !Validate.IsText(key["note"], 120)
            return false
        for name in key
            if !Validate.InList(name, documented ? "send,modifiers,source,read,note" : "send,modifiers")
                return false
        return true
    }

    static Settings(data) {
        errors := []
        if !(data is Map)
            return ["settings are not an object"]
        rules := Map(
            "displayMode", v => Validate.InList(v, "automatic,castOnly,hdmiOnly"),
            "afterConnect", v => Validate.InList(v, "home,desktop"),
            "homeHoldMs", v => Validate.IsInt(v, 800, 5000),
            "connectTimeoutSeconds", v => Validate.IsInt(v, 5, 120),
            "mouse", v => v is Map && v.Has("speed") && Validate.IsInt(v["speed"], 1, 100)
                && v.Has("fastAfterMs") && Validate.IsInt(v["fastAfterMs"], 0, 5000),
            "testMode", v => v == Json.True || v == Json.False,
            "lastTv", v => v == Json.Null || (v is Map && v.Has("name") && Validate.IsText(v["name"], 256) && v.Has("connectedAt")),
            "restore", v => v is Map
        )
        for key, rule in rules
            if !data.Has(key) || !rule(data[key])
                errors.Push("setting " key " is missing or not allowed")
        for key in data
            if !rules.Has(key)
                errors.Push("unknown setting " key)
        return errors
    }

    ; buttons.json: known places, buttons the key map has, and allowed actions. Home's press
    ; is never changed.
    static Buttons(data) {
        if !(data is Map) || !data.Has("places") || !(data["places"] is Map)
            return ["buttons.json has no places"]
        errors := []
        homeId := Config.HomeId()
        for place, changed in data["places"] {
            if !Validate.InList(place, ButtonMap.PLACE_IDS) || !(changed is Map) {
                errors.Push("unknown place " place)
                continue
            }
            for id, entry in changed {
                if !Config.buttons.Has(id) || !(entry is Map) || !entry.Count {
                    errors.Push(place ": no button " id)
                    continue
                }
                if id = homeId && entry.Has("press")
                    errors.Push(place ": Home's press cannot be changed")
                for key, value in entry {
                    ok := key = "holdMs" ? Validate.IsInt(value, 800, 5000)
                        : Validate.InList(key, "press,hold") && Validate.IsSingleAction(value)
                    if !ok
                        errors.Push(place ": " id " " key " not allowed")
                }
            }
        }
        return errors
    }

    static Apps(data) {
        errors := []
        if !(data is Map) || !data.Has("apps") || !(data["apps"] is Array)
            return ["apps.json has no app list"]
        ids := Map()
        for item in data["apps"] {
            where := "app " A_Index
            if !(item is Map) || !item.Has("id") || !Validate.IsId(item["id"]) || ids.Has(item["id"])
                || !item.Has("name") || !Validate.IsText(item["name"], 40) || !item.Has("type") {
                errors.Push(where ": id, name or type missing or not allowed")
                continue
            }
            ids[item["id"]] := true
            if item["type"] = "web" {
                if !item.Has("url") || !Validate.IsHttpUrl(item["url"])
                    errors.Push(where ": only http and https addresses can open")
            } else if item["type"] = "program" {
                if !item.Has("path") || !Validate.IsExe(item["path"])
                    errors.Push(where ": a program must be an .exe file")
            } else {
                errors.Push(where ": type must be web or program")
            }
        }
        return errors
    }

    static Bookmarks(data) {
        errors := []
        if !(data is Map) || !data.Has("bookmarks") || !(data["bookmarks"] is Array)
            return ["bookmarks.json has no bookmark list"]
        ids := Map()
        for bookmark in data["bookmarks"] {
            if !(bookmark is Map) || !bookmark.Has("id") || !Validate.IsId(bookmark["id"]) || ids.Has(bookmark["id"])
                || !bookmark.Has("title") || !Validate.IsText(bookmark["title"])
                || !bookmark.Has("url") || !Validate.IsHttpUrl(bookmark["url"]) {
                errors.Push("bookmark " A_Index ": id, title or address missing or not allowed")
                continue
            }
            ids[bookmark["id"]] := true
        }
        return errors
    }

    static Presets(data) {
        errors := []
        if !(data is Map) || !data.Has("presets") || !(data["presets"] is Array)
            return ["presets.json has no preset list"]
        slots := Map()
        for preset in data["presets"] {
            for message in Validate.Preset(preset)
                errors.Push(message)
            if preset is Map && preset.Has("slot") {
                if slots.Has(preset["slot"])
                    errors.Push("preset slot " preset["slot"] " is used twice")
                slots[preset["slot"]] := true
            }
        }
        return errors
    }

    static Preset(preset) {
        if !(preset is Map) || !preset.Has("slot") || !Validate.IsInt(preset["slot"], 1, 3)
            return ["a preset has no slot from 1 to 3"]
        where := "preset " preset["slot"]
        if !preset.Has("name") || !Validate.IsText(preset["name"], 40)
            return [where ": name missing or too long"]
        if !preset.Has("steps") || !(preset["steps"] is Array) || preset["steps"].Length < 1 || preset["steps"].Length > 20
            return [where ": needs 1 to 20 steps"]
        errors := []
        for step in preset["steps"]
            if why := Validate.StepProblem(step)
                errors.Push(where ", step " A_Index ": " why)
        return errors
    }

    ; Returns "" for an allowed step, or what is wrong with it.
    static StepProblem(step) {
        if !(step is Map) || !step.Has("do") || !Validate.InList(step["do"], Validate.STEPS)
            return "not an allowed step"
        allowed := Map(
            "openPage", "url", "openBookmark", "bookmark", "openApp", "app",
            "waitForWindow", "titleContains,exe", "pressKey", "key,modifiers",
            "fullScreen", "key", "toggleFullScreen", "key", "checkSubtitles", "", "connectTv", "", "disconnectTv", "",
            "showMessage", "text,seconds", "runBookmarklet", "filterBadge", "savePlayBookmark", "", "pauseWhenPlaying", "key")
        kind := step["do"]
        for key, value in step {
            if key = "do"
                continue
            if key = "timeoutSeconds" && kind != "showMessage" {
                if !Validate.IsInt(value, 1, 120)
                    return "time limit must be 1 to 120 seconds"
                continue
            }
            if !Validate.InList(key, allowed[kind])
                return "unknown field " key
        }
        switch kind {
            case "openPage": return step.Has("url") && Validate.IsHttpUrl(step["url"]) ? "" : "only http and https addresses can open"
            case "openBookmark": return step.Has("bookmark") && Validate.IsId(step["bookmark"]) ? "" : "bookmark id missing"
            case "openApp": return step.Has("app") && Validate.IsId(step["app"]) ? "" : "app id missing"
            case "waitForWindow":
                if !step.Has("titleContains") && !step.Has("exe")
                    return "needs titleContains or exe"
                if step.Has("titleContains") && !Validate.IsText(step["titleContains"])
                    return "titleContains not allowed"
                if step.Has("exe") && !Validate.IsExeName(step["exe"])
                    return "exe not allowed"
            case "pressKey":
                if !step.Has("key") || !Validate.IsKeyName(step["key"])
                    return "key not allowed"
                if step.Has("modifiers") && !Validate.IsModifiers(step["modifiers"])
                    return "modifiers not allowed"
            case "fullScreen", "toggleFullScreen", "pauseWhenPlaying":
                if step.Has("key") && !Validate.IsKeyName(step["key"])
                    return "key not allowed"
            case "runBookmarklet":
                if step.Has("filterBadge") && !(step["filterBadge"] == Json.True || step["filterBadge"] == Json.False)
                    return "filterBadge must be true or false"
            case "showMessage":
                if !step.Has("text") || !Validate.IsText(step["text"])
                    return "message text missing or too long"
                if step.Has("seconds") && !Validate.IsInt(step["seconds"], 1, 60)
                    return "seconds must be 1 to 60"
        }
        return ""
    }
}
