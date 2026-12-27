# quickCast for developers

Technical details for working on quickCast. Comments that name a `PLAN.md` section refer to the design notes, which are kept out of the published repository.

## Repository layout

| Folder | Holds |
| --- | --- |
| `config/` | `keymap.json`, `programs.json`, their schemas, and `examples/` |
| `laptop/` | The AutoHotkey v2 program, its screens, helpers from other authors, and one file per operating system |
| `esp32/` | The remote's program. `include/keymap.h` is generated. `emulator/` runs the program on a computer |
| `hardware/` | Parts, wiring, power, the Wokwi simulation and the printable case |
| `tools/` | Checks and generators, run with Node.js |
| `tests/` | Tests for `tools/` and the screen, `ahk/` for the AutoHotkey host, and `host/` for C++ tests that run on a desktop computer |
| `brand/` | Icon and logo |
| `docs/` | This website, published with GitHub Pages |

## Checks

The checks need Node.js and the packages in `package-lock.json`. CI runs them on Node.js 22 and 24.

```text
npm ci
npm test
npm run check
```

| Command | What it does |
| --- | --- |
| `npm test` | Runs every `tests/*.test.mjs` file. With AutoHotkey v2 installed, this also runs `tests/ahk/run.ahk` and the host self-test, which shows a small window for a few seconds. Set `QUICKCAST_SELF_TEST=0` to skip the window |
| `npm run check` | Runs the config, `keymap.h`, hardware, case, cheat sheet, website copies, links, text and screen checks in order |
| `npm run check:config` | Checks `keymap.json`, `programs.json`, the examples, and any personal files in `config/` |
| `npm run check:keymap-header` | Fails if `esp32/include/keymap.h` does not match `keymap.json` |
| `npm run check:text` | Fails on an em dash, an en dash, or a path inside a personal Windows user folder, in any file Git would track |
| `npm run check:screen` | Runs the screen's self-test in a headless Chrome or Edge: all 15 buttons and OK on every item, on every screen. Skipped if neither browser is found |
| `npm run screenshots` | Saves screenshots of five screens at 1920x1080 and 3840x2160 to `.tmp/screenshots/` |
| `npm run check:hardware` | Checks the board's pin list, the Wokwi sketch, the Wokwi wiring, the Wokwi guide's pin table and `hardware/wiring.md` against `keymap.json` |
| `npm run check:case` | Checks that everything fits in the printable case, and that its STL files match the design |
| `npm run generate:wiring` | Rewrites the pin table and drawing in `hardware/wiring.md` |
| `npm run case` | Rebuilds the case's STL files and preview images |
| `npm run check:keymap` | Checks one key map file, `config/keymap.json` unless another path is given |
| `npm run generate:keymap` | Rewrites `esp32/include/keymap.h` |
| `npm run brand` | Exports the brand SVG files to PNG and ICO |
| `npm run generate:cheat-sheet` | Rewrites `docs/key-map-cheat-sheet.md` from `keymap.json`, `programs.json` and the test keys in `laptop/lib/Keys.ahk` |
| `npm run site` | Rewrites the website's copies of the hardware and firmware guides in `docs/hardware/` and `docs/esp32/` |
| `npm run check:links` | Checks every link in the repository's Markdown files, including `#section` anchors. A link must point to a file Git would publish, so a link to an ignored file fails here as it would on GitHub. Links in `docs/` must stay inside `docs/` |
| `npm run check:links:external` | Also fetches every web address. npmjs.com answers 403 to automated requests, so its link always shows as a problem |
| `npm run test:host` | Compiles and runs `tests/host/` with `g++` or `clang++`, including PlatformIO's MinGW compiler if it is installed |
| `npm run firmware` | Builds the remote's firmware. Needs PlatformIO Core on PATH |
| `npm run emulator` | Builds the remote emulator into `.tmp/emulator/` and opens the on-screen remote. `npm run emulator:build` only builds it. Needs `g++` or `clang++`, found as for `npm run test:host`. Warnings are errors, and PlatformIO's MinGW `g++` 5.1 misses some that gcc 15.2 on the Windows CI runner reports, so set `CXX` to a current `g++` to build as CI does |

The CI workflow in `.github/workflows/checks.yml` also runs `tests/host/` with `g++`, builds both firmware environments with PlatformIO 6.2.0, builds this website with Jekyll, and runs `npm test` on Windows with AutoHotkey 2.0.35, downloaded and checked against its SHA-256. The download comes from AutoHotkey's GitHub release, because `autohotkey.com` answers CI runners with a browser check page instead of the file.

The first CI run, on 2026-12-27, built both firmware environments (the remote at 18.9% of RAM and 47.1% of flash, as on a laptop), passed `tests/host/` with `g++`, built the website, and passed `npm test` on Node.js 22 and 24, with the emulated board built and tested on Linux. The case's STL files matched the design byte for byte on Linux. `npm run check` failed on one link to a file Git ignores, and the Windows job stopped at the AutoHotkey download. Both are fixed.

The second CI run, the same day, passed every job but the Windows one. That job installed AutoHotkey from its GitHub release and passed the AutoHotkey host's own tests, but the on-screen remote did not build: gcc 15.2 on the runner reports a cast between function pointer types in `esp32/emulator/src/remote_window.cpp` that gcc 5.1 does not check. The cast now goes through `void (*)()`, which gcc accepts. With gcc 15.2 from the MinGW-Builds project on a laptop, the old line fails as it did on CI, and `npm test` passes with the fix. The Windows job has not passed on CI yet.

## The key map

`config/keymap.json` is the only place a button's key, pin and default action are defined. Each button has:

| Field | Meaning |
| --- | --- |
| `id` | Short name used by `programs.json` and the laptop program |
| `name` | Name shown on screen |
| `key` | Key the remote sends: `F13` to `F24`, `Media_Play_Pause`, `Volume_Up`, `Volume_Down` or `Volume_Mute`. These are also AutoHotkey key names |
| `pin` | ESP32-S3 GPIO number |
| `label` | The pin's label on the Adafruit ESP32-S3 Feather |
| `wake` | Whether pressing it wakes the sleeping remote |
| `action.press` | Default action for a press |
| `action.hold` | Action for a hold, if any. The laptop times the hold |
| `description` | The default action in plain words |

The validator rejects:

- a button id, key, GPIO or pin label used twice
- a GPIO listed in `board.reservedPins`, such as GPIO 13 for the red LED
- `wake: true` on a GPIO above 21, because only RTC GPIO 0 to 21 can wake the ESP32-S3
- anything other than exactly one button whose press action is `home`, or that button without the hold action `tv.disconnect`
- unknown keys, actions or fields, which also rules out a TV list, brand or model

### keymap.h

`tools/generate-keymap-h.mjs` writes `esp32/include/keymap.h`: each button's GPIO, its HID usage page and usage ID, and whether it wakes the remote, plus `kWakePinMask` for `esp_sleep_enable_ext1_wakeup()`. The values come from the USB HID Usage Tables: keyboard page `0x07` with `F13` to `F24` at `0x68` to `0x73`, and consumer page `0x0C` with Play/Pause `0xCD`, Volume Increment `0xE9`, Volume Decrement `0xEA` and Mute `0xE2`.

Actions are not in the header. Changing what a button does means editing `keymap.json` or `programs.json` on the laptop, and the remote is never reprogrammed. Changing a button's key or pin does change the header, and then the remote must be reprogrammed.

## Configuration files

| File | In Git | Schema | Written by |
| --- | --- | --- | --- |
| `config/keymap.json` | Yes | `schemas/keymap.schema.json` | Hand |
| `config/programs.json` | Yes | `schemas/programs.schema.json` | Hand |
| `config/settings.json` | No | `schemas/settings.schema.json` | Settings screen, and the note of the last TV |
| `config/apps.json` | No | `schemas/apps.schema.json` | Hand |
| `config/bookmarks.json` | No | `schemas/bookmarks.schema.json` | Bookmark button, Bookmarks screen |
| `config/presets.json` | No | `schemas/presets.schema.json` | Presets screen, or by hand |

The four personal files start as copies of `config/examples/`. `schemas/actions.schema.json` holds the action names that the key map and `programs.json` share.

### Actions

| Action | Meaning |
| --- | --- |
| `move.up`, `move.down`, `move.left`, `move.right` | Move the highlight in quickCast |
| `select`, `back` | Select the highlighted item, go back a screen |
| `home` | Open quickCast and connect the TV |
| `tv.connect`, `tv.disconnect` | Connect or disconnect the TV |
| `mouse.toggle` | Turn mouse mode on or off |
| `bookmark.save` | Save the current browser page |
| `preset.1`, `preset.2`, `preset.3` | Run a preset |
| `media.playPause`, `media.volumeUp`, `media.volumeDown` | Media keys |
| `browser.back`, `browser.nextTab` | Browser back, `Ctrl+Tab` |
| `video.exitFullScreenThenBack` | Leave full screen, then go back |
| `none` | Do nothing |

`programs.json` can also give a button a key press: `{ "send": "Tab", "modifiers": ["shift"] }`. Allowed keys are letters, digits, arrows, `Space`, `Enter`, `Escape`, `Tab`, `Backspace`, `Home`, `End`, `PgUp`, `PgDn`, `F1` to `F12` and the media keys. The Windows key is never allowed.

### Programs

Blocks in `programs.json` are checked in order and the first match wins, so the Netflix block comes before the plain browser block. A block's `match` can test whether the default browser is active, the active program's file name, the start of the current page address, and part of the window title. Buttons a block does not list use the action in `keymap.json`. The Home button cannot be listed, so it always returns to quickCast and a hold always disconnects.

### Presets

A preset has a slot from 1 to 3 and up to 20 steps. These are the only steps:

| Step | Fields |
| --- | --- |
| `openPage` | `url`, `http` or `https` only |
| `openBookmark` | `bookmark`, an id from `bookmarks.json` |
| `openApp` | `app`, an id from `apps.json` |
| `waitForWindow` | `titleContains` or `exe` |
| `pressKey` | `key`, optional `modifiers` |
| `fullScreen`, `checkSubtitles`, `connectTv`, `disconnectTv` | none |
| `showMessage` | `text`, optional `seconds` |

Every step except `showMessage` takes an optional `timeoutSeconds` from 1 to 120.

## The laptop program

`laptop/quickCast.ahk` starts everything. It needs AutoHotkey v2.0 and runs on Windows 10 and 11.

| Part | File | Job |
| --- | --- | --- |
| Start and messages | `lib/App.ahk` | Starts the parts below, answers the screen, builds the state it shows |
| Screen host | `lib/Screen.ahk` | A borderless window showing `laptop/gui/` in WebView2 |
| Message check | `lib/Bridge.ahk` | Checks every message from the screen against `laptop/bridge-messages.json` |
| Keys | `lib/Keys.ahk` | Turns the remote's keys into down, repeat, up, press and hold |
| Actions | `lib/Actions.ahk` | Picks the action for where you are, and does it |
| TV | `lib/Tv.ahk` | The startup flow, the note of the last TV, and disconnecting |
| Operating system | `os/Os.ahk`, `os/Windows.ahk` | Connect, disconnect, display state, default browser and setup-check readings |
| Opening | `lib/Opener.ahk`, `lib/to-explorer-run.mjs` | Every page and program opens through `to-explorer` |
| Browser page | `lib/Browser.ahk` | Reads the address and title, and saves bookmarks |
| Presets | `lib/Presets.ahk` | Runs the allowed steps with time limits |
| Mouse mode | `lib/Mouse.ahk`, `lib/Overlay.ahk` | Moves the pointer, and shows the mouse mode note on top of every window |
| Setup check | `lib/Setup.ahk` | Readings, fixes after confirmation, and undo |
| Files | `lib/Json.ahk`, `lib/Store.ahk`, `lib/Config.ahk`, `lib/Validate.ahk` | Strict JSON, safe saving, loading and checking `config/` |

Options for `quickCast.ahk`: `--test-mode` turns test mode on for one run, `--windowed` shows a 960x540 window, `--dev` allows the WebView2 developer tools, and `--self-test` runs the screen's self-test inside the real host, prints the result and exits.

The log is `%LOCALAPPDATA%\quickCast\quickcast.log`. The generated `to-explorer` config and the WebView2 profile are in the same folder.

### Safety rules in the code

- The screen loads only from `https://quickcast.local/`, which WebView2 maps to `laptop/gui/`. Any other navigation and any new window are blocked, and a content security policy allows only the page's own files.
- The screen sends named messages only. The host ignores any message type, field or value not listed in `laptop/bridge-messages.json`.
- Pages open only if they start with `http://` or `https://`. Programs open only if they are on the app list, and are resolved to a full path first, because `to-explorer` will not launch a bare name such as `notepad.exe`.
- `to-explorer` always runs with `--json` and `--no-exec`, never through a shell, with `allowExec` off in its config. `TO_EXPLORER_BROWSER`, `TO_EXPLORER_EDITOR` and `TO_EXPLORER_CONFIG` are cleared first, because they would override the config.
- A Windows setting changes only after the screen sends back a one-time token from the confirm dialog. The old value is saved to `settings.restore` before the change, so it can be undone.
- Files are written to a `.tmp.json` file, read back, then moved into place. If another program, such as a virus scanner, holds the file and Windows refuses the move, it is tried again for about a second. A file that fails to load is kept as it is and never overwritten, and the example is used in memory instead.
- `lib/Json.ahk` is quickCast's own strict JSON reader. The `JSON.ahk` from `thqby/ahk2_lib` that `PLAN.md` names reads `{"a":` and `{"a" 1}` as empty objects without an error, so a damaged file could look empty and be overwritten.

### Names

AutoHotkey names are not case sensitive, so a local variable named `app`, `config` or `mouse` hides the class `App`, `Config` or `Mouse` for the whole function. Locals in quickCast never share a name with a class.

## Spike results

Recorded 2026-12-26 on the owner's laptop, Windows 11 build 26300, with the TV switched off. The scripts are in `tools/spikes/`, with steps for the checks that need the TV.

| Spike | Result | Still to check with the TV |
| --- | --- | --- |
| Open the Cast panel and connect by name | `Windows key + K` opens a `ControlCenterWindow` from `ShellHost.exe`, titled `Quick settings`, on its Cast page. UI Automation sees the whole panel, including the device list `ListViewDevices`. The list was empty because the TV was off. The name is compared, never parsed, so a quote mark needs no escaping | Whether the TV appears as a list item under its Cast list name, and whether choosing it connects |
| Tell apart no TV, HDMI and casting | `WmiMonitorConnectionParams` reports the built-in screen as 2147483648 (internal). quickCast treats 15 as casting, the built-in values (6, 11, 13, internal) as the laptop, and other wired values as HDMI | The values while casting (expected 15) and with HDMI (expected 5) |
| Read the TV's name as it connects | When quickCast connects, it already knows the name. When the owner connects by hand, the Cast panel is open at that moment, so quickCast reads the item marked `Connected` | Whether the connected item shows the word `Connected`, and whether the name can be read after a connection made by hand |
| Disconnect without a mouse | quickCast presses `Disconnect` in the Cast panel, or switches to PC screen only with `DisplaySwitch.exe /internal` if there is no such button | Both ways, with the lid open and closed |
| Open a page through `to-explorer` in the default browser | Works. A generated config with `browser.command` set to the default browser opened a page in it, refused a `javascript:` address and refused `--exec`. Windows reported Chrome as the default through `AssocQueryString`, while the older `UserChoice` registry key still named Edge, because newer Windows 11 builds use `UserChoiceLatest`. quickCast asks `AssocQueryString`, as the shell does | None |
| Read the address and title without the clipboard | Works. In a normal window, the address bar and the page's document element both give the address. In F11 full screen the address bar is gone, but the document element still gives the address of the active tab, so quickCast reads the document element and keeps the last address seen as a fallback. The clipboard was unchanged | Netflix's own full screen, which may differ from F11 |
| Detect or switch on Netflix subtitles | Not tried: it needs a Netflix account and an episode playing. The `checkSubtitles` step shows a reminder for now | TODO: inspect the Netflix player with UI Automation for a subtitles control |

## Hardware

| File | Holds |
| --- | --- |
| `hardware/feather-esp32-s3.json` | The board's outline, holes, height, header order, printed labels and GPIO numbers, with their sources |
| `hardware/parts-list.md` | Parts, links, prices and stock, with the date they were checked |
| `hardware/wiring.md` | The wiring guide. Its pin table and drawing are generated |
| `hardware/power.md` | Battery, charging, the EN switch and the battery monitor |
| `hardware/case/remote-case.mjs` | The printable case, written with JSCAD |
| `hardware/wokwi/` | The browser simulation |

### Where the board facts come from

- **Pin numbers and special pins:** `variants/adafruit_feather_esp32s3/pins_arduino.h` in Arduino-ESP32 3.3.12. It gives every button pin, and also GPIO 3 and 4 (I2C to the battery monitor), 7 (I2C power), 13 (red LED), 21 (NeoPixel power) and 33 (NeoPixel data). Those six are reserved in `config/keymap.json`.
- **Header order, printed labels, outline and holes:** Adafruit's Eagle board file in `adafruit/Adafruit-Feather-ESP32-S3-PCB`, commit `2c95ed51a5`. Its README says the files are "common for these products: 5323, 5477, 5885".
- **Height and USB-C socket:** Adafruit's 3D model for product 5323 in `adafruit/Adafruit_CAD_Parts`, commit `0be074c1c4`. There is no model for 5477, but the board file above shows the two share one circuit board. The model's outline and holes match the board file exactly: 50.8 x 22.86 mm, two 2.5 mm holes at the USB-C end and two 2.2 mm holes at the other.

### The case

The case is a tray and a lid, 76 x 182.7 x 13.6 mm, held by five M2.5 x 10 mm screws. The buttons sit in printed sockets under the lid, because 15 buttons of 12 mm in seven rows do not fit on a half-size Perma-Proto board (81 x 51 mm). `checkLayout` in `remote-case.mjs` checks every fit the case relies on, and `tests/hardware.test.mjs` shows it catches each kind of collision. The STL files are rebuilt from the design and compared byte for byte.

TODO: print the case and test-fit the parts. Some sizes in `PARAMS` are first guesses, listed in `hardware/case/README.md`.

### The breadboard layout

`tools/lib/breadboard.mjs` places the board and the 15 buttons on two full-size breadboards and draws `hardware/breadboard.svg`. A full-size breadboard has 63 rows, which holds the board and 8 buttons of 12 mm, or 12 buttons alone, so the board sits on breadboard 2 with its 16-pin row facing breadboard 1. Buttons wired to the 16-pin row go on breadboard 1, and buttons wired to the 12-pin row go below the board, so no wire crosses a button. Each button's pin wire and ground wire sit on opposite corners, which only join while it is pressed, so the check traces the circuit with every button turned both ways round. The half-size breadboard has room for only one or two buttons beside the board. The breadboards get a second board, with pin strips, that stays on them, so the board inside the remote needs no pin strips and the case keeps its depth.

## Website

GitHub Pages publishes `docs/` only. The hardware and firmware guides live elsewhere, so `tools/site.mjs` copies them into `docs/hardware/` and `docs/esp32/` at the same relative paths, with links back into `docs/` adjusted and links to unpublished files turned into plain text. Edit the originals, never the copies, then run `npm run site`. `npm run check` fails if a copy is out of date.

The repository is <https://github.com/jhauga/quickCast>, and the website is <https://jhauga.github.io/quickCast/>. GitHub Pages deploys it from branch `main`, folder `/docs` (the repository's **Settings**, **Pages**, **Deploy from a branch**), on every push to `main`. The CI job **Website builds** builds `docs/` with the same Jekyll setup, so a broken page fails a pull request before it is published.

## Firmware

The remote's program is in `esp32/`, built with PlatformIO. `esp32/README.md` lists the pinned versions and how to build, copy and test it.

| Environment | What it is |
| --- | --- |
| `remote` | The remote: 15 buttons, battery level, deep sleep and wake |
| `first-test` | The go or no-go test on a bare board: the Boot button sends `F13`, `F24` and Play/Pause, and the battery level is reported |

- **Version proof.** PlatformIO's official `espressif32` platform 8.0.0 supplies Arduino-ESP32 3.3.12, so the plan's Arduino CLI fallback is not needed. Its package list pins `framework-arduinoespressif32` ~4.30312.0 and the ESP32-S3 libraries ~3.3.12.
- **Keys.** The library's own codes match `keymap.h`: `KEY_F13` to `KEY_F24` are 0x68 to 0x73, and `MEDIA_PLAY_PAUSE`, `MEDIA_VOLUME_UP`, `MEDIA_VOLUME_DOWN` and `MEDIA_MUTE` are 0xCD, 0xE9, 0xEA and 0xE2. Keyboard keys are sent with the library's 8-bit `press()` and media keys with its 16-bit `press()`.
- **Sleep.** `keyboard.beforeSleep()` releases held keys, as the library's guide asks before deep sleep. The stored bond survives deep sleep, and `begin()` in `setup()` reconnects.
- **Boot button.** GPIO 0. Adafruit's board file wires the Boot button to the module's pad 4, and pad numbers there are the GPIO number plus 4 for every pin checked.
- `tools/firmware/key-viewer.ahk` lists every key the remote sends, with times, for the checks below.

### The emulator

`esp32/emulator/` builds `src/remote/main.cpp` unchanged against stand-ins for the headers it includes: Arduino, I2C, sleep, the two battery monitors and the keyboard library, each with the real library's signatures. `src/board.cpp` is the emulated board: it reads commands such as `pin 18 0` on standard input and writes what the program does, such as `35 key down keyboard 0x68 sent`, on standard output. Deep sleep ends its process, and waking starts a new one with the wake pin, which matches the chip restarting from `setup()`. On its step clock the tests in `tests/emulator.test.mjs` check every key, debouncing, connecting, the waking press, the battery level and sleep after exactly 5 minutes.

`src/remote_window.cpp` is the on-screen remote for Windows. It draws its own buttons, so clicking never takes the keyboard focus, and passes each key report to Windows with `SendInput`, repeating held keyboard keys at the speed set in Windows. The 1.5 s connection delay is a stand-in. `esp32/emulator/README.md` lists every option, command, event and script step.

## Firmware results

TODO: run the first test from `esp32/README.md` and record whether Windows saw `F13`, `F24`, Play/Pause and the battery level, and which battery monitor chip the board has.

TODO: record the result of touching each pin to `GND` with the key viewer open.

TODO: record how long a wake press takes to reach the laptop after deep sleep, and after a laptop restart.

TODO: record whether a remote button wakes the laptop from sleep.

## Emulator results

Run on 2026-12-27 on the owner's laptop, Windows 11, with quickCast 1.0.0-alpha.0.6.0 started from a copy of the repository in `.tmp/e2e/`, with `--windowed` and `LOCALAPPDATA` pointed at a scratch folder, so the owner's settings, last TV and log were not touched. The copy's settings were `hdmiOnly`, with no apps or bookmarks, presets that only show a message, and a hold time of 1000 ms. Its key map sent Play/Pause to `bookmark.save`, Volume up to `tv.connect` and Volume down to `tv.disconnect`, so nothing played, paused or changed the volume. Each step was a script for the on-screen remote, with keys going to Windows. Steps with the arrows, OK or Back ran only while the window in front was quickCast's screen. The results come from quickCast's log and from whether its screen was showing.

| Buttons | Result in quickCast |
| --- | --- |
| Home | The screen opened and came to the front, and `tv: failed (No HDMI cable is connected...)` was logged |
| Back on the failure screen | `tv: idle`, back to Home |
| Down 3 times, OK | Connect TV ran: `tv: failed` |
| Down 3 times, Right twice, OK | Show desktop ran: the screen hid |
| Down 3 times, Right twice, Left twice, OK | Connect TV ran: `tv: failed` |
| Down 3 times, Up, Right, OK | `note: Preset 2 ran` |
| Preset 1, Preset 2, Preset 3 | `note: Preset 1 ran`, `Preset 2 ran`, `Preset 3 ran`. `F23` alone runs Preset 2 |
| Bookmark | `note: Bookmark saves the page open in your web browser` |
| Home held 1.5 s | `note: No TV is connected` and `tv: idle`, with no `tv: failed`: the hold did not also run the press |
| Play/Pause, Volume up, Volume down | Each reached quickCast's hotkey and ran its action from the copy's key map |
| Mouse, Right held 0.7 s, Mouse | Mouse mode moved the pointer 260 px to the right, and nothing was logged |
| Skip 5 minutes, Mouse, Preset 3 | The remote slept. Mouse did not wake it. Preset 3 woke it, and after reconnecting it sent `F24` once: `note: Preset 3 ran` |
| Laptop Bluetooth off, Preset 1, Bluetooth on, Preset 1 | One `note: Preset 1 ran`: the first press was not sent |

Two findings from the run:

- Copying the screen with `BitBlt` or `PrintWindow` gives only the window's background, not what WebView2 draws, so the results above come from the log instead of pictures.
- In Git Bash, an AutoHotkey switch such as `/ErrorStdOut` is turned into a file path. Start AutoHotkey from PowerShell or `cmd` to pass it.

## Casting test

This is the owner's check from `PLAN.md` section 9.1: whether a Netflix episode shows picture and sound on the TV while the laptop casts to it.

1. Press `Windows key + K` and choose the TV. The laptop's screen should appear on the TV.
2. Open Netflix in the default browser and play an episode full screen for 5 minutes.
3. Note whether the picture shows, whether sound comes from the TV, and whether they stay in step.
4. Only if something is wrong: disconnect, plug in an HDMI cable, choose that input on the TV, and repeat steps 2 and 3.

TODO: record the result here: picture, sound, whether they stayed in step, and whether HDMI was needed.

## Open questions

TODO: confirm the `WmiMonitorConnectionParams` values while connected. HDMI is expected to report 5 and a wireless display 15.

TODO: confirm that the name of a wireless display can be read at the moment it connects, including when it was connected by hand with `Windows key + K`.

TODO: confirm the Cast panel's English labels (`Disconnect`, `Connected`) on a real connection. Other Windows display languages use other words, which `os/Windows.ahk` does not know yet.

TODO: confirm that `powercfg /setacvalueindex` changes the lid setting without administrator rights on this laptop. The setup check reads the value back and reports if Windows refused.

TODO: confirm which screen the quickCast window should use when the laptop extends its desktop to the TV instead of mirroring it. It uses the main screen for now.

TODO: confirm that the CI runner can start WebView2, then turn on the host self-test there (`QUICKCAST_SELF_TEST`).

TODO: run `hardware/wokwi/` on the Wokwi website and press all 15 buttons. It has been checked against the key map, but not run.

## Versions

Versions follow `1.0.0-alpha.<major>.<minor>.<patch>` until the first release. Only the last three numbers move, and none is padded with a zero. `package.json` holds the version and `CHANGELOG.md` records each one.

## Git and personal files

`.gitignore` keeps the personal files in `config/`, local tool folders and build output out of Git. It also re-includes `.gitignore`, `package-lock.json`, `.github/workflows/` and the two `extensions.json` files, because a global Git ignore file can hide them.
