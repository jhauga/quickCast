<!-- Copied from esp32/emulator/README.md by tools/site.mjs for the website. Edit esp32/emulator/README.md, then run npm run site. -->
# Remote emulator

The remote's real program, `src/remote/main.cpp` (`esp32/src/remote/main.cpp` in the project), running on a computer instead of the board, with the board's parts emulated. An on-screen remote drives it, and sends the keys it sends to Windows, so quickCast can be tried end to end before any parts arrive.

`main.cpp` is built unchanged. Only the libraries under it are replaced, by stand-ins in `include/` with the same names and signatures.

## Run it

You need Node.js and a C++ compiler: `g++` or `clang++` on your `PATH`, or PlatformIO's MinGW compiler if it is installed, found the same way as for `npm run test:host`. Set `CXX` to choose one.

```text
npm run emulator
```

This builds both programs into `.tmp/emulator/`, if anything changed, and opens the on-screen remote at the top right of the screen. `npm run emulator:build` builds without opening it.

## The on-screen remote

`quickcast-remote.exe` shows the 15 buttons where they sit on the printed case, from `config/keymap.json` and `hardware/case/remote-case.mjs`.

- **Click** a button to press it, for as long as you hold the mouse button.
- **Right-click** a button to hold it down until you click it again, for a long press such as holding Home.
- The window never takes the keyboard focus, so the keys reach whichever window is in front, as they would from the real remote.

| Control | What it does |
| --- | --- |
| Power switch | Off ends the board's program. On starts it again from the beginning, as the real switch does |
| Laptop Bluetooth | Off drops the connection, as turning off the laptop's Bluetooth or walking out of range would |
| Battery | The level the battery monitor reads, in steps of 5% |
| Battery chip | Which of the two monitor chips the board has: MAX17048, LC709203F or none. Used from the next start |
| Skip 5 minutes | Moves the board's clock on 5 minutes, so it falls asleep without waiting |
| Keys to Windows | Off keeps the keys inside the window, for watching what the remote sends without acting on it |

The panel under the controls names the last button, the key it sends, and what quickCast does with it by default, from `keymap.json`. The log lists what the program did: connecting, each key, the battery level, sleeping and waking.

### Options

| Option | Meaning |
| --- | --- |
| `--script <file>` | Runs the steps in a file, one per line, then carries on as normal |
| `--no-keys` | Starts with **Keys to Windows** off |
| `--off` | Starts with the power switch off |
| `--firmware <file>` | Uses another build of the board's program |
| `--list` | Prints each button's GPIO, place, Windows key and whether it wakes the remote, then exits |

Script steps: `wait <ms>`, `press <id>`, `release <id>`, `tap <id> [ms]`, `hold <id> <ms>`, `power on|off`, `link on|off`, `battery <percent>`, `skip <ms>`, `keys on|off`, `screenshot <file.bmp>` for this window, `capture <title> <file.bmp>` for another window found by its exact title, and `quit`. A capture of quickCast's screen includes what WebView2 draws, since quickCast 1.0.0-alpha.0.6.5. Before that, it showed only the background, because quickCast never told WebView2 its window was showing. A line starting with `#` is a comment. Button ids are the `id` values in `keymap.json`.

## What is real and what is pretend

| Part | In the emulator |
| --- | --- |
| The program | Real: `main.cpp`, `remote_logic.h` and `keymap.h`, unchanged |
| Pins and buttons | A pressed button reads `LOW`, as its pin joined to `GND` does. Released, the pull-up reads `HIGH` |
| Clock | Real time. **Skip 5 minutes** adds to it |
| Deep sleep | The program's process ends. A wake button starts a new one, told which pin woke it, as the chip starts again from `setup()`. Other buttons do nothing while it sleeps |
| Bluetooth | Pretend. The laptop connects 1.5 s after the program starts or the link comes back. That delay is a stand-in, not a measurement |
| Keys | Each key the program sends goes to Windows with `SendInput`. Held keyboard keys repeat at the speed set in Windows, as a held key on any keyboard does. Media keys are sent once |
| Battery monitor | Pretend. It reads the level the window sets. The chip is found whether or not I2C power is on |
| NeoPixel and I2C power | The window shows what the program sets them to |

## The board's program on its own

`quickcast-firmware` is the emulated board with the program built in. It has no Windows-only code, and `npm test` builds and runs it on every system with a compiler, including CI's Linux runners. It reads commands on standard input and writes events on standard output, one per line. The tests in `tests/emulator.test.mjs` drive it this way.

### Options

| Option | Meaning | Default |
| --- | --- | --- |
| `--clock real` or `--clock step` | Real time, or a clock that moves only when the program waits, and only as far as `step` commands allow | `real` |
| `--gauge max17048`, `lc709203f` or `none` | The battery monitor chip | `max17048` |
| `--battery <percent>` | What the battery monitor reads, or `nan` for an unusable reading | `80` |
| `--link 0` or `--link 1` | Whether the laptop can connect | `1` |
| `--connect-delay <ms>` | How long the laptop takes to connect | `0` |
| `--wake-mask <hex>` | Starts as woken by these GPIOs, as `esp_sleep_get_ext1_wakeup_status()` reports | not woken |
| `--low <gpio>` | A pin held `LOW` at start, for a button already pressed. Repeat for more | |

It exits with code 3 when the program goes into deep sleep, 2 for a wrong option, and 0 when its input closes.

### Commands

| Command | Meaning |
| --- | --- |
| `pin <gpio> 0` or `pin <gpio> 1` | Press a button (`0`, its pin joined to `GND`) or release it (`1`) |
| `link 0` or `link 1` | The laptop goes away or comes back |
| `battery <percent>` | What the battery monitor reads from now on, or `nan` |
| `skip <ms>` | Moves the clock on without running the program in between |
| `step <ms>` | With `--clock step`: lets the program run until the clock has moved this far |
| `quit` | Ends the program |

### Events

Each line starts with the program's `millis()`.

| Event | Meaning |
| --- | --- |
| `boot power` or `boot ext1 mask=0x...` | The program starts, switched on or woken by these GPIOs |
| `mode <gpio> input-pullup` | `pinMode()` |
| `write <gpio> 0` or `write <gpio> 1` | `digitalWrite()`, for example `21` NeoPixel power and `7` I2C power |
| `i2c begin`, `gauge <chip> found` or `missing`, `gauge lc709203f pack 0x10` | The battery monitor search |
| `ble begin "<name>" "<maker>"` | Bluetooth starts |
| `paired 1` or `paired 0` | What `isPaired()` returns now, when it changes |
| `key down`, `key up` or `key tap`, then `keyboard` or `consumer`, the HID usage, and `sent` or `dropped` | A key report. `dropped` means nothing was connected to receive it |
| `key release-all sent` or `dropped` | Every key released |
| `battery <percent>` | The level sent to the laptop |
| `ble before-sleep` | The keyboard library is told sleep is coming |
| `sleep ext1 any-low mask=0x... pullups=<gpios>` | Deep sleep, with the pins that wake it and the pull-ups kept on |
| `error <message>` | A command it did not understand |

For example, pressing Up for 30 ms on the step clock:

```text
$ printf 'link 1\nstep 10\npin 18 0\nstep 30\npin 18 1\nstep 30\n' | .tmp/emulator/quickcast-firmware --clock step
...
35 key down keyboard 0x68 sent
65 key up keyboard 0x68 sent
```

## Files

| File | What it is |
| --- | --- |
| `include/Arduino.h`, `Wire.h`, `esp_sleep.h`, `driver/`, `Adafruit_*.h`, `HijelHID_BLEKeyboard.h` | Stand-ins for the headers `main.cpp` includes, with only what it uses |
| `include/hid_keys.h` | The Windows key for each HID usage the remote can send |
| `src/board.cpp` | The emulated board: pins, clock, battery monitor, Bluetooth, sleep, and the command and event lines |
| `src/remote_window.cpp` | The on-screen remote, for Windows |
| `../../tools/emulator.mjs` | Builds both, and writes the on-screen remote's layout from `keymap.json` and the case |
