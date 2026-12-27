<!-- Copied from hardware/case/README.md by tools/site.mjs for the website. Edit hardware/case/README.md, then run npm run site. -->
# Printable case

A two-part case for the quickCast remote: a **tray** that holds the board, battery and power switch, and a **lid** that holds the 15 buttons. Five screws hold them together.

**Status:** first version, drawn from published sizes. It has not been printed or test-fitted yet. Some sizes are first guesses, listed under [Measure before printing](#measure-before-printing).

| | |
| --- | --- |
| Size | 76 x 182.7 x 13.6 mm, about the size of a TV remote |
| Files | `quickcast-tray.stl` and `quickcast-lid.stl` |
| Screws | Five M2.5 x 10 mm |

![The tray, with the board standoffs, battery space and switch slot](preview-tray.png)

![The lid as it prints, face down, with the 15 button sockets and five screw posts](preview-lid.png)

## Printing

- **Material:** PLA or PETG.
- **Orientation:** as the files are saved. The tray prints on its floor and the lid prints face down, so neither needs supports.
- **Layer height:** 0.2 mm.
- **Walls:** 3 perimeters, so the screw posts are solid.
- **Infill:** 15 to 20 %.

TODO: record the settings that worked, after the first print.

## What goes where

| Part | Where |
| --- | --- |
| Board | Lies component side up on four standoffs at the USB-C end of the tray, with its USB-C socket in the end wall's opening. Pins on the standoffs go through the board's corner holes |
| Battery | Lies flat in the space marked out by low ribs on three sides, beside the board. The side towards the board is open for the lead. The ribs have rounded tops, and no screw or standoff comes within 2 mm of the battery |
| Slide switch | In the slot in the left wall, beside the battery |
| Buttons | Each sits in its own square socket under the lid, with its plunger through the round hole above it |

Solder wires straight into the board's holes, without pin strips: there is no room for them under the lid.

## Measure before printing

These values in `remote-case.mjs` are first guesses. Measure the real parts with calipers and change the values before printing.

| Value | First guess | What to measure |
| --- | --- | --- |
| `plungerHole` | 8.0 mm | The round hole each button's plunger comes through. Measure the plunger's width and add 1 mm |
| `frameDepth` | 3.0 mm | The depth of each button socket. Measure the button's body height, without the plunger |
| `lid` | 1.6 mm | The lid's thickness. The plunger must stand above the lid by at least 1 mm |
| `switchSlot` | 8.0 x 4.0 mm | The slot for the slide switch's lever |

TODO: measure the button (Adafruit 1119) and the slide switch (Adafruit 805), and update these values.

## Changing the case

`remote-case.mjs` is the whole design, written in JavaScript with [JSCAD](https://openjscad.xyz/). Every size is in `PARAMS` at the top, in millimetres.

After changing it:

```text
npm run case
```

This rebuilds both STL files and the preview images. `npm run check` fails if the STL files no longer match the design, or if anything no longer fits: buttons too close together, a screw post hitting a button, the board or the battery, the board touching the lid, or the USB-C opening missing the socket.

The board's outline, holes and height come from [../feather-esp32-s3.json](../feather-esp32-s3.json). Adafruit's 3D model is for product 5323, a different version of the same board. Adafruit's board files say the circuit board is common to 5323 and 5477, so the outline, holes and USB-C socket are the same.
