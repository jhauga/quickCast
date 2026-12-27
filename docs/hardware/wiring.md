<!-- Copied from hardware/wiring.md by tools/site.mjs for the website. Edit hardware/wiring.md, then run npm run site. -->
# Wiring the remote

How the 15 buttons connect to the board. Every button is wired the same way: one leg to its own pin, the other leg to `GND` (ground, the shared return wire). No resistors or other parts are needed, because the board holds each pin steady by itself until its button is pressed.

The power switch and battery are in [power.md](power.md). The parts are in [parts-list.md](parts-list.md).

## Before you start

- Unplug the USB cable and the battery before you add or move any wire.
- Connect nothing to the pins printed `BAT`, `USB` or `3V`.
- Check each joint against the table below before you power the board.

## Button layout

This is how the buttons sit on the remote, seen from the front.

```text
 +---------------------------+
 |  [Home]          [Mouse]  |
 |                           |
 |           [Up]            |
 |   [Left]  [OK]  [Right]   |
 |          [Down]           |
 |                           |
 |  [Back]       [Bookmark]  |
 |                           |
 |  [Vol-]  [Play]   [Vol+]  |
 |                           |
 |  [ P1 ]  [ P2 ]   [ P3 ]  |
 +---------------------------+
   power switch on the side
   USB-C at the bottom
```

## Finding the pins

The board has two rows of holes along its long edges. Hold it with the USB-C socket on your left and the components facing you.

- The **16-pin row** runs along the bottom edge.
- The **12-pin row** runs along the top edge. It is shorter and starts further from the USB-C socket.

Count pins from the USB-C end. The board prints a short label beside each hole. The digital pins are printed as bare numbers: the pin Adafruit's guide calls `D5` is printed `5`.

<!-- generated:pin-table:start -->
| Button | Board label | Printed on the board | Where | GPIO | Key sent | Wakes the remote |
| --- | --- | --- | --- | --- | --- | --- |
| Up | `A0` | `A0` | 16-pin row, pin 5 from the USB end | 18 | `F13` | Yes |
| Down | `A1` | `A1` | 16-pin row, pin 6 from the USB end | 17 | `F14` | Yes |
| Left | `A2` | `A2` | 16-pin row, pin 7 from the USB end | 16 | `F15` | Yes |
| Right | `A3` | `A3` | 16-pin row, pin 8 from the USB end | 15 | `F16` | Yes |
| OK | `A4` | `A4` | 16-pin row, pin 9 from the USB end | 14 | `F17` | Yes |
| Back | `A5` | `A5` | 16-pin row, pin 10 from the USB end | 8 | `F18` | Yes |
| Home | `D5` | `5` | 12-pin row, pin 10 from the USB end | 5 | `F19` | Yes |
| Mouse | `SCK` | `SCK` | 16-pin row, pin 11 from the USB end | 36 | `F20` | No |
| Bookmark | `D6` | `6` | 12-pin row, pin 9 from the USB end | 6 | `F21` | Yes |
| Preset 1 | `D9` | `9` | 12-pin row, pin 8 from the USB end | 9 | `F22` | Yes |
| Preset 2 | `D10` | `10` | 12-pin row, pin 7 from the USB end | 10 | `F23` | Yes |
| Preset 3 | `D11` | `11` | 12-pin row, pin 6 from the USB end | 11 | `F24` | Yes |
| Play/Pause | `D12` | `12` | 12-pin row, pin 5 from the USB end | 12 | `Media_Play_Pause` | Yes |
| Volume up | `RX` | `RX` | 16-pin row, pin 14 from the USB end | 38 | `Volume_Up` | No |
| Volume down | `TX` | `TX` | 16-pin row, pin 15 from the USB end | 39 | `Volume_Down` | No |
<!-- generated:pin-table:end -->

`GND` is pin 4 of the 16-pin row. Every button's second wire goes there.

## Full drawing

<!-- generated:drawing:start -->
```text
  Feather ESP32-S3
  +----------------+
  |  A0 (GPIO 18) o|----[ Up          ]----+
  |  A1 (GPIO 17) o|----[ Down        ]----+
  |  A2 (GPIO 16) o|----[ Left        ]----+
  |  A3 (GPIO 15) o|----[ Right       ]----+
  |  A4 (GPIO 14) o|----[ OK          ]----+
  |   A5 (GPIO 8) o|----[ Back        ]----+
  |    5 (GPIO 5) o|----[ Home        ]----+
  | SCK (GPIO 36) o|----[ Mouse       ]----+
  |    6 (GPIO 6) o|----[ Bookmark    ]----+
  |    9 (GPIO 9) o|----[ Preset 1    ]----+
  |  10 (GPIO 10) o|----[ Preset 2    ]----+
  |  11 (GPIO 11) o|----[ Preset 3    ]----+
  |  12 (GPIO 12) o|----[ Play/Pause  ]----+
  |  RX (GPIO 38) o|----[ Volume up   ]----+
  |  TX (GPIO 39) o|----[ Volume down ]----+
  |                |                       |
  |           GND o|-----------------------+
  +----------------+
```
<!-- generated:drawing:end -->

## Wiring one button

Each button has four legs. Legs on opposite corners are only joined while the button is pressed, so using opposite corners works whichever way round the button sits.

1. Solder a wire to one leg. Run it to the button's pin from the table.
2. Solder a second wire to the leg on the opposite corner. Run it towards `GND`.
3. Repeat for all 15 buttons. The second wires can be one long wire that visits every button in turn and ends at `GND`.

## Check your wiring

- **Before power:** each button's pin must not touch `GND` until the button is pressed. With a multimeter on continuity, test from each pin to `GND`: silent when released, a beep when pressed.
- **In the simulation:** [wokwi/README.md](wokwi/README.md) shows the same wiring running in a browser. Press a button there and compare its pin with your table.
- **On the laptop:** once the remote's program is installed, each button sends its key, listed in the table above.

## For developers

- The table and the drawing are generated from `config/keymap.json` and `feather-esp32-s3.json`. Run `npm run generate:wiring` after changing either. `npm run check` fails if they are out of date.
- `feather-esp32-s3.json` holds the board's pin order, printed labels and GPIO numbers, taken from Adafruit's board file and the Arduino-ESP32 3.3.12 pin file. Its `sources` field names both.
- `npm run check` also checks that `wokwi/diagram.json`, `wokwi/src/sketch.ino` and the pin table in `wokwi/README.md` use the same pins and keys as `config/keymap.json`.
