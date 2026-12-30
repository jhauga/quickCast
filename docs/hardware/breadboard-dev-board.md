<!-- Copied from hardware/breadboard-dev-board.md by tools/site.mjs for the website. Edit hardware/breadboard-dev-board.md, then run npm run site. -->
# Trying the remote with an ESP32 dev board

This guide puts the remote's 15 buttons on two breadboards with a common ESP32 dev board, in place of the Feather. The buttons send the same keys to the laptop over Bluetooth, so quickCast works with it as it does with the finished remote.

The dev board is for breadboards only. It does not fit the printed case, it has no battery, and it never sleeps: it runs whenever its USB cable has power, from the computer or from any USB charger.

![The dev board on breadboard 2 and the 15 buttons, with a wire from each button to its pin](breadboard-dev-board.svg)

[The breadboard mockup](../breadboard-mockup.md#esp32-dev-board) shows the same layout drawn as real parts.

## What you need

- **An ESP32 dev board** with an ESP-WROOM-32 module and 30 pins, 15 along each long edge. One edge is printed `VIN`, `GND`, `D13` and so on, the other `3V3`, `GND`, `D15` and so on. Its pin strips usually come soldered on.
- **Two full-size breadboards** with 830 holes. New to breadboards? [How a breadboard works](breadboard.md#how-a-breadboard-works) explains the holes and the rails.
- **15 small push buttons,** 6 mm square, with four legs.
- **32 jumper wires:** one to each button's pin, one from each button to ground, one from the board's ground, and a long one to join the two ground rails.
- **A USB cable** that fits the board and carries data. Some cables only charge.

TODO: confirm with the parts that the board's two rows are 9 holes apart, and that each button's legs reach across the middle gap, two rows apart, as drawn.

## The pins

The buttons use 15 pins: `D4`, `D13`, `D14`, `D18`, `D19`, `D21`, `D22`, `D23`, `D25`, `D26`, `D27`, `D32`, `D33`, `RX2` and `TX2`. The others are left alone:

| Pins | Why |
| --- | --- |
| `D34`, `D35`, `VP`, `VN` | They only read, and have no pull-up inside the chip |
| `D2`, `D5`, `D12`, `D15` | The chip reads them while it starts |
| `RX0`, `TX0` | The USB connection that copies the program |
| `EN`, `VIN`, `3V3`, `GND` | Reset, power and ground |

Every pin works at 3.3 V. No button needs a resistor: inside the chip, a pull-up holds each button's pin at 3.3 V, and a press joins the pin to `GND`, which the program reads as a press.

## 1. Check that the board fits

1. Press the board into breadboard 2, across the middle gap, USB end towards row 1, with its `3V3` row in column `b` and its `VIN` row in column `i`, from row 5 to row 19.
2. Check that columns `a` and `j` are free beside both rows.

If the board covers column `a` or `j`, or its pins do not reach `b` and `i` together, this layout does not fit it. Leave the board off the breadboards, and use female-to-male jumper wires for the pin wires and the board's ground: the female end goes on the pin the tables below name.

## 2. Copy the program to the board

Do this before any button is wired. Install the tools and open PlatformIO's terminal as [Program the remote](../program-the-remote.md) describes in its steps 1 and 2.

1. Plug the board into the computer with the USB cable.
2. In PlatformIO's terminal, run `pio run -d esp32 -e dev-board -t upload`. It is done when one of the last lines contains `[SUCCESS]`.

If the upload cannot connect to the board, hold its **BOOT** button, press and release **EN**, let go of **BOOT**, and run the command again. Press **EN** once more when it has finished.

## 3. Pair it and press one pin

1. On the laptop, open **Settings**, **Bluetooth & devices**, **Add device**, **Bluetooth**, and choose **quickCast Remote**.
2. Close quickCast if it is running, and open `tools/firmware/key-viewer.ahk`.
3. Push one end of a jumper wire into breadboard 2, row 6, `a`, beside the board's `GND`. Touch the other end to row 14, `j`, beside `D32`. The key viewer lists `F19`, the key of **Home**.

## 4. Place the buttons

Push each button across the middle gap, with its legs in columns `e` and `f`, in the rows the table gives.

<!-- generated:breadboard-placement:start -->
| Part | Where | Holes |
| --- | --- | --- |
| The board, USB end towards row 1 | Breadboard 2 | `3V3` row in `b`, rows 5 to 19. `VIN` row in `i`, rows 5 to 19 |
| Mouse button | Breadboard 1, rows 1 and 3 | `e` and `f`, across the middle gap |
| Bookmark button | Breadboard 1, rows 4 and 6 | `e` and `f`, across the middle gap |
| Preset 1 button | Breadboard 1, rows 7 and 9 | `e` and `f`, across the middle gap |
| Preset 2 button | Breadboard 1, rows 10 and 12 | `e` and `f`, across the middle gap |
| Preset 3 button | Breadboard 1, rows 13 and 15 | `e` and `f`, across the middle gap |
| Play/Pause button | Breadboard 1, rows 16 and 18 | `e` and `f`, across the middle gap |
| Close button | Breadboard 1, rows 19 and 21 | `e` and `f`, across the middle gap |
| Minimize button | Breadboard 1, rows 22 and 24 | `e` and `f`, across the middle gap |
| Up button | Breadboard 2, rows 23 and 25 | `e` and `f`, across the middle gap |
| Down button | Breadboard 2, rows 26 and 28 | `e` and `f`, across the middle gap |
| Left button | Breadboard 2, rows 29 and 31 | `e` and `f`, across the middle gap |
| Right button | Breadboard 2, rows 32 and 34 | `e` and `f`, across the middle gap |
| OK button | Breadboard 2, rows 35 and 37 | `e` and `f`, across the middle gap |
| Back button | Breadboard 2, rows 38 and 40 | `e` and `f`, across the middle gap |
| Home button | Breadboard 2, rows 41 and 43 | `e` and `f`, across the middle gap |
<!-- generated:breadboard-placement:end -->

## 5. Add the wires

Each button gets two jumper wires. The pin wire runs from the hole beside the button's pin on the board to the button's first row. The ground wire runs from the button's last row to the ground rail beside it. The two wires sit on opposite corners of the button, which only join while it is pressed, so the button works whichever way round it sits.

<!-- generated:breadboard-wires:start -->
| Button | Pin printed on the board | Pin wire: from | Pin wire: to | Ground wire: from | Ground wire: to |
| --- | --- | --- | --- | --- | --- |
| Mouse | `D23` | Breadboard 2, row 19, `a` | Breadboard 1, row 1, `j` | Breadboard 1, row 3, `a` | Ground rail beside it |
| Bookmark | `D22` | Breadboard 2, row 18, `a` | Breadboard 1, row 4, `j` | Breadboard 1, row 6, `a` | Ground rail beside it |
| Preset 1 | `D21` | Breadboard 2, row 15, `a` | Breadboard 1, row 7, `j` | Breadboard 1, row 9, `a` | Ground rail beside it |
| Preset 2 | `D19` | Breadboard 2, row 14, `a` | Breadboard 1, row 10, `j` | Breadboard 1, row 12, `a` | Ground rail beside it |
| Preset 3 | `D18` | Breadboard 2, row 13, `a` | Breadboard 1, row 13, `j` | Breadboard 1, row 15, `a` | Ground rail beside it |
| Play/Pause | `TX2` | Breadboard 2, row 11, `a` | Breadboard 1, row 16, `j` | Breadboard 1, row 18, `a` | Ground rail beside it |
| Close | `RX2` | Breadboard 2, row 10, `a` | Breadboard 1, row 19, `j` | Breadboard 1, row 21, `a` | Ground rail beside it |
| Minimize | `D4` | Breadboard 2, row 9, `a` | Breadboard 1, row 22, `j` | Breadboard 1, row 24, `a` | Ground rail beside it |
| Up | `D13` | Breadboard 2, row 7, `j` | Breadboard 2, row 23, `j` | Breadboard 2, row 25, `a` | Ground rail beside it |
| Down | `D14` | Breadboard 2, row 9, `j` | Breadboard 2, row 26, `j` | Breadboard 2, row 28, `a` | Ground rail beside it |
| Left | `D27` | Breadboard 2, row 10, `j` | Breadboard 2, row 29, `j` | Breadboard 2, row 31, `a` | Ground rail beside it |
| Right | `D26` | Breadboard 2, row 11, `j` | Breadboard 2, row 32, `j` | Breadboard 2, row 34, `a` | Ground rail beside it |
| OK | `D25` | Breadboard 2, row 12, `j` | Breadboard 2, row 35, `j` | Breadboard 2, row 37, `a` | Ground rail beside it |
| Back | `D33` | Breadboard 2, row 13, `j` | Breadboard 2, row 38, `j` | Breadboard 2, row 40, `a` | Ground rail beside it |
| Home | `D32` | Breadboard 2, row 14, `j` | Breadboard 2, row 41, `j` | Breadboard 2, row 43, `a` | Ground rail beside it |
| The board's ground | `GND` | Breadboard 2, row 6, `a` | Ground rail beside it | | |
| Join the ground rails | | Breadboard 2, ground rail at row 63 | Breadboard 1, ground rail at row 63 | | |
<!-- generated:breadboard-wires:end -->

"Ground rail beside it" means the nearest hole in the `-` rail on the same breadboard, on the side with column `a`.

With fewer than 15 buttons, wire the seven on breadboard 2 first: Up, Down, Left, Right, OK, Back and Home. They are enough to use quickCast's screen.

## 6. Try every button

1. Press each button. The key viewer lists its key, once going down and once coming up.
2. Close the key viewer and start quickCast. **Home** opens its screen.

Windows shows the board's battery at 100%, because it has none to measure.

## Compatible ESP32 boards

This layout fits a board with 30 pins whose two edges read the labels under **What you need**, from the USB end. Boards sold as ESP32 DevKit V1 have this layout. [Compatible ESP32 boards](../compatible-esp32-boards.md) gives both rows of labels in full, and the boards that work with their wires moved.

## If something goes wrong

| What happens | What to try |
| --- | --- |
| Windows shows no new port when the board is plugged in | Try a cable that carries data. If there is still none, install the driver for the board's USB chip from the chip's maker. Its name is printed on the chip beside the USB socket |
| A button acts as if it is always pressed | Its two wires are on the same side of the button. The pin wire goes in the button's first row and the ground wire in its last row |
| Several buttons do nothing | The ground rail is split in two, or the wire joining the two ground rails is missing |
| The remote stops answering after its program is copied again | Remove **quickCast Remote** in **Bluetooth & devices**, and pair it again |
| Windows lists two devices named **quickCast Remote** | Two boards have the program. Remove the one you are not using |

## For developers

- The drawing, `breadboard-dev-board.svg`, and both tables are generated from `config/keymap.json` and `esp32-devkit-v1.json` by `tools/lib/breadboard.mjs`, the same code as [the Feather's layout](breadboard.md). Run `npm run generate:wiring` after changing either.
- The button names and keys come from `config/keymap.json`. Only the pins come from `esp32-devkit-v1.json`, with the source of every fact. `npm run check` fails if a pin is used twice, is not on the board, has no pull-up, or is one the chip needs for itself, and checks the layout as it does the Feather's.
- `pio run -e dev-board` builds `src/remote/main.cpp` with `QUICKCAST_DEV_BOARD`, which takes the second pin table in `include/keymap.h` and leaves out the battery monitor, the Feather's power switches and sleep.
