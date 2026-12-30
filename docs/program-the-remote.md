<!-- explain-like-i-am-5 -->

# Program the remote

This guide copies quickCast's program onto the remote's board through a USB cable, connects the remote to your laptop over Bluetooth (short-range wireless), and shows the first button press reaching quickCast. Copying a program onto a board is often called flashing, and connecting a wireless device to a computer is called pairing. You do both once: the board keeps its program when the power is off, and Windows remembers the remote.

**Status:** the remote's program builds, but it has not been copied to a real board yet, so the steps that need the board follow the tools' own instructions and the program's code. If a step does not match what you see, go to [If something goes wrong](#if-something-goes-wrong).

## Does the remote need a cable?

No. Once it has its program, the remote works without a cable. Windows sees it as a wireless keyboard named **quickCast Remote**, and each button press travels to the laptop over Bluetooth.

A USB cable is used for two things only:

- **Copying the program onto the board,** the first time and whenever the program changes.
- **Power.** The finished remote charges its battery through the cable, from any USB charger or computer. A board with no battery, such as a bare board or one on breadboards, runs only while the cable is plugged in, and that cable can go to any USB charger too: the keys never travel through it.

## Before you start

- **The board:** the Adafruit ESP32-S3 Feather from the parts list. A bare board is enough: do this before any soldering, so a faulty board shows up early. For an ESP32 dev board, [the dev board's breadboard guide](hardware/breadboard-dev-board.md) takes over after step 2.
- **A USB-C cable that carries data.** Some cables only charge, and the computer never sees a board on one of those.
- **A Windows computer with the quickCast folder and an internet connection.** It can be the laptop that runs quickCast or another computer. This guide calls it the computer.
- **The laptop that runs quickCast,** already set up, with Bluetooth turned on. The remote is paired with this one.
- **The battery,** only if you want to see the battery level in step 4.
- **About 45 minutes,** most of it waiting for two downloads.

## 1. Install the tools

Two free programs do the copying: VS Code (a code editor) and PlatformIO IDE (an add-on for VS Code that prepares the program and sends it to the board).

1. Download VS Code for Windows from `https://code.visualstudio.com`, open the downloaded file and accept the suggested choices.
2. Open VS Code, choose **File**, then **Open Folder**, and open your `quickCast` folder.

   If VS Code offers to install the extensions this project recommends, accept and skip the next step: PlatformIO IDE is one of them.

3. Open the Extensions panel (the icon with four squares on the left side), search for `PlatformIO IDE` and select **Install**.
4. When the message at the bottom right changes from `Installing PlatformIO IDE...` to `PlatformIO IDE has been successfully installed! Please reload window`, select **Reload Now**. PlatformIO downloads its own tools first, which takes several minutes.

## 2. Open PlatformIO's terminal

A terminal is a panel where you type a command and press `Enter`. PlatformIO has its own, which knows where its tools are.

1. Press `F1`, type the line below, and press `Enter`:

   ```text
   PlatformIO: New Terminal
   ```

   A panel opens along the bottom of the window, in your `quickCast` folder, with a line that ends in `>`.

2. Click in that panel, type this, and press `Enter`:

   ```text
   pio --version
   ```

   It answers with a line that begins `PlatformIO Core, version`.

Every command in this guide is typed in this panel, followed by `Enter`. Each one contains `-d esp32`, which points it at the remote's program, in the `esp32` folder. A command that copies a program to the board has worked when one of the last lines contains `[SUCCESS]`.

## 3. Plug in the board

1. Plug the cable into the board's USB-C socket and into the computer.
2. If you want to see the battery level in the next step, read **Battery safety** in [the power guide](hardware/power.md), then plug the battery's lead into the board's battery socket. The plug only goes in one way, so never force it.

## 4. Run the first test

The first test is a small program that proves three things before you wire anything: this board can send keys over Bluetooth, Windows accepts them, and Windows sees the battery level.

1. Copy the first test to the board:

   ```text
   pio run -d esp32 -e first-test -t upload
   ```

   The first time, PlatformIO downloads the tools for this board, which takes several minutes.

   TODO: record what the first upload printed on a real board, and whether the board's **Boot** and **Reset** buttons were needed.

2. On the laptop, open **Settings**, **Bluetooth & devices**, **Add device**, **Bluetooth**, and choose **quickCast Test**. On Windows 10 the same place is **Settings**, **Devices**, **Bluetooth & other devices**, **Add Bluetooth or other device**.

   It connects without asking for a code.

   TODO: record what Windows shows while it pairs.

3. Close quickCast if it is running (right-click the blue TV icon near the clock and choose **Exit**), because it takes the same keys.
4. In your `quickCast` folder, open `tools`, then `firmware`, and double-click `key-viewer.ahk`.

   A window titled **quickCast key viewer** opens. It lists every key a remote sends.

5. Press the board's **Boot** button once: it is one of the two small push buttons on the board itself.

   The key viewer lists `F13`, then `F24`, then `Media_Play_Pause`, each one twice (going down and coming up), and music or a video playing on the laptop pauses or plays.

6. If the battery is plugged in, check that **quickCast Test** shows a battery percentage in **Bluetooth & devices**.
7. In **Bluetooth & devices**, open the menu beside **quickCast Test** and choose **Remove device**. Windows remembers what kind of keyboard a device said it was, and the remote's program describes itself differently.

**Stop here if the keys do not appear,** or if the battery is plugged in and no percentage shows, and report it. Nothing has been soldered yet, so nothing is lost.

## 5. Copy the remote's program

```text
pio run -d esp32 -e remote -t upload
```

## 6. Connect the remote to the laptop

In **Bluetooth & devices**, add **quickCast Remote** the way you added **quickCast Test** in step 4. It appears in the list of devices as connected.

## 7. Check the buttons

Keep the key viewer open and quickCast closed.

- **Buttons not wired yet:** push one end of a jumper wire (a short wire with a metal pin on each end) into a hole printed `GND` on the board, and touch its other end to each button's pin in turn. Each touch lists that button's key. [The wiring guide](hardware/wiring.md) gives each pin, and the key it sends.
- **Buttons on breadboards, or soldered:** press each button. Each press lists that button's key, going down and coming up.

## 8. Use it with quickCast

1. Close the key viewer.
2. Start quickCast.
3. Press **Home** on the remote.

   The quickCast screen opens and the laptop connects to your TV, as it did in test mode.

4. To have the remote work every time the laptop starts, turn on [**Start with Windows**](set-up-the-laptop.md#starting-quickcast-with-windows).

The remote only says which button was pressed. What a button does is decided on the laptop, so presets, bookmarks and settings never need the cable or this guide again.

## What to expect day to day

- **Sleep.** After 5 minutes with no button pressed, the remote sleeps to save its battery, and Windows shows it as not connected. Any button except **Mouse**, **Minimize** and **Close** wakes it, and that press is not lost: the remote sends its key once Windows has reconnected.
- **Battery level.** Windows shows it beside **quickCast Remote** in **Bluetooth & devices**. The remote reports it once a minute.
- **The laptop must be awake and signed in,** because the remote cannot unlock Windows. [Using the laptop closed](set-up-the-laptop.md#using-the-laptop-closed) lists what to set.
- **Other computers.** The remote remembers up to three computers it has been paired with. While it is switched on and not connected to your laptop, another computer nearby can pair with it. It only ever sends button presses, and nothing from your laptop reaches it.

## Changing the program later

If a later version of quickCast changes the remote's program:

1. Press a button to wake the remote, because a remote that is asleep may not answer the cable.
2. Plug the cable in and repeat step 5.
3. If the remote does not answer afterwards, remove **quickCast Remote** in **Bluetooth & devices** and pair it again, as in step 6.

## Where this fits

Build the remote uses this guide before any soldering, and the breadboard guide uses it to try real buttons without solder. The dev board's breadboard guide uses steps 1 and 2, then step 5's command with `dev-board` in place of `remote`. The end-to-end checklist is the last test, on battery power.

Developers: the pinned versions, the command-line install and the program's layout are in [the firmware guide](esp32/README.md).

## Compatible ESP32 boards

This guide's commands are for the Adafruit ESP32-S3 Feather, product 5477. [Compatible ESP32 boards](compatible-esp32-boards.md) says which program another board takes, and what to change for it.

## If something goes wrong

| What you see | What to do |
| --- | --- |
| `F1` does not offer `PlatformIO: New Terminal` | PlatformIO IDE has not finished installing. Wait for its message, select **Reload Now**, and try again |
| The terminal says `pio` is not recognized | That terminal is not PlatformIO's. Open PlatformIO's, as in step 2 |
| The upload cannot find the board, or names a port it could not open | Try another USB-C cable, since the first may only charge, and another USB socket on the computer. If it still fails, put the board into its loading mode: hold its **Boot** button, press and release its **Reset** button, then release **Boot**. Run the command again, and press **Reset** when it has finished |
| Windows does not list **quickCast Test** or **quickCast Remote** | Check that Bluetooth is on and the board has power, and press a button in case the remote is asleep. If an older entry with the same name is in the list, remove it and add the device again |
| The key viewer lists nothing | quickCast is still running and takes the keys first: close it. Then check that the device shows as connected in **Bluetooth & devices** |
| The key viewer lists the keys, but quickCast does nothing | quickCast is not running. Close the key viewer and start quickCast |
| A button lists another button's key, or nothing | Its wire is on the wrong pin, or not on `GND`. Compare with [the wiring guide](hardware/wiring.md) |
| Windows lists two devices named **quickCast Remote** | Two boards have the program, such as the one on the breadboards and the one in the case. Remove the one you are not using |
