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
| `npm test` | Runs every `tests/*.test.mjs` file. With AutoHotkey v2 installed, this also runs `tests/ahk/run.ahk`, the host self-test and the screen test, which show a small window for a few seconds. Their log, WebView2 profile and pictures go to `.tmp/host-test/`. Set `QUICKCAST_SELF_TEST=0` to skip the window |
| `npm run check` | Runs the config, `keymap.h`, hardware, case, cheat sheet, website copies, links, text and screen checks in order |
| `npm run check:config` | Checks `keymap.json`, `programs.json`, the examples, and any personal files in `config/` |
| `npm run check:keymap-header` | Fails if `esp32/include/keymap.h` does not match `keymap.json` |
| `npm run check:text` | Fails on an em dash, an en dash, or a path inside a personal Windows user folder, in any file Git would track |
| `npm run check:screen` | Runs the screen's self-test in a headless Chrome or Edge: all 15 buttons and OK on every item, on every screen. Skipped if neither browser is found |
| `npm run screenshots` | Saves screenshots of five screens at 1920x1080 and 3840x2160 to `.tmp/screenshots/` |
| `npm run check:hardware` | Checks the board's pin list, the Wokwi sketch, the Wokwi wiring, the Wokwi guide's pin table and `hardware/wiring.md` against `keymap.json`. It also checks the Wokwi pretend parts (the screen, the battery slider and the laptop light), whose wires are hidden in the picture: every wire to one is hidden and no button or GND wire is, every wire names a part in the picture, none is on a button's GPIO, their pins match the sketch, and the light reaches GND |
| `npm run check:case` | Checks that everything fits in the printable case, that its STL files match the design and are closed, and that the print files were sliced from these STL files and not changed since |
| `npm run generate:wiring` | Rewrites the pin table and drawing in `hardware/wiring.md` |
| `npm run case` | Rebuilds the case's three STL files and preview images |
| `npm run check:keymap` | Checks one key map file, `config/keymap.json` unless another path is given |
| `npm run generate:keymap` | Rewrites `esp32/include/keymap.h` |
| `npm run brand` | Exports the brand SVG files to PNG and ICO |
| `npm run generate:cheat-sheet` | Rewrites `docs/key-map-cheat-sheet.md` from `keymap.json`, `programs.json` and the test keys in `laptop/lib/Keys.ahk` |
| `npm run site` | Rewrites the website's copies of the hardware and firmware guides in `docs/hardware/` and `docs/esp32/` |
| `npm run check:links` | Checks every link in the repository's Markdown files, including `#section` anchors. A link must point to a file Git would publish, so a link to an ignored file fails here as it would on GitHub. Links in `docs/` must stay inside `docs/` |
| `npm run check:links:external` | Also fetches every web address. npmjs.com answers 403 to automated requests, so its link always shows as a problem |
| `npm run test:host` | Compiles and runs `tests/host/` with `g++` or `clang++`, including PlatformIO's MinGW compiler if it is installed. `wokwi_sketch_test.cpp` builds `hardware/wokwi/src/sketch.ino` unchanged against the stand-ins in `tests/host/wokwi_sketch/` and plays the simulation through: the dark start, the laptop light, every button and every screen. A test with a folder named after it, `tests/host/<name>/` beside `<name>_test.cpp`, gets that folder as its first include path |
| `npm run firmware` | Builds the remote's firmware. Needs PlatformIO Core on PATH |
| `npm run emulator` | Builds the remote emulator into `.tmp/emulator/` and opens the on-screen remote. `npm run emulator:build` only builds it. Needs `g++` or `clang++`, found as for `npm run test:host`. Warnings are errors, and PlatformIO's MinGW `g++` 5.1 misses some that gcc 15.2 on the Windows CI runner reports, so set `CXX` to a current `g++` to build as CI does |
| `npm run receiver` | Builds `quickcast-receiver` beside the emulator and runs it in this window, for the laptop in a two-computer run. Arguments after `--` go to the receiver, for example `npm run receiver -- --no-keys --bind 127.0.0.1`. With no compiler, it runs the copy already built and says so |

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
| `config/bookmarklet.txt` | No | None: one line starting with `javascript:` | Hand. The bookmarklet a `runBookmarklet` step runs, not copied from `examples/` |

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
| `fullScreen` | optional `key`, pressed in the page first, such as `f` for a video player. F11 if the window is not full screen after it |
| `toggleFullScreen` | optional `key`. Leaves full screen if the window in front is full screen, otherwise does what `fullScreen` does |
| `checkSubtitles`, `connectTv`, `disconnectTv` | none |
| `runBookmarklet` | optional `filterBadge`, `true` or `false`. Runs `config/bookmarklet.txt` on the page in the default browser |
| `savePlayBookmark` | none. Makes the page in front the bookmark `playBookmark` |
| `showMessage` | `text`, optional `seconds` |

Every step except `showMessage` takes an optional `timeoutSeconds` from 1 to 120.

The bookmark with the id `playBookmark` is the play bookmark: Preset 1 opens it, Preset 2 replaces it with `savePlayBookmark`, and the Presets screen sets it from another bookmark or a typed address (the messages `setPlayBookmarkFrom` and `setPlayBookmarkUrl`).

`runBookmarklet` waits for the default browser's window, which takes a few seconds to appear when the browser was closed (`BrowserPage.WaitWindow`), then for the page the preset opened, matched by its address without the query, to finish loading: Chrome's **Reload** button or Edge's **Refresh** button shows in place of the one that stops loading. It puts the text of `config/bookmarklet.txt` into the address bar with UI Automation's ValuePattern, unchanged, and sends Enter to that window only with `ControlSend`. The file must start with `javascript:`, be one line, and hold at most 200,000 characters. Pages still open only through `to-explorer`, which refuses `javascript:` addresses. Without `filterBadge` the step ends once the bookmarklet has been run.

With `"filterBadge": true` the bookmarklet is taken to be a filter that shows a badge once it is on, and that turns itself off when run again. If the badge is already on the page, the step does nothing. The badge is found by UI Automation, by its title `Profanity filter on` or its fold button, labelled `Open` or `Fold the profanity filter, muted N times`, which stays when the badge is folded. The step fails if the badge does not appear before its time limit, so the filter is never taken to be on when it is not. For 5 seconds after, it watches for the filter's request for captions, `Turn captions on (CC) so the filter can read them.`, and shows it as a note.

`openPage`, `openBookmark` and a web `openApp`, like every page opened from the Home screen, go through `Opener.OpenUrl`. Before it hands the address to `to-explorer`, `BrowserPage.CloseSameSite` closes the tab in front of the default browser if that tab shows a page on the same host, so a streaming site never has two tabs. It brings the browser's window to the front, reads the address again, and sends `Ctrl+W` only while that window is the active one, at most 3 times. A tab behind other tabs, or in another window, is left alone, and a dry run closes nothing.

`toggleFullScreen` uses the same test as **Back**, `Video.IsFullScreen`: the window covers a whole screen. If it does, the step sends Escape, then F11 if the window still covers the screen, as `video.exitFullScreenThenBack` does. Otherwise it does what `fullScreen` does. It stops with a reason while quickCast's own screen is in front. The example Preset 3 is this step with the key `f`.

`savePlayBookmark` reads the address with `BrowserPage.ReadNow`, which never falls back to an address read earlier for a page with the same title, as two episodes can have.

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
| Operating system | `os/Os.ahk`, `os/Windows.ahk` | Connect, disconnect, display state, the TV's name, the TVs this laptop has cast to, default browser and setup-check readings |
| Opening | `lib/Opener.ahk`, `lib/to-explorer-run.mjs`, `lib/to-explorer-lib.mjs` | Every page and program opens through `to-explorer` |
| Browser page | `lib/Browser.ahk` | Reads the address and title, and saves bookmarks |
| Presets | `lib/Presets.ahk` | Runs the allowed steps with time limits |
| Mouse mode | `lib/Mouse.ahk`, `lib/Overlay.ahk` | Moves the pointer, and shows the mouse mode note on top of every window |
| Setup check | `lib/Setup.ahk` | Readings, fixes after confirmation, and undo |
| Files | `lib/Json.ahk`, `lib/Store.ahk`, `lib/Config.ahk`, `lib/Validate.ahk` | Strict JSON, safe saving, loading and checking `config/` |

Options for `quickCast.ahk`: `--test-mode` turns test mode on for one run, `--windowed` shows a 960x540 window, `--dev` allows the WebView2 developer tools, `--self-test` runs the screen's self-test inside the real host, prints the result and exits, and `--screen-test` checks that the window shows the screen, prints the result and exits. A test run leaves a quickCast that is already running alone, and does not take the remote's keys from it. A normal start closes an older copy, as `#SingleInstance Force` would.

WebView2 draws nothing while its controller is not visible, and `Screen.Create` makes the controller while the window is hidden, so `Screen.Show` and `Screen.Hide` set `IsVisible`. `--screen-test` opens the window on Home, copies it from the screen with `tools/screen-picture.ps1` (`Graphics.CopyFromScreen`), hides it, opens it again and copies it again. It fails if a picture is one flat color, which is what the window showed before `IsVisible` was set.

`Opener.Run` starts `lib/to-explorer-run.mjs` with Node.js, a request file and a result file. The script only reads the request and writes the result. Its work, the argument check, the command line and the call to the `to-explorer` CLI, is in `lib/to-explorer-lib.mjs`, which the tests load. The script runs whenever Node reads it. It must not test whether it is the started script with `import.meta.url === pathToFileURL(process.argv[1]).href`: Node follows folder links for the first and leaves the second as typed, so behind a junction or a symlink the test is false, and the script ends with exit code 0, no result and no error. `tests/laptop.test.mjs` starts it through a link, and fails if such a test comes back.

`node laptop/lib/to-explorer-run.mjs --check` plans opening `https://example.com/` with a config of its own, opens nothing, and prints `ok`, or the reason it cannot. The setup check's **to-explorer** line does the same through `Opener.Run` in a dry run (`Setup.ToExplorerItem`), with the config quickCast really uses, and needs attention with `a test run failed:` and the reason when that gives no result. It is skipped when the **Node.js** line already needs attention.

The log is `%LOCALAPPDATA%\quickCast\quickcast.log`. The generated `to-explorer` config and the WebView2 profile are in the same folder.

### Safety rules in the code

- The screen loads only from `https://quickcast.local/`, which WebView2 maps to `laptop/gui/`. Any other navigation and any new window are blocked, and a content security policy allows only the page's own files.
- The screen sends named messages only. The host ignores any message type, field or value not listed in `laptop/bridge-messages.json`.
- Pages open only if they start with `http://` or `https://`. Programs open only if they are on the app list, and are resolved to a full path first, because `to-explorer` will not launch a bare name such as `notepad.exe`.
- `to-explorer` always runs with `--json` and `--no-exec`, never through a shell, with `allowExec` off in its config. `TO_EXPLORER_BROWSER`, `TO_EXPLORER_EDITOR` and `TO_EXPLORER_CONFIG` are cleared first, because they would override the config.
- The only script quickCast puts into a page is `config/bookmarklet.txt`, run by the `runBookmarklet` step through the default browser's address bar, on an `http` or `https` page that is already open. No message from the screen can change its text.
- quickCast closes a browser tab in one place only, `BrowserPage.CloseSameSite`: the tab in front of the default browser, and only when it shows a page on the same host as the page about to open.
- A Windows setting changes only after the screen sends back a one-time token from the confirm dialog. The old value is saved to `settings.restore` before the change, so it can be undone.
- Files are written to a `.tmp.json` file, read back, then moved into place. If another program, such as a virus scanner, holds the file and Windows refuses the move, it is tried again for about a second. A file that fails to load is kept as it is and never overwritten, and the example is used in memory instead.
- `lib/Json.ahk` is quickCast's own strict JSON reader. The `JSON.ahk` from `thqby/ahk2_lib` that `PLAN.md` names reads `{"a":` and `{"a" 1}` as empty objects without an error, so a damaged file could look empty and be overwritten.

### Names

AutoHotkey names are not case sensitive, so a local variable named `app`, `config` or `mouse` hides the class `App`, `Config` or `Mouse` for the whole function. Locals in quickCast never share a name with a class. The same goes for built-in functions: a local named `type` hides `Type()`.

### Device lookups

`os/Windows.ahk` reads devices through the Configuration Manager in `cfgmgr32.dll`. `DllCall` frees a DLL it had to load once the call returns, and a device node from `cfgmgr32` is only good while the DLL stays loaded, so the next call fails with `CR_INVALID_DEVNODE`. `WindowsOs` loads `cfgmgr32` once and keeps it. A device that is not connected, such as the TV's screen after it disconnects, is found with `CM_LOCATE_DEVNODE_PHANTOM`.

## Spike results

Recorded 2026-12-26 on the owner's laptop, Windows 11 build 26300, with the TV switched off, and again on 2026-12-27 with the TV switched on, after the owner had cast to it once by hand. The TV was not connected during the checks on 2026-12-27. The scripts are in `tools/spikes/`, with steps for the checks that need the TV.

| Spike | Result | Still to check with the TV |
| --- | --- | --- |
| Open the Cast panel and connect by name | `Windows key + K` opens a `ControlCenterWindow` from `ShellHost.exe`, titled `Quick settings`, on its Cast page. UI Automation sees the whole panel, including the device list `ListViewDevices`. With the TV on, each TV is a list item named as the TV, with two text lines: `TextDeviceName`, the same name, and `TextDeviceStatus`, which said `Display`. The list sometimes took more than 2.5 seconds to fill. quickCast's own `ListDevices` and `ItemMatches` found exactly one item for the TV this laptop had cast to, whose name has a quote mark, and none for a second TV in the list. The item supports Invoke, which `Click()` uses first, so choosing it needs no mouse. The name is compared, never parsed, so a quote mark needs no escaping | Whether choosing the TV this way connects. Until 2026-12-27 no TV was ever noted, so this had never run |
| Tell apart no TV, HDMI and casting | `WmiMonitorConnectionParams` reports the built-in screen as 2147483648 (internal). While casting on 2026-12-27, the TV did not report 15, so quickCast took it for a cable: it logged `connected` but never noted the TV. The TV's screen is a monitor device whose parent is the TV's own device, `SWD\WiFiDirect\<address>#Miracast`. quickCast now counts a screen as casting when its parent is such a device, with 15 as a second sign, and logs the value the TV reports. The built-in values (6, 11, 13, internal) are the laptop, and other wired values are HDMI. Reading each screen's parent at the 2 second check takes no noticeable time | The value the TV reports, from the log line `a wireless display connected, reporting VideoOutputTechnology`, and HDMI (expected 5) |
| Read the TV's name as it connects | The TV's own device is in the device class `Miracast`, and its name is the same text the Cast panel shows. `Win32_PnPEntity` with `PNPClass='Miracast'` gives it in about 0.6 seconds, and `cfgmgr32` at once. quickCast reads it once, when a wireless screen appears, however it was connected, and also when quickCast starts while casting. If the screen has no such device, quickCast uses the name it chose, or the Cast panel item marked `Connected` | That the name is noted after a connection made by hand, and whether the connected item shows the word `Connected` |
| Find the TV when none is noted yet | Windows keeps the TV's `Miracast` device, and its monitor device, after the TV disconnects. quickCast lists each `Miracast` device that has a monitor device under it, so a TV that only appeared in the Cast panel is never used, and picks the one whose screen appeared last (`DEVPKEY_Device_LastArrivalDate` of the monitor device). The `Miracast` device's own date is not used: it changes whenever the Cast panel finds the TV. On this laptop it found the one TV it had cast to, and not the second TV in the Cast panel. Both devices were made on 2026-12-27, and the laptop last restarted on 2026-12-10 | Whether both devices are still listed after a restart |
| Disconnect without a mouse | quickCast presses `Disconnect` in the Cast panel, or switches to PC screen only with `DisplaySwitch.exe /internal` if there is no such button. PC screen only disconnected the TV on 2026-12-27. Because the list can be slow to fill, quickCast now looks for the button for up to 4 seconds | The `Disconnect` button, which needs the TV connected while the panel is checked, and both ways with the lid closed |
| Open a page through `to-explorer` in the default browser | Works. A generated config with `browser.command` set to the default browser opened a page in it, refused a `javascript:` address and refused `--exec`. Windows reported Chrome as the default through `AssocQueryString`, while the older `UserChoice` registry key still named Edge, because newer Windows 11 builds use `UserChoiceLatest`. quickCast asks `AssocQueryString`, as the shell does | None |
| Read the address and title without the clipboard | Works. In a normal window, the address bar and the page's document element both give the address. In F11 full screen the address bar is gone, but the document element still gives the address of the active tab, so quickCast reads the document element and keeps the last address seen as a fallback. The clipboard was unchanged | Netflix's own full screen, which may differ from F11 |
| Run a bookmarklet in the default browser | Tried 2026-12-27 in Chrome 159.0.8154.113, with a scratch profile and a local test page with a video and captions, using the owner's 53,699 character filter. Putting the text into the address bar (`Address and search bar`) with UI Automation's ValuePattern kept all of it, `javascript:` included, in 0.7 to 0.8 seconds, and Enter sent with `ControlSend` ran it, even while the window was not in front. The badge appeared and the filter muted the video on a filtered word. The bookmarks bar was not needed. Chrome did not update what UI Automation reads while its window was covered, and the player's own full screen hides the badge from it. Edge 159.0.4402.78 names its address bar the same | The same on Netflix, signed in |
| Detect or switch on Netflix subtitles | Not tried: it needs a Netflix account and an episode playing. The `checkSubtitles` step shows a reminder for now | TODO: inspect the Netflix player with UI Automation for a subtitles control |

## Hardware

| File | Holds |
| --- | --- |
| `hardware/feather-esp32-s3.json` | The board's outline, holes, height, header order, printed labels and GPIO numbers, with their sources |
| `hardware/parts-list.md` | Parts, links, prices and stock, with the date they were checked |
| `hardware/wiring.md` | The wiring guide. Its pin table and drawing are generated |
| `hardware/power.md` | Battery, charging, the EN switch and the battery monitor |
| `hardware/case/remote-case.mjs` | The printable case and its test piece, written with Manifold |
| `hardware/wokwi/` | The browser simulation |

### Where the board facts come from

- **Pin numbers and special pins:** `variants/adafruit_feather_esp32s3/pins_arduino.h` in Arduino-ESP32 3.3.12. It gives every button pin, and also GPIO 3 and 4 (I2C to the battery monitor), 7 (I2C power), 13 (red LED), 21 (NeoPixel power) and 33 (NeoPixel data). Those six are reserved in `config/keymap.json`.
- **Header order, printed labels, outline and holes:** Adafruit's Eagle board file in `adafruit/Adafruit-Feather-ESP32-S3-PCB`, commit `2c95ed51a5`. Its README says the files are "common for these products: 5323, 5477, 5885".
- **Height and USB-C socket:** Adafruit's 3D model for product 5323 in `adafruit/Adafruit_CAD_Parts`, commit `0be074c1c4`. There is no model for 5477, but the board file above shows the two share one circuit board. The model's outline and holes match the board file exactly: 50.8 x 22.86 mm, two 2.5 mm holes at the USB-C end and two 2.2 mm holes at the other.

### The case

The case is a tray and a lid, 76 x 194.2 x 17.3 mm, held by three M8 x 1.25 x 10 mm button head screws. Their threads are modeled in posts under the lid: the internal ISO 68-1 profile, 0.3 mm over nominal (`PARAMS.screw.hole`), 7 turns, with a 45-degree entry and a closed end. Each head sits 0.2 mm inside the back in a recess in a tower in the tray, with two one-layer bridging steps over the recess (a slot, then a square) so it prints without supports. The buttons sit in printed sockets under the lid, because 15 buttons of 12 mm in seven rows do not fit on a half-size Perma-Proto board (81 x 51 mm). `checkLayout` in `remote-case.mjs` checks every fit the case relies on, including the thread's length in whole turns, the plastic around each thread and under each head, and each screw's distance from the battery, and `tests/hardware.test.mjs` shows it catches each kind of collision. The STL files are rebuilt from the design, compared byte for byte, and checked to be closed.

The solids are built with [Manifold](https://github.com/elalish/manifold) (`manifold-3d`, WebAssembly). The STL files from the earlier JSCAD design were not closed: the 3D printing skill's `check-stl.py` found hundreds of unpaired edges and facets with zero area, and JSCAD's own repair did not fix them. Manifold's results are always closed, and its WebAssembly gives the same bytes on Windows and Linux: `npm run check:case` passed on Ubuntu 24.04 under WSL with Node.js 22.24.0 on 2026-12-27, against STL files written on Windows. The thread is a closed mesh of its own, a surface whose radius follows the thread profile along a right-hand helix, subtracted from each post.

TODO: print the case and test-fit the parts. Some sizes in `PARAMS` are first guesses, listed in `hardware/case/README.md`.

### Print files

`hardware/case/print/ender-3-v3-se-pla/` holds G-code for a Creality Ender 3 V3 SE with a 0.4 mm nozzle and PLA: `quickcast-test-piece.gcode`, and `quickcast-case.gcode` with the tray and lid on one plate. `print-files.json` records the slicer, the profiles, and the SHA-256 of each G-code file and of every STL file it was sliced from. `npm run check:case` fails when an STL file no longer matches, or a G-code file has changed since it was sliced. G-code is never edited by hand: slice it again.

They were sliced on 2026-12-27 with OrcaSlicer 2.5.4, from `OrcaSlicer_Windows_V2.5.4_x64_portable.zip` on its GitHub release, SHA-256 `8378dc73f1915dd7bb7dae8fcb6c660e6e8aa875e47cdc4ba5340d344bebcf2d`, unzipped and not installed. The profiles are OrcaSlicer's own: `Creality Ender-3 V3 SE 0.4 nozzle`, `0.20mm Standard @Creality Ender3V3SE 0.4` and the printer's default filament, `Generic PLA @Creality Ender-3V3-all`. The only change is `wall_loops` 6 in place of the profile's own, so the 2.35 mm of plastic around each thread is all perimeters. The files in `orcaslicer-profiles/` are those three profiles as user profiles that inherit from them. The G-code's settings block shows all three parents in `inherits_group`, and an empty `post_process`.

To slice them again:

1. Unzip the release into a folder of its own, and make an empty data folder.
2. In the data folder, make `system` and copy `resources/profiles/OrcaFilamentLibrary.opc`, `resources/profiles/Creality.opc` and the `resources/profiles/Creality` folder into it. OrcaSlicer 2.5.4 ships its profiles compiled into these `.opc` files, and the command line reads system profiles only from the data folder.
3. Copy `machine.json`, `process.json` and `filament.json` to `user/default/machine/`, `process/` and `filament/` in the data folder, each named for the `name` inside it, plus `.json`. The command line finds a user profile by its path among those it loaded, and loads only one with a `version`.
4. Run, from a new, empty output folder each time:

   ```text
   orca-slicer.exe --datadir <data> --load-settings "<data>/user/default/machine/<machine>.json;<data>/user/default/process/<process>.json" --load-filaments <data>/user/default/filament/<filament>.json --arrange 1 --slice 0 --outputdir <out> <stl files>
   ```

   It writes `plate_1.gcode`. Copy it over the old file, and update the SHA-256 values in `print-files.json`.

#### The G-code check

Both files were checked with the 3D printing skill's `check-gcode.py`, with `--bed 220x220 --max-z 250 --nozzle 190-230 --bed-temp 55-55 --firmware marlin --travel=-4:220,-15:227 --home-inside --allow M201,M203,M204,M205`, and `--parts 1` for the test piece and `--parts 2` for the case. Where each value comes from:

| Value | Source |
| --- | --- |
| Bed 220 x 220 mm, height 250 mm | The profile's `printable_area` and `printable_height`, and the build size, 220*220*250mm, in Creality's Ender-3 V3 SE user manual V1.1 |
| Nozzle 190 to 230 C, bed 55 C | The filament profile's `nozzle_temperature_range_low` and `_high`, and its plate temperatures |
| Firmware Marlin | Creality's own firmware source, `CrealityOfficial/Ender-3V3-SE` at commit `e7b2bad8ff`, "Open source for Ender-3V3 SE": Marlin, with `STRING_CONFIG_H_AUTHOR "Creality"` |
| Travel X -4 to 220, Y -15 to 227 | Its `Configuration.h`: `X_MIN_POS` is -13, -11 or -4 and `Y_MIN_POS` -15, -18 or -17, depending on the build's platform switches, `X_MAX_POS` 220 or 225 and `Y_MAX_POS` 227. The range given is the one every build allows. The profile's own start code draws its purge line at X -2.1 and -2.4 |
| Head inside after homing | `Z_SAFE_HOMING` at `X_CENTER` and `Y_CENTER`, the middle of the bed |
| M201, M203, M204, M205 | Handled in its `gcode.cpp` and `M200-M205.cpp`. They set limits for this print only. The profile sets the extruder's top speed to 40 mm/s and its acceleration to 5000 mm/s², above the firmware's defaults of 30 mm/s and 3000 to 4000 mm/s². `CLASSIC_JERK` is off, so `M205` X and Y do nothing |

Both files: PASS for file, home, temps, commands and parts, no FAIL, and these UNVERIFIED:

- **heat.** `M109 S220` and `M190 S55` wait only while heating. A nozzle left hotter than 230 C, or a bed left hotter than 55 C, by an earlier print is not caught. The printing steps say to start with the printer switched on fresh and cool.
- **bounds** and **extrusion.** The profile's start code moves and draws its purge line, 7 moves and 4 E moves, before the `G21` OrcaSlicer writes after it. Marlin starts in millimetres, so these are in millimetres unless an earlier file set inches, and then they lie inside the travel above. Every move after `G21` is inside it, and every extrusion of both parts is on the bed.

Not modelled by the script: the firmware has `ENABLE_LEVELING_AFTER_G28` and `AUTO_BED_LEVELING_BILINEAR`, so after `G28` the saved levelling mesh moves Z a little at each point. That is what the first layer relies on, and why the printing steps level the bed first.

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

`src/receiver.cpp` is `quickcast-receiver`, the laptop's half of a link between two computers, for trying quickCast on a laptop while the on-screen remote runs on another computer. It listens on the home network, checks a six-digit link code in constant time, and presses the keys the remote's program sends with `SendInput`, so quickCast's hotkeys see them as they would from the real remote. It is one loop around `select`, with no threads, and builds on Windows and Linux. Its vocabulary and timing are in `include/remote_link.h`, the key logic it shares with the on-screen remote is in `include/held_keys.h`, and `tests/host/remote_link_test.cpp` checks both on every compiler. `tests/receiver.test.mjs` runs the built receiver on `127.0.0.1` with `--no-keys`, with Node playing the controller, and checks the right and wrong code, a wrong version, long and unknown lines, every key in `keymap.json`, repeat, release on disconnect and after 600 ms of silence while a key is down, the connection ending after 5 s of silence, and a second controller replacing the first. The receiver was first built and run on 2026-12-27 with gcc 5.1 and gcc 15.2 on Windows; the Linux build waits for CI.

The on-screen remote's `--laptop <name or address>[:port]` and `--code` options are the controller's half. A worker thread in `remote_window.cpp` resolves the laptop's IPv4 address, connects, sends the first line, reads the receiver's lines and sends keep-alives, posting each change to the window as `readBoard` does. The window tells the board `link 1` when the receiver accepts the code and `link 0` when the connection is lost, so the real connection stands in for the Bluetooth link, with no pretend delay. Key lines go to the receiver from the window thread, under the same lock. With `--laptop` the `HeldKeys` are never fed, so `SendInput` is never reached. `--hidden` runs it without a window. `tests/two-computers.test.mjs`, Windows only, checks it on 2026-12-27 against a Node stand-in: the first line, the key lines for a scripted tap and a 700 ms hold with a keep-alive at least every 200 ms, idle keep-alives about once a second, `bye closing` on quit, connecting again by itself after the stand-in restarts, no second try after `refused wrong-code`, and nothing sent while **Keys to laptop** is off. Then end to end with the real receiver on `127.0.0.1` and `--no-keys`: all 15 buttons by script, with the receiver's lines matching `keymap.json` in order, the link closed when the board slept after `skip 300000`, and the waking key arriving once, as `key tap F24`, after the link was open again. The link between two real computers waits for the owner.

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

- Copying the screen with `BitBlt` or `PrintWindow` gave only the window's background, so the results above come from the log instead of pictures. That was not a limit of copying: it was the blank screen fault in [First try with the TV](#first-try-with-the-tv). WebView2 drew nothing at all, because it was never told the window was showing. With that fixed, a copy of the window from the screen shows the screen, as `--screen-test` checks.
- In Git Bash, an AutoHotkey switch such as `/ErrorStdOut` is turned into a file path. Start AutoHotkey from PowerShell or `cmd` to pass it.

## First try with the TV

The owner tried quickCast with the on-screen remote and the TV on 2026-12-27. Two faults showed, and both are fixed in 1.0.0-alpha.0.6.5:

| What happened | Why | Fix |
| --- | --- | --- |
| The quickCast screen was an empty dark blue page | The WebView2 controller is made while the window is hidden, so it starts out not visible, and nothing set it visible. The page loaded and answered messages, but was never drawn | `Screen.Show` sets `IsVisible` after showing the window, and `Screen.Hide` clears it. `--screen-test` checks it, in `npm test` |
| **Home** opened the Cast panel but never connected by itself | The TV did not report `VideoOutputTechnology` 15, so quickCast took it for a cable and never noted its name. With no TV noted, **Home** can only open the Cast panel | A screen under a `Miracast` device counts as casting, and its name comes from that device. With no TV noted, **Home** uses the TV this laptop cast to last |

**Home** reconnecting the TV without a click, and a hold disconnecting it, were both seen on 2026-12-27 in the [two-computer test](#two-computer-test).

## Two-computer test

The owner ran the two-computer test on 2026-12-27 with quickCast 1.0.0-alpha.0.11.0: the on-screen remote on one computer, and quickCast with `quickcast-receiver` on a laptop by the TV, over the home Wi-Fi, with the lid open and then closed. Every key arrived, **Home** connected the TV in about 6 seconds and a hold disconnected it through the Cast panel, the video buttons the owner tried worked, and Preset 2 saved the play bookmark. With no TV noted yet, quickCast used the TV the laptop had cast to most recently, then noted its name. While casting, the TV reported `VideoOutputTechnology` 5, under a `Miracast` device.

Two faults showed, and both are fixed in 1.0.0-alpha.0.12.0:

| What happened | Why | Fix |
| --- | --- | --- |
| Preset 1 stopped with `run the filter: the web browser has no window open`, one second after the key, each time the browser had been closed. The episode then played without the filter | `to-explorer` returns as soon as it has started the browser, before the browser's first window exists, and `Bookmarklet.Run` looked for the window once | `BrowserPage.WaitWindow` waits for the window until the step's time limit |
| A second Preset 1 opened the play bookmark in a second tab while the first was still open, and Netflix refused to play, with its error M7020 about more than one browser or tab | Every page opened in a new tab, and nothing closed the old one | `Opener.OpenUrl` closes the tab in front first when it is on the same site, with `BrowserPage.CloseSameSite` |

The owner's answers also added the step `toggleFullScreen`, as the example Preset 3, and the `filterBadge` field of `runBookmarklet`. Closing a tab with `Ctrl+W`, and `toggleFullScreen` on a playing episode, could not be tried without a browser window on the owner's screen, so both wait for the owner's next run.

The owner ran a shorter test on 2026-12-28 with quickCast 1.0.0-alpha.0.13.0. This time the kit was not copied to the laptop: both computers reached one synced folder through a junction, and the laptop ran quickCast from there. **Home** connected the TV, and Preset 1 did not work. The laptop's log did not reach the shared folder, so what the laptop showed is not on record, and the cause was found by running `Opener.OpenUrl` in a dry run from three folders: through the junction it answered `to-explorer gave no result`, and from the synced folder's real path and from the project it worked. One fault, fixed in 1.0.0-alpha.0.13.1:

| What happened | Why | Fix |
| --- | --- | --- |
| Preset 1 did not work. Through a junction, opening any page or program fails with `to-explorer gave no result`, whether the browser is open or not | `lib/to-explorer-run.mjs` did its work only if `import.meta.url` equalled `pathToFileURL(process.argv[1]).href`. Node follows links for the first and not for the second, so behind the junction the script ended with exit code 0 and wrote no result. The setup check passed **to-explorer** because its files were there | The script runs whenever Node reads it, and its work moved to `lib/to-explorer-lib.mjs`. The setup check's **to-explorer** line makes a test run |

The fix was checked from the same three folders in a dry run, which opens nothing. A page opening on the laptop, and the rest of the new presets, wait for the owner's next run.

## Casting test

This is the owner's check from `PLAN.md` section 9.1: whether a Netflix episode shows picture and sound on the TV while the laptop casts to it.

1. Press `Windows key + K` and choose the TV. The laptop's screen should appear on the TV.
2. Open Netflix in the default browser and play an episode full screen for 5 minutes.
3. Note whether the picture shows, whether sound comes from the TV, and whether they stay in step.
4. Only if something is wrong: disconnect, plug in an HDMI cable, choose that input on the TV, and repeat steps 2 and 3.

TODO: record the result here: picture, sound, whether they stayed in step, and whether HDMI was needed.

## Open questions

The TV reported `VideoOutputTechnology` 5 while casting, on 2026-12-27, in the log line `a wireless display connected, reporting VideoOutputTechnology 5, under a Miracast device`.

TODO: record the value an HDMI cable reports. If it is also 5, only the `Miracast` device above the screen tells the two apart.

TODO: confirm that quickCast notes the TV's name after a connection made by hand with `Windows key + K`, and that **Home** then reconnects it without a click.

TODO: restart the laptop and confirm the TV's `Miracast` device and its monitor device are still listed, so **Home** finds the TV when none is noted yet.

TODO: confirm the Cast panel's English labels (`Disconnect`, `Connected`) on a real connection. Other Windows display languages use other words, which `os/Windows.ahk` does not know yet.

TODO: confirm that `powercfg /setacvalueindex` changes the lid setting without administrator rights on this laptop. The setup check reads the value back and reports if Windows refused.

TODO: confirm which screen the quickCast window should use when the laptop extends its desktop to the TV instead of mirroring it. It uses the main screen for now.

TODO: confirm that the CI runner can start WebView2, then turn on the host self-test there (`QUICKCAST_SELF_TEST`).

TODO: decide whether the scripts in `tools/` should stop testing `import.meta.url === pathToFileURL(process.argv[1]).href`. Eleven of them do. They are started from the project folder, where the test holds. Started through a link to the project, each would end at once with exit code 0, as `lib/to-explorer-run.mjs` did, and a check would seem to pass.

TODO: run `hardware/wokwi/` on the Wokwi website and press all 15 buttons. It has been checked against the key map and played through on a desktop compiler by `tests/host/wokwi_sketch_test.cpp`, but not run on Wokwi.

## Versions

Versions follow `1.0.0-alpha.<major>.<minor>.<patch>` until the first release. Only the last three numbers move, and none is padded with a zero. `package.json` holds the version and `CHANGELOG.md` records each one.

## Git and personal files

`.gitignore` keeps the personal files in `config/`, local tool folders and build output out of Git. It also re-includes `.gitignore`, `package-lock.json`, `.github/workflows/` and the two `extensions.json` files, because a global Git ignore file can hide them.
