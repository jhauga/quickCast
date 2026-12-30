<!-- Copied from esp32/README.md by tools/site.mjs for the website. Edit esp32/README.md, then run npm run site. -->
# Remote firmware

The program that runs on the remote's board. It sends each button as a Bluetooth keyboard key, reports the battery level, and sleeps when not in use. What a key does is decided by the laptop, so changing an action never means reprogramming the remote.

New to this? [Program the remote](../program-the-remote.md) gives the plain steps: installing the tools, copying the program to the board, pairing it, and the first button press.

## Versions

| Part | Version | Why this one |
| --- | --- | --- |
| PlatformIO Core | 6.2.0 | |
| PlatformIO platform `espressif32` | 8.0.0 | Its release notes say "Added support for Arduino core v3.3.12" |
| Arduino-ESP32 | 3.3.12 | Comes with the platform above. The keyboard library needs 3.3.7 or newer |
| NimBLE-Arduino | 2.5.2 | Bluetooth stack the keyboard library needs, 2.3.8 or newer |
| HijelHID_BLEKeyboard | 0.6.0 | Keyboard keys F13 to F24, media keys and battery level. Apache-2.0 |
| Adafruit MAX1704X | 1.0.3 | Battery monitor on current boards |
| Adafruit LC709203F | 1.3.4 | Battery monitor on earlier boards |
| Adafruit BusIO | 1.17.4 | Needed by both battery libraries |

All are pinned in `platformio.ini`.

## Build and copy to the board

Install PlatformIO: the **PlatformIO IDE** extension for VS Code (this repository recommends it), or PlatformIO Core from the command line:

```text
pip install platformio==6.2.0
```

From this folder, build, then copy to the board over a USB-C cable that carries data:

```text
pio run -e remote
pio run -e remote -t upload
```

The first build downloads the ESP32 tools, which takes several minutes. If the upload cannot find the board, put it into its bootloader with **Boot** and **Reset**, as in [If something goes wrong](../program-the-remote.md#if-something-goes-wrong).

## First test on the bare board

Before any button is wired or soldered, `first-test` checks that Windows sees `F13`, `F24`, `Media_Play_Pause` and the battery level from this board and library. Plug the battery in, then:

```text
pio run -e first-test -t upload
pio device monitor
```

The monitor prints `quickCast first test` and the battery monitor chip it found. Pairing **quickCast Test**, pressing **Boot** and reading the battery level follow [Run the first test](../program-the-remote.md#4-run-the-first-test). Its last step unpairs **quickCast Test**, because Windows remembers a keyboard's description, and the library's guide says to "fully unpair before flashing a new descriptor".

Stop and report if any check fails, and record what you saw in `docs/developers.md`, under **Firmware results**.

## The remote

After `pio run -e remote -t upload`, pair **quickCast Remote** as in [Connect the remote to the laptop](../program-the-remote.md#6-connect-the-remote-to-the-laptop).

| Behaviour | Detail |
| --- | --- |
| Keys | Each button sends its key from `config/keymap.json` while held, and releases it when let go. Contact bounce is ignored: a change counts after 20 ms |
| Battery | Reported to Windows every minute, from whichever battery monitor chip the board has |
| Sleep | After 5 minutes with no button pressed. The NeoPixel and I2C power are switched off first, and every key is released |
| Wake | Any of the 12 wake buttons. The key of the button that woke it is sent once Windows reconnects |
| Connection lost | Every key is released, so nothing stays held down on the laptop |

## On an ESP32 dev board

The same program runs on an ESP32 dev board with an ESP-WROOM-32 module, for trying the buttons on breadboards. [The dev board's breadboard guide](../hardware/breadboard-dev-board.md) gives its pins and wiring.

```text
pio run -e dev-board -t upload
```

| Behaviour | On the dev board |
| --- | --- |
| Keys | The same keys as the remote, from the dev board's own pins |
| Battery | None. The keyboard library reports 100% |
| Sleep | Never. USB powers the board, from the computer or any charger |

It builds for Espressif's own board file, ESP32 Dev Module (`esp32dev`), with only the two Bluetooth libraries.

## Checks with the board

TODO: test each pin by touching a wire from it to `GND`, with the key viewer open. Each pin should list its key from [../hardware/wiring.md](../hardware/wiring.md).

TODO: let the remote sleep, press a wake button, and record how long it takes until the key appears.

TODO: restart the laptop and check that the remote reconnects without pairing again.

TODO: put the laptop to sleep and check whether a remote button wakes it.

## Without the board

[The remote emulator](emulator/README.md) runs this program, unchanged, on a computer, with an on-screen remote that sends its keys to Windows. It shows how the remote connects, sends keys, sleeps and wakes, before any parts arrive. It cannot stand in for the checks with the board: real Bluetooth, real timings and the battery monitor's readings still need the board.

## Compatible ESP32 boards

The environment and the `board` name that each other board takes are in [Compatible ESP32 boards](../compatible-esp32-boards.md#for-developers).

## For developers

- `include/keymap.h` is generated from `config/keymap.json`. Never edit it by hand. Its second table, used when `QUICKCAST_DEV_BOARD` is defined, takes the dev board's pins from `hardware/esp32-devkit-v1.json`.
- `QUICKCAST_DEV_BOARD` leaves out of `src/remote/main.cpp` everything only the Feather has: the battery monitor, the NeoPixel and I2C power switches, and deep sleep, whose wake on any of several pins going low the original ESP32 cannot do.
- `include/remote_logic.h` holds debouncing, the sleep decision, the wake button and the battery level. It compiles on a desktop computer: `node tools/host-tests.mjs` runs `tests/host/` with `g++` or `clang++`.
- Deep sleep uses `ext1` wake on low, with the internal pull-ups kept on through sleep by leaving the RTC peripheral power domain on, as in ESP-IDF's deep sleep example. The original ESP32 cannot wake on any of several pins going low, which is one reason for the ESP32-S3.
