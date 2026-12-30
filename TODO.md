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

## Phase 26: Streaming Services, and Back Goes Home

The first phase of `.claude/prompts/finalize-second-two-computer-test.prompt.md`, from the
owner's asks R8 and R9 after the second two-computer test: the buttons do the same in a
video on every streaming service, and **Back** in a video goes to the service's home page.
Version update: minor, `1.0.0-alpha.0.13.1` to `1.0.0-alpha.0.14.0`.

- [x] `config/services.json` and its schema: Netflix and YouTube, each key from the
  service's own keyboard shortcut page, read 2026-12-28, with its address beside it.
  Loaded by `Config.LoadAll` with `Validate.Services`, and checked by `validateServices`
  in `tools/lib/config.mjs` and `npm run check:config`
- [x] The video actions, resolved through the table when the button is pressed, with the
  general keys as the fallback, and a note in place of a guessed episode key
- [x] One `streamingVideo` block in `config/programs.json` in place of `netflixVideo`,
  matched by the new `video` condition. The `browser` block stays
- [x] **Back** in a video: leaves full screen, then opens the service's home page in the
  same tab through `BrowserPage.TypeAddress`, the code `runBookmarklet` now shares
- [x] The preset steps `fullScreen` and `toggleFullScreen` are unchanged, and the owner's
  presets are untouched
- [x] Tests: the schema, a key without its source or date, a site in two services and a
  home page on another site in `tests/config.test.mjs`. In `tests/ahk/run.ahk`, with
  stand-ins: the same button on both services and an unknown site, the fallback, the
  home page in all three cases, a page that is not a service, and the matching blocks
- [x] Guides: the cheat sheet's **Keys in streaming video** table with its sources,
  **Watching a video** in `docs/set-up-the-laptop.md`, and the services table in
  `docs/developers.md`. Website copies refreshed
- [x] Check: `npm test` with `QUICKCAST_SELF_TEST=0`, the AutoHotkey tests and
  `npm run check` pass
  - Passed 2026-12-28: 201 tests with 2 skipped (the two window tests, by the quiet
    rule), 190 AutoHotkey checks among them, and all 9 checks. Built with `CXX` set to
    the MinGW-Builds `g++` 15.2 in `.tmp/gcc15/`
  - Not run: any key pressed on a real page, and **Back** typing into a real address
    bar. Both are for the retest on the laptop

## Phase 27: Pause Without Starting, and Episode Change

The second phase of the same plan, from the owner's asks R1 and R3: Preset 1 should
pause the episode without letting it play, and the episode actions that holding **Left**
and **Right** will use in Phase 28. Version update: minor, `1.0.0-alpha.0.14.0` to
`1.0.0-alpha.0.15.0`.

- [x] The playback helper, `laptop/os/windows-playback.ps1`, with the requests `report`,
  `pause`, `waitPause`, `next` and `previous`, run through `Os.Playback`, read by
  `Playback.Ask` with one log line per use. Its `report` run read-only on this computer
  - Ran 2026-12-29 with nothing playing: `session none`, `result reported`, in about
    0.1 seconds for `chrome.exe` and `msedge.exe`. `waitPause` with a program name that
    matches nothing waited its 2 seconds and answered `none`
- [x] The preset step `pauseWhenPlaying`, in the presets schema, `Validate.STEPS`,
  `Presets.Step`, its label and the Presets screen's step list
- [x] The owner's Preset 1 in `config/presets.json` and
  `.user-tests/owner-workflow/presets.json`: open the play bookmark, wait for Chrome,
  pause when the video starts, with `Space` after 8 seconds as the fallback. The old one
  is kept in `.user-tests/owner-workflow/as-tested-2026-12-28/`
- [x] The glance R1 asked for: the helper works here as far as this computer can show,
  so the fixed wait is replaced
- [x] Episode actions: through Windows first, then the service's key, then for the
  previous episode the video seen before in the same window (`Episodes`), else a note
- [x] Tests with a stand-in for the helper: each answer for the step and both episode
  actions, and no play or pause key pressed on `none` without a fallback
- [x] `docs/developers.md` and `docs/play-with-a-filter.md`. Website copies refreshed
- [x] Check: the tests and `npm run check` pass
  - Passed 2026-12-29: 203 tests with 2 skipped (the two window tests, by the quiet
    rule), 219 AutoHotkey checks among them, and all 9 checks. The test runs were made
    on a separate, invisible desktop with `.tmp/scripts/hidden-run.ps1`, after a first
    run showed AutoHotkey's error box on this computer's screen for about three minutes
  - Not run: any pause, next or previous request, and a real page

## Phase 28: Holds, and Holding Home Ends the Session

The third phase of the same plan, from the owner's asks R2 and R3: holding **Home** pauses
the video, closes the web browser and disconnects the TV, and holding **Left** or
**Right** in a video changes the episode. Version update: minor, `1.0.0-alpha.0.15.0` to
`1.0.0-alpha.0.16.0`.

- [x] `Keys.ahk` and `Actions.ahk`: where the laptop is, and the hold time there, read
  once when the button goes down (`Actions.Plan`). A button with a hold acts on release
  and does not repeat. Mouse mode keeps every down and up
- [x] `programs.json` and its schema: `{ press, hold, holdMs }`, from 800 to 5000 ms. In
  the video block, **Left** holds for the previous episode and **Right** for the next, at
  2000 ms
- [x] `session.end` on Home's hold (`laptop/lib/Session.ahk`): pause, ask every browser
  window to close, force only what is left after 5 seconds, then disconnect, also with no
  TV. The Home rule in `tools/lib/config.mjs` and `Validate.Keymap`. `tv.disconnect`
  stays for the tile and the preset step
- [x] Every copy follows: `demo.js`, the screen's hold label and Disconnect tile, the
  routing test, the on-screen remote's layout test, and the cheat sheet's press and hold
  text
- [x] Tests in `tests/ahk/run.ahk`: short and long **Left** and **Right** in a video, the
  arrows elsewhere, mouse mode in both places, Home's time against the arrows', the whole
  path to the episode note, and ending the session with and without a TV, with stand-ins
- [x] Guides: `README.md`, `docs/index.md`, `docs/set-up-the-laptop.md`,
  `docs/test-with-the-tv.md`, `docs/end-to-end-checklist.md`, `docs/play-with-a-filter.md`,
  `esp32/emulator/README.md` and `docs/developers.md`. Website copies refreshed. The
  owner's workflow notes in `.user-tests/owner-workflow/README.md`
- [x] Check: the tests and `npm run check` pass
  - Passed 2026-12-29: 207 tests with 2 skipped (the two window tests, by the quiet
    rule), 242 AutoHotkey checks among them, and all 9 checks, run on the invisible
    desktop. `check:screen` holds Home on all 22 screens, now as `session.end`. The
    **Left** and **Right** holds apply in a video outside quickCast's screen, so the
    AutoHotkey tests cover them
  - Not run: a real browser being closed, and a real hold from the on-screen remote

## Phase 29: The Minimize and Close Buttons

The fourth phase of the same plan, from the owner's asks R4 and R5: the volume buttons
become **Minimize** and **Close**, the buttons at the top right of a window. Version
update: minor, `1.0.0-alpha.0.16.0` to `1.0.0-alpha.0.17.0`.

- [x] The two keys, `Pause` (0x48) and `Browser_Stop` (0x226), checked against the five
  tests with Microsoft's scan code and key code tables and the board library's headers,
  and added to every list of keys: the key map schema, `Validate.REMOTE_KEYS`,
  `HID_USAGES`, `hid_keys.h`, `SKETCH_KEYS`, the key viewer and the tests on key ranges
- [x] `config/keymap.json`: `minimize` and `close`, named **Minimize** and **Close**, on the
  same pins and wake flags
- [x] Every copy: `demo.js`, the case's `GRID`, both remotes' layouts and signs (a short
  line and an X), `SYMBOLS`, the cheat sheet, the test keys, the layout sketch in
  `hardware/wiring.md`, and the generated files in the plan's order
- [x] The Wokwi model: its buttons, labels, keys and what its small screen says, with
  `tests/host/wokwi_sketch_test.cpp`
- [x] `hardware/case/remote-case.mjs`: the ids in `GRID`. The print files came out
  unchanged, and `check:case` confirms they match the model
- [x] `window.minimize` and `window.close` in `laptop/lib/FrontWindow.ahk`, with
  `Os.MinimizeWindow`, `Os.CloseWindow`, `Os.WindowExists` and `Os.IsShellWindow`. Home
  comes forward, with no TV connection started. Neither repeats
- [x] The volume actions stay in the list of actions, on no button by default
- [x] The on-screen remote and the receiver rebuilt with `g++` 15.2
- [x] Tests: the actions with stand-ins, the two keys in the host and emulator tests, and
  all 15 buttons end to end through the receiver on `127.0.0.1` with `--no-keys`
- [x] Guides, and `docs/developers.md`: the keys and why. Website copies refreshed
- [x] Check: `npm test` with `QUICKCAST_SELF_TEST=0`, `npm run test:host`, the AutoHotkey
  tests and `npm run check` pass, and both remote programs build for the Feather
  - Passed 2026-12-29: 207 tests with 2 skipped (the two window tests, by the quiet
    rule), 252 AutoHotkey checks among them, all 9 checks, and 5 host test files with
    127 checks in the Wokwi one. `remote` and `first-test` built with no warning, at
    47.1% and 46.4% of flash, and the Wokwi sketch at 9.8%
  - Not run: a real window being minimized or closed, and the two keys from a real board

## Phase 30: The Quick Streaming Row

The fifth phase of the same plan, from the owner's ask R6: a row at the bottom of Home with
a tile for each streaming window, to bring it back full screen. Version update: minor,
`1.0.0-alpha.0.17.0` to `1.0.0-alpha.0.18.0`.

- [x] The list of streaming windows, `laptop/lib/Streams.ahk`, kept up to date by
  `BrowserPage.Track` and by **Minimize**
- [x] The picture of a window, taken before it is minimized, made 320 by 180, and tested
  for being blank (`Os.WindowPicture`), in memory only
  - Tried 2026-12-29 on the invisible desktop with two windows made for it: a JPEG of
    about 5 KB in under 50 ms, and an all-black window found blank
- [x] The messages: `streams` in the state, `streamPicture`, `go` with `focus` and
  `windowButton` to the screen, `openStream` and `closeStream` from it, in
  `bridge-messages.json`, `App.OnPageMessage`, `normalizeState` and the demo host
- [x] The row on Home with the heading, the paragraph and the tiles, drawn by `drawView` and
  `drawTile` with classes
- [x] All five rows usable: Home scrolls by whole rows, the highlighted tile is always
  whole with its ring, a fade shows while more rows are below, and the row is placed
  again after a resize
- [x] OK on a tile, Close on a tile, focus on the tile after **Minimize**, and
  `window.restore`
- [x] Tests: the list with stand-in windows, a blank picture giving the name tile, the
  pictures' messages, the row absent when the list is empty, and the self-test with demo
  entries
- [x] `docs/assets/screen/home-quick-streaming.png` from the demo data, in
  `docs/set-up-the-laptop.md`, and `docs/developers.md`. Website copies refreshed
- [x] Check: the tests and `npm run check` pass, with `check:screen` opening Home with the
  row
  - Passed 2026-12-29: 211 tests with 2 skipped (the two window tests, by the quiet
    rule), 275 AutoHotkey checks among them, and all 9 checks. `check:screen` made 627
    checks on 23 screens, one of them Home with a Quick Streaming tile highlighted
  - Not run: a picture of a real browser window, and whether a protected video comes
    out black

## Phase 31: The Buttons Screen

The sixth phase of the same plan, from the owner's ask R7: change what a button does on a
screen, the way mouse software maps a mouse's buttons. Version update: minor,
`1.0.0-alpha.0.18.0` to `1.0.0-alpha.0.19.0`.

- [x] `config/buttons.json` as a personal file: `Config.ahk`, `Validate.Buttons`,
  `config/examples/`, `config/schemas/`, `.gitignore`, `tools/lib/config.mjs`, the example
  list in `tests/ahk/run.ahk`, and the file table in `docs/developers.md`
- [x] The mapping order starts with the owner's file: the place's change, the block, the
  change for everywhere, then the key map, for the press and the hold each
- [x] The screen in place of **Buttons in each program**, reached from **Settings**: the
  places, the remote drawn in the case's layout, a card for the highlighted button, a
  side panel for its press and hold, and every action in groups, likely ones first.
  Works with the remote and with clicks. In the self-test's list of screens
- [x] Every action's plain name in `laptop/gui/js/actions.js`, used by the screen and the
  cheat sheet
- [x] The messages `saveButton`, `restoreButton` and `restoreButtons`, with checks on the
  place, the slot and the action name in `Bridge.ahk`
- [x] Tests: the file's schema and `Validate` check, the mapping order, Home's press
  refused, restoring, a damaged file falling back to the defaults, and the screen in
  the self-test
- [x] **Change what a button does** in `docs/set-up-the-laptop.md`, with
  `docs/assets/screen/buttons.png` from the demo data, and one line on the cheat sheet
- [x] Check: the tests and `npm run check` pass
  - Passed 2026-12-29: 223 tests with 2 skipped (the two window tests, by the quiet
    rule), 301 AutoHotkey checks among them, and all 9 checks. `check:screen` made 779
    checks on 27 screens, five of them the new ones
  - A first full run took 9 minutes, one test file stayed open after its tests and was
    stopped, and one timing test in `tests/two-computers.test.mjs` saw an extra
    `key release-all`, the receiver's 600 ms silence rule on a slow moment. The second
    run, unchanged, passed every test in 41 seconds. If the timing test fails again
    under load, its wait is worth widening
  - Not run: the screen with a real remote

## Phase 32: The Retest

The seventh phase of the same plan, from the owner's ask R10: the kit made again and a
short retest instruction, with a PASS line that only the owner ticks. Only files Git
ignores changed, with this file, so it applies no version update.

- [x] The kit's scripts updated for every file the laptop now needs: the kit maker carries
  `config/services.json`, and the laptop's check looks for it, the playback helper and
  the example `buttons.json`. The kit made again with `controller\1-make-laptop-kit.cmd`,
  started by its path in the project, with quickCast 1.0.0-alpha.0.19.0
- [x] The second run's files kept as `START-HERE-2026-12-28.md` and
  `FEEDBACK-2026-12-28.md`
- [x] A new `START-HERE.md`, 57 lines before its table of troubles: starting both
  computers, then the 11 checks, each with a button and one thing to see, "to confirm" on
  checks 2, 4, 5 and 10, one line on holding a button, and where to choose 3 seconds
- [x] A new `FEEDBACK.md`: a tick box per check, room for problems and wishes, the three
  questions about the parts with the answers taken when left empty, and the PASS line
  last. `controller\3-add-feedback.cmd` adds a problem block above it, through
  `controller\add-problem.mjs`
- [x] `source-map.json` and `GOAL.md` follow the new instruction and the plan's asks
- [x] `.claude/prompts/two-computer-test-feedback.prompt.md`: where each feature under test
  lives, and that a pass is the owner's tick of the PASS line and nothing else
- [x] Check: `check-steps.mjs` passes, every laptop script runs in dry mode on a scratch
  copy of the kit, every controller script runs in dry mode, and Git shows nothing from
  `.user-tests`
  - Passed 2026-12-29: 20 entries. The laptop's check found every kit file, version
    1.0.0-alpha.0.19.0, opening a page working, and would swap in the new presets
  - Not run: any of it on the laptop, or with the TV
- [x] Owner: run the retest in `.user-tests/two-computer-test/START-HERE.md`, fill in its
  `FEEDBACK.md`, and tick its PASS line when the retest worked well enough. Then run the
  same `handleBigTasks` line again for the real remote
  - Done 2026-12-29: all 11 checks ticked and the PASS line ticked

## Phase 32a: quickCast Did Not Start

From the owner's retest of 2026-12-29: **Home** did nothing on the laptop. The laptop's
receiver log showed the key arriving. The fault was found by starting the kit's copy of
quickCast in a scratch run with no window, no key and no TV, and the laptop's own log,
which reached the shared folder later, shows the same error at the same line. Version update: patch, `1.0.0-alpha.0.19.0` to
`1.0.0-alpha.0.19.1`. Its items are listed here only.

- [x] Fault in quickCast: `Config.LoadAll` had a variable named `services`, which hid
  the `Services` class, so every real start since 1.0.0-alpha.0.14.0 ended partway with
  no message, and no button did anything
- [x] Fault in quickCast: a button let go while the place was still being read lost its
  release, so a tap could become a hold. Found by reading the code, not seen in the retest
- [x] An error while starting shows a message and closes quickCast
- [x] Why no test saw it: only the two window tests start quickCast as a person does, and
  the quiet rule skips them. `--off-screen` and `QUICKCAST_SELF_TEST=offscreen` start it
  for real with its window past the edge of every monitor
- [x] Tests that would have caught each: `Config.LoadAll` on a copy of the config folder,
  the early release, and a check that no variable hides a class or a function
- [x] Check: `npm test` with `QUICKCAST_SELF_TEST=offscreen`, `npm run check` and
  `check-steps.mjs` pass. The scratch run fails before the fix and passes after it
  - Also tried for real, off screen or read-only: the playback helper's `report`, and the
    window functions behind Minimize, Close and the Quick Streaming picture, on a scratch
    window
  - Not run: a key press, a browser window, the laptop or the TV
- [x] Owner: run the retest again, from A2 of
  `.user-tests/two-computer-test/START-HERE.md`
  - Done 2026-12-29: it passed

## Phase 33: The Remote's Program on the ELEGOO Board

The eighth phase of the same plan, from the owner's ask R11, started once the owner ticked
the PASS line: the remote's program and a breadboard layout for a common ESP32 dev board
with an ESP-WROOM-32 module. Version update: minor, `1.0.0-alpha.0.19.1` to
`1.0.0-alpha.0.20.0`.

- [x] The owner's three answers read: 32 pins, about one free hole beside each row, and
  over 50 buttons with the size left empty, so the small 6 mm kind is taken. ELEGOO's own
  picture of the board shows 30 pins. Both are in the decisions file, with the size
- [x] `hardware/esp32-devkit-v1.json`: the pin rows, printed labels and GPIO numbers from
  ELEGOO's picture and wiki drawing, the pins left alone from Espressif's GPIO reference
  and the ESP32-WROOM-32E datasheet, and the pin for each button, each with its source
- [x] `checkDevBoard` in `tools/lib/hardware.mjs`: every pin on the board, unique, with a
  pull-up, and none the chip needs for itself
- [x] A second table in `keymap.h` for `QUICKCAST_DEV_BOARD`, and the `dev-board`
  environment: `esp32dev`, no battery monitor, no power switches, no sleep. The Feather's
  build and its tests stay as they were. CI builds all three
- [x] Built here with the project's PlatformIO: RAM 11.1% (36,268 bytes), flash 44.4%
  (581,832 of 1,310,720 bytes), warnings only in the keyboard library. The Feather's
  `remote` and `first-test` still build
- [x] The PC build of `main.cpp` and the emulator tests pass, and a desktop compile of the
  dev board's path with warnings as errors is a test
- [x] `tools/lib/breadboard.mjs` draws the dev board too: its `VIN` row in `b`, its `3V3`
  row in `i`, 6 mm buttons, all 15 on two breadboards. `check:hardware` proves it as it
  proves the Feather's, and reports a row with no free hole beside it. That put the two
  rows on the wrong sides: with the USB end towards row 1 the `3V3` row is in `b` and the
  `VIN` row in `i`, corrected on 2026-12-30
- [x] `hardware/breadboard-dev-board.md`, generated where the Feather's is, in `MIRRORED`,
  and linked once from `docs/program-the-remote.md` and from the parts list. It says the
  board does not fit the case, has no battery and does not sleep
- [x] `esp32/README.md` and `docs/developers.md`: the second build, how to make and copy
  it, and what differs. `npm run site`
- [x] Check: both boards' programs build, `npm test` with `QUICKCAST_SELF_TEST=offscreen`,
  `npm run test:host` and `npm run check` pass
  - Passed 2026-12-29: 238 tests, 237 passed and 1 skipped (the screen copy, by the
    quiet rule), 6 desktop C++ tests, and all 9 checks
  - Not run: the program on a real board

## Phase 34: The Real-Controller Folder

The ninth phase of the same plan, from the owner's ask R11: `.user-tests/real-controller/`,
everything the laptop needs to flash one ELEGOO board, wire the buttons on breadboards and
run the retest's checks with them. Only files Git ignores changed, with this file, so it
applies no version update.

- [x] `make-laptop-kit.cmd`, run here by its path in the project: it builds the dev board's
  program, merges the bootloader, partition table, `boot_app0` and program into
  `board/quickcast-remote-dev-board.bin` with esptool's `merge-bin`, writes
  `board/BUILD.txt` with its SHA-256, and copies quickCast's files and the laptop's
  scripts. The laptop needs no PlatformIO and no Python
- [x] esptool 5.7.0 for Windows from its GitHub release page, checked against the SHA-256
  GitHub lists, with the version and checksum in `esptool/SOURCE.txt`. The laptop's check
  checks it again before it unzips it
- [x] The merged file proved byte for byte: each part at 0x1000, 0x8000, 0xe000 and
  0x10000, 0xFF before the bootloader, and the bootloader's header at DIO and 4 MB
- [x] The laptop's scripts, each with `--dry`: the check (AutoHotkey, Node.js, kit files,
  esptool, the program, the board's port and the USB chip Windows names, Bluetooth, the
  pairing), flashing, the key viewer, starting quickCast without the receiver, stopping
  it with the logs, and `kit-helper.ps1` for the questions to Windows
- [x] The laptop's own settings, bookmarks, presets, buttons, apps and filter carry over
  from the two-computer kit the first time, and are never replaced after
- [x] `START-HERE.md` for a reader who has built a breadboard computer: the parts, the
  board's pins and why the others are left alone, flashing, pairing, one press with one
  wire, the drawing and its tables, every button, the retest's checks with real buttons,
  and a table of troubles. `breadboard.svg` is the drawing as a picture
- [x] What the owner may have missed, each from a source: the case and battery are the
  Feather's, any USB power works, a data cable, the CP210x driver from Silicon Labs,
  program one board of three, pair again after flashing again, no receiver, and which
  seven buttons to wire first
- [x] `FEEDBACK.md` for this test, and `.claude/prompts/two-computer-test-feedback.prompt.md`
  extended to read it. `check-steps.mjs` checks the instruction against the code
- [x] Check: every script runs in dry mode on a scratch copy, and the check runs for real
  there too. The flashing command read back against esptool's own help, and esptool
  accepted it up to opening a port that does not exist. Git shows nothing from
  `.user-tests`
  - Passed 2026-12-29: `check-steps.mjs` passes, and fails on a changed table, key or
    hold time
  - Not run: flashing, pairing, a button, the laptop, the TV
- [ ] Owner: on the laptop, follow `.user-tests/real-controller/START-HERE.md`, then fill in
  its `FEEDBACK.md` and run the feedback prompt

## Phase 35: Lighter Guides

The last phase of the same plan, from the owner's ask R12: the plain-language guides made
direct and DRY, now that what they describe has passed. With it, the owner's wish from the
retest, as decision 4 of the plan's decisions file recommends. Version update: minor,
`1.0.0-alpha.0.20.0` to `1.0.0-alpha.0.21.0`.

- [x] The owner's wish: in a streaming video, **Up** goes full screen and **Down** back to
  the normal window, in `config/programs.json`, with the demo, the **Buttons** screen's
  likely list, the cheat sheet, the set-up guide, `docs/developers.md` and tests. The
  real-remote test gained D5 for it, and the kit was made again
- [x] Every guide with the `explain-like-i-am-5` marker read against the plan's **Guide style**
  and rewritten where it broke it: `README.md`, `docs/index.md`, `docs/build-the-remote.md`,
  `docs/end-to-end-checklist.md`, `docs/play-with-a-filter.md`, `docs/program-the-remote.md`,
  `docs/set-up-the-laptop.md`, `docs/test-with-the-tv.md`, `docs/try-without-the-remote.md`
  and `hardware/wokwi/README.md`, 1,466 lines to 1,365 with `esp32/README.md`
- [x] The three planning findings: quickCast started once in `docs/test-with-the-tv.md`,
  with the emulator steps left to their own guide; the Command Prompt explained once in
  `docs/try-without-the-remote.md`; copying the program and pairing told only in
  `docs/program-the-remote.md`, with `esp32/README.md` linking to it
- [x] Facts, linked headings and the guides' order kept. Searched once more for text about
  how a page came to be, real names and addresses: only the dates prices were checked
- [x] `docs/developers.md`: only **Up** and **Down** in a video, which no earlier phase
  recorded. `npm run site`
- [x] Check: `npm test` with `QUICKCAST_SELF_TEST=offscreen`, `npm run check` with the link
  check, and `git grep` for private data
  - Passed 2026-12-29: 239 tests, 238 passed and 1 skipped (the screen copy, by the quiet
    rule), all 9 checks with 782 screen checks, the link check over 35 guides, and no
    private value in a staged file. The real-remote kit was made again with 0.21.0, and
    its `check-steps.mjs` passes
  - Not run: any guide followed by a reader on real hardware
- [ ] Owner: decision 5 of the plan's decisions file, the release at the end. The plan
  staged everything and committed nothing

## Phase 36: Polish the Docs and the Website

Worked with `.claude/prompts/polish-docs-and-github-pages.prompt.md`: the dev board's
breadboard layout corrected, a side menu and tick boxes on the website, links in the print
step, a page on compatible ESP32 boards, and a breadboard mockup drawn from real parts. It
adds behaviour to the website, a check and tests, so it is a minor version update, applied
on 2026-12-30 from `1.0.0-alpha.0.21.0` to `1.0.0-alpha.0.22.0`. Its items are listed here
only.

- [x] The dev board's breadboard layout matches the real board: with the USB end towards
  row 1, the `3V3` row in `b` and the `VIN` row in `i`. `hardware/esp32-devkit-v1.json`
  with the source, `DEV_BOARD_LAYOUT` and the ground wire's rule in
  `tools/lib/breadboard.mjs`, the drawing, both tables and the steps of
  `hardware/breadboard-dev-board.md`, `docs/developers.md`, two tests, and the
  real-remote test's instruction
- [x] A side menu with section links: `docs/_data/nav.json`, the layout, the style sheet,
  `docs/assets/js/site.js` for the narrow window's **Menu** button, and a tab title that
  names the page
- [x] `tools/check-built-site.mjs`, `npm run check:built-site`, its step in the CI job
  **Website builds**, and tests: every page in the menu once, and a small page that breaks
  each rule
- [x] Tick boxes in the **Done** column of the published checklist, made by the layout,
  with names, remembered ticks and a **Clear the ticks** button from the script.
  `docs/end-to-end-checklist.md` is unchanged
- [x] `docs/build-the-remote.md`, **1. Print the case**: where the test piece's file is, a
  link to the case guide's section on the ready-made print files, and two links to
  **Measure before printing**
- [x] `docs/compatible-esp32-boards.md`, each row with its maker's page and the date it was
  read, and a pointer to it in `hardware/parts-list.md`, `docs/program-the-remote.md`,
  `hardware/breadboard-dev-board.md` and `esp32/README.md`
- [x] The mockup pictures: the art in `hardware/mockup/art/`, `tools/lib/mockup.mjs`, both
  pictures in `docs/assets/mockup/` written by `npm run generate:wiring`, their checks in
  `npm run check:hardware`, and 9 tests
- [x] `docs/breadboard-mockup.md`, the **Board** list in the script, a link under the
  drawing of each breadboard guide, and the built-site check's rule for the two pictures
- [x] `docs/developers.md`: **Website**, **The breadboard layout**, **Hardware** and
  **Checks**. `CHANGELOG.md`. `npm run site`. The real-remote kit made again with 0.22.0
- [x] Check: `npm test` with `QUICKCAST_SELF_TEST=0`, `npm run check`, the built-site
  check, and the real-remote test's `check-steps.mjs`
  - Passed 2026-12-30: 260 tests, 258 passed and 2 skipped (the two screen tests in the real
    host, by the quiet rule), all 9 checks with 782 screen checks, the link check over 37
    guides, and `check-steps.mjs`. The built-site check passed on 21 pages of a local
    stand-in for GitHub's build: kramdown and Liquid in GitHub's versions, without Jekyll
  - Seen in that stand-in, in a headless browser at 1280 and 390 px: the menu, the tick
    boxes ticked and kept after a reload, the compatibility page, and the mockup page with
    each board chosen by the list, by the address and by the menu
  - Not run: Jekyll itself. Docker did not answer, and it was not started. So the address
    Jekyll gives the four `README.md` pages, and the **Source code** link, are first proven
    by the CI step after a push
  - Not run: any page in Firefox or Safari, the pictures on a computer without the Lato
    font, `npm run check:links:external`, and a build of the
    `adafruit_feather_esp32s3_nopsram` board that the compatibility page names
  - Found, not changed: `docs/key-map-cheat-sheet.md` prints on 2 Letter pages, with the
    old layout too. Its second table made it longer than one page
- [ ] Owner: before pushing, confirm that the five art files in `hardware/mockup/art/` may
  be published in a public repository. Three of them, the breadboard, the button and the
  USB plug, carry layer names from a ready-made set, such as `Breadboard_-_2_Power_Strips`.
  Say which, if any, must be replaced by a plain drawn shape
- [ ] Owner: in the dev board's art, the eighth label from the USB end on the `VIN` row
  reads `D26` and should read `D25`. The picture covers it with a patch. Export the art
  again, copy it to `hardware/mockup/art/esp32-dev-board.svg`, and run
  `npm run generate:wiring`: a new export gets no patch. Its two pin rows are also 8.25
  pin spaces apart where a real board's are a whole number, so the picture is stretched a
  little across
- [ ] Owner: seat the real dev board with its USB end towards row 1 and confirm that the
  `3V3` row is in column `b` and the `VIN` row in column `i`. If buttons were already
  wired from the old tables, wire them again from the new ones
- [ ] Owner: after pushing, open the website on a computer and on a phone. Look at the
  menu, tick a box on the checklist and reload the page, and change the board on the mockup
  page. See that the CI job **Website builds** passes with its new step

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
