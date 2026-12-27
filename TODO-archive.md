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
