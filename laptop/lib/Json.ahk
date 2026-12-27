; Strict JSON reading and writing.
; Objects become Map and arrays become Array. true, false and null become
; Json.True, Json.False and Json.Null, so a file can be written back unchanged.
; Any mistake in the text throws JsonError with its line and column, so a
; damaged file is never mistaken for an empty one.

class JsonError extends Error {
}

class Json {
    class Literal {
        __New(text) => this.Text := text
    }

    static True := Json.Literal("true")
    static False := Json.Literal("false")
    static Null := Json.Literal("null")

    ; Reads a JSON value as a yes or no. Json.False and Json.Null are no.
    static IsTrue(value) => IsObject(value) ? value == Json.True : !!value

    static Bool(flag) => flag ? Json.True : Json.False

    static Parse(text) => Json.Parser(text).Run()

    ; indent "" writes one compact line, for messages to the screen.
    static Stringify(value, indent := "  ", level := 0) {
        if value is Map || value is Array {
            isMap := value is Map
            open := isMap ? "{" : "[", close := isMap ? "}" : "]"
            if !(isMap ? value.Count : value.Length)
                return open close
            pad := Json.Repeat(indent, level + 1)
            sep := indent = "" ? "," : ",`n"
            out := open (indent = "" ? "" : "`n"), first := true
            for key, item in value {
                out .= (first ? "" : sep) pad
                if isMap
                    out .= Json.Quote(String(key)) (indent = "" ? ":" : ": ")
                out .= Json.Stringify(item, indent, level + 1)
                first := false
            }
            return out (indent = "" ? "" : "`n" Json.Repeat(indent, level)) close
        }
        if value is Json.Literal
            return value.Text
        if value is Integer || value is Float
            return String(value)
        if IsObject(value)
            throw TypeError("Json.Stringify cannot write a " Type(value))
        return Json.Quote(value)
    }

    static Quote(text) {
        text := StrReplace(text, "\", "\\")
        text := StrReplace(text, '"', '\"')
        text := StrReplace(text, "`n", "\n")
        text := StrReplace(text, "`r", "\r")
        text := StrReplace(text, "`t", "\t")
        while RegExMatch(text, "[\x00-\x1F]", &m)
            text := StrReplace(text, m[0], Format("\u{:04X}", Ord(m[0])))
        return '"' text '"'
    }

    static Repeat(text, count) {
        out := ""
        loop count
            out .= text
        return out
    }

    static Unescape(text) {
        if !InStr(text, "\")
            return text
        out := "", pos := 1
        while RegExMatch(text, "\\(u[0-9A-Fa-f]{4}|.)", &m, pos) {
            out .= SubStr(text, pos, m.Pos[0] - pos)
            switch m[1], true {
                case '"': out .= '"'
                case "\": out .= "\"
                case "/": out .= "/"
                case "b": out .= "`b"
                case "f": out .= "`f"
                case "n": out .= "`n"
                case "r": out .= "`r"
                case "t": out .= "`t"
                default: out .= Chr(Integer("0x" SubStr(m[1], 2)))
            }
            pos := m.Pos[0] + m.Len[0]
        }
        return out SubStr(text, pos)
    }

    class Parser {
        __New(text) {
            this.text := text
            this.len := StrLen(text)
            this.pos := SubStr(text, 1, 1) = Chr(0xFEFF) ? 2 : 1
        }

        Run() {
            this.Space()
            value := this.Value()
            this.Space()
            if this.pos <= this.len
                this.Fail("unexpected text after the end")
            return value
        }

        Fail(what) {
            before := SubStr(this.text, 1, this.pos - 1)
            StrReplace(before, "`n", "`n", true, &lines)
            lastBreak := InStr(before, "`n", true, -1)
            throw JsonError(Format("{1} at line {2}, column {3}", what, lines + 1, this.pos - lastBreak))
        }

        Space() {
            if RegExMatch(this.text, "\G[ \t\r\n]+", &m, this.pos)
                this.pos += m.Len[0]
        }

        Char() => SubStr(this.text, this.pos, 1)

        Value() {
            ch := this.Char()
            switch ch, true {
                case "{": return this.Object()
                case "[": return this.Array()
                case '"': return this.String()
                case "t": return this.Word("true", Json.True)
                case "f": return this.Word("false", Json.False)
                case "n": return this.Word("null", Json.Null)
            }
            if RegExMatch(this.text, "\G-?(?:0|[1-9]\d*)(\.\d+)?([eE][+-]?\d+)?", &m, this.pos) {
                this.pos += m.Len[0]
                return (m[1] != "" || m[2] != "") ? Float(m[0]) : Integer(m[0])
            }
            this.Fail(ch = "" ? "the file ends too early" : "unexpected character '" ch "'")
        }

        Word(word, value) {
            if SubStr(this.text, this.pos, StrLen(word)) !== word
                this.Fail("unexpected word")
            this.pos += StrLen(word)
            return value
        }

        String() {
            if !RegExMatch(this.text, '\G"((?:[^"\\\x00-\x1F]++|\\(?:["\\/bfnrt]|u[0-9A-Fa-f]{4}))*+)"', &m, this.pos)
                this.Fail("text in quotes is not closed or has a bad character")
            this.pos += m.Len[0]
            return Json.Unescape(m[1])
        }

        Object() {
            result := Map()
            this.pos += 1
            this.Space()
            if this.Char() = "}" {
                this.pos += 1
                return result
            }
            loop {
                this.Space()
                if this.Char() != '"'
                    this.Fail("expected a name in quotes")
                key := this.String()
                if result.Has(key)
                    this.Fail('the name "' key '" is used twice')
                this.Space()
                if this.Char() != ":"
                    this.Fail("expected a colon")
                this.pos += 1
                this.Space()
                result[key] := this.Value()
                this.Space()
                ch := this.Char()
                if ch = "}" {
                    this.pos += 1
                    return result
                }
                if ch != ","
                    this.Fail(ch = "" ? "the file ends too early" : "expected a comma or a closing brace")
                this.pos += 1
            }
        }

        Array() {
            result := []
            this.pos += 1
            this.Space()
            if this.Char() = "]" {
                this.pos += 1
                return result
            }
            loop {
                this.Space()
                result.Push(this.Value())
                this.Space()
                ch := this.Char()
                if ch = "]" {
                    this.pos += 1
                    return result
                }
                if ch != ","
                    this.Fail(ch = "" ? "the file ends too early" : "expected a comma or a closing bracket")
                this.pos += 1
            }
        }
    }
}
