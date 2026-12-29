<!-- Copied from esp32/README.md by tools/site.mjs for the website. Edit esp32/README.md, then run npm run site. -->
# Remote firmware

The program that runs on the remote's board. It sends each button as a Bluetooth keyboard key, reports the battery level, and sleeps when not in use. What a key does is decided by the laptop, so changing an action never means reprogramming the remote.

New to this? [Program the remote](../program-the-remote.md) covers the same ground in plain steps: installing the tools, copying the program to the board, pairing it, and the first button press.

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

## Build

1. Install PlatformIO: the **PlatformIO IDE** extension for VS Code (this repository recommends it), or PlatformIO Core from the command line:

   ```text
   pip install platformio==6.2.0
   ```

2. Build from this folder:

   ```text
   pio run -e remote
   ```

   The first build downloads the ESP32 tools, which takes several minutes.

## Copy it to the board

1. Connect the board with a USB-C cable that carries data.
2. Run:

   ```text
   pio run -e remote -t upload
   ```

3. If the upload cannot find the board, put it into its bootloader: hold the **Boot** button, press and release **Reset**, then release **Boot**. Run the upload again, then press **Reset**.

## First test on the bare board

Do this before wiring or soldering any button. It checks that Windows sees the keys and the battery level from this board and library. Stop and report if any step fails.

1. Plug the battery in, then copy the test to the board:

   ```text
   pio run -e first-test -t upload
   pio device monitor
   ```

   The monitor prints `quickCast first test` and the battery monitor chip it found.

2. In Windows, open **Settings**, **Bluetooth & devices**, **Add device**, **Bluetooth**, and choose **quickCast Test**.
3. Close quickCast if it is running, then open `tools/firmware/key-viewer.ahk`.
4. Press the board's **Boot** button. The key viewer should list `F13`, then `F24`, then `Media_Play_Pause`. Music or video playing on the laptop pauses or plays.
5. In **Bluetooth & devices**, **quickCast Test** should show a battery percentage.
6. Write down what you saw in `docs/developers.md`, under **Firmware results**.
7. Remove **quickCast Test** from **Bluetooth & devices** before copying the real firmware. Windows remembers a keyboard's description, and the library's guide says to "fully unpair before flashing a new descriptor".

## The remote

After `pio run -e remote -t upload`, pair **quickCast Remote** the same way.

| Behaviour | Detail |
| --- | --- |
| Keys | Each button sends its key from `config/keymap.json` while held, and releases it when let go. Contact bounce is ignored: a change counts after 20 ms |
| Battery | Reported to Windows every minute, from whichever battery monitor chip the board has |
| Sleep | After 5 minutes with no button pressed. The NeoPixel and I2C power are switched off first, and every key is released |
| Wake | Any of the 12 wake buttons. The key of the button that woke it is sent once Windows reconnects |
| Connection lost | Every key is released, so nothing stays held down on the laptop |

## Checks with the board

TODO: test each pin by touching a wire from it to `GND`, with the key viewer open. Each pin should list its key from [../hardware/wiring.md](../hardware/wiring.md).

TODO: let the remote sleep, press a wake button, and record how long it takes until the key appears.

TODO: restart the laptop and check that the remote reconnects without pairing again.

TODO: put the laptop to sleep and check whether a remote button wakes it.

## Without the board

[The remote emulator](emulator/README.md) runs this program, unchanged, on a computer, with an on-screen remote that sends its keys to Windows. It shows how the remote connects, sends keys, sleeps and wakes, before any parts arrive. It cannot stand in for the checks with the board: real Bluetooth, real timings and the battery monitor's readings still need the board.

## For developers

- `include/keymap.h` is generated from `config/keymap.json`. Never edit it by hand.
- `include/remote_logic.h` holds debouncing, the sleep decision, the wake button and the battery level. It compiles on a desktop computer: `node tools/host-tests.mjs` runs `tests/host/` with `g++` or `clang++`.
- Deep sleep uses `ext1` wake on low, with the internal pull-ups kept on through sleep by leaving the RTC peripheral power domain on, as in ESP-IDF's deep sleep example. The original ESP32 cannot wake on any of several pins going low, which is one reason for the ESP32-S3.
