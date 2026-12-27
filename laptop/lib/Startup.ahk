; Starting quickCast when you sign in to Windows: a shortcut in your Startup folder.
; The shortcut is the setting, so the switch on screen always shows what Windows will do.
; Turning it off deletes the shortcut, which is the only thing turning it on created.

class Startup {
    static folder := A_Startup

    static Path() => Startup.folder "\quickCast.lnk"

    static IsOn() => FileExist(Startup.Path()) != ""

    ; Returns true when the shortcut now matches what was asked for.
    static Set(on) {
        path := Startup.Path()
        try {
            if on
                FileCreateShortcut(A_AhkPath, path, Paths.laptop, '"' Paths.laptop '\quickCast.ahk"', "quickCast", Paths.brand "\icon.ico")
            else if FileExist(path)
                FileDelete(path)
        } catch as e {
            Log.Write("start with Windows: " e.Message)
        }
        ok := Startup.IsOn() = !!on
        Log.Write("start with Windows " (on ? "on" : "off") (ok ? "" : " failed"))
        return ok
    }
}
