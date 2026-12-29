; The streaming services in config/services.json, and the key each video action presses
; on the page in front. A service's own documented key comes first, then the general key.

class Services {
    static list := []
    static general := Map()
    static ACTIONS := "playPause,jumpBack,jumpForward,volumeUp,volumeDown,fullScreen,exitFullScreen,nextEpisode,previousEpisode"

    static Use(list, general) {
        Services.list := list
        Services.general := general
    }

    ; The service the page at url belongs to, or "".
    static ForUrl(url) {
        host := BrowserPage.Host(url)
        if host = ""
            return ""
        for service in Services.list
            for name in service["hosts"]
                if name == host
                    return service
        return ""
    }

    ; Whether the address starts with one of its service's video addresses.
    static IsVideoUrl(url) {
        if !IsObject(service := Services.ForUrl(url))
            return false
        for start in service["video"]
            if InStr(url, start) = 1
                return true
        return false
    }

    ; {key, service, documented} for a video action on the page at url, where key is
    ; {send, modifiers} and service is "" for a site with no entry. "" if no key is known.
    static Key(action, url) {
        service := Services.ForUrl(url)
        if IsObject(service) && service["keys"].Has(action)
            return { key: service["keys"][action], service: service, documented: true }
        if Services.general.Has(action)
            return { key: Services.general[action], service: service, documented: false }
        return ""
    }

    static KeyString(found) => Actions.KeyString(found.key["send"], found.key.Has("modifiers") ? found.key["modifiers"] : [])

    ; The home page for the site of url: the service's home page, else the first web app
    ; on the same site, else the site's root. "" if url has no site.
    static HomeFor(url, apps) {
        host := BrowserPage.Host(url)
        if host = ""
            return ""
        if IsObject(service := Services.ForUrl(url))
            return service["home"]
        for item in apps
            if item["type"] = "web" && BrowserPage.Host(item["url"]) == host
                return item["url"]
        RegExMatch(url, "i)^(https?)://(?:[^/?#@]*@)?([^/?#]+)", &m)
        return StrLower(m[1]) "://" m[2] "/"
    }

    ; The name to show for the site of url: its service's name, or the site itself.
    static NameFor(url) {
        if IsObject(service := Services.ForUrl(url))
            return service["name"]
        host := BrowserPage.Host(url)
        return host != "" ? host : "this page"
    }
}
