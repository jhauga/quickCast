<!-- Copied from hardware/breadboard.md by tools/site.mjs for the website. Edit hardware/breadboard.md, then run npm run site. -->
# Trying the remote on breadboards

A breadboard is a plastic board full of holes that holds parts and wires without solder. Putting the remote together on two breadboards first lets you try every button with a real board before anything goes into the case. The buttons and wires pull out again for the remote. The board stays: the breadboards get a second board of their own.

![The board and the 15 buttons on two breadboards, with a wire from each button to its pin](breadboard.svg)

[The breadboard mockup](../breadboard-mockup.md#feather-esp32-s3) shows the same layout drawn as real parts.

## What you need

| Part | Buy | Qty | Price each | Stock on 2026-12-27 |
| --- | --- | --- | --- | --- |
| ESP32-S3 Feather, a second one, for the breadboards | [Adafruit 5477](https://www.adafruit.com/product/5477) | 1 | $17.50 | In stock (29) |
| Full-size breadboard, 830 holes | [Adafruit 239](https://www.adafruit.com/product/239) | 2 | $5.95 | In stock |
| Break-away pin strips, 36 pins, pack of 10. Only if the board arrives without pin strips | [Adafruit 392](https://www.adafruit.com/product/392) | 1 | $4.95 | In stock |

From [the parts list](parts-list.md): the 15 buttons, the jumper wires and the USB cable. The battery stays out: the USB cable powers the board while you try it.

TODO: when the parts arrive, confirm that the board comes with pin strips, that each breadboard has 63 rows, and that each button's legs land two rows apart, as drawn.

## Before you start

- The board needs pin strips soldered along both long edges before it can sit in a breadboard. That is the only soldering here. Read **Soldering safety** in [the build guide](../build-the-remote.md#soldering-safety) first.
- Use the second board here, and keep it on the breadboards. Pin strips are hard to remove once soldered, and the printed case has no room for them, so the board that goes inside the remote never gets any. The pin strips make the two boards easy to tell apart.
- Unplug the USB cable before you add or move any wire.

## How a breadboard works

- Each numbered row has two groups of five holes, `a` to `e` and `f` to `j`, with a gap between them. The five holes in a group are joined inside the breadboard, so anything pushed into the same group is connected.
- The long strips along both edges are the power rails. This layout uses only the rails marked `-`, usually with a blue line, as ground rails. Leave the `+` rails empty.
- Some breadboards split each rail in two halfway down, shown by a break in its printed line. If yours does, join the two halves with a short jumper wire.

## 1. Solder the pin strips

1. Snap two pin strips to length: one of 16 pins and one of 12.
2. Push them into breadboard 2, long pins down, in the holes the first line of the table below gives.
3. Lay the board on top, parts facing up and the USB-C socket towards row 1, so every pin comes up through a hole in the board.
4. Solder each pin on top of the board, then let it cool. The board stays where it is for the rest of the steps, and after them.

## 2. Place the buttons

Push each button across the middle gap, with its legs in columns `d` and `g`, in the rows the table gives. Press until it sits flat.

<!-- generated:breadboard-placement:start -->
| Part | Where | Holes |
| --- | --- | --- |
| The board, USB-C end towards row 1 | Breadboard 2 | 16-pin row in `c`, rows 3 to 18. 12-pin row in `i`, rows 7 to 18 |
| Up button | Breadboard 1, rows 2 and 4 | `d` and `g`, across the middle gap |
| Down button | Breadboard 1, rows 7 and 9 | `d` and `g`, across the middle gap |
| Left button | Breadboard 1, rows 12 and 14 | `d` and `g`, across the middle gap |
| Right button | Breadboard 1, rows 17 and 19 | `d` and `g`, across the middle gap |
| OK button | Breadboard 1, rows 22 and 24 | `d` and `g`, across the middle gap |
| Back button | Breadboard 1, rows 27 and 29 | `d` and `g`, across the middle gap |
| Mouse button | Breadboard 1, rows 32 and 34 | `d` and `g`, across the middle gap |
| Close button | Breadboard 1, rows 37 and 39 | `d` and `g`, across the middle gap |
| Minimize button | Breadboard 1, rows 42 and 44 | `d` and `g`, across the middle gap |
| Home button | Breadboard 2, rows 23 and 25 | `d` and `g`, across the middle gap |
| Bookmark button | Breadboard 2, rows 28 and 30 | `d` and `g`, across the middle gap |
| Preset 1 button | Breadboard 2, rows 33 and 35 | `d` and `g`, across the middle gap |
| Preset 2 button | Breadboard 2, rows 38 and 40 | `d` and `g`, across the middle gap |
| Preset 3 button | Breadboard 2, rows 43 and 45 | `d` and `g`, across the middle gap |
| Play/Pause button | Breadboard 2, rows 48 and 50 | `d` and `g`, across the middle gap |
<!-- generated:breadboard-placement:end -->

## 3. Add the wires

Each button gets two jumper wires. The pin wire runs from the hole beside the button's pin on the board to the button's first row. The ground wire runs from the button's last row to the ground rail beside it. The two wires sit on opposite corners of the button, which only join while it is pressed, so the button works whichever way round it sits.

Two more wires finish the job: one from the board's `GND` pin to the ground rail, and one joining the ground rails of the two breadboards.

<!-- generated:breadboard-wires:start -->
| Button | Pin printed on the board | Pin wire: from | Pin wire: to | Ground wire: from | Ground wire: to |
| --- | --- | --- | --- | --- | --- |
| Up | `A0` | Breadboard 2, row 7, `a` | Breadboard 1, row 2, `j` | Breadboard 1, row 4, `a` | Ground rail beside it |
| Down | `A1` | Breadboard 2, row 8, `a` | Breadboard 1, row 7, `j` | Breadboard 1, row 9, `a` | Ground rail beside it |
| Left | `A2` | Breadboard 2, row 9, `a` | Breadboard 1, row 12, `j` | Breadboard 1, row 14, `a` | Ground rail beside it |
| Right | `A3` | Breadboard 2, row 10, `a` | Breadboard 1, row 17, `j` | Breadboard 1, row 19, `a` | Ground rail beside it |
| OK | `A4` | Breadboard 2, row 11, `a` | Breadboard 1, row 22, `j` | Breadboard 1, row 24, `a` | Ground rail beside it |
| Back | `A5` | Breadboard 2, row 12, `a` | Breadboard 1, row 27, `j` | Breadboard 1, row 29, `a` | Ground rail beside it |
| Mouse | `SCK` | Breadboard 2, row 13, `a` | Breadboard 1, row 32, `j` | Breadboard 1, row 34, `a` | Ground rail beside it |
| Close | `RX` | Breadboard 2, row 16, `a` | Breadboard 1, row 37, `j` | Breadboard 1, row 39, `a` | Ground rail beside it |
| Minimize | `TX` | Breadboard 2, row 17, `a` | Breadboard 1, row 42, `j` | Breadboard 1, row 44, `a` | Ground rail beside it |
| Home | `5` | Breadboard 2, row 16, `j` | Breadboard 2, row 23, `j` | Breadboard 2, row 25, `a` | Ground rail beside it |
| Bookmark | `6` | Breadboard 2, row 15, `j` | Breadboard 2, row 28, `j` | Breadboard 2, row 30, `a` | Ground rail beside it |
| Preset 1 | `9` | Breadboard 2, row 14, `j` | Breadboard 2, row 33, `j` | Breadboard 2, row 35, `a` | Ground rail beside it |
| Preset 2 | `10` | Breadboard 2, row 13, `j` | Breadboard 2, row 38, `j` | Breadboard 2, row 40, `a` | Ground rail beside it |
| Preset 3 | `11` | Breadboard 2, row 12, `j` | Breadboard 2, row 43, `j` | Breadboard 2, row 45, `a` | Ground rail beside it |
| Play/Pause | `12` | Breadboard 2, row 11, `j` | Breadboard 2, row 48, `j` | Breadboard 2, row 50, `a` | Ground rail beside it |
| The board's ground | `GND` | Breadboard 2, row 6, `a` | Ground rail beside it | | |
| Join the ground rails | | Breadboard 2, ground rail at row 63 | Breadboard 1, ground rail at row 63 | | |
<!-- generated:breadboard-wires:end -->

"Ground rail beside it" means the nearest hole in the `-` rail on the same breadboard, on the side with column `a`.

## 4. Try it

1. Plug the USB cable into the board and the computer that has the quickCast folder.
2. Copy the remote's program to the board and pair **quickCast Remote** with the laptop, as [Program the remote](../program-the-remote.md) describes.
3. Close quickCast and open `tools/firmware/key-viewer.ahk`. Press each button in turn. Each press should list that button's key, from the table in [the wiring guide](wiring.md).

The cable is this board's power, because it has no battery. Once the program is on the board, the cable can go to any USB charger: the keys reach the laptop over Bluetooth, not through the cable. So the breadboards can sit across the room from the laptop.

When you build the remote, pull the buttons out for it and leave the board on the breadboards. It is off whenever its USB cable is unplugged. Windows pairs each board on its own, so it lists two devices named **quickCast Remote**. Remove the breadboard one in **Settings**, **Bluetooth & devices** if that gets confusing, and pair it again when you next use it.

TODO: record the result of the breadboard test in `docs/developers.md`, under **Firmware results**.

## If something goes wrong

| What happens | What to try |
| --- | --- |
| A button does nothing | Check both of its wires against the table, and press the button down until it sits flat |
| A button acts as if it is always pressed | Its two wires are on the same side of the button. The pin wire goes in the button's first row and the ground wire in its last row |
| Several buttons do nothing | The ground rail is split in two, or the wire joining the two ground rails is missing |
| A button sends another button's key | Its pin wire starts in the wrong row beside the board |

## For developers

- The drawing, `breadboard.svg`, and both tables are generated from `config/keymap.json` and `feather-esp32-s3.json` by `tools/lib/breadboard.mjs`. Run `npm run generate:wiring` after changing either. `npm run check` fails if they are out of date.
- `npm run check` also checks the layout: every hole is used once and none is under the board, no two parts overlap, every wire spans at most 120 mm (a 150 mm jumper wire, less the bends into both holes), and each button is on the pin `keymap.json` gives it. It traces the circuit with every button turned each way round: with nothing pressed no two pins are joined, and each press joins only its own pin to `GND`.
- Buttons wired to the 16-pin row go on breadboard 1, beside that row, and buttons wired to the 12-pin row go below the board, so no wire crosses a button. A full-size breadboard has room for the board and 8 buttons, or for 12 buttons alone.
