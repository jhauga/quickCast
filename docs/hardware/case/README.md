<!-- Copied from hardware/case/README.md by tools/site.mjs for the website. Edit hardware/case/README.md, then run npm run site. -->
# Printable case

A two-part case for the quickCast remote: a **tray** that holds the board, battery and power switch, and a **lid** that holds the 15 buttons. Three M8 screws hold them together. Their threads are printed in posts under the lid, so there is nothing to press in or cut. A small **test piece** checks the screw and one button before the whole case is printed.

**Status:** second version, with printed threads. It has not been printed or test-fitted yet. Some sizes are first guesses, listed under [Measure before printing](#measure-before-printing).

| | |
| --- | --- |
| Size | 76 x 194.2 x 17.3 mm, about the size of a TV remote |
| Files | `quickcast-tray.stl`, `quickcast-lid.stl` and `quickcast-test-piece.stl` |
| Screws | Three M8 x 1.25 x 10 mm button head socket cap screws, turned with a 5 mm hex key |
| Ready to print | G-code for a Creality Ender 3 V3 SE with a 0.4 mm nozzle and PLA, in `print/ender-3-v3-se-pla/` |

![The tray, with the board standoffs, battery space, switch slot and three screw towers](preview-tray.png)

![The lid as it prints, face down, with the 15 button sockets and three threaded posts](preview-lid.png)

![The test piece: a tray corner with one screw tower, and a lid corner with one threaded post and one button socket](preview-test-piece.png)

## The screws

| | |
| --- | --- |
| Screw | M8 x 1.25 x 10 mm button head socket cap screw, alloy steel, black oxide |
| Buy | [Fastener SuperStore 227436](https://www.fastenersuperstore.com/products/227436/button-head-socket-cap-screws), $31.16 for a carton of 100 on 2026-12-27. The page shows no stock level |
| Head | Up to 14.00 mm across and 4.4 mm tall (ASME B18.3.4M) |
| Tool | A 5 mm hex key (Allen key) |

The case needs three. Any M8 x 1.25 x 10 mm button head socket cap screw works, to ISO 7380 or ASME B18.3.4M, with a head no more than 14 mm across and 4.4 mm tall.

Each screw goes in from the back of the remote:

1. Its head sits in a round recess in the tray, 0.2 mm below the back, so nothing sticks out.
2. It passes through 2 mm of plastic, which the head pulls on, and a 9 mm hole.
3. It turns into the post under the lid. The post's thread is 7 turns long, 8.75 mm, with a sloped entry that guides the screw in.
4. Its tip stops about 1 mm short of the end of the thread. The lid itself closes the end, so no screw tip shows on the front.

The three screws sit at the USB-C end beside the switch, just past the board on the other side, and between Home and Mouse. Three screws hold the lid at three points around its middle, and the lip around the lid's edge keeps it in line. The corner beside the USB-C socket has no screw, because the board fills it. Every screw is at least 2 mm from the battery.

## Printing

**Print the test piece first.** It takes far less time and plastic than the case. Push a screw through the square piece from its flat side, so the head sinks into the round recess, then turn it into the threaded post of the other piece with the hex key. Press a button into the socket. If the screw is tight or loose, or the button does not fit, change the values in [Measure before printing](#measure-before-printing) and print it again.

### Ready to print on a Creality Ender 3 V3 SE

If your printer is a **Creality Ender 3 V3 SE** with its standard **0.4 mm nozzle**, and you print in **PLA**, two files in print/ender-3-v3-se-pla/ (`hardware/case/print/ender-3-v3-se-pla/print-files.json` in the project) are ready to print. G-code is the list of moves and temperatures a printer follows.

| File | What it prints | Time | Plastic |
| --- | --- | --- | --- |
| `quickcast-test-piece.gcode` | The test piece's two parts | About 17 minutes | 4.75 g, 1.6 m |
| `quickcast-case.gcode` | The tray and the lid, side by side | About 3 hours 19 minutes | 84 g, 28.2 m |

The times and amounts are what the slicer, OrcaSlicer 2.5.4, worked out. The printer may take a little longer.

**Use these files only on a Creality Ender 3 V3 SE with a 0.4 mm nozzle, and only with PLA.** G-code is made for one printer. On another, it can move the head past the bed, heat to the wrong temperature, or run the nozzle into the bed. For any other printer, or another plastic, slice the STL files yourself with the settings under [Any other printer](#any-other-printer).

To print one of them:

1. Level the bed first, if it has not been levelled on this printer: on the printer's screen, turn the knob to **Level** and wait for it to finish. Clean the bed before you do, so nothing is stuck to it. The files use the levelling the printer saves.
2. Start with the printer switched on fresh and cool, not straight after another print. The file waits for the nozzle and bed to heat up, but not for them to cool down.
3. Copy the file to the printer's memory card, a microSD card, which Creality's manual calls a TF card. Put it in the card's top folder, not in a folder inside it. Give it a short name of letters and digits only, such as `qctest.gcode` or `qccase.gcode`: Creality's manual says a name must be Latin letters or digits, no longer than 20 characters, and suggests 8 or fewer if the printer does not see the file.
4. Put the card into the printer's card slot. On the screen, choose **Print**, then choose the file.
5. Do not take the card out while it prints.
6. Keep your hands off the nozzle and the bed while it prints: both get hot enough to burn. When it has finished, let the bed cool before you take the parts off.

Print `qctest.gcode` first, and try it as above. Then print `qccase.gcode`.

### Any other printer

- **Material:** PLA or PETG.
- **Orientation:** as the files are saved. The tray prints on its floor and the lid prints face down, so neither needs supports. The threads print upright.
- **Layer height:** 0.2 mm. The two thin steps over each head's recess are one layer each, so the plastic over the recess bridges across without supports.
- **Walls:** at least 6 perimeters, so the 2.35 mm of plastic around each thread prints solid.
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
| `screw.hole` | 0.3 mm | How much wider than a plain M8 thread the printed thread is. If the test piece's screw binds, try 0.4. If it wobbles, try 0.2 |

TODO: measure the button (Adafruit 1119) and the slide switch (Adafruit 805), and update these values.

TODO: record how the screw turned in the test piece, and any change to `screw.hole`.

## Changing the case

`remote-case.mjs` is the whole design, written in JavaScript with [Manifold](https://github.com/elalish/manifold), a geometry library whose solids are always closed, so the files need no repair before slicing. Every size is in `PARAMS` at the top, in millimetres.

After changing it:

```text
npm run case
```

This rebuilds the three STL files and the preview images. `npm run check` fails if the STL files no longer match the design or are not closed, or if anything no longer fits: buttons too close together, a screw tower hitting a button, the board, the switch or the USB-C opening, a screw within 2 mm of the battery, the board touching the lid, or the USB-C opening missing the socket. It also checks the screws: the thread is a whole number of turns, there is at least 2 mm of plastic around each thread and under each head, the screw's tip stops short of the end of the thread, and each part fits a 220 x 220 mm printer bed.

The board's outline, holes and height come from [../feather-esp32-s3.json](../feather-esp32-s3.json). Adafruit's 3D model is for product 5323, a different version of the same board. Adafruit's board files say the circuit board is common to 5323 and 5477, so the outline, holes and USB-C socket are the same.
