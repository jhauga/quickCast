# TODO

## Current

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
and recorded under **Spike results** in `docs/developers.md`, and the rest needs the
owner's TV. `tools/spikes/README.md` has the steps.

- [ ] Spike: open the Cast panel and connect to a TV by its saved name, including a
  name that contains a quote mark (`"`). Record the result in `docs/developers.md`
  - Waiting for the owner: run `tools/spikes/cast-panel.ahk` with the TV on, then
    with `QUICKCAST_TV` set to its name
- [ ] Spike: tell apart no TV, HDMI and casting from Windows display information, and
  read the name of a wireless display at the moment it connects, including when the
  owner connected by hand. Record the result in `docs/developers.md`
  - Waiting for the owner: run `tools/spikes/display-state.ps1` while casting and
    with HDMI, and check that the connected Cast panel item shows `Connected`
- [ ] Spike: disconnect from a wireless display without a mouse. Record the result in
  `docs/developers.md`
  - Waiting for the owner: run `tools/spikes/cast-panel.ahk` with
    `QUICKCAST_DISCONNECT=1` while casting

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
  - Waiting for the owner: print the first case, and measure the buttons and switch.
    The case stays thin: decision 7 put the pin strips on a second board that stays
    on the breadboards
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

## Complete

> 47 earlier items in `TODO-archive.md`, newest last.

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
