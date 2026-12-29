<!-- explain-like-i-am-5 -->

# Build the remote

This guide turns the parts into a working remote: print the case, test the board, solder the buttons, fit everything, and check that it all works on battery. It takes a few evenings. You need basic soldering skills: joining a wire to a small metal leg with melted solder.

A few words used throughout:

- **The board** is the small circuit board that is the remote's brain: an Adafruit ESP32-S3 Feather.
- **A pin** is one of the numbered holes along the board's edges. Each button connects to its own pin.
- **`GND`** (ground) is the shared return wire. Every button's second wire goes there.
- **A jumper wire** is a short wire with a metal pin on each end, for testing without solder.

Set up the laptop first, as [Set up the laptop](set-up-the-laptop.md) describes. The remote is tested with it.

## What you need

- **Parts:** everything in the [parts list](hardware/parts-list.md).
- **Tools:**
  - a soldering iron with a stand, and solder
  - safety glasses
  - wire strippers and small flush cutters
  - a 5 mm hex key (Allen key), for the three M8 screws that close the case
  - a hot glue gun, to hold the buttons and the switch in place
  - a multimeter with a continuity beep (optional, but it makes checking easier)
  - a 3D printer, or a friend or print shop with one

## 1. Print the case

### Printing safety

- The printer's nozzle and bed get hot enough to burn. Keep hands clear while it prints, and let the parts cool before you take them off.
- Print in a room with fresh air, and do not leave a printer running unattended for long.

### Steps

1. Read [the case guide](hardware/case/README.md). Some sizes are first guesses: measure your buttons and switch first, and change the values it lists if they differ.
2. Print `quickcast-test-piece.stl` first. On a Creality Ender 3 V3 SE with PLA, print the ready-made `quickcast-test-piece.gcode` instead, as [the case guide](hardware/case/README.md#ready-to-print-on-a-creality-ender-3-v3-se) describes. It is two small pieces: a corner of the tray with one round screw recess, and a corner of the lid with one threaded post and one button socket.

   ![The test piece: a tray corner with one screw tower, and a lid corner with one threaded post and one button socket](hardware/case/preview-test-piece.png)

3. Try the test piece. Push a screw through the square piece from its flat side, so the head sinks into the round recess, then turn it into the threaded post with the hex key. It should turn by hand with the key, without forcing. Press a button into the socket: it should go in snugly, with its plunger through the round hole. If either is too tight or too loose, change the value [the case guide](hardware/case/README.md#measure-before-printing) lists for it, and print the test piece again.
4. Print `quickcast-tray.stl` and `quickcast-lid.stl` as they are saved: the tray on its floor, the lid face down. Neither needs supports. On a Creality Ender 3 V3 SE with PLA, `quickcast-case.gcode` prints both at once.
5. Test-fit before going further: a button should press into its socket snugly, the switch's lever should move freely in its slot, and the board should sit on its four pins with its USB-C socket in the end opening.

TODO: record how the test piece and the first print fitted, and any value changed, in the case guide.

## 2. Test the board before soldering

This finds a bad board or a Bluetooth problem before any work is done on it. Nothing is soldered yet.

1. Copy the first test to the board and run it, as steps 1 to 4 of [Program the remote](program-the-remote.md) describe. Windows should see `F13`, `F24`, Play/Pause and the battery level. **Stop here if any of them fails,** and report it.
2. Copy the real program to the board and pair **quickCast Remote** in Windows, as steps 5 and 6 of the same guide describe.
3. Check every pin without soldering. Close quickCast and open `tools/firmware/key-viewer.ahk`. Push one end of a jumper wire into a hole printed `GND`, and touch its other end to each button's pin in turn, using the table in [the wiring guide](hardware/wiring.md). Each touch should list that button's key in the key viewer.
4. To try the real buttons too, before they are soldered into the case, set them out on two breadboards with a second board, as [the breadboard guide](hardware/breadboard.md) shows. This is optional. The second board gets pin strips and stays on the breadboards. **Never solder pin strips to the board for the remote:** the case has no room for them.

TODO: record the result of the pin check in `docs/developers.md`, under **Firmware results**.

## 3. Solder the buttons

### Soldering safety

Read this before you plug in the iron.

- Wear safety glasses. Solder can spit, and cut wire ends can fly.
- The iron's tip burns instantly. Always put it back in its stand, never on the table, and switch it off when you stop.
- Work where the air is fresh, and keep your face out of the smoke.
- Unplug the USB cable and the battery before soldering anything on the board.
- If your solder contains lead, wash your hands afterwards and keep food and drink away.

### Steps

1. Press each button into its socket under the lid, plunger through the round hole. The legs point up at you.
2. Check that each button clicks and its plunger stands above the lid on the other side.
3. Hold each button in place with a small dab of hot glue on the edge of its socket. Keep glue off the legs and the plunger.
4. Cut 15 wires about 10 cm long, and one wire about 50 cm long for `GND`. Strip about 3 mm from each end.
5. Solder one short wire to one leg of each button. Always use one corner, and keep the opposite corner for `GND`.
6. Solder the long wire to the opposite corner of each button in turn, so it joins all 15. Strip a little of its covering at each button, or join short lengths from button to button.
7. Push each button's wire into its pin's hole from the component side of the board, solder it on the back, and trim the end short. [The wiring guide](hardware/wiring.md) gives each pin and where it is. Leave enough slack that the lid can open flat beside the tray.
8. Solder the end of the long wire into the hole printed `GND`.

Solder wires straight into the holes, without pin strips. There is no room for pin strips under the lid.

## 4. Fit the switch

1. Solder a wire from the switch's middle leg to the hole printed `EN`, and a wire from either outer leg to a hole printed `GND`. [The power guide](hardware/power.md) shows both.
2. Push the switch into the slot in the tray's left wall, lever out, and hold it with hot glue.

## 5. Fit the board and battery

### Battery safety

Read [the power guide](hardware/power.md) before this step. In short:

- Use only the battery from the parts list. A battery from another shop can have its wires swapped, which can destroy the board or start a fire.
- Never crush, bend, pierce or cut it, and never let its two wires touch.
- If it swells, gets hot or is damaged, stop and take it to a battery recycling point.

### Steps

1. Lay the board on its four pins, component side up, with its USB-C socket in the end wall's opening.
2. Lay the battery flat in the space between the low ribs, beside the board.
3. Plug the battery's lead into the board's battery socket. The plug only goes in one way. Never force it.
4. Tuck the wires so none crosses the screw holes or lies under the board.

## 6. Close the case

1. Lower the lid onto the tray. The lip inside the lid's edge drops inside the tray's walls.
2. Turn the remote over. Put the three M8 x 1.25 x 10 mm screws into the round recesses in the back, and turn each into its post with the 5 mm hex key until its head sits flush in its recess. Stop when snug: printed threads strip if forced.

No screw reaches the battery: every screw is at least 2 mm from the battery space. The screws' tips stop inside the posts, so none shows on the front.

## 7. Test it

1. Plug in the USB-C cable to charge. The yellow `CHG` light glows while charging.
2. Unplug the cable and switch the remote on. It needs no cable to work: its keys reach the laptop over Bluetooth.
3. Work through [the end-to-end checklist](end-to-end-checklist.md) on battery power.

## If something goes wrong

| What you see | What to do |
| --- | --- |
| A button sends nothing | Check its two wires: one to its pin, one to `GND`, on opposite corners of the button |
| Every button sends nothing | Check the `GND` wire reaches the board, and the remote is switched on |
| A button sends another button's key | Its wire is in the wrong hole. Compare with [the wiring guide](hardware/wiring.md) |
| Windows does not find the remote | Switch it off and on. Remove it from **Bluetooth & devices** and pair again |
| The remote turns off by itself | It is asleep after 5 minutes unused. Press any button except Mouse, Volume up or Volume down |
| The lid will not close | A wire is in the way of the lip or a screw post. Tuck it in |
| A screw will not turn into its post | Back it out and start again, keeping the key straight. If it still binds, the printed thread is too tight for your printer: see the test piece in [1. Print the case](#1-print-the-case) |
