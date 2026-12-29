# TODO

## Current

- [x] `--laptop <name or address>[:port]` and `--code` in `remote_window.cpp`: a worker
  thread connects, sends the first line, reads and sends keep-alives, and the window
  tells the board `link 1` and `link 0`, so the connection is the Bluetooth link. No key
  reaches this computer's Windows in that mode
  - From: Phase 19: The On-Screen Remote Sends to the Laptop
- [x] The window's words: where the keys go, the status line naming the laptop, **Link to
  laptop** and **Keys to laptop**, unchanged without `--laptop`
  - From: Phase 19: The On-Screen Remote Sends to the Laptop
- [x] `--hidden`, and `tools/emulator.mjs` passing `--laptop`, `--code`, `--no-keys`,
  `--off` and `--hidden` through
  - From: Phase 19: The On-Screen Remote Sends to the Laptop
- [x] `tests/two-computers.test.mjs`: against a Node stand-in, then end to end with the
  real receiver on `127.0.0.1`, all 15 buttons, sleep closing the link and the waking
  key arriving once
  - From: Phase 19: The On-Screen Remote Sends to the Laptop
- [x] **Use it from a second computer** in `docs/try-without-the-remote.md`, Part 3 of
  `docs/test-with-the-tv.md`, and the new options in `esp32/emulator/README.md` and
  `docs/developers.md`
  - From: Phase 19: The On-Screen Remote Sends to the Laptop

## Phase 0: Casting Test

The owner's check that a Netflix episode shows picture and sound on the TV while the
laptop casts to it, from `PLAN.md` section 9.1. It only adds a note to
`docs/developers.md`, so it applies no version update. It is done by the owner at any
time before Phase 5.

- [ ] Follow `PLAN.md` section 9.1 and record the result in `docs/developers.md`. No TV
  model is needed

## Phase 2: Laptop App

The AutoHotkey v2 program with its TV-style screens, connecting and disconnecting the
TV, the setup check, bookmarks, presets, mouse mode and test mode. Spikes come first and
their results go in `docs/developers.md`. Its minor version update was applied on
2026-12-26, from `1.0.0-alpha.0.0.0` to `1.0.0-alpha.0.1.0`. The open items wait for
the owner's TV and add notes to `docs/developers.md` only, so they apply no further
version update.

### Connection Spikes

The three spikes on connecting, detecting and disconnecting a TV. They were queued into
`## Current` on 2026-12-26 and are held here again: the parts that need no TV are done
and recorded under **Spike results** in `docs/developers.md`, and on 2026-12-27 the
Cast panel's list and the TV's devices were checked with the TV on. The rest needs the
TV connected. `tools/spikes/README.md` has the steps.

- [ ] Spike: open the Cast panel and connect to a TV by its saved name, including a
  name that contains a quote mark (`"`). Record the result in `docs/developers.md`
  - Checked 2026-12-27 with the TV on but not connected: quickCast's own code finds
    the TV's item in the real Cast panel list by a name with a quote mark, and the
    item can be chosen without a mouse
  - Seen 2026-12-27 in the two-computer test: **Home** connected the TV in about 6
    seconds without a click, three times, the first time with no TV noted yet
  - Waiting for the owner: press **Home** with the TV on and not connected, and see it
    connect without a click
- [ ] Spike: tell apart no TV, HDMI and casting from Windows display information, and
  read the name of a wireless display at the moment it connects, including when the
  owner connected by hand. Record the result in `docs/developers.md`
  - Found 2026-12-27: the TV does not report 15 while casting. quickCast now goes by
    the `Miracast` device above the TV's screen, and reads the TV's name from it
  - Waiting for the owner: run `tools/spikes/display-state.ps1` while casting and
    with HDMI, note the value the TV reports in the log, and check that the connected
    Cast panel item shows `Connected`
- [ ] Spike: disconnect from a wireless display without a mouse. Record the result in
  `docs/developers.md`
  - Done 2026-12-27: PC screen only disconnected the TV
  - Seen 2026-12-27 in the two-computer test: holding **Home** disconnected the TV three
    times, logged as `disconnect by Cast panel: done`
  - Waiting for the owner: run `tools/spikes/cast-panel.ahk` with
    `QUICKCAST_DISCONNECT=1` while casting, to try the Cast panel's Disconnect button

### Browser Spikes

The three spikes on opening pages and reading the browser.

- [ ] Spike: detect or switch on Netflix subtitles
  - Waiting for the owner: needs a Netflix account and an episode playing. The
    `checkSubtitles` step shows a reminder until then

### Build

The program itself, built on the spike results.

### Checks

- [ ] Check: all 15 buttons work in test mode on every screen, focus is never lost, the
  Copilot key does not run Preset 2, and screenshots at 1920x1080 and 3840x2160 are
  readable
  - Passed 2026-12-26: the screen self-test (all 15 buttons and OK on every item, on
    21 screens, in a headless browser and inside the real host), the AutoHotkey tests
    for press, hold and the Copilot key guard, and the screenshots
  - Passed 2026-12-27 with the emulated remote: every button's key reaches quickCast
    and acts, as **Emulator results** in `docs/developers.md` records
  - Waiting for the owner: press the `Ctrl` + `Alt` test keys and the laptop's
    Copilot key once with quickCast running
- [ ] Owner: try connect and disconnect with the lid open and closed

## Phase 3: Hardware Design

The parts list, wiring, power notes, the first real run of the Wokwi simulation, an
automated check that keeps the simulation in step with `config/keymap.json`, and the
first printable case. Its minor version update was applied on 2026-12-26, from
`1.0.0-alpha.0.1.0` to `1.0.0-alpha.0.2.0`. Its first four items were queued into
`## Current` on 2026-12-26. The open items need the owner's Wokwi account and add
notes only, so they apply no further version update.

- [ ] Run `hardware/wokwi/` on Wokwi, fix anything that differs from its README, and
  resolve the README's status line and `TODO:` lines once confirmed
  - Waiting for the owner: running Wokwi needs a Wokwi account or a `wokwi-cli`
    token. The label `TODO:` is resolved from Adafruit's board file, and the pins
    and keys are now checked automatically
- [ ] Owner: run Wokwi and press all 15 buttons

## Phase 4: Firmware

The remote's program on a bare ESP32-S3 Feather: keys, debounce, deep sleep and wake,
battery level, and releasing keys on disconnect. Its minor version update was applied
on 2026-12-26, from `1.0.0-alpha.0.2.0` to `1.0.0-alpha.0.3.0`. Five of its items were
queued into `## Current` on 2026-12-26, and the first sketch is held here again because
only the owner's board can run it. The open items add test results only, so they apply
no further version update.

- [ ] First sketch on the bare board: F13, F24, play/pause and battery level seen by
  Windows. Stop and report if any fail
  - Written and builds: `esp32/src/first-test/`
  - Waiting for the owner: run it as `esp32/README.md` describes, with
    `tools/firmware/key-viewer.ahk`
- [ ] Owner: test each pin by touching a wire from it to GND, then reconnect after
  sleep and after a laptop restart. Record the reconnect delay, and whether a button
  press wakes the laptop from sleep

## Phase 5: Build the Remote

The build guide, the final case after a test fit, and an end-to-end test on battery
power. The work is a guide and case files that refine what earlier phases made, so it
is a patch version update, applied on 2026-12-26 from `1.0.0-alpha.0.3.0` to
`1.0.0-alpha.0.3.1`. The guide and the checklist were queued into `## Current` on
2026-12-26. The open items need the owner's printer and parts.

- [ ] Final case after a test fit, with a battery space that has no sharp edges or
  screw tips
  - Done ahead of the test fit: rounded ribs on three sides of the battery space, and
    a fit check that keeps every screw post 2 mm and every standoff 2 mm from it
  - Waiting for the owner: print the test piece, then the case, and measure the buttons
    and switch. The case needs no room for pin strips: decision 7 put them on a second
    board that stays on the breadboards
- [ ] Owner: complete the checklist on battery power

## Phase 6: Polish

The printable cheat sheet, starting with Windows, plain-language guides, working links
and the live website. Its minor version update was applied on 2026-12-26, from
`1.0.0-alpha.0.3.1` to `1.0.0-alpha.0.4.0`. Four of its items were queued into
`## Current` on 2026-12-26. The website went live on 2026-12-27, in Phase 11.

## Phase 7: Owner Decisions

The owner's answers to the first six decisions in
`.claude/prompts/quick-cast-initial-plan.prompt.md.decisions.md`, applied: the browser
that plays streams, how the buttons are held, and a no-solder breadboard layout to start
with. It adds a guide and a generated drawing, so it is a minor version update, from
`1.0.0-alpha.0.4.0` to `1.0.0-alpha.0.5.0`. All five items were queued into
`## Current` on 2026-12-26.

## Phase 8: Remote Emulator

The remote on this computer, for trying quickCast before any parts arrive: the firmware
in `esp32/src/remote/` built for Windows with its hardware emulated, and an on-screen
remote that sends the same keys. It adds a new program, so it is a minor version update,
from `1.0.0-alpha.0.5.0` to `1.0.0-alpha.0.6.0`. All four items were queued into
`## Current` on 2026-12-26.

## Phase 9: Emulator Checks

Trying quickCast end to end on this computer with the emulator, and the guide for it.
The work checks and documents what Phase 8 made, so it is a patch version update, from
`1.0.0-alpha.0.6.0` to `1.0.0-alpha.0.6.1`. All three items were queued into
`## Current` on 2026-12-27.

## Phase 10: Owner Decisions, Second Round

The owner's answers to decisions 3 and 7 in
`.claude/prompts/quick-cast-initial-plan.prompt.md.decisions.md`, applied: a second
board that stays on the breadboards, so the remote keeps its thin case, and a public
GitHub repository named `quickCast`. The work updates the parts list and guides, and
adds the repository's address, so it is a patch version update, from
`1.0.0-alpha.0.6.1` to `1.0.0-alpha.0.6.2`. All three items were queued into
`## Current` on 2026-12-27.

## Phase 11: Publishing and the First CI Run

Pushing the owner's first commit, turning on the website, and fixing what the first CI
run found. The work fixes a check and the CI workflow and publishes what exists, so it
is a patch version update, from `1.0.0-alpha.0.6.2` to `1.0.0-alpha.0.6.3`. Four items
were queued into `## Current` on 2026-12-27. The Windows job's rerun waits for the
owner to commit the fix.

- [ ] Check: the Windows CI job installs AutoHotkey and passes `npm test`
  - Run locally 2026-12-27: the changed install step downloads the GitHub release,
    matches the pinned SHA-256 and unpacks AutoHotkey 2.0.35
  - Passed 2026-12-27 in the second CI run: the install step, and the AutoHotkey
    host's own tests. The on-screen remote did not build, which Phase 12 fixes
  - Passed 2026-12-27 on the owner's laptop with gcc 15.2, the runner's compiler:
    `npm test`, 150 tests, with the self-test skipped as on CI
  - Waiting for the owner: commit the staged fix. The next run pushes `main` and
    checks the CI run

## Phase 12: The Windows CI Job

Getting the Windows CI job to pass. The second CI run installed AutoHotkey and found
that the runner's newer compiler refuses one line of the on-screen remote, and a run on
the owner's laptop showed that safe saving stops when another program holds a file for
a moment. The work fixes both and tests them, so it is a patch version update, from
`1.0.0-alpha.0.6.3` to `1.0.0-alpha.0.6.4`. All four items were queued into
`## Current` on 2026-12-27. Whether the job passes waits for the owner to commit the
fix.

## Phase 13: Fix the First Try with the TV

The two faults the owner found when trying quickCast with the on-screen remote and the
TV on 2026-12-27: the quickCast screen was an empty dark blue page, and **Home** opened
the Cast panel but never connected by itself. The work fixes both and tests them, so it
is a patch version update, from `1.0.0-alpha.0.6.4` to `1.0.0-alpha.0.6.5`. Five
items were queued into `## Current` on 2026-12-27. The open items need the owner's TV
or a restart and add notes only, so they apply no further version update.

- [ ] Check: **Home** reconnects the TV without a click, and holding **Home**
  disconnects it
  - Waiting for the owner: restart quickCast so it loads the fix, then press **Home**
    with the TV on and not connected, and hold **Home** while it is connected
- [ ] Check that the TV's `Miracast` device and its monitor device are still listed
  after a restart, so **Home** finds the TV when none is noted yet
  - Waiting for the owner: restart the laptop, run `tools/spikes/display-state.ps1`
    and look for the TV under "TVs this laptop has cast to"

## Phase 14: Test with the TV

A plain-language guide, `docs/test-with-the-tv.md`, to testing quickCast on a TV with
the laptop and the on-screen remote, before the real remote exists. Checking Part 1
found that a failed connection left the Cast panel in front, where the remote's **OK**
could choose a TV, so quickCast now closes it. The work adds a guide and fixes that, so
it is a patch version update, applied on 2026-12-27 from `1.0.0-alpha.0.6.5` to
`1.0.0-alpha.0.6.6`. Five items were queued into `## Current` on 2026-12-27. The
open check needs the laptop free for a few minutes, or the owner, and adds notes only.

- [ ] Check: run every step of Part 1 on this laptop and match the words on screen
  - Passed 2026-12-27 on the quickCast screen's own code in a headless browser, fed
    the messages the laptop program sends: every box, screen title, highlight and
    corner label Part 1 names. The notes at the bottom of the screen come from
    `laptop/lib/` and are checked against the code
  - Not run on the laptop's own screen: it was in use during the run, and Part 1 takes
    the whole screen and sends keys to the window in front. Waiting for an idle laptop,
    or for the owner to follow Part 1

## Phase 17: Play a Bookmark with the Profanity Filter

**Preset 1** opens the saved play bookmark, runs the owner's profanity filter
bookmarklet on its page and makes the video full screen. **Preset 2** makes the page
playing the new play bookmark. The owner's real values are in decision 11 and never go
in a committed file. It adds two preset steps, a screen and a guide, so it is a minor
version update, applied on 2026-12-27 from `1.0.0-alpha.0.6.6` to `1.0.0-alpha.0.7.0`.
It was planned before Phase 15, but ran after it. Five items were queued into
`## Current` on 2026-12-27.

- [ ] Check: on the test page, Preset 1 opens the bookmark, the badge appears, a word on
  the filter's list mutes the video, and the window goes full screen. Running Preset 1
  twice leaves the filter on. Preset 2 saves the address in a window and in full screen,
  and changes nothing when the address cannot be read
  - Passed 2026-12-27 with quickCast's own steps in a scratch Chrome profile on a local
    test page: 16 checks, including the second run on the same page, a page without
    captions, and the F11 fallback. Preset 2 changing nothing was tried with the browser
    not in front, which is when quickCast cannot read the address
- [ ] Owner: the same on Netflix, signed in. Restart quickCast first if it was started
  before this phase

## Phase 15: Case with Printed Threads

The owner's answer to decision 9: M8 x 1.25 threads printed in the lid's posts in place
of the M2.5 pilot holes, with recessed screw heads, a test piece and more fit checks. The
STL files from the earlier design were not closed, so the case is now built with
Manifold. It changes the case design and adds a printable part, so it is a minor version
update, applied on 2026-12-27 from `1.0.0-alpha.0.7.0` to `1.0.0-alpha.0.8.0`. It ran
before Phase 17, out of the planned order, so its version was moved to follow Phase 17's
before either was committed. Five items were queued into `## Current` on 2026-12-27. The
open items need a CI run or the owner's printer, and add notes only.

- [ ] Check: `check-stl.py` passes on all three STL files, `npm run check` passes,
  and the STL files match the design on Linux in CI
  - Passed 2026-12-27: `check-stl.py` on all three files (closed, manifold, outward,
    1, 1 and 2 shells, no zero-area facets, inside 220 x 220 mm), and `npm run check`
  - Passed 2026-12-27 on Linux outside CI: `npm run check:case` on Ubuntu 24.04 under
    WSL, Node.js 22.24.0, against STL files written on Windows
  - Waiting for the next CI run, after the owner commits and pushes
- [ ] Owner: print the test piece and record whether the screw turns and the button fits,
  and any change to `screw.hole`, `plungerHole` or `frameDepth`

## Phase 16: Print Files

G-code for the owner's Creality Ender 3 V3 SE with a 0.4 mm nozzle and PLA, from
decision 8, sliced with OrcaSlicer 2.5.4 from its GitHub release, and a printing section
in the case guide. It adds print files and a check that they match the STL files, so it
is a minor version update, applied on 2026-12-27 from `1.0.0-alpha.0.8.0` to
`1.0.0-alpha.0.9.0`. Five items were queued into `## Current` on 2026-12-27. Printing
is for the owner. No file was sent to a printer.

- [ ] Check: the full result of the G-code check, with every FAIL fixed and every
  UNVERIFIED line listed
  - Done 2026-12-27: no FAIL in either file after M201, M203, M204 and M205 were
    checked in Creality's firmware source and allowed. UNVERIFIED in both: heat (the
    waits only heat), and bounds and extrusion (the profile's start code runs before
    `G21`). The full result is under **Print files** in `docs/developers.md`
  - Waiting for the owner: start each print with the printer switched on fresh and cool,
    after levelling the bed
- [ ] Owner: print `quickcast-test-piece.gcode`, then `quickcast-case.gcode`, and
  record the real time and how the parts fit

## Phase 18: The Receiver

The laptop's half of a link between two computers, so the on-screen remote on one
computer can work quickCast on a second one over the home network, in place of the real
remote's Bluetooth. `quickcast-receiver` presses the keys the remote's program sends,
with `SendInput`, through the same hotkeys the real remote will use. It adds a program,
two headers and their tests, so it is a minor version update, applied on 2026-12-27
from `1.0.0-alpha.0.9.0` to `1.0.0-alpha.0.10.0`. Five items were queued into
`## Current` on 2026-12-27. The two-computer test itself is the owner's to run.

- [ ] Check: `npm test` with `QUICKCAST_SELF_TEST=0`, `npm run test:host` and
  `npm run check` pass, the receiver builds with each compiler on this computer, and a
  run by hand on `127.0.0.1` with `--no-keys` prints the expected lines
  - Passed 2026-12-27 with PlatformIO's gcc 5.1 and gcc 15.2 on Windows: the 15
    receiver tests, the host test, and a run by hand with Node as the controller.
    Binding to `127.0.0.1` asked no firewall question
  - Not run: the two window tests in `tests/laptop.test.mjs`, because a window may not
    open on this computer while the owner may be watching the TV
  - Waiting for CI: the Linux build of the receiver and the host test, in the Linux
    host-tests job. No Linux compiler was reachable on this computer

## Phase 19: The On-Screen Remote Sends to the Laptop

The controller's half of the two-computer link: the on-screen remote connects to
`quickcast-receiver` over the home network in place of its pretend Bluetooth, and the
guides explain how to use it from a second computer. It adds options, a test and a guide
section, so it is a minor version update, applied on 2026-12-27 from
`1.0.0-alpha.0.10.0` to `1.0.0-alpha.0.11.0`. Five items were queued into `## Current`
on 2026-12-27.

- [ ] Check: `npm test` with `QUICKCAST_SELF_TEST=0`, `npm run test:host` and
  `npm run check` pass with both programs built by each compiler on this computer, and
  the diff of `remote_window.cpp` has no path that can call `SendInput` while `--laptop`
  is set
  - Passed 2026-12-27 with gcc 5.1 and gcc 15.2: 6 link tests and 15 receiver tests, all
    hidden and on `127.0.0.1`. `SendInput` is reached only through `sendToWindows`, which
    returns at once with `--laptop`, and the held keys are never fed in that mode
  - Not run: the two window tests in `tests/laptop.test.mjs`, because of the quiet rule.
    No picture of the window in this mode was made: the script's `screenshot` step writes
    BMP, and the guides use PNG
- [ ] Owner: the link between two real computers, with the receiver on the laptop and the
  on-screen remote on this computer, after the Windows firewall question

## Phase 20: The Owner's Kit

Everything the owner double-clicks for the two-computer test, in `.user-tests/`, which
Git ignores: a script that fills a kit folder for the laptop from what quickCast loads,
the laptop's check, start, stop and log scripts, a controller script that remembers the
laptop's address, a shared link code, and a dry mode for every script that starts a
program. It changes only ignored files and this file, so it applies no version update.
Its items are listed here only, with no personal detail.

- [x] The kit maker, which builds the emulator if needed, copies what `Paths` in
  `laptop/lib/Store.ahk` and the code load, adds the built receiver and the laptop's
  scripts, and keeps one link code across runs
- [x] The owner's own files travel apart from the program, in `first-run-config`, and the
  laptop copies them into its config only where a file is not there yet. `settings.json`
  is never copied
- [x] The laptop's check script: AutoHotkey v2, Node.js, every kit file, the filter, the
  play bookmark, and a running copy of quickCast or the receiver, each with its fix, and
  a pointer to **Setup check** for what quickCast checks itself
- [x] The laptop's start, stop and collect-logs scripts, and the controller's start
  script, which asks for the laptop's name or address once
- [x] Check: the kit made, its quickCast validated with AutoHotkey's `/Validate`, Node
  finding `to-explorer` inside the kit in a dry run, the check script run in a scratch
  copy, every start script run in dry mode, a second kit copied over the scratch copy
  with a changed `bookmarks.json` surviving, and `git status` showing nothing from
  `.user-tests/`
  - Passed 2026-12-27. Not run, because of the quiet rule: starting the kit's quickCast
    or the receiver for real
- [ ] Owner: the play bookmark on this computer is still the example address, so the
  kit's check marks it to fix. Set it on quickCast's Presets screen before making the
  kit again, or press Preset 2 on the laptop while an episode plays

## Phase 21: Instruction, Source Map and Feedback

The step-by-step instruction for the two-computer test, with an id on every step and
the exact on-screen words taken from the code, a source map from each step to the files
and words it depends on with a check that fails when they drift, a feedback form with
the two open questions for the owner, a script that adds a problem block, and the prompt
that turns feedback into changes. All of it is in `.user-tests/`, which Git ignores, and
in `.claude/prompts/`, so it applies no version update. Its items are listed here only.

- [x] `START-HERE.md`, parts A to H and the troubleshooting table, with every message
  the two presets can show, and the video buttons table from `config/programs.json`,
  `Actions.ahk` and Netflix's own keyboard shortcuts page
- [x] `source-map.json` and `check-steps.mjs`, which fails with a list of step ids when a
  file is gone, a quoted text is no longer in its file or in the instruction, or
  `package.json` has moved on from the version the instruction names
- [x] `FEEDBACK.md` with the results table, problem and wish blocks, and the two
  questions: full screen again after Back, and what next and previous mean.
  `controller\3-add-feedback.cmd` adds a dated block
- [x] `.claude/prompts/two-computer-test-feedback.prompt.md`, the prompt that acts on
  entries with no status, judged against `GOAL.md`
- [x] Check: `check-steps.mjs` passes, `npm test` with `QUICKCAST_SELF_TEST=0` and
  `npm run check` pass, and `git grep` finds no streaming address, filter text, TV name
  or computer name in a tracked file
  - Passed 2026-12-27
- [x] Owner: the two-computer test, from `.user-tests/two-computer-test/START-HERE.md`.
  Install what `1-check-laptop.cmd` asks for on the laptop, sign in to the streaming
  service in Chrome, connect to the TV once with `Windows key + K`, answer the firewall
  question, run parts C to H, then paste the one line from part H
  - Done by the owner 2026-12-27. The feedback is worked in Phase 22

## Phase 22: Two-Computer Test Feedback

The changes from the owner's feedback on the two-computer test of 2026-12-27, worked with
`.claude/prompts/two-computer-test-feedback.prompt.md` and judged against the goal in
`.user-tests/two-computer-test/GOAL.md`. The entries and their statuses are in
`FEEDBACK.md` there, which Git ignores. It fixes one fault, changes how pages open, and
adds a preset step and a field, so it is a minor version update, applied on 2026-12-28
from `1.0.0-alpha.0.11.0` to `1.0.0-alpha.0.12.0`. Its items are listed here only.

- [x] Fault: the bookmarklet step gave up at once when the browser was still starting.
  `BrowserPage.WaitWindow` waits for the window until the step's time limit
- [x] Fault: a second Preset 1 left two tabs on one site, and the streaming site refused
  to play. `Opener.OpenUrl` closes the tab in front first when it is on the same site
- [x] The owner's answer on full screen: the step `toggleFullScreen`, as example
  Preset 3, **Full screen on or off**
- [x] `filterBadge` on `runBookmarklet`, so the step runs any bookmarklet without it and
  keeps the filter's badge check with it
- [x] The guides: the Advanced Profanity Filter extension as the profanity filter, a
  bookmarklet as an optional step of Preset 1, ideas for other presets, and the run's
  results in `docs/developers.md`
- [x] Check: the AutoHotkey tests, `npm test` with `QUICKCAST_SELF_TEST=0`,
  `npm run check` and `check-steps.mjs` pass
  - Passed 2026-12-28: 153 AutoHotkey checks, 175 tests with 2 skipped, 9 checks
  - Not run: the two window tests in `tests/laptop.test.mjs`, and anything with a
    browser window, a key press or the TV, because of the quiet rule. Closing a tab with
    `Ctrl+W` and `toggleFullScreen` on a playing episode are reasoned from the code
- [ ] Owner: copy the new kit to the laptop, run its `1-check-laptop.cmd`, which swaps
  the laptop's presets for the new ones, and try steps E2, E3 with the new Preset 3, and
  E6 again. `START-HERE.md` lists the steps under **If you ran this test before**
- [ ] Owner: answer the new question in `FEEDBACK.md` on more preset buttons. The board
  has 2 spare pins, so 6 more buttons is a new design for the remote

## Phase 23: The Wokwi Demo Starts Dark

The browser demo in `hardware/wokwi/` tells the product's story in the order it happens,
worked with `.claude/prompts/smoke-n-mirror-wokwi-demo.prompt.md`: the screen starts
dark, **Home** makes a small light blink for the laptop receiving the key, and then the
screen turns on. The picture keeps only the wires a person would build. All of it is
pretend, and nothing in the real remote's program changes. It adds behaviour to the demo,
a check and a test, so it is a minor version update, applied on 2026-12-28 from
`1.0.0-alpha.0.12.0` to `1.0.0-alpha.0.13.0`. Its items are listed here only.

- [x] The sketch starts dark and stays black until **Home**: nothing is drawn while dark,
  the battery level and the sleep state still update, and the hints go to the text panel
- [x] The laptop light on GPIO 2: one blink for every key sent, three more when **Home**
  turns the screen on, and none for a button that cannot wake a sleeping remote. Presses
  during the three blinks cannot cut them short or hold the screen back
- [x] Fault: `loop()` and the code it called read the clock separately, so a timer could
  fire at once when the millisecond changed between them. The sketch reads the clock
  once in each pass
- [x] `tests/host/wokwi_sketch_test.cpp` and the stand-ins in `tests/host/wokwi_sketch/`:
  the sketch itself, unchanged, played through on a desktop compiler.
  `tools/host-tests.mjs` puts a test's own folder first on its include path
- [x] The picture: a blue `wokwi-led`, notes for the light and for the hidden wires, and
  the wires of the screen, the slider and the light hidden with an empty colour
- [x] `checkPretendParts` in `tools/lib/hardware.mjs`, run by `npm run check:hardware`,
  with a test for each rule in `tests/hardware.test.mjs`
- [x] The guide `hardware/wokwi/README.md` and its website copy, the two rows under
  **Checks** in `docs/developers.md`, and `CHANGELOG.md`
- [x] Check: `npm test` with `QUICKCAST_SELF_TEST=0`, `npm run check`,
  `node tools/host-tests.mjs` and `pio run -d hardware/wokwi` pass
  - Passed 2026-12-28: 184 tests with 2 skipped, 9 checks, 5 host test files with 123
    checks in the new one, and the PlatformIO build with no warnings. The new test fails
    for each of 25 faults put into copies of the sketch. The host tests also pass with
    `g++` 13.3 on Ubuntu under WSL
  - `npm test` passes with `CXX` set to a MinGW-w64 `g++` 15.1. With the first `g++` on
    this computer's PATH, Cygwin's, 2 tests fail and 18 are cancelled, because that
    compiler cannot build the Windows programs in `esp32/emulator/src/`. An unchanged
    copy of the commit before this work fails the same way
  - Not run: Wokwi itself, so the look of the picture with its wires hidden, the light
    without a resistor and GPIO 2 on the simulated board are not verified. The two
    window tests in `tests/laptop.test.mjs` were skipped because of the quiet rule
- [ ] Owner: open the saved Wokwi project linked at the top of `README.md`, paste the new
  `diagram.json` and `sketch.ino` over the old ones as steps 2 to 4 of the guide
  describe, press play, and try the first rows of **Try these**: the dark start, the
  light, the screen turning on and holding **Home**. Save the project so its public link
  shows the new demo. This can share a sitting with the open Wokwi items of Phase 3
- [ ] Owner: look at the picture. The light and the notes should sit clear of the other
  parts, and no wire should show except the button wires and the black wire. Report
  anything that differs from the guide

## Phase 24: Program the Remote, and a Shorter Two-Computer Test

Asked by the owner on 2026-12-28, ahead of the first test with the real remote: a
plain-language guide for copying the program onto the board and getting the remote
working, a plain answer to whether the remote needs a cable, and the two-computer test
cut down to one use case with a new set of presets. The owner named
`1.0.0-alpha.0.13.0` as the version this belongs to, so it applies no version update, and
its tracked changes are recorded under that version in `CHANGELOG.md`. Nothing in the
laptop program or the remote's program changed. Its items are listed here only.

- [x] `docs/program-the-remote.md`: the tools, PlatformIO's terminal, the first test on
  the bare board, the remote's program, pairing, the key viewer and the first press, with
  what to expect day to day and what to do when a step fails
- [x] The guide's links: the website's menu, `README.md`, `docs/index.md`,
  `docs/build-the-remote.md`, `hardware/breadboard.md`, `esp32/README.md` and
  `docs/end-to-end-checklist.md`, and the website's copies
- [x] Fault in a guide: `hardware/wokwi/README.md` said the real remote's program had not
  been written
- [x] The two-computer test in `.user-tests/`, which Git ignores: three presets from the
  steps quickCast already has, a short instruction for one use case, a new feedback
  file, and a kit that keeps the laptop's presets and filter in step with the
  controller's
- [x] Check: `npm test` with `QUICKCAST_SELF_TEST=0`, `npm run check` and
  `check-steps.mjs` pass, and `pio run -d esp32 -e remote -e first-test` builds
  - Not run: anything with a board, a browser window, a key press or the TV. The guide's
    steps with the board follow the tools' instructions and the program's code
- [ ] Owner: run the short two-computer test in `.user-tests/two-computer-test/` and fill
  in its feedback file
- [ ] Owner: when the board arrives, work through `docs/program-the-remote.md` and report
  each step that differs from what the guide says. Its two `TODO:` lines, and the ones
  under **Firmware results** in `docs/developers.md`, are filled in from that run

## Phase 25: Opening Pages Behind a Folder Link

From the owner's second two-computer test, on 2026-12-28, with the kit in a folder that
both computers reach through a junction into a synced drive: **Home** connected the TV
and Preset 1 did not work. The laptop's log did not reach the shared folder, so the
fault was found by reproducing it. Version update: patch, `1.0.0-alpha.0.13.0` to
`1.0.0-alpha.0.13.1`. Its items are listed here only.

- [x] Fault in quickCast: `laptop/lib/to-explorer-run.mjs` ended with no result and no
  error when quickCast's folder was reached through a junction or a symlink, so nothing
  opened. It now runs whenever Node reads it, and its work is in
  `laptop/lib/to-explorer-lib.mjs`
- [x] Fault in quickCast: the setup check passed **to-explorer** while nothing could
  open. `Setup.ToExplorerItem` makes a test run, a dry run that opens nothing
- [x] `node laptop/lib/to-explorer-run.mjs --check`, for a check from a script
- [x] Tests that would have caught it: the script started through a junction from a copy
  laid out like the laptop's, and the setup check's line with a helper that gives no
  result
- [x] The test's own files in `.user-tests/`, which Git ignores: the laptop's check tries
  opening a page, stopping the laptop collects its logs, the step checker finds the
  project from inside the shared folder, and the instruction describes the shared folder
- [x] Check: `npm test` with `QUICKCAST_SELF_TEST=0`, `npm run check` and
  `check-steps.mjs` pass. A dry run of `Opener.OpenUrl` from the kit through the
  junction fails before the fix and passes after it
  - Not run: a page opening on the laptop, a key press or the TV. The dry run plans the
    page and opens nothing
- [ ] Owner: run the short two-computer test again and fill in its feedback file
- [ ] Decide on the same test of the started script in the 11 scripts under `tools/`. It
  is a `TODO:` in `docs/developers.md`

## Complete

> 81 earlier items in `TODO-archive.md`, newest last.

- [x] Download the OrcaSlicer 2.5.4 portable zip into `.tmp/` and stop if its SHA-256
  does not match
  - From: Phase 16: Print Files
- [x] Slice with OrcaSlicer's own Ender-3 V3 SE profiles, with no `post_process`, the
  threads upright and the posts solid, with 6 walls
  - From: Phase 16: Print Files
- [x] `quickcast-test-piece.gcode` and `quickcast-case.gcode` in
  `hardware/case/print/ender-3-v3-se-pla/`, the tray and lid on one plate, each checked
  with `check-gcode.py` with limits from the profile and Creality's own firmware source
  - From: Phase 16: Print Files
- [x] Record the SHA-256 of the STL files each G-code file was made from, and make
  `npm run check` fail when they no longer match
  - From: Phase 16: Print Files
- [x] A plain-language printing section in `hardware/case/README.md`
  - From: Phase 16: Print Files
- [x] `esp32/emulator/include/remote_link.h`: the link's lines, limits and timing, its
  line reader, the constant-time code check and the private-address test, with
  `tests/host/remote_link_test.cpp` for every compiler
  - From: Phase 18: The Receiver
- [x] `esp32/emulator/include/held_keys.h`: one copy of press, repeat and release-all for
  the on-screen remote and the receiver, with `SendInput` behind a function a test can
  replace
  - From: Phase 18: The Receiver
- [x] `quickcast-receiver`, `esp32/emulator/src/receiver.cpp`: listens, checks the first
  line, presses keys, and follows every safety point: private addresses, one controller,
  known lines only, every key let go on disconnect, on request and after 600 ms of
  silence
  - From: Phase 18: The Receiver
- [x] `tools/emulator.mjs` builds the receiver on every system, `npm run receiver` runs
  it, and a built copy runs without a compiler
  - From: Phase 18: The Receiver
- [x] `tests/receiver.test.mjs` over loopback with `--no-keys`, and the receiver's section
  in `esp32/emulator/README.md` and `docs/developers.md`
  - From: Phase 18: The Receiver
