<!-- Copied from esp32/emulator/README.md by tools/site.mjs for the website. Edit esp32/emulator/README.md, then run npm run site. -->
# Remote emulator

The remote's real program, `src/remote/main.cpp` (`esp32/src/remote/main.cpp` in the project), running on a computer instead of the board, with the board's parts emulated. An on-screen remote drives it, and sends the keys it sends to Windows, so quickCast can be tried end to end before any parts arrive.

`main.cpp` is built unchanged. Only the libraries under it are replaced, by stand-ins in `include/` with the same names and signatures.

## Run it

You need Node.js and a C++ compiler: `g++` or `clang++` on your `PATH`, or PlatformIO's MinGW compiler if it is installed, found the same way as for `npm run test:host`. Set `CXX` to choose one.

```text
npm run emulator
```

This builds the three programs into `.tmp/emulator/`, if anything changed, and opens the on-screen remote at the top right of the screen. `npm run emulator:build` builds without opening it. The third program, `quickcast-receiver`, is for running quickCast on a second computer: see [The receiver](#the-receiver).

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
| `--laptop <name or address>[:port]` | Sends every key to `quickcast-receiver` on that computer over the home network, and none to this computer's Windows. The name is looked up as an IPv4 address only. Needs `--code`. See [The receiver](#the-receiver) |
| `--code <six digits>` | The link code the receiver shows |
| `--hidden` | Runs without showing the window, for tests and pictures. Scripts, `screenshot` included, work as usual |
| `--firmware <file>` | Uses another build of the board's program |
| `--list` | Prints each button's GPIO, place, Windows key and whether it wakes the remote, then exits |

With `--laptop`, the connection to the receiver stands in for the Bluetooth link. The board starts with no link and is told `link 1` when the receiver accepts the code, and `link 0` when the connection is lost, so the program sends nothing until the laptop is really there. The connection closes when the board sleeps or is switched off and opens again when it starts, and the board already holds the waking key until it is told `link 1`. A lost connection is tried again about once a second. A refusal, such as a wrong code, stops the trying until **Link to laptop** is turned off and on. The status line names the laptop: **On, connected to LIVING-ROOM-LAPTOP**, **On, looking for LIVING-ROOM-LAPTOP**, or **On, refused by LIVING-ROOM-LAPTOP: wrong link code**. **Laptop Bluetooth** becomes **Link to laptop**, where off disconnects and stays off, and **Keys to Windows** becomes **Keys to laptop**. Without `--laptop` the window looks and works exactly as before.

Script steps: `wait <ms>`, `press <id>`, `release <id>`, `tap <id> [ms]`, `hold <id> <ms>`, `power on|off`, `link on|off`, `battery <percent>`, `skip <ms>`, `keys on|off`, `screenshot <file.bmp>` for this window, `capture <title> <file.bmp>` for another window found by its exact title, and `quit`. A capture of quickCast's screen includes what WebView2 draws, since quickCast 1.0.0-alpha.0.6.5. Before that, it showed only the background, because quickCast never told WebView2 its window was showing. A line starting with `#` is a comment. Button ids are the `id` values in `keymap.json`.

## What is real and what is pretend

| Part | In the emulator |
| --- | --- |
| The program | Real: `main.cpp`, `remote_logic.h` and `keymap.h`, unchanged |
| Pins and buttons | A pressed button reads `LOW`, as its pin joined to `GND` does. Released, the pull-up reads `HIGH` |
| Clock | Real time. **Skip 5 minutes** adds to it |
| Deep sleep | The program's process ends. A wake button starts a new one, told which pin woke it, as the chip starts again from `setup()`. Other buttons do nothing while it sleeps |
| Bluetooth | Pretend. The laptop connects 1.5 s after the program starts or the link comes back. That delay is a stand-in, not a measurement |
| The link to a second computer, with `--laptop` | Real, but over the home network instead of Bluetooth: one TCP connection to `quickcast-receiver`, which presses the keys on the laptop. Connecting takes as long as the network takes, with no pretend delay. See [The receiver](#the-receiver) |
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

## The receiver

`quickcast-receiver` is the laptop's half of a link between two computers: the on-screen remote on one, and quickCast on the other, the laptop. The real remote reaches the laptop over Bluetooth, and the laptop's keyboard driver presses each key. In this link the on-screen remote opens one TCP connection to the receiver over the home network, and the receiver presses the same Windows keys on the laptop with `SendInput`, repeating a held keyboard key at the speed set on the laptop. quickCast sees `F13` to `F24` and the media keys arrive through the same hotkeys as from the on-screen remote on one computer, which is the path the real remote will use. The receiver and the on-screen remote share the key logic in `include/held_keys.h` and the link's vocabulary in `include/remote_link.h`.

The on-screen remote's side of the link is its `--laptop` option, described under [Options](#options). `tests/receiver.test.mjs` checks the receiver with Node as the controller over loopback, and `tests/two-computers.test.mjs` checks the on-screen remote against a Node stand-in for the receiver and then end to end against the real receiver, both on `127.0.0.1` with `--hidden` and `--no-keys`.

```text
npm run receiver
npm run receiver -- --no-keys --bind 127.0.0.1
```

`npm run receiver` builds the receiver first when a compiler is found. When none is found but a built receiver is already in `.tmp/emulator/`, it runs that copy and says it was not rebuilt, so the program can be copied to a laptop that has no compiler. It builds on Linux too, where it only prints what it would press.

### Options

| Option | Meaning | Default |
| --- | --- | --- |
| `--port <number>` | The port to listen on. `0` takes a free port and prints it | `47815` |
| `--bind <IPv4 address>` | The address to listen on. `127.0.0.1` takes connections from this computer only | every address of this computer |
| `--code <six digits>` | The link code the controller must send first | a random code, printed |
| `--no-keys` | Print the keys instead of pressing them | |
| `--log <file>` | Append every line it prints to this file, with the date and time | |

It exits with code 2 for a wrong option, and 1 when it cannot listen, for example when another receiver has the port.

### What it prints

The first lines say what to type on the controller: this computer's name, each of its private IPv4 addresses with its adapter, the port, the link code, whether keys are pressed, and the controller's command. Then `Waiting for the controller. Close this window to stop.` After that, one line per event. The tests and the owner's instructions read these lines, so their words stay as they are.

| Line | Meaning |
| --- | --- |
| `controller connected <address>:<port>` | The first line carried the right version and code |
| `controller refused <address>:<port>: <why>` | A controller was turned away before it was accepted: `wrong code`, `wrong version (it sent 2, this is 1)`, `no link code in its first line`, `no link code within 3 s`, `not a private address`, `line too long`, `unknown line`, `closed before its first line`, or `another controller connected first` |
| `controller gone <address>:<port>: <why>` | The accepted controller's connection ended: `closed`, `5 s without a line`, `line too long`, `unknown line`, `unknown key keyboard 0x04`, `replaced by <address>:<port>`, `closed by the controller (<reason>)`, `could not send`, or `receiver stopping` |
| `key down F19`, `key up F19`, `key tap Media_Play_Pause` | A key pressed, released, or pressed and released, by the name in `hid_keys.h` |
| `key repeat F19` | A held keyboard key repeated, as Windows repeats a held key. Media keys never repeat |
| `keys released: <why>` | Every held key was let go: `600 ms without a line`, `controller asked`, `connection ended`, `controller replaced` or `stopping` |
| `stopped` | The receiver ended, after letting go of every key |

With `--no-keys`, and on Linux, the key lines are the same and nothing is pressed.

### The link

Lines of plain text over one TCP connection, one event each, ending in a line break, in the words the emulated board already prints. A line is at most 64 characters. The controller speaks first.

| Line | Who sends it | Meaning |
| --- | --- | --- |
| `quickcast-link 1 <code>` | Controller | The first line: the protocol version and the link code |
| `ok` | Receiver | The code was right. Keys may follow |
| `refused <reason>` | Receiver | The first line was wrong, and the connection closes: `wrong-code`, `wrong-version`, `no-hello`, `not-private`, `line-too-long`, `unknown-line`, `replaced` or `closing` |
| `key down keyboard 0x6E`, `key up keyboard 0x6E`, `key tap consumer 0xCD` | Controller | A key report, as the board prints it without its `sent` word |
| `key release-all` | Controller | Let go of every key |
| `ping` | Either | A keep-alive. It means nothing else |
| `bye <reason>` | Either | The connection is about to close: `silence`, `line-too-long`, `unknown-line`, `unknown-key`, `replaced` or `closing` |

Timing, from `remote_link.h`:

| What | Time |
| --- | --- |
| The first line must arrive within | 3 s |
| While a key is down, the controller sends a line at least every | 200 ms |
| The receiver lets go of every key after this long without a line | 600 ms |
| With no key down, each side sends a keep-alive every | 1 s |
| Either side ends the connection after this long without a line | 5 s |

A stalled network must never turn a press into a hold: holding Home closes the web browser and disconnects the TV, and holding Left or Right in a video changes the episode, so a key release that arrived late could do either by mistake. 600 ms is shorter than the shortest hold time quickCast accepts, 800 ms.

### Safety

The receiver presses keys for whoever connects to it, so it is narrow by design.

- It runs only when someone starts it, never with Windows, and stops when its window closes, after letting go of every key.
- It takes connections only from this computer and from private network addresses (`10.x`, `172.16` to `172.31`, `192.168.x`, `169.254.x`), over IPv4.
- The first line must carry the right link code, compared in constant time, within 3 seconds. A wrong code or a wrong version is answered with a reason and the connection is closed.
- One controller at a time. A new controller with the right code replaces the one before it, after every key is let go, so a controller that lost its connection can always come back. A new controller with a wrong code changes nothing.
- It presses only the keys `hid_keys.h` knows, the ones `config/keymap.json` allows. It never types text, moves the mouse or starts a program. A line that is too long, or that is not one of the known lines, ends the connection.
- No key may stay down. Every key is let go when the connection ends, on a `key release-all` line, after 600 ms without a line while a key is down, and when the receiver stops.
- It changes no setting: no firewall rule, no network type, nothing. Windows asks about the firewall the first time it listens on a network address, and the person at the laptop answers.

## Files

| File | What it is |
| --- | --- |
| `include/Arduino.h`, `Wire.h`, `esp_sleep.h`, `driver/`, `Adafruit_*.h`, `HijelHID_BLEKeyboard.h` | Stand-ins for the headers `main.cpp` includes, with only what it uses |
| `include/hid_keys.h` | The Windows key for each HID usage the remote can send |
| `include/held_keys.h` | The keys held down in Windows, their repeat and release-all, shared by the on-screen remote and the receiver |
| `include/remote_link.h` | The link between two computers: its lines, limits, timing, line reader, code check and private-address test |
| `src/board.cpp` | The emulated board: pins, clock, battery monitor, Bluetooth, sleep, and the command and event lines |
| `src/remote_window.cpp` | The on-screen remote, for Windows |
| `src/receiver.cpp` | The receiver, for the laptop in a two-computer run. Windows and Linux |
| `../../tools/emulator.mjs` | Builds all three, runs the receiver, and writes the on-screen remote's layout from `keymap.json` and the case |
