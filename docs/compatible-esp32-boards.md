<!-- explain-like-i-am-5 -->

# Compatible ESP32 boards

quickCast uses two boards. A board is a small circuit board that carries the chip running the remote's program. The Adafruit ESP32-S3 Feather, product 5477, goes inside the remote. An ESP32 dev board with 30 pins is for trying the buttons on breadboards only.

Another board can take the place of one of them when it has a chip of the same family and the same pins in the same places. This page says which boards do, going only by each maker's own pages. `Not tried` means nobody here has run quickCast on that board. `Not checked` marks a fact that no page settled.

## Boards that fit as they are

The Feather's versions differ in flash, which is the board's storage, and in PSRAM, which is extra memory.

| Board | In place of | What stays the same | How it was checked |
| --- | --- | --- | --- |
| Adafruit ESP32-S3 Feather with 8 MB Flash and no PSRAM, product 5323 | The Feather | The circuit board, so the pins, the wiring and the case. Its program is built with one changed setting, under **For developers** | Not tried. [Adafruit's board files](https://github.com/adafruit/Adafruit-Feather-ESP32-S3-PCB) are "common for these products": 5323, 5477 and 5885. Read 2026-12-30 |
| Adafruit ESP32-S3 Feather 8MB with w.FL Antenna, product 5885 | The Feather | The same, except its antenna: a separate part that plugs into the board, where the others have one built in | Not tried. The same board files, and [its product page](https://www.adafruit.com/product/5885): "exactly like our Feather ESP32-S3 with 8 MB Flash". Read 2026-12-30. Not checked: whether an antenna fits inside the printed case |
| A 30-pin ESP32 dev board with an ESP-WROOM-32 module, whose edges read the labels under **How to tell** | The ESP32 dev board | The breadboard layout, the wiring and the program | Not tried, on any maker's board. The labels are from [ELEGOO's drawing](https://wiki.elegoo.com/en/Robots&Kits/preparation/first-look-esp32) of its own board, read 2026-12-29 |

## Boards that work with the wires moved

These have the dev board's chip, with its pins in other places. The `dev-board` program is right for them. The breadboard pictures and hole tables are not, so wire each button to its pin by number.

| Board | In place of | How it was checked |
| --- | --- | --- |
| Espressif ESP32-DevKitC V4 with an ESP32-WROOM module, 38 pins | The ESP32 dev board | Not tried. [Espressif's guide to the board](https://docs.espressif.com/projects/esp-dev-kits/en/latest/esp32/esp32-devkitc/user_guide.html) lists all 15 pin numbers the buttons use, in its two rows of 19. Read 2026-12-30. Not checked: how many breadboard holes apart its rows are |

Its pins are printed `IO` and a number. A `D` label in [the dev board's guide](hardware/breadboard-dev-board.md) is the same number, so `D13` is `IO13`. `TX2` is `IO17`, and `RX2` is `IO16`. The same board with an ESP32-WROVER module cannot take all 15 buttons: Espressif's guide says pins 16 and 17 are "available for use only on the boards with the modules ESP32-WROOM and ESP32-SOLO-1".

## Boards that cannot work

- **A board with no Bluetooth,** such as one with an ESP32-S2 or an ESP8266 chip. The remote talks to the laptop over Bluetooth (short-range wireless). Espressif describes the [ESP32-S2](https://www.espressif.com/en/products/socs/esp32-s2) and the [ESP8266](https://www.espressif.com/en/products/socs/esp8266) as Wi-Fi chips, and names no Bluetooth for either. Read 2026-12-30.
- **A board with another chip that does have Bluetooth,** such as the [ESP32-C3](https://www.espressif.com/en/products/socs/esp32-c3), read 2026-12-30. quickCast has no program and no pin table for that chip.

## How to tell

1. For a Feather, find its product number on the shop's page or on your order: 5477, 5323 or 5885.
2. For a dev board, read the name on the metal cover. This layout's board has an `ESP-WROOM-32` module.
3. Count the pins. A Feather has a row of 16 and a row of 12. The dev board has 15 along each long edge.
4. Read each long edge of a dev board, starting at the USB end. One reads `VIN GND D13 D12 D14 D27 D26 D25 D33 D32 D35 D34 VN VP EN`. The other reads `3V3 GND D15 D2 D4 RX2 TX2 D5 D18 D19 D21 RX0 TX0 D22 D23`.

A dev board that passes steps 2 to 4 fits as it is. One with other labels, or with more pins, may still work with its wires moved.

## For developers

| Board | PlatformIO environment | `board` in `esp32/platformio.ini` |
| --- | --- | --- |
| Feather 5477 | `remote`, `first-test` | `adafruit_feather_esp32s3`, as it is |
| Feather 5323 or 5885 | `remote`, `first-test` | `adafruit_feather_esp32s3_nopsram`, in `[env]` |
| 30-pin dev board, or ESP32-DevKitC V4 with a WROOM module | `dev-board` | `esp32dev`, as it is |

- Both Feather names are board files of `espressif32` 8.0.0: `Adafruit Feather ESP32-S3 2MB PSRAM`, with 4 MB of flash, and `Adafruit Feather ESP32-S3 No PSRAM`, with 8 MB. The second has not been built here.
- The `dev-board` program takes its pins by GPIO number from `hardware/esp32-devkit-v1.json`, so a board that brings out GPIO 4, 13, 14, 16, 17, 18, 19, 21, 22, 23, 25, 26, 27, 32 and 33 needs no change to it.
- [Firmware results](developers.md#firmware-results) records what was really run on a board. Until a board is named there, its row here says `Not tried`.
