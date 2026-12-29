# Changelog

All notable changes to quickCast are recorded here. Versions follow [Semantic Versioning](https://semver.org/). Until the first release, versions take the form `1.0.0-alpha.<major>.<minor>.<patch>` and only the last three numbers move.

## [1.0.0-alpha.0.13.1] - 2026-12-28

From the owner's second two-computer test, of 2026-12-28: Preset 1 did not work on the laptop.

### Fixed

- Pages and programs did not open when quickCast's folder was reached through a folder link, a junction or a symlink. Every open failed with `to-explorer gave no result`, whether the browser was open or not. `laptop/lib/to-explorer-run.mjs` did its work only if it found itself to be the script Node was started with, by comparing `import.meta.url` with `process.argv[1]`. Node follows links for the first and not for the second, so behind a link the script ended with exit code 0, no result and no error. It now runs whenever Node reads it.
- The setup check passed its **to-explorer** line whenever the files were there, so it passed while nothing could open. The line now needs attention, with `a test run failed:` and the reason, when a test run gives no result.

### Added

- `laptop/lib/to-explorer-lib.mjs`: the argument check, the command line and the call to `to-explorer`, moved out of `to-explorer-run.mjs`, so the tests load it without starting anything.
- `node laptop/lib/to-explorer-run.mjs --check`: plans opening a page with a config of its own, opens nothing, and prints `ok` or the reason it cannot. Started with no request, the script prints its usage and exits with 2.
- `Setup.ToExplorerItem`: the setup check's test run, a dry run through `Opener.Run` with the config quickCast really uses. It is skipped when the **Node.js** line already needs attention.
- Tests in `tests/laptop.test.mjs`: the script started as quickCast starts it, started from a copy laid out like the laptop's and reached through a junction, a refused request, the usage line, `--check`, and that the script holds no test of whether it is the started script. In `tests/ahk/run.ahk`: the setup check's line after a good test run, after a helper that gives no result, and without Node.js.

### Changed

- `docs/developers.md`: how the two helper files share the work and why the script has no test of the started script, `--check`, the setup check's test run, the result of the 2026-12-28 test, and a `TODO:` on the same test in the scripts under `tools/`, which are not changed here. `docs/set-up-the-laptop.md` says what the **to-explorer** line now tells you.

## [1.0.0-alpha.0.13.0] - 2026-12-28

The browser demo in `hardware/wokwi/` now starts dark and shows the laptop receiving each key. A new guide covers putting the program on the real remote and connecting it over Bluetooth.

### Added

- A laptop light in the Wokwi demo: a blue LED on GPIO 2 that blinks once, for 150 ms, for every key the remote sends. It stands for the laptop receiving the key. A button that cannot wake a sleeping remote sends nothing, so the light stays off.
- **Home** pressed while the demo's screen is dark: the text panel says the laptop heard it, the light blinks three times with the screen still black, and then the screen turns on with `Connecting to last TV` and the tiles. Presses during the blinks are ignored and cannot hold the screen back.
- `tests/host/wokwi_sketch_test.cpp`: the Wokwi sketch itself, unchanged, built on a desktop compiler against stand-ins for the Arduino core and the two Adafruit libraries in `tests/host/wokwi_sketch/`, and played through with 123 checks: the dark start, the light, every button, hold-to-disconnect, debounce, sleep and wake, every screen, drawing off the screen, and that `loop()` never waits. `node tools/host-tests.mjs` and the CI job run it.
- A check of the demo's pretend parts in `npm run check:hardware`: every wire to the screen, the slider or the light is hidden and no button or GND wire is, every wire names a part in the picture, no pretend part is on a button's GPIO, the pins in the sketch match the picture, and the light reaches GND.
- `tools/host-tests.mjs`: a test with a folder named after it, `tests/host/<name>/` beside `<name>_test.cpp`, gets that folder as its first include path, so it can bring stand-in headers of its own.
- `docs/program-the-remote.md`, **Program the remote**: a plain-language guide to copying the remote's program onto the board with VS Code and PlatformIO IDE, running the first test on the bare board, pairing **quickCast Remote** with the laptop, checking the buttons with the key viewer, and the first press reaching quickCast. It opens by answering whether the remote needs a cable: it does not, the keys travel over Bluetooth, and the cable is for copying the program and for power. It is on the website's menu, in the guides lists of `README.md` and `docs/index.md`, and in the list of guides that `tests/docs.test.mjs` checks for the plain-language marker. Both programs were built here with the guide's commands. The steps that need a board have not been tried, and the guide says so.

### Changed

- The Wokwi demo's screen starts dark and stays black until **Home** is pressed, and goes dark again when **Home** is held for 2 seconds or the **Disconnect** tile is chosen. Nothing is drawn while it is dark: the status bar and the battery level appear, up to date, when the screen turns on. Hints that were written on the dark screen go to the text panel.
- The demo's picture shows only the wires a person would build: the 15 button wires and the black GND wire. The wires to the screen, the slider and the light are hidden with an empty colour, and a note in the picture says they are there. The screen's note says it is dark until Home is pressed.
- `hardware/wokwi/README.md`: the dark start and the light, new rows under **Try these** and **If something goes wrong**, the text panel's new lines, and what was and was not verified. `docs/developers.md` says what `npm run check:hardware` and `npm run test:host` now cover.
- `docs/build-the-remote.md`, `hardware/breadboard.md` and `docs/end-to-end-checklist.md` send the reader to **Program the remote** for copying the program and pairing. `esp32/README.md` points to it from its first lines.
- `hardware/breadboard.md` says that the cable is the breadboard board's power, that any USB charger will do once the program is on the board, and that the keys reach the laptop over Bluetooth.

### Fixed

- In the Wokwi sketch, `loop()` read the clock once and the code it called read it again. When the millisecond changed between the two readings, a timer fired at once: a **Home** tap could count as a 2 second hold, a release could put the remote to sleep, and connecting could finish instantly. The sketch now reads the clock once in each pass. This was found by reading the code, not seen on Wokwi, and the new test fails if it comes back.
- `hardware/wokwi/README.md` said the program for the real remote had not been written. It now says that the real remote gets the program in `esp32/`, not the model's, and links to **Program the remote** and **Build the remote**.
- The **Preset** line of `docs/end-to-end-checklist.md` described a preset the examples no longer have. It now says what the example Preset 1 does: the play bookmark opens and goes full screen.

## [1.0.0-alpha.0.12.0] - 2026-12-28

From the owner's two-computer test of 2026-12-27.

### Added

- The preset step `toggleFullScreen`, **Full screen on or off** on the Presets screen: it leaves full screen if the window in front is full screen, with Escape and then F11 as **Back** does, and otherwise does what `fullScreen` does, with the same optional `key`. It stops with a reason while quickCast's own screen is in front.
- `filterBadge` on the step `runBookmarklet`, **Run the filter bookmarklet, and wait for its badge** on the Presets screen. With it the step does what it did before: it waits for the badge `Profanity filter on`, leaves a page that already shows it alone, and passes on the filter's request for captions.
- **Ideas for other presets**, **Run a bookmarklet with Preset 1** and **A filter as a bookmarklet** in `docs/play-with-a-filter.md`, and a **Two-computer test** section with the run's results in `docs/developers.md`.

### Changed

- Opening a page first closes the tab in front of the default browser when that tab is on the same site, so a streaming site never has two tabs. It applies to pages opened by a preset and from the Home screen. Only the tab in front is closed, with `Ctrl+W` and only while the browser's window is the active one, and at most 3 times.
- `runBookmarklet` without `filterBadge` runs any bookmarklet and ends once it has run, so it no longer needs a filter's badge. The step is **Run the bookmarklet** on the Presets screen, and its failure note says `run the bookmarklet`.
- Example Preset 3 is **Full screen on or off**, the step `toggleFullScreen` with the key `f`, in place of **All done**. Holding **Home** still disconnects the TV.
- `docs/play-with-a-filter.md` and **The profanity filter** in `docs/set-up-the-laptop.md`: the profanity filter is the Advanced Profanity Filter extension, with its audio muting and the player's subtitles switched on, and a bookmarklet is an optional step of Preset 1. Step 11 of Part 1 in `docs/test-with-the-tv.md` describes the new Preset 3.
- The example `config/examples/bookmarklet.txt` no longer calls itself a filter.

### Fixed

- Preset 1 stopped with `the web browser has no window open` one second after the key whenever the browser had been closed, and the episode played without the filter. The bookmarklet step now waits for the browser's window until its time limit.

## [1.0.0-alpha.0.11.0] - 2026-12-27

### Added

- The on-screen remote's `--laptop <name or address>[:port]` and `--code <six digits>` options: every key goes to `quickcast-receiver` on that computer over the home network, and none to this computer's Windows. The connection stands in for the Bluetooth link: the board is told `link 1` when the receiver accepts the code and `link 0` when the connection is lost, the connection closes when the board sleeps or is switched off and opens again when it starts, a lost connection is tried again about once a second, and a refusal stops the trying until the link switch is turned off and on. Keep-alives go at least every 200 ms while a key is down and every second otherwise, and 5 s without an answer counts as a lost connection.
- In that mode the window says where the keys go, the status line names the laptop (connected to it, looking for it, or refused by it with the reason in plain words), **Laptop Bluetooth** becomes **Link to laptop** and **Keys to Windows** becomes **Keys to laptop**. Without `--laptop` the window is unchanged.
- `--hidden`: the on-screen remote runs without showing its window, for tests and pictures. Scripts and `screenshot` still work.
- `npm run emulator` passes `--laptop`, `--code`, `--no-keys`, `--off` and `--hidden` through to the on-screen remote.
- `tests/two-computers.test.mjs`, Windows only and always hidden: the on-screen remote against a Node stand-in for the receiver, then end to end with the real receiver on `127.0.0.1` with `--no-keys`, pressing all 15 buttons by script, sleeping, and waking with the key arriving once.
- **Use it from a second computer** in `docs/try-without-the-remote.md`: what it does, what each computer needs, starting the receiver, the Windows firewall question and what to tick, starting the on-screen remote with the laptop's address and the code, how to stop, and that it is for a home network only, with new rows under **If something goes wrong**. Part 3 of `docs/test-with-the-tv.md` can now be done from a second computer.
- The new options, the link's row under **What is real and what is pretend** in `esp32/emulator/README.md`, and what was checked, in `docs/developers.md`.

## [1.0.0-alpha.0.10.0] - 2026-12-27

### Added

- `quickcast-receiver`, in `esp32/emulator/src/receiver.cpp`: the laptop's half of a link between two computers. It listens on the home network for the on-screen remote, checks a six-digit link code in constant time, and presses the keys the remote's program sends with `SendInput`, as the laptop's Bluetooth keyboard driver would from the real remote. One controller at a time, private IPv4 addresses only, only the keys `config/keymap.json` allows, every key let go when the connection ends, on request, after 600 ms without a line while a key is down, and when it stops. Options: `--port`, `--bind`, `--code`, `--no-keys` and `--log`. It builds on Windows and Linux, and prints its lines instead of pressing with `--no-keys`.
- `esp32/emulator/include/remote_link.h`: the link's lines, limits and timing, its line reader, the code check and the private-address test, with no system include, and `tests/host/remote_link_test.cpp`, which checks it on every compiler.
- `esp32/emulator/include/held_keys.h`: the keys held down in Windows, their repeat and release-all, now shared by the on-screen remote and the receiver, with the `SendInput` call behind a function a test can replace.
- `npm run receiver` builds the receiver and runs it, passing arguments after `--` to it. With no compiler it runs the copy already built and says so, so the program can be copied to a laptop without one.
- `tests/receiver.test.mjs`: the receiver over loopback with Node as the controller, always on `127.0.0.1` with `--no-keys`.
- The receiver, its options, its lines, the link and its safety points in `esp32/emulator/README.md`, and a paragraph under **The emulator** in `docs/developers.md`.

### Changed

- `tools/emulator.mjs` builds three programs. The on-screen remote's key logic moved into `held_keys.h`, with no change to what it does.
- Git ignores `.user-tests/`.

## [1.0.0-alpha.0.9.0] - 2026-12-27

### Added

- G-code for a Creality Ender 3 V3 SE with a 0.4 mm nozzle and PLA, in `hardware/case/print/ender-3-v3-se-pla/`: `quickcast-test-piece.gcode`, about 17 minutes and 4.75 g, and `quickcast-case.gcode`, the tray and lid on one plate, about 3 hours 19 minutes and 84 g. Sliced with OrcaSlicer 2.5.4 and its own Ender-3 V3 SE profiles, with 6 walls so the plastic around each thread is solid.
- `print-files.json`, which records the slicer, the profiles and the SHA-256 of each G-code file and of the STL files it was sliced from. `npm run check:case` fails when they no longer match.
- The profiles used, as user profiles that inherit from OrcaSlicer's, in `orcaslicer-profiles/`.
- A printing section in `hardware/case/README.md`: which file, which printer, nozzle and plastic, the test piece first, levelling, the memory card from Creality's manual, the time and plastic, and not to use the files on any other printer.
- How the files were made and checked, and how to slice them again, under **Print files** in `docs/developers.md`.

### Changed

- The parts list gives the plastic the slicer reports for the case. Git keeps G-code files byte for byte.

## [1.0.0-alpha.0.8.0] - 2026-12-27

### Added

- `hardware/case/quickcast-test-piece.stl`: a corner of the tray with one screw recess, and a corner of the lid with one threaded post and one button socket, to print before the case. Its preview is in the case guide and the build guide.
- The case's screw: M8 x 1.25 x 10 mm button head socket cap screws, Fastener SuperStore 227436, $31.16 for a carton of 100 on 2026-12-27, turned with a 5 mm hex key. The parts list, the case guide and the build guide name it.
- Fit checks for the screws: the thread is a whole number of turns, at least 2 mm of plastic around each thread and under each head, at least 1.2 mm over the end of each thread, the tip stops short of the end of the thread, each screw is 2 mm from the battery and clear of the board, buttons, switch, USB-C opening and standoffs, and each part fits a 220 x 220 mm bed.
- `npm run check:case` checks that each STL file is closed.

### Changed

- The case's threads are printed: three M8 x 1.25 threads, 7 turns long, in posts under the lid, with a 45-degree entry and a closed end. Each screw head sits in a recess 0.2 mm inside the back, with bridging steps over it so it prints without supports. Three screws replace five.
- The case is now 76 x 194.2 x 17.3 mm, 11.5 mm longer and 3.65 mm thicker, to fit the screw posts and their heads.
- The case is built with Manifold (`manifold-3d`) in place of JSCAD, whose STL files were not closed. JSCAD is no longer a dependency.
- The parts total is $75.41 with the screws. The M2.5 screw set is off the parts list.

## [1.0.0-alpha.0.7.0] - 2026-12-27

### Added

- Presets for watching a show with a profanity filter: **Play bookmark** opens the play bookmark, runs the filter bookmarklet on its page and makes the video full screen, and **Update play bookmark** makes the page that is playing the new play bookmark. They are the example Presets 1 and 2.
- The step `runBookmarklet`: it runs only `config/bookmarklet.txt`, which must start with `javascript:`, on the page the preset opened, once that page has loaded. It puts the text into the browser's address bar with UI Automation and presses Enter in that window only. If the filter's badge is already on the page it does nothing, it fails if the badge never appears, and it passes on the filter's request for captions as a note.
- The step `savePlayBookmark`: it saves the address of the page in front, read at that moment, in a window or in full screen, and changes nothing if it cannot read one.
- `fullScreen` takes a key to press in the page first, such as `f` for a video player, and presses F11 if the window is not full screen after it.
- The play bookmark on the Presets screen, set from a saved bookmark or a typed address.
- `config/examples/bookmarklet.txt`, which filters nothing and says so on the page.
- `docs/play-with-a-filter.md`, linked from the README, the website's home page and menu, `docs/set-up-the-laptop.md` and `docs/test-with-the-tv.md`.
- How the bookmarklet runs, tried with a 53,699 character filter, under **Spike results** in `docs/developers.md`.

### Changed

- The example bookmarks hold only the play bookmark.
- `fullScreen` sends F11 to the window that was in front when the step began, so the key never reaches another window.
- Git ignores `config/bookmarklet.txt`.

## [1.0.0-alpha.0.6.6] - 2026-12-27

### Added

- `docs/test-with-the-tv.md`: a plain-language guide to testing quickCast on a TV with the laptop and the on-screen remote. Part 1 needs no TV, Part 2 connects, plays an episode and disconnects, and Part 3 tries the lid closed. It ends with a results table. The README, the website's home page and menu, and `docs/try-without-the-remote.md` link to it.

### Changed

- The emulator's README says that its `capture` step copies quickCast's screen with what WebView2 draws.

### Fixed

- When connecting failed or was stopped, the Cast panel stayed in front, so the remote's arrows and **OK** went to the Cast panel's list instead of **Continue on laptop**, and **OK** could choose a TV there. quickCast now closes the Cast panel and brings its own screen back in front.
- The check that F23 alone runs Preset 2 read the laptop's real keyboard, so it failed when a modifier key was held on the laptop during the run.

## [1.0.0-alpha.0.6.5] - 2026-12-27

### Added

- With no TV noted yet, **Home** connects to the TV this laptop cast to last. Only a TV this laptop has cast to is used, never one that only appears in the Cast panel.
- The TV's name is read from its `Miracast` device as it connects, however it was connected, and when quickCast starts while casting. The Cast panel is still read if there is no such device.
- The log records the `VideoOutputTechnology` value a wireless display reports as it connects.
- `--screen-test` for `quickCast.ahk`, and `tools/screen-picture.ps1`, which copies the shown window from the screen. `npm test` runs it, and fails if the window shows one flat color after it opens the first or the second time.
- Tests with made-up screens: a wireless display with a value other than 15, HDMI, both at once, two known TVs, and a name with a quote mark.
- **First try with the TV** in `docs/developers.md`.

### Changed

- **Spike results** in `docs/developers.md` record the Cast panel's real list and the TV's devices, checked with the TV on. The finding under **Emulator results** that a copy of the screen gives only the window's background is corrected: it was the blank screen fault.
- Disconnecting waits up to 4 seconds for the Cast panel's `Disconnect` button, because the panel can be slow to fill in its list.
- `tools/spikes/display-state.ps1` shows the device above each screen and the TVs this laptop has cast to, and `tools/spikes/cast-panel.ahk` waits for the TV list to fill in.

### Fixed

- The quickCast screen was an empty dark blue page. WebView2 was never told the window was showing, so it drew nothing. Opening and hiding the screen now tells it.
- A TV that does not report `VideoOutputTechnology` 15 while casting was taken for a cable, so quickCast never noted it and **Home** could not reconnect it. A screen under a `Miracast` device now counts as casting, with 15 as a second sign.
- `npm test` closed a quickCast that was already running from the same folder. A test run now leaves it, and the remote's keys, alone.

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
