# TODO archive

Completed items rolled out of `TODO.md`, oldest first. Nothing reads
this file to decide what to work on: it is here so a finished item can
still be found by name.

## Archived 12-26-26

- [x] `hardware/parts-list.md` with a purchase link for every part, and prices and stock
  rechecked and dated. Link it from `README.md`
  - From: Phase 3: Hardware Design
- [x] `hardware/wiring.md` with the full 15-button drawing and pin table, generated
  from or checked against `keymap.json`
  - From: Phase 3: Hardware Design
- [x] `hardware/power.md` with the EN switch, battery polarity warning and gauge notes
  - From: Phase 3: Hardware Design
- [x] Check the simulation's pins and keys against `keymap.json` in the automated
  checks, so the hand copy cannot drift
  - From: Phase 3: Hardware Design
- [x] Prove the pinned versions build together. Try PlatformIO first, then Arduino CLI
  - From: Phase 4: Firmware
- [x] Debounce, separate press and release, all 15 buttons from `keymap.h`
  - From: Phase 4: Firmware
- [x] Release every key on disconnect and before sleep
  - From: Phase 4: Firmware
- [x] Deep sleep with 12-button wake, reconnect, and sending the waking press
  - From: Phase 4: Firmware
- [x] `docs/build-the-remote.md`, with safety ahead of the steps it applies to
  - From: Phase 5: Build the Remote
- [x] End-to-end checklist: Home, connect TV, preset, filter, pause, bookmark, mouse
  mode, sleep, wake
  - From: Phase 5: Build the Remote
- [x] `docs/key-map-cheat-sheet.md`, generated from `keymap.json`, printable on one page
  - From: Phase 6: Polish
- [x] Start with Windows as a Settings switch that can be turned off
  - From: Phase 6: Polish
- [x] Final README and guides through the `explain-like-i-am-5` skill, starting with
  `<!-- explain-like-i-am-5 -->`
  - From: Phase 6: Polish
- [x] All docs links work
  - From: Phase 6: Polish
- [x] Spike: open a page in the default browser through `to-explorer` with a generated
  config, on a laptop where Chrome is not the default
  - From: Phase 2: Laptop App `->` Browser Spikes
- [x] Spike: read the address and title from the default browser, in and out of full
  screen, without losing the clipboard
  - From: Phase 2: Laptop App `->` Browser Spikes
- [x] AutoHotkey host, WebView2 window, validated message bridge, vendored helpers
  pinned with licenses
  - From: Phase 2: Laptop App `->` Build
- [x] Home, Bookmarks, Presets and Settings, driven only by arrows, OK and Back
  - From: Phase 2: Laptop App `->` Build
- [x] On-screen keyboard for renaming
  - From: Phase 2: Laptop App `->` Build
- [x] `laptop/os/` layer with automatic system detection, covering Windows 11 and
  Windows 10
  - From: Phase 2: Laptop App `->` Build
- [x] Startup flow with Automatic, Cast only and HDMI only, reconnecting to the last
  connected TV, and the failure screen
  - From: Phase 2: Laptop App `->` Build
- [x] Background note of the last connected TV, updated on every connection however it
  was started
  - From: Phase 2: Laptop App `->` Build
- [x] Disconnect by holding Home and from a Home tile. A hold must never also run the
  press action
  - From: Phase 2: Laptop App `->` Build
- [x] Setup check from `PLAN.md` section 6.7, including the lid setting with confirm
  and undo
  - From: Phase 2: Laptop App `->` Build
- [x] `to-explorer` wrapper, default browser lookup, and `config/apps.json` tiles for
  streaming sites and allowed programs
  - From: Phase 2: Laptop App `->` Build
- [x] Setting for what shows after connecting: quickCast Home or the plain desktop
  - From: Phase 2: Laptop App `->` Build
- [x] Per-program actions, mouse mode with hold-to-move, and a visible mouse mode
  indicator
  - From: Phase 2: Laptop App `->` Build
- [x] Preset runner limited to the steps in `PLAN.md` section 6.4, with time limits
  - From: Phase 2: Laptop App `->` Build
- [x] Safe saving: write to a temporary file, then replace. A damaged file shows a
  message and is kept, not overwritten
  - From: Phase 2: Laptop App `->` Build
- [x] Test mode with ordinary keys and the clickable remote
  - From: Phase 2: Laptop App `->` Build
- [x] First version of `docs/set-up-the-laptop.md`, including the Node.js install step
  and closed-lid use
  - From: Phase 2: Laptop App `->` Build

## Archived 12-27-26

- [x] First printable case, sized from published dimensions. Confirm that the outline
  in Adafruit's `Adafruit_CAD_Parts` folder for 5323 matches 5477 before using it
  - From: Phase 3: Hardware Design
- [x] Check: pins in every hardware file match `keymap.json`
  - From: Phase 3: Hardware Design
- [x] Battery level from either gauge chip
  - From: Phase 4: Firmware
- [x] NeoPixel and I2C power off during sleep
  - From: Phase 4: Firmware
- [x] Check: every remaining `TODO:` is listed in the final report
  - From: Phase 6: Polish
- [x] Record the owner's answers in the decisions file, and ask again where an answer
  matches none of the options
  - From: Phase 7: Owner Decisions
- [x] Follow the default browser Windows reports, Chrome on this laptop, in `PLAN.md`
  and the laptop guide, with install links for the Advanced Profanity Filter
  - From: Phase 7: Owner Decisions
- [x] Leave the Perma-Proto off the parts to buy, and list the breadboard parts with
  prices and stock checked and dated
  - From: Phase 7: Owner Decisions
- [x] Breadboard drawing and wire table in `hardware/breadboard.md`, generated from
  `keymap.json` and the board file
  - From: Phase 7: Owner Decisions
- [x] Check the breadboard layout in `npm run check`: every wire reaches, nothing
  overlaps, and each button joins only its own pin to `GND`
  - From: Phase 7: Owner Decisions
- [x] Build the unchanged `esp32/src/remote/main.cpp` for Windows against an emulated
  board, buttons, Bluetooth keyboard, battery monitor and deep sleep
  - From: Phase 8: Remote Emulator
- [x] On-screen remote with the 15 buttons from `keymap.json`, which never takes the
  keyboard focus and sends the keys the Bluetooth remote would send
  - From: Phase 8: Remote Emulator
- [x] Controls for the power switch, the Bluetooth connection, the battery level and
  sleep, and a log of every key pressed and released
  - From: Phase 8: Remote Emulator
- [x] Tests for the emulated parts, run by `npm test` when a compiler is found
  - From: Phase 8: Remote Emulator
- [x] With quickCast running, press every button on the emulated remote: Home pressed
  and held, mouse mode, presets, bookmark, media keys, sleep and wake
  - From: Phase 9: Emulator Checks
- [x] Plain-language guide to trying quickCast without the remote, linked from the
  README and the website
  - From: Phase 9: Emulator Checks
- [x] Record the results in `docs/developers.md`, and list every remaining `TODO:`
  - From: Phase 9: Emulator Checks
- [x] Record the owner's answers to decisions 3 and 7 in the decisions file
  - From: Phase 10: Owner Decisions, Second Round
- [x] A second board for the breadboards, so the remote keeps the thin case: the
  parts list with every price and stock checked and dated, `PLAN.md`, and the
  breadboard and build guides
  - From: Phase 10: Owner Decisions, Second Round
- [x] Create the public GitHub repository `quickCast` and add it as `origin`, without
  pushing, and fill in the project page address in the guides and `package.json`
  - From: Phase 10: Owner Decisions, Second Round
- [x] Check: host-side tests for debounce and key map pass, and the firmware builds in
  CI
  - Passed 2026-12-26 on the owner's laptop: `tests/host/` with MinGW g++ 5.1
    (`keymap.h` and 40 firmware logic checks), and both PlatformIO environments
  - Passed 2026-12-27 in the first CI run: `tests/host/` with `g++` on Linux, and
    both PlatformIO environments
  - From: Phase 4: Firmware
- [x] GitHub Pages is live, once the owner approves
  - Approved in decision 3. The public repository `jhauga/quickCast` was created on
    2026-12-27, empty, and is the `origin` remote
  - Done 2026-12-27: `main` pushed after the owner's first commit, and Pages turned on
    for `/docs`. The website answers at <https://jhauga.github.io/quickCast/>
  - From: Phase 6: Polish
- [x] Push the owner's first commit to `origin` and turn on GitHub Pages for `/docs`
  - From: Phase 11: Publishing and the First CI Run
- [x] Make the link check count only files Git would publish, and drop the README's
  link to the unpublished `PLAN.md`
  - From: Phase 11: Publishing and the First CI Run
- [x] Download AutoHotkey in the Windows CI job from its GitHub release, checked
  against the same SHA-256
  - From: Phase 11: Publishing and the First CI Run
- [x] Record the first CI run's results in `docs/developers.md`
  - From: Phase 11: Publishing and the First CI Run
- [x] Build the on-screen remote with the CI runner's gcc 15.2, which stopped the
  Windows job: the function pointer cast in `esp32/emulator/src/remote_window.cpp`
  - From: Phase 12: The Windows CI Job
- [x] Retry replacing a file for about a second when safe saving finds it held by
  another program, such as a virus scanner, with tests for a short and a long hold
  - From: Phase 12: The Windows CI Job
- [x] Keep the files and log lines of `tests/ahk/run.ahk` out of quickCast's real data
  folder
  - From: Phase 12: The Windows CI Job
- [x] Record the second CI run's results, and how to build with the runner's
  compiler, in `docs/developers.md`
  - From: Phase 12: The Windows CI Job
- [x] Set the WebView2 controller visible when the quickCast screen opens and hidden
  when it closes, with a test that copies the real window from the screen after it
  opens the first and the second time, and fails on one flat color
  - From: Phase 13: Fix the First Try with the TV
- [x] Count a screen as casting when its monitor device's parent is a `Miracast`
  device, with `VideoOutputTechnology` 15 as a second sign, and log the value the TV
  reports
  - From: Phase 13: Fix the First Try with the TV
- [x] Read the TV's name from its `Miracast` device once, when a wireless screen
  appears, with the Cast panel as the fallback
  - From: Phase 13: Fix the First Try with the TV
- [x] With no TV noted, use the TV this laptop cast to last, and check connecting and
  disconnecting by name against the Cast panel's real list
  - From: Phase 13: Fix the First Try with the TV
- [x] Tests with made-up screens, and **Spike results**, **Emulator results** and the
  connection spikes brought up to date, with no TV name, device ID or address
  committed
  - From: Phase 13: Fix the First Try with the TV
- [x] Part 1 of `docs/test-with-the-tv.md`, no TV needed: every button step with what
  appears after it, and the Cast panel closed when connecting fails or is stopped, so
  the remote's buttons reach **Continue on laptop**
  - From: Phase 14: Test with the TV
- [x] Part 2, with the TV: connect once, disconnect, reconnect with **Home**, an episode
  full screen for 5 minutes, picture and sound noted separately, and **Home** held to
  disconnect, with an HDMI cable if the picture is black
  - From: Phase 14: Test with the TV
- [x] Part 3, lid closed: it needs a Bluetooth mouse, or waits for the real remote
  - From: Phase 14: Test with the TV
- [x] How to restart quickCast after an update, and a results table for the Phase 0
  casting test and the open Phase 2 checks, filled in off GitHub, with generic names
  only
  - From: Phase 14: Test with the TV
- [x] Link the guide from `README.md`, `docs/index.md`,
  `docs/try-without-the-remote.md` and the website's menu, and add it to the marker
  test in `tests/docs.test.mjs`
  - From: Phase 14: Test with the TV
- [x] M8 x 1.25 threads modeled in the lid's posts: 0.3 mm over nominal, 2.35 mm of
  plastic around each, a 45-degree entry, 7 whole turns and a closed end, with three
  screws in place of five
  - From: Phase 15: Case with Printed Threads
- [x] Each screw head in a recess 0.2 mm inside the back, every screw at least 2 mm from
  the battery and clear of the board, buttons, switch and USB-C opening, the case grown
  to 76 x 194.2 x 17.3 mm, and each part inside a 220 x 220 mm bed
  - From: Phase 15: Case with Printed Threads
- [x] One real M8 screw, with its shop link, price and the stock the page shows, dated,
  in `hardware/parts-list.md`, `hardware/case/README.md` and
  `docs/build-the-remote.md`, with the 5 mm hex key, the M2.5 set removed and the
  totals corrected
  - From: Phase 15: Case with Printed Threads
- [x] `hardware/case/quickcast-test-piece.stl`, and fit checks for the thread length,
  the plastic around the thread and under the head, and the distance to the battery
  - From: Phase 15: Case with Printed Threads
- [x] The STL files and preview images rebuilt with Manifold, so they are closed, and
  `docs/build-the-remote.md` with the test piece printed first
  - From: Phase 15: Case with Printed Threads
- [x] Try the ways to run a bookmarklet, in Chrome with a scratch profile and a local
  test page, with the full 53,699 character filter, and record what worked in
  `docs/developers.md`
  - From: Phase 17: Play a Bookmark with the Profanity Filter
- [x] The play bookmark, `playBookmark`, opened by Preset 1 and set on the Presets
  screen, and the new step `savePlayBookmark` for Preset 2, using only an address read
  at that moment
  - From: Phase 17: Play a Bookmark with the Profanity Filter
- [x] The new step `runBookmarklet`: only `config/bookmarklet.txt`, only on an http or
  https page, once per page, failing if the badge never appears, with the captions note,
  and `fullScreen` with a page key and F11 as the fallback
  - From: Phase 17: Play a Bookmark with the Profanity Filter
- [x] This computer: `config/bookmarklet.txt` ignored before it was made, its SHA-256
  checked, copies kept, Presets 1 and 2 and `playBookmark` set as decision 11 says, and
  the owner's quickCast closed first so its older copy could not be saved over them
  - From: Phase 17: Play a Bookmark with the Profanity Filter
- [x] The examples, schema, `Validate.ahk`, Presets screen and tests for the new
  steps, and `docs/play-with-a-filter.md`, linked from the README, the website and
  both guides
  - From: Phase 17: Play a Bookmark with the Profanity Filter
