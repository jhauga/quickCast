# Changelog

All notable changes to quickCast are recorded here. Versions follow [Semantic Versioning](https://semver.org/). Until the first release, versions take the form `1.0.0-alpha.<major>.<minor>.<patch>` and only the last three numbers move.

## [1.0.0-alpha.0.6.4] - 2026-12-27

### Added

- Tests that safe saving waits for a file another program holds for a moment, and gives up, keeping the old file and leaving no temporary file, when the hold lasts.
- The second CI run's results, and how to build the emulator with the CI runner's compiler, in `docs/developers.md`.

### Fixed

- The on-screen remote builds with gcc 15.2, the compiler on the Windows CI runner, which refused a cast between function pointer types in `esp32/emulator/src/remote_window.cpp`.
- Safe saving tries again for about a second when Windows refuses to replace a file because another program, such as a virus scanner, holds it. The save used to fail at once, which stopped the AutoHotkey tests partway through one run on a laptop.
- `tests/ahk/run.ahk` writes its files and log lines to its own temporary folder, not to quickCast's data folder in `%LOCALAPPDATA%`.

## [1.0.0-alpha.0.6.3] - 2026-12-27

### Added

- The website, <https://jhauga.github.io/quickCast/>, published by GitHub Pages from `docs/` on `main`, and linked from the README.
- The first CI run's results under **Checks** in `docs/developers.md`.

### Changed

- `npm run check:links` counts only files Git would publish, and their folders, so a link to an ignored file fails on the laptop as it does on GitHub. Paths are matched with their exact capitals, as GitHub Pages matches them.
- The design notes in `PLAN.md` are no longer part of the repository. The README no longer links to them, and `docs/developers.md` says where comments that name a section of them point.

### Fixed

- The Windows CI job downloads AutoHotkey 2.0.35 from its GitHub release, which matches the same pinned SHA-256. `autohotkey.com` answered CI runners with a browser check page instead of the file.

## [1.0.0-alpha.0.6.2] - 2026-12-27

### Added

- The repository's address: in `package.json` as `homepage`, `repository` and `bugs`, in the download step of `docs/set-up-the-laptop.md`, and with the website's address under **Website** in `docs/developers.md`.
- A second ESP32-S3 Feather on the parts list, optional, for the breadboards. It gets the pin strips and stays on the breadboards, so the board inside the remote needs none and the case keeps its depth.

### Changed

- Prices and stock on the parts list, the breadboard guide and `PLAN.md` checked again on 2026-12-27. No price changed. The 25 ft wire's stock is now given, for the red spool.
- The breadboard and build guides use the second board, and the build guide warns never to solder pin strips to the board for the remote.

### Fixed

- The parts list says five buttons are spare, not two: two packs of 10 hold 20, and the remote uses 15.

## [1.0.0-alpha.0.6.1] - 2026-12-27

### Added

- `docs/try-without-the-remote.md`: a plain-language guide to trying every button with the on-screen remote, linked from the README, the website's home page and its menu.
- **Emulator results** in `docs/developers.md`: all 15 buttons, Home held, mouse mode, sleep and wake, and a dropped connection, tried with quickCast on a laptop.
- A `capture` script step in the on-screen remote, which saves another window's picture.

## [1.0.0-alpha.0.6.0] - 2026-12-26

### Added

- The remote emulator in `esp32/emulator/`: the remote's program, `esp32/src/remote/main.cpp`, built unchanged for a computer, with the board, buttons, Bluetooth keyboard, battery monitors and deep sleep emulated. Sleeping ends its process and a wake button starts a new one, as the chip starts again from `setup()`.
- `quickcast-remote.exe`, an on-screen remote for Windows: the 15 buttons where they sit on the printed case, a power switch, the laptop's Bluetooth, the battery level and monitor chip, and a log of what the remote did. It never takes the keyboard focus, and sends each key the program sends to Windows, repeating held keys as Windows does. A right-click holds a button down.
- `npm run emulator` builds both into `.tmp/emulator/` and opens the on-screen remote. `npm run emulator:build` only builds them.
- `tests/emulator.test.mjs`, which drives the real program on a step clock: every button's key, debouncing, nothing sent before connecting, releasing every key when the connection drops, the waking press, the battery level from either chip, and sleep after exactly 5 minutes. `tests/host/hid_keys_test.cpp` checks the Windows key for every button.

## [1.0.0-alpha.0.5.0] - 2026-12-26

### Added

- `hardware/breadboard.md` and `hardware/breadboard.svg`: the board and all 15 buttons on two full-size breadboards, with a table of every hole and every wire, for trying the buttons before anything goes into the case.
- `tools/lib/breadboard.mjs`, which works the layout out from `config/keymap.json` and the board file, and checks it: every hole is used once, no part overlaps or sits under the board, every wire reaches, and each button joins only its own pin to `GND`, whichever way round it sits.
- A **The profanity filter** section in `docs/set-up-the-laptop.md`, with the Advanced Profanity Filter's install links for Chrome and Edge.

### Changed

- The parts list drops the Perma-Proto solder board, which the printed case does not need, and lists two full-size breadboards and pin strips as optional, with prices and stock checked on 2026-12-26.
- `PLAN.md` names Chrome, the browser Windows reports as the default on this laptop, as where streams play.

## [1.0.0-alpha.0.4.0] - 2026-12-26

### Added

- **Start with Windows** in Settings: a switch, with a confirmation, that adds or removes a quickCast shortcut in your Startup folder.
- `docs/key-map-cheat-sheet.md`: every button, its key and what it does in quickCast, Netflix and the browser, generated from `config/keymap.json` and printable on one page.
- Print styles for the website, so the cheat sheet fits one page.
- Website copies of the hardware and firmware guides in `docs/hardware/` and `docs/esp32/`, so the same links work on GitHub and on the website.
- `tools/check-links.mjs`: checks every link and `#section` in the Markdown files, and that links in `docs/` stay inside the website.
- Checks that the cheat sheet and the website copies are up to date.

### Changed

- The README and the plain-language guides had a final pass for readers with no electronics or coding background, and start with `<!-- explain-like-i-am-5 -->`. The README's developer section is unchanged.

## [1.0.0-alpha.0.3.1] - 2026-12-26

### Added

- `docs/build-the-remote.md`: printing the case, testing the board without soldering, soldering the buttons, fitting the switch, board and battery, and closing the case, with each safety section before the steps it covers.
- `docs/end-to-end-checklist.md`: one evening of normal use on battery power, from Home and connecting the TV to sleep and wake.

### Changed

- The case's battery space has a third rounded rib, at the USB-C end, and the fit check keeps the board's standoffs 2 mm from the battery.
- The breadboard is optional. The board is tested with jumper wires instead, because pin strips do not fit in the case. The parts total is $44.25.

## [1.0.0-alpha.0.3.0] - 2026-12-26

### Added

- The remote's firmware in `esp32/`, built with PlatformIO: `espressif32` 8.0.0 with Arduino-ESP32 3.3.12, NimBLE-Arduino 2.5.2 and HijelHID_BLEKeyboard 0.6.0, all pinned.
- All 15 buttons from `keymap.h`, sent as keyboard and media keys with separate press and release, and 20 ms debouncing.
- Deep sleep after 5 minutes without a press, woken by any of the 12 wake buttons. The key of the button that woke it is sent once the laptop reconnects.
- Battery level from either battery monitor chip, MAX17048 or LC709203F, reported to Windows every minute.
- The NeoPixel and I2C power are switched off before sleep, and every key is released before sleep and when the connection drops.
- `first-test`: the go or no-go test for a bare board, sending `F13`, `F24` and Play/Pause from the Boot button.
- `esp32/include/remote_logic.h`, the firmware's decisions that need no hardware, with desktop tests in `tests/host/`.
- `tools/host-tests.mjs` to run those tests, and `tools/firmware/key-viewer.ahk` to watch the keys the remote sends.
- CI jobs that build both firmware environments and run the desktop tests.

## [1.0.0-alpha.0.2.0] - 2026-12-26

### Added

- `hardware/parts-list.md`: every part with an Adafruit link, prices and stock checked on 2026-12-26, a total of $49.20, and optional screws.
- `hardware/wiring.md`: the button layout, where each pin is on the board, and a pin table and full drawing generated from `config/keymap.json`.
- `hardware/power.md`: battery safety, charging, the EN power switch, the two battery monitor chips, and the board's special pins.
- `hardware/feather-esp32-s3.json`: the board's outline, holes, height, header order, printed labels and GPIO numbers, from Adafruit's board file, Adafruit's 3D model and the Arduino-ESP32 3.3.12 pin file.
- A first printable case in `hardware/case/`: a JSCAD design, two STL files, preview images, and a fit check for buttons, screws, board, battery, switch and USB-C opening.
- `tools/hardware.mjs`: checks the board's pins, the Wokwi sketch, the Wokwi wiring, the Wokwi guide's pin table and `hardware/wiring.md` against `config/keymap.json`.
- `tools/case.mjs`: rebuilds the case and checks that its STL files match the design.
- Tests for both checks, showing that each kind of drift or collision is caught.

### Changed

- `config/keymap.json` reserves GPIO 3, 4, 7, 21 and 33 as well as 13, because the board uses them for the battery monitor, I2C power and the NeoPixel.
- `hardware/wokwi/README.md` says how the board prints its pin labels, and that its pins are now checked automatically.

## [1.0.0-alpha.0.1.0] - 2026-12-26

### Added

- The laptop program, `laptop/quickCast.ahk`: an AutoHotkey v2 host with a TV-style screen in WebView2, loaded only from `laptop/gui/`.
- Home, Bookmarks, Presets and Settings screens, driven only by the arrows, OK and Back, with an on-screen keyboard for renaming.
- Startup flow with Automatic, Cast only and HDMI only, reconnecting to the last TV, and a failure screen with Try again, Pick another TV and Continue on laptop.
- A background note of the last connected TV, and disconnecting by holding Home or from a Home tile. A hold never also runs the press action.
- `laptop/os/` layer for Windows 10 and Windows 11: display state, the Cast panel, the default browser, Bluetooth, wireless display support and the lid setting.
- Setup check, including the lid setting, changed only after confirming on screen and undoable.
- Opening pages and programs through `to-explorer` with `--json` and `--no-exec`, using the browser Windows really opens links in.
- Buttons per program, mouse mode with hold-to-move and an on-screen indicator, and a preset runner limited to the allowed steps, each with a time limit.
- Safe saving: files are written to a temporary file and moved into place, and a damaged file is kept and never overwritten.
- Test mode with `Ctrl` + `Alt` keys and a clickable remote on screen.
- `laptop/bridge-messages.json`, the list of messages the screen may send to the host.
- Vendored, pinned and hashed: `WebView2.ahk` with `ComVar.ahk` and `Promise.ahk` (thqby), `WebView2Loader.dll` 1.0.2903.40 (Microsoft) and `UIA.ahk` (Descolada).
- Tests for the host in AutoHotkey, for the screen's logic, the `to-explorer` helper and the vendored files, a self-test of every button on every screen, run in a headless browser and inside the real host, and screenshots at 1920x1080 and 3840x2160.
- A CI job on Windows that installs AutoHotkey 2.0.35, checked against its SHA-256, and runs the tests.
- Spike scripts in `tools/spikes/`, spike results in `docs/developers.md`, and `docs/set-up-the-laptop.md`.

### Changed

- JSON is read by quickCast's own strict reader, `laptop/lib/Json.ahk`, instead of `JSON.ahk` from `thqby/ahk2_lib`, which reads some damaged files as empty without an error.

## [1.0.0-alpha.0.0.0] - 2026-12-26

### Added

- `config/keymap.json`: the 15 buttons, each with its key, GPIO, board label, wake setting and default action.
- JSON schemas for the key map, actions, buttons per program, settings, app list, bookmarks and presets.
- `config/programs.json` with button actions for a Netflix video and for the web browser.
- Example settings, app list, bookmarks and presets in `config/examples/`.
- Key map validator, `keymap.h` generator and config checks in `tools/`, with tests.
- Generated `esp32/include/keymap.h` with HID usage IDs and the deep sleep wake pin mask.
- Text check that fails on em dashes, en dashes and personal user folder paths.
- Icon and logo as SVG, with PNG and ICO exports.
- Website skeleton in `docs/` for GitHub Pages, and a developer guide.
- CI workflow that runs the tests and checks, compiles `keymap.h`, and builds the website.
- `README.md`, `LICENSE` (MIT), `TODO.md` and `package.json` with `to-explorer` as a dependency.
