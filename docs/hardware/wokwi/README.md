<!-- explain-like-i-am-5 -->
<!-- Copied from hardware/wokwi/README.md by tools/site.mjs for the website. Edit hardware/wokwi/README.md, then run npm run site. -->

# Try the quickCast remote in your browser

This is a working model of the quickCast remote that runs on a web page. You can press every button and watch what it would do, before buying or wiring anything.

**Status:** the part names, pin names and program logic have been checked. The project has not yet been run on Wokwi itself. If a step below does not match what you see, go to [If something goes wrong](#if-something-goes-wrong).

## What it does

Wokwi (a website that runs a pretend circuit board) shows the remote's 15 buttons wired to a board. Beside them are a small screen that plays the part of your laptop and TV, and a small light.

The screen starts dark, like a TV that is switched off. Press **Home** and the light blinks, then the screen turns on. The light stands for your laptop receiving the key the remote sent. The screen then shows the laptop connecting to the TV, followed by the quickCast tiles. Open Netflix, pause, save a bookmark, switch to mouse mode, and hold **Home** to disconnect, which turns the screen dark again.

At the same time, a text panel lists the exact key each button sends, such as `Home pressed: sends F19`.

## What is real and what is pretend

Wokwi cannot imitate Bluetooth, a laptop or a TV, so parts of this model are stand-ins. This table says which parts you can trust when you build the real remote.

| In the simulation | Real or pretend | On the real remote |
| --- | --- | --- |
| The 15 buttons and their layout | Real | The same buttons |
| The pin number each button uses | Real | The same pin numbers |
| The key each button sends | Real | The same keys |
| One shared wire from every button to GND | Real | The same wiring |
| Which 12 buttons can wake a sleeping remote | Real | The same 12 |
| The board's shape | Pretend | An Adafruit ESP32-S3 Feather, which looks different |
| The small screen | Pretend | There is no screen. Your laptop and TV do this job |
| The small light | Pretend | There is no light. The key reaches your laptop over Bluetooth, with nothing to see |
| The battery slider | Pretend | The real board measures its own battery |
| Falling asleep after 20 seconds | Pretend | About 5 minutes, set after testing |
| Keys printed as text | Pretend | Keys travel to the laptop over Bluetooth |
| The hidden wires to the screen, the slider and the light | Pretend | None of these wires. Only the wires you can see are real: one from each button to its pin, and the black wire to GND |

Do not buy or wire a screen, a slider or a light. They exist only to make the model watchable.

## Before you start

- A computer with a web browser.
- About 5 minutes.
- A free Wokwi account, only if you want to save your copy.

## Run it on the Wokwi website

1. Open this address:

   ```text
   https://wokwi.com/projects/new/esp32-s3
   ```

   You should see a text editor on the left and a picture of a circuit board on the right.

2. Above the editor, select the `diagram.json` tab. Click inside the text, press `Ctrl + A`, then `Delete`. The editor is now empty.

3. Open the file `hardware/wokwi/diagram.json` from this project, copy all of it, and paste it into the empty editor. The picture on the right changes to 15 labelled buttons, a board, a small black screen, a small light and a slider.

4. Select the `sketch.ino` tab. Empty it the same way, then paste in all of `hardware/wokwi/src/sketch.ino`.

5. Select the `Library Manager` tab and press the blue **+** button. Type the name below and select it from the list:

   ```text
   Adafruit ILI9341
   ```

6. Press **+** again and add this one the same way:

   ```text
   Adafruit GFX Library
   ```

   Both names now appear in the Library Manager list.

7. Press the green play button above the picture. Wokwi prepares the program, which can take up to a minute the first time. The small screen stays dark until you press **Home**, so a dark screen here is not a fault. The text panel under the picture shows the line `The screen stays dark until Home is pressed.`

## Try these

Click once on the picture so your keyboard controls it. Then press the keys below, or click the buttons with your mouse.

| Do this | You should see |
| --- | --- |
| Before anything else, press the up arrow | The light blinks once and the text panel says `Up pressed: sends F13`. The screen stays dark, because the TV is still off |
| Press `H` (Home) | The light blinks once for the key, then three more times. Then the screen turns on: `Connecting to last TV`, a bar filling up, then six tiles |
| Press the arrow keys | The white frame moves between tiles |
| Press `Enter` (OK) on Netflix | A pretend video with a timer that counts up |
| Press `P` (Play) | `Paused`. Press it again for `Playing` |
| Press the right arrow | The timer jumps forward 10 seconds |
| Press `B` (Bookmark) | `Bookmark saved` at the bottom |
| Press `Backspace` (Back) | The six tiles again |
| Press `M` (Mouse), then hold an arrow | A pointer that moves while you hold the key |
| Press `2` (Preset 2) | Four steps ticked off one by one, then the video |
| Drag the slider | The battery percentage at the top right changes |
| Touch nothing for 20 seconds | `asleep` at the top. Now press `M`: the bottom line reads `Can't wake the remote`, and the light stays off |
| Hold `H` for two seconds | The screen goes dark again. The laptop has disconnected |

The `asleep` row shows a real limit. Mouse, Vol+ and Vol- cannot wake the remote. Any other button can.

The light blinks once for every key the remote sends.

The text panel under the picture lists every press. Lines that begin `[remote]` are what the remote does, and lines that begin `[laptop]` are what the pretend laptop does with the key. The first two rows of the table print this:

```text
[remote] Up pressed: sends F13
  [laptop] the TV is off. Press Home to turn it on
[remote] Up released
[remote] Home pressed: sends F19
[remote] Home released
  [laptop] heard Home, turning the screen on
  [laptop] connect to the TV used last
  [laptop] TV connected, show quickCast Home
```

Holding `H` while the screen is already dark prints one more line:

```text
  [laptop] already disconnected from the TV
```

### Keys

| Button | Key | Button | Key |
| --- | --- | --- | --- |
| Home | `H` | Back | `Backspace` |
| Up, Down, Left, Right | arrow keys | Bookmark | `B` |
| OK | `Enter` | Play/Pause | `P` |
| Mouse | `M` | Vol+ and Vol- | `Page Up` and `Page Down` |
| Preset 1, 2, 3 | `1`, `2`, `3` | | |

## Run it inside VS Code (optional)

If you already use VS Code (a free code editor), the Wokwi for VS Code extension runs the same model in a panel next to your files. This route has more setup than the website. These steps follow Wokwi's instructions and have not yet been run for this project.

1. Open this project in VS Code. A message offers to install the recommended extensions. Select **Install**. Two extensions are added: `Wokwi Simulator` and `PlatformIO IDE` (the tool that turns the program into a form the board can run).

   TODO: confirm the exact wording of the recommendation message and of the extension names as VS Code shows them.

2. Press `F1`, type the line below, and press `Enter`:

   ```text
   Wokwi: Request a new License
   ```

   Your browser opens the Wokwi website.

3. On that page select **GET YOUR LICENSE**, sign in if asked, and confirm when the browser asks to send the license to VS Code. VS Code shows a message that begins `License activated for`.

4. In VS Code choose **File**, then **Open Folder**, and open the `hardware/wokwi` folder of this project on its own.

5. Build the program. In the bar along the bottom of the window, select the check mark. Holding the mouse over it shows `PlatformIO: Build`.

   The first build downloads the tools it needs, which is large and can take several minutes. A panel opens and ends with the word `SUCCESS`.

6. Press `F1` and run:

   ```text
   Wokwi: Start Simulator
   ```

   The buttons, board and screen appear in a new tab, running.

On Wokwi's free plan you can view and run the picture in VS Code, but not rearrange it there.

## If something goes wrong

| What you see | What to do |
| --- | --- |
| An error naming `Adafruit_ILI9341.h` | A library is missing. Repeat steps 5 and 6 of the website steps |
| The picture did not change after pasting | The paste went into the wrong tab. Select `diagram.json` and repeat steps 2 and 3 |
| Keys do nothing | Click once on the picture. Keys only work while the simulation is running and the picture is selected |
| The screen's writing is upside down | In `sketch.ino`, change `tv.setRotation(1);` to `tv.setRotation(3);` and press play again |
| The screen is dark when the model starts | Nothing is wrong. It stays dark until you press `H` (Home) |
| The screen is still dark after you pressed `H` and the light blinked | Stop, then press play again. If it stays dark, the text panel under the picture usually says why |
| The light never blinks | Press `H` and read the text panel. If it shows `Home pressed: sends F19` and the light stays off, please report it: the light uses a pin that has not been tried on Wokwi yet. If the panel shows nothing new, the key did not reach the model, so see the row for keys that do nothing |
| `M`, `Page Up` or `Page Down` does nothing and the light stays off | The remote fell asleep after 20 quiet seconds, and those three buttons cannot wake it. Press any other button first. The text panel says the same |
| The Mouse button does nothing while `awake` shows | Please report it. That button uses a pin the stand-in board may treat differently from the real one |
| No check mark in the bottom bar of VS Code | PlatformIO IDE has not finished installing. Wait for its message, then close and reopen the folder |

## From this model to the real remote

Read this before wiring anything. [Build the remote](../../build-the-remote.md) is the full guide, with soldering and the case.

**The real remote gets a different program.** The program in this model draws the pretend screen and has no Bluetooth, so it is not the one to put on the board. The real remote's program is in the `esp32` folder of this project. It sends each key to your laptop over Bluetooth, so the finished remote needs no cable to the laptop. [Program the remote](../../program-the-remote.md) shows how to copy it onto the board and connect the remote. That program is written and builds, and has not run on a real board yet.

### Safety first

- Unplug the USB cable and the battery before you add or move any wire.
- Buy the battery from the same shop as the board. Batteries from other shops can use the same plug with the two wires swapped, which can destroy the board or start a fire.
- Never crush, bend, pierce or cut a lithium battery. If one swells, gets hot or is damaged, stop using it and take it to a battery recycling point.
- Connect nothing to the pins labelled `BAT`, `USB` or `3V`.

### What is different on the real board

The real board is the Adafruit ESP32-S3 Feather, product 5477. Its pins sit in different places from the board in the model, and most carry a printed label instead of a number. Use this table, not the picture, to find each pin.

| Button | Pin number in the model | Label on the Feather |
| --- | --- | --- |
| Up | `18` | `A0` |
| Down | `17` | `A1` |
| Left | `16` | `A2` |
| Right | `15` | `A3` |
| OK | `14` | `A4` |
| Back | `8` | `A5` |
| Home | `5` | `D5` |
| Bookmark | `6` | `D6` |
| Preset 1 | `9` | `D9` |
| Preset 2 | `10` | `D10` |
| Preset 3 | `11` | `D11` |
| Play/Pause | `12` | `D12` |
| Mouse | `36` | `SCK` |
| Volume up | `38` | `RX` |
| Volume down | `39` | `TX` |

These labels come from Adafruit's guide and from the board's official pin list. On the board itself, the digital pins are printed as bare numbers: `D5` is printed `5`, and `D9` to `D12` are printed `9` to `12`. The other labels are printed as shown. [../wiring.md](../wiring.md) shows where each pin is along the board's edges.

TODO: confirm whether the board arrives with its pin strips already attached. If it does not, they must be soldered on before it can be used on a breadboard (a plastic board with rows of holes that holds parts without solder).

### Wiring one button

Each button has four legs. Legs on opposite corners are never joined inside the button until you press it, so using opposite corners works whichever way round the button sits.

1. Pick one leg of the button. Run a wire from it to the button's pin from the table above.
2. Find the leg on the opposite corner. Run a wire from it to a pin labelled `GND` (ground, the shared return path).
3. Repeat for all 15 buttons. The second wire of every button goes to `GND`, so one long wire can visit them all, as the black wire does in the model.

No other parts are needed. The board holds each pin steady by itself until a button is pressed.

### The power switch

The slide switch has three legs in a row.

1. Run a wire from the middle leg to the pin labelled `EN`.
2. Run a wire from either outer leg to `GND`.
3. Leave the third leg empty.

In one position the board is off. In the other it is on. The switch never touches the battery wires, and the battery can still charge while the board is off.

### Check your wiring against the model

With the model running, press a button and read the pin's row in the table above. The model and your wiring should agree: one wire from the button to that pin, one to `GND`.

## For Developers

- `diagram.json`: `board-esp32-s3-devkitc-1` stands in for the Feather because `wokwi-boards` has no Feather ESP32-S3. GPIO numbers match `PLAN.md` section 5. Pretend parts: `wokwi-ili9341` on GPIO 21 (SCK), 40 (MOSI), 41 (D/C), 42 (CS), `wokwi-slide-potentiometer` on GPIO 7, and `wokwi-led` on GPIO 2 with no resistor. None of those GPIOs is a button's. On the real board, GPIO 7 and 21 are reserved in `config/keymap.json` (the I2C and STEMMA QT power switch, and the NeoPixel power switch), while GPIO 2, 40, 41 and 42 are neither reserved nor on the Feather's two pin rows in `../feather-esp32-s3.json`.
- The pretend parts' wires are hidden: each of their connections in `diagram.json` has an empty colour (`""`), which Wokwi does not draw. The parts are still wired. Only the 15 button wires and the black GND wires show.
- `src/sketch.ino`: valid as both an Arduino sketch and C++. The button table at the top is the only real-remote logic. Everything below `Pretend parts` is the demo. The screen starts in `S_OFF`, filled with black, and nothing is drawn while it is dark. A Home tap while dark enters `S_WAKING`: the light on GPIO 2 blinks three times, then the sketch connects as before. The light also blinks once, for 150 ms, for every key sent. `loop()` reads `millis()` once per pass and never waits.
- `libraries.txt`: the same two libraries the Library Manager adds, for anyone who prefers to paste the file.
- `platformio.ini` and `wokwi.toml`: for Wokwi for VS Code and `wokwi-cli`. `wokwi.toml` must sit in the root of the opened folder, or be chosen with `Wokwi: Select Config File`.
- Verified so far: every part type and pin name against the Wokwi docs, `wokwi-elements` and `wokwi-boards`; no GPIO used twice; the sketch itself, unchanged, built on a desktop compiler with `-std=c++11 -Wall -Wextra -Werror` against stand-ins for the Arduino core and both Adafruit libraries, and played through by `tests/host/wokwi_sketch_test.cpp` with 123 checks: the dark start, the light, the three blinks before the screen turns on, presses during them, every button, hold-to-disconnect, debounce, sleep and wake, every screen, off-screen drawing, and that no pass of `loop()` waits. `node tools/host-tests.mjs` and CI run it. `pio run -d hardware/wokwi` builds the sketch for the ESP32-S3 with no warnings, with Adafruit ILI9341 1.7.1 and Adafruit GFX Library 2.0.1.
- Not verified: a run on Wokwi; the look of the picture with its wires hidden, and the places of the light and the notes, which were set by arithmetic from the parts' sizes; the light without a resistor; GPIO 2 as an output on the simulated DevKitC-1; the display orientation (`rotate: 90` with `setRotation(1)`, taken from `wokwi/wokwi-part-tests`); and GPIO 36 as an input on the simulated DevKitC-1.
- `npm run check` compares the button table in `src/sketch.ino`, the wiring in `diagram.json` and the pin table above with `config/keymap.json`, so the copies here cannot drift. Hidden wires cannot be checked by eye, so it also checks the pretend parts: every wire to one is hidden and no button or GND wire is, every wire names a part in the picture, no pretend part is on a button's GPIO, the pins in the sketch (`LAPTOP_LED`, `BATTERY_SLIDER`, `TV_SCK`, `TV_MOSI`, `TV_DC`, `TV_CS`) match the picture, and the light's `C` pin reaches GND. See `tools/hardware.mjs`.
- The printed labels come from Adafruit's board file for this board, listed in `../feather-esp32-s3.json`.
