; Paths, the log, and safe saving of JSON files.

class Paths {
    static Init(root := "") {
        Paths.laptop := root != "" ? root : RegExReplace(A_LineFile, "\\lib\\[^\\]+$")
        Paths.root := RegExReplace(Paths.laptop, "\\[^\\]+$")
        Paths.config := Paths.root "\config"
        Paths.examples := Paths.config "\examples"
        Paths.gui := Paths.laptop "\gui"
        Paths.brand := Paths.root "\brand"
        Paths.toExplorerCli := Paths.root "\node_modules\to-explorer\dist\cli.js"
        Paths.toExplorerRun := Paths.laptop "\lib\to-explorer-run.mjs"
        Paths.data := EnvGet("LOCALAPPDATA") "\quickCast"
        Paths.webview := Paths.data "\WebView2"
        Paths.log := Paths.data "\quickcast.log"
        DirCreate(Paths.data)
    }
}

class Log {
    static Write(text) {
        try {
            if FileExist(Paths.log) && FileGetSize(Paths.log) > 512 * 1024
                FileMove(Paths.log, Paths.log ".old", 1)
            FileAppend(FormatTime(, "yyyy-MM-dd HH:mm:ss") "  " text "`n", Paths.log, "UTF-8")
        }
    }
}

class Store {
    ; Files that failed to load. They are kept as they are and never overwritten.
    static damaged := Map()

    ; Returns {ok, data} or {ok: false, missing} or {ok: false, damaged, error}.
    static Load(path) {
        if !FileExist(path)
            return { ok: false, missing: true, damaged: false, error: "" }
        try text := FileRead(path, "UTF-8")
        catch as e
            return Store.MarkDamaged(path, "cannot be read (" e.Message ")")
        try data := Json.Parse(text)
        catch JsonError as e
            return Store.MarkDamaged(path, "is not valid JSON: " e.Message)
        Store.Forget(path)
        return { ok: true, missing: false, damaged: false, data: data, error: "" }
    }

    static MarkDamaged(path, why) {
        Store.damaged[path] := why
        Log.Write("damaged file kept: " path " " why)
        return { ok: false, missing: false, damaged: true, error: why }
    }

    static IsDamaged(path) => Store.damaged.Has(path)

    static Forget(path) {
        if Store.damaged.Has(path)
            Store.damaged.Delete(path)
    }

    ; Writes to a temporary file, checks it reads back, then replaces the original.
    ; Throws, and changes nothing, if the original is damaged or the write fails.
    static Save(path, data) {
        if Store.damaged.Has(path)
            throw Error(Store.FileName(path) " is damaged and was kept as it is. Fix or remove it, then restart quickCast.")
        text := Json.Stringify(data) "`n"
        temp := RegExReplace(path, "i)\.json$", ".tmp.json")
        try {
            file := FileOpen(temp, "w", "UTF-8-RAW")
            file.Write(text)
            file.Close()
            Json.Parse(FileRead(temp, "UTF-8"))
            Store.Replace(temp, path)
        } catch as e {
            try FileDelete(temp)
            throw Error("Could not save " Store.FileName(path) ": " e.Message)
        }
    }

    ; A virus scanner or the search indexer can hold a file for a moment after it is
    ; written, and Windows then refuses to replace it. Tries for about a second.
    static Replace(temp, path, tries := 20) {
        Loop {
            try {
                FileMove(temp, path, 1)
                return
            } catch as e {
                if A_Index >= tries
                    throw e
                Store.Pause(50)
            }
        }
    }

    ; Windows' own Sleep, so no hotkey or timer can start another save meanwhile.
    static Pause(ms) => DllCall("Sleep", "UInt", ms)

    ; Copies an example file into place if the personal file does not exist yet.
    ; A damaged personal file is never replaced.
    static EnsureFromExample(path, examplePath) {
        if FileExist(path) || !FileExist(examplePath)
            return false
        FileCopy(examplePath, path, 0)
        Log.Write("created " path " from " examplePath)
        return true
    }

    static FileName(path) => RegExReplace(path, ".*\\")
}

NowUtc() => FormatTime(A_NowUTC, "yyyy-MM-dd'T'HH:mm:ss'Z'")
