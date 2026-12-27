<!-- explain-like-i-am-5 -->
<!-- Copied from hardware/wokwi/README.md by tools/site.mjs for the website. Edit hardware/wokwi/README.md, then run npm run site. -->

# Try the quickCast remote in your browser

This is a working model of the quickCast remote that runs on a web page. You can press every button and watch what it would do, before buying or wiring anything.

**Status:** the part names, pin names and program logic have been checked. The project has not yet been run on Wokwi itself. If a step below does not match what you see, go to [If something goes wrong](#if-something-goes-wrong).

## What it does

Wokwi (a website that runs a pretend circuit board) shows the remote's 15 buttons wired to a board. Beside them is a small screen that plays the part of your laptop and TV. Press **Home** and the screen shows the laptop connecting to the TV, then the quickCast tiles. Open Netflix, pause, save a bookmark, switch to mouse mode, and hold **Home** to disconnect.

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
| The battery slider | Pretend | The real board measures its own battery |
| Falling asleep after 20 seconds | Pretend | About 5 minutes, set after testing |
| Keys printed as text | Pretend | Keys travel to the laptop over Bluetooth |

Do not buy or wire a screen or a slider. They exist only to make the model watchable.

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

3. Open the file `hardware/wokwi/diagram.json` from this project, copy all of it, and paste it into the empty editor. The picture on the right changes to 15 labelled buttons, a board, a small black screen and a slider.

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

7. Press the green play button above the picture. Wokwi prepares the program, which can take up to a minute the first time. The small screen then reads `TV not connected` and `Press Home`.

## Try these

Click once on the picture so your keyboard controls it. Then press the keys below, or click the buttons with your mouse.

| Do this | You should see |
| --- | --- |
| Press `H` (Home) | `Connecting to last TV`, a bar filling up, then six tiles |
| Press the arrow keys | The white frame moves between tiles |
| Press `Enter` (OK) on Netflix | A pretend video with a timer that counts up |
| Press `P` (Play) | `Paused`. Press it again for `Playing` |
| Press the right arrow | The timer jumps forward 10 seconds |
| Press `B` (Bookmark) | `Bookmark saved` at the bottom |
| Press `Backspace` (Back) | The six tiles again |
| Press `M` (Mouse), then hold an arrow | A pointer that moves while you hold the key |
| Press `2` (Preset 2) | Four steps ticked off one by one, then the video |
| Hold `H` for two seconds | `TV not connected`. The laptop has disconnected |
| Drag the slider | The battery percentage at the top right changes |
| Touch nothing for 20 seconds | `asleep` at the top. Now press `M`: nothing happens |

The last row shows a real limit. Mouse, Vol+ and Vol- cannot wake the remote. Any other button can.

The text panel under the picture lists every press, for example:

```text
[remote] Home pressed: sends F19
  [laptop] connect to the TV used last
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
| The screen stays black after a minute | Stop, then press play again. If it stays black, the text panel under the picture usually says why |
| The Mouse button does nothing while `awake` shows | Please report it. That button uses a pin the stand-in board may treat differently from the real one |
| No check mark in the bottom bar of VS Code | PlatformIO IDE has not finished installing. Wait for its message, then close and reopen the folder |

## From this model to the real remote

Read this before wiring anything. The full build guide, with soldering and the case, comes later in the project.

**Not ready yet:** the program for the real remote has not been written. Wiring the buttons now lets you check your work, but the remote will not control anything until that program exists.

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

- `diagram.json`: `board-esp32-s3-devkitc-1` stands in for the Feather because `wokwi-boards` has no Feather ESP32-S3. GPIO numbers match `PLAN.md` section 5. Pretend parts: `wokwi-ili9341` on GPIO 21 (SCK), 40 (MOSI), 41 (D/C), 42 (CS), and `wokwi-slide-potentiometer` on GPIO 7. None of those GPIOs is used by the remote.
- `src/sketch.ino`: valid as both an Arduino sketch and C++. The button table at the top is the only real-remote logic. Everything below `Pretend parts` is the demo.
- `libraries.txt`: the same two libraries the Library Manager adds, for anyone who prefers to paste the file.
- `platformio.ini` and `wokwi.toml`: for Wokwi for VS Code and `wokwi-cli`. `wokwi.toml` must sit in the root of the opened folder, or be chosen with `Wokwi: Select Config File`.
- Verified so far: every part type and pin name against the Wokwi docs, `wokwi-elements` and `wokwi-boards`; no GPIO used twice; the sketch compiled on a desktop compiler against a stand-in for `Adafruit_ILI9341`, with 74 scripted checks covering every button, hold-to-disconnect, debounce, sleep and wake, and off-screen drawing.
- Not verified: a run on Wokwi, the ESP32 compile, the PlatformIO build, the display orientation (`rotate: 90` with `setRotation(1)`, taken from `wokwi/wokwi-part-tests`), and GPIO 36 as an input on the simulated DevKitC-1.
- `npm run check` compares the button table in `src/sketch.ino`, the wiring in `diagram.json` and the pin table above with `config/keymap.json`, so the copies here cannot drift. See `tools/hardware.mjs`.
- The printed labels come from Adafruit's board file for this board, listed in `../feather-esp32-s3.json`.
