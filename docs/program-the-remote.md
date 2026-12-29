<!-- explain-like-i-am-5 -->

# Program the remote

The remote's board arrives without quickCast's program on it. This guide copies the program onto the board through a USB cable, connects the remote to your laptop over Bluetooth (short-range wireless), and shows the first button press reaching quickCast. Copying a program onto a board like this is often called flashing. You do it once.

**Status:** the remote's program is written and builds. It has not been copied to a real board yet, so the steps that need the board follow the tools' own instructions and the program's code, and have not been tried for this project. If a step does not match what you see, go to [If something goes wrong](#if-something-goes-wrong).

## Does the remote need a cable?

No. Once it has its program, the remote works without a cable. Windows sees it as a wireless keyboard named **quickCast Remote**, and each button press travels to the laptop over Bluetooth.

A USB cable is used for two things only:

- **Copying the program onto the board,** once, as this guide describes, and again only if the program changes.
- **Power.** The finished remote charges its battery through the cable. A board with no battery, such as a bare board or one on breadboards, runs only while the cable is plugged in. That cable can go to any USB charger. It does not have to reach the laptop, because the keys do not travel through it.

## Before you start

- **The board:** the Adafruit ESP32-S3 Feather from the [parts list](hardware/parts-list.md). A bare board is enough. Do this before any soldering, so a faulty board shows up early.
- **A USB-C cable that carries data.** Some cables only charge, and the computer never sees a board on one of those.
- **A Windows computer with the quickCast folder and an internet connection.** It can be the laptop that runs quickCast or another computer. This guide calls it the computer.
- **The laptop that runs quickCast,** set up as [Set up the laptop](set-up-the-laptop.md) describes, with Bluetooth turned on. The remote is connected to this one.
- **The battery,** only if you want to see the battery level in step 4. Read **Battery safety** in [the power guide](hardware/power.md) before you plug it in.
- **About 45 minutes,** most of it waiting for two downloads.

## 1. Install the tools

Two free programs do the copying: VS Code (a code editor) and PlatformIO IDE (an add-on for VS Code that prepares the program and sends it to the board).

1. Go to `https://code.visualstudio.com`, download VS Code for Windows, open the downloaded file and accept the suggested choices.
2. Open VS Code. Choose **File**, then **Open Folder**, and open your `quickCast` folder.

   VS Code may offer to install the extensions this project recommends. You can accept: PlatformIO IDE is one of them, and you can then skip the next step.

3. Open the Extensions panel (the icon with four squares on the left side). Search for `PlatformIO IDE` and select **Install**.
4. Wait. A message at the bottom right reads `Installing PlatformIO IDE...`. PlatformIO downloads its own tools, which takes several minutes. When the message changes to `PlatformIO IDE has been successfully installed! Please reload window`, select **Reload Now**.

## 2. Open PlatformIO's terminal

A terminal is a panel where you type a command and press `Enter`. PlatformIO has its own, which knows where its tools are.

1. Press `F1`, type the line below, and press `Enter`:

   ```text
   PlatformIO: New Terminal
   ```

   A panel opens along the bottom of the window, with a line that ends in `>`. It starts in your `quickCast` folder.

2. Click in that panel, type this, and press `Enter`:

   ```text
   pio --version
   ```

   It answers with a line that begins `PlatformIO Core, version`. The tools are ready.

Every command in this guide is typed in this panel. Each one contains `-d esp32`, which points it at the remote's program, in the `esp32` folder.

## 3. Plug in the board

1. Plug the cable into the board's USB-C socket and into the computer.
2. If you want to see the battery level in the next step, plug the battery's lead into the board's battery socket. The plug only goes in one way. Never force it.

## 4. Run the first test

The first test is a small program that proves three things before you wire anything: this board can send keys over Bluetooth, Windows accepts them, and Windows sees the battery level.

1. In the terminal panel, type this and press `Enter`:

   ```text
   pio run -d esp32 -e first-test -t upload
   ```

   The first time, PlatformIO downloads the tools for this board, which takes several minutes. Many lines scroll past. The copy has worked when one of the last lines contains `[SUCCESS]`.

   If it ends with an error about the board or a port instead, see [If something goes wrong](#if-something-goes-wrong).

   TODO: record what the first upload printed on a real board, and whether the board's **Boot** and **Reset** buttons were needed.

2. On the laptop, open **Settings**, **Bluetooth & devices**, **Add device**, **Bluetooth**, and choose **quickCast Test**. On Windows 10 the same place is **Settings**, **Devices**, **Bluetooth & other devices**, **Add Bluetooth or other device**. It connects without asking for a code.

   TODO: record what Windows shows while it pairs.

3. Close quickCast if it is running: right-click the blue TV icon near the clock and choose **Exit**. quickCast takes the same keys, so the next step needs it out of the way.
4. In your `quickCast` folder, open `tools`, then `firmware`, and double-click `key-viewer.ahk`. A window titled **quickCast key viewer** opens. It lists every key a remote sends.
5. Press the board's **Boot** button once. It is one of the two small push buttons on the board itself. The key viewer lists `F13`, then `F24`, then `Media_Play_Pause`, each one twice: once going down and once coming up. Music or a video playing on the laptop pauses or plays.
6. If the battery is plugged in, look at **quickCast Test** in **Bluetooth & devices**. It shows a battery percentage.
7. Remove the test from Windows before you go on: in **Bluetooth & devices**, open the menu beside **quickCast Test** and choose **Remove device**. Windows remembers what kind of keyboard a device said it was, and the real program describes itself differently.

**Stop here if the keys do not appear,** or if the battery is plugged in and no percentage shows, and report it. Nothing has been soldered yet, so nothing is lost.

## 5. Copy the remote's program

In the terminal panel, type this and press `Enter`:

```text
pio run -d esp32 -e remote -t upload
```

It is ready when one of the last lines contains `[SUCCESS]`. The board now runs the remote's program, and keeps it when the power is off.

## 6. Connect the remote to the laptop

1. On the laptop, open **Settings**, **Bluetooth & devices**, **Add device**, **Bluetooth**, and choose **quickCast Remote**.
2. **quickCast Remote** now appears in the list of devices as connected.

Connecting a wireless device this way is called pairing, and you do it once. Windows remembers the remote from then on. This is the moment the cable stops mattering for anything but power.

## 7. Check the buttons

Do this with the key viewer still open and quickCast still closed.

- **Buttons not wired yet:** push one end of a jumper wire (a short wire with a metal pin on each end) into a hole printed `GND` on the board. Touch its other end to each button's pin in turn. Each touch lists that button's key. [The wiring guide](hardware/wiring.md) gives each pin, and the key it sends.
- **Buttons on breadboards, or soldered:** press each button. Each press lists that button's key, once going down and once coming up.

## 8. Use it with quickCast

1. Close the key viewer.
2. Start quickCast: in your `quickCast` folder, open `laptop` and double-click `quickCast.ahk`.
3. Press **Home** on the remote. The quickCast screen opens and the laptop connects to your TV, as it did with the keyboard keys of test mode.
4. To have the remote work every time the laptop starts, turn on **Start with Windows**, as [Set up the laptop](set-up-the-laptop.md#starting-quickcast-with-windows) describes.

The remote only says which button was pressed. What a button does is decided on the laptop, so presets, bookmarks and settings never need the cable or this guide again.

## What to expect day to day

- **Sleep.** After 5 minutes with no button pressed, the remote sleeps to save its battery, and Windows shows it as not connected. Any button wakes it except **Mouse**, **Volume up** and **Volume down**. The press that woke it is not lost: the remote sends that key once Windows has reconnected.
- **Battery level.** Windows shows it beside **quickCast Remote** in **Bluetooth & devices**. The remote reports it once a minute.
- **Charging.** Plug the cable into the remote and into any USB charger or computer. [The power guide](hardware/power.md) has the details.
- **The laptop must be awake and signed in.** The remote cannot unlock Windows. [Using the laptop closed](set-up-the-laptop.md#using-the-laptop-closed) lists what to set.
- **Other computers.** The remote remembers up to three computers it has been paired with. While it is switched on and not connected to your laptop, another computer nearby can pair with it. It only ever sends button presses, and nothing from your laptop reaches it.

## Changing the program later

If a later version of quickCast changes the remote's program, plug the cable in and repeat step 5. A remote that is asleep may not answer the cable. Press a button to wake it first, or use the board's **Boot** and **Reset** buttons as the table below describes.

If the remote does not answer afterwards, remove **quickCast Remote** in **Bluetooth & devices** and pair it again, as in step 6.

## If something goes wrong

| What you see | What to do |
| --- | --- |
| `F1` does not offer `PlatformIO: New Terminal` | PlatformIO IDE has not finished installing. Wait for its message, select **Reload Now**, and try again |
| The terminal says `pio` is not recognized | That terminal is not PlatformIO's. Open one with `F1` and `PlatformIO: New Terminal`, as in step 2 |
| The upload cannot find the board, or names a port it could not open | Try another USB-C cable: the first may only charge. Try another USB socket on the computer. If it still fails, put the board into its loading mode: hold the board's **Boot** button, press and release its **Reset** button, then release **Boot**. Run the command again, and press **Reset** when it has finished |
| Windows does not list **quickCast Test** or **quickCast Remote** | Check that Bluetooth is on, and that the board has power. The remote may be asleep: press any button except **Mouse**, **Volume up** and **Volume down**. If an older entry with the same name is in the list, remove it and add the device again |
| The key viewer lists nothing | quickCast is still running and takes the keys first. Close it, as in step 4. Then check that the device shows as connected in **Bluetooth & devices** |
| The key viewer lists the keys, but quickCast does nothing | The key viewer is still open, or quickCast is not running. Close the key viewer and start quickCast |
| A button lists another button's key, or nothing | Its wire is on the wrong pin, or not on `GND`. Compare with [the wiring guide](hardware/wiring.md) |
| The remote stops answering after a few minutes | It is asleep. Press any button except **Mouse**, **Volume up** and **Volume down** |
| Windows lists two devices named **quickCast Remote** | Two boards have the program, such as the one on the breadboards and the one in the case. Remove the one you are not using |

## Where this fits

- [Build the remote](build-the-remote.md) uses this guide in its second step, before any soldering.
- [The breadboard guide](hardware/breadboard.md) uses it to try real buttons without solder.
- [The end-to-end checklist](end-to-end-checklist.md) is the last test, on battery power.

Developers: the pinned versions, the command-line install and the program's layout are in [the firmware guide](esp32/README.md).
