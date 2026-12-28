<!-- explain-like-i-am-5 -->

# Try quickCast without the remote

You can try every button of the remote with quickCast before you buy any parts. A program on your laptop plays the part of the remote: it runs the remote's own program and shows its 15 buttons in a window. Clicking a button there does what pressing it on the real remote would.

## What it does

The real remote is a small board that sends keyboard keys to the laptop over Bluetooth. The emulator (a program that imitates another device) runs that same board program on your laptop instead, and sends the same keys to Windows. quickCast cannot tell the difference, so you can see what each button does: Home pressed and held, the arrows, mouse mode, the presets, and the remote falling asleep and waking up.

![The on-screen remote after it fell asleep and was woken by Preset 3](assets/emulator/on-screen-remote.png)

## Before you start

You need:

- The laptop set up as in [Set up the laptop](set-up-the-laptop.md), steps 1 to 4: AutoHotkey, Node.js, the `quickCast` folder, and quickCast running.
- A C++ compiler: a tool that turns the remote's program into one your laptop can run. If you installed PlatformIO from [the firmware guide](esp32/README.md), one command adds its compiler. Open a Command Prompt, type this line and press `Enter`:

  ```text
  pio pkg install -g -t platformio/toolchain-gccmingw32
  ```

  When it finishes, the last line names `toolchain-gccmingw32`. Any other `g++` or `clang++` on your laptop works too.

The downloads take a few minutes the first time.

## 1. Install the full set of helpers

The laptop guide installs only what quickCast needs. The emulator also reads the remote's button layout from the case design, which needs the rest.

1. Open the `quickCast` folder. Click the address bar at the top of the window, type `cmd` and press `Enter`. A black Command Prompt window opens in that folder.
2. Type this line and press `Enter`:

   ```text
   npm install
   ```

   When it finishes, the window shows a new line ending in `>`. Keep the window open for the next step.

## 2. Open the on-screen remote

1. In the same window, type this line and press `Enter`:

   ```text
   npm run emulator
   ```

   The first time, it builds the two programs it needs, which takes a few seconds.

2. A window called **quickCast remote** opens at the top right of the screen. After about two seconds, its status reads **On, connected to the laptop**.

Close the Command Prompt window if you like. The on-screen remote stays open.

## 3. Use it

- **Click** a button to press it. Keep the mouse button down to hold it.
- **Right-click** a button to hold it down until you click it again. This is the easy way to hold Home: right-click Home, wait two seconds (the hold time set in Settings), then click it.
- Press **Home** first. The quickCast screen opens, and the arrows, **OK** and **Back** then move around it.

The window never takes the keyboard away from the window in front, so its keys go to whatever is in front, as the real remote's do. The panel under the switches names the last button you pressed, the key it sends, and what quickCast does with it. The list underneath shows everything the remote did.

The buttons act for real, as the remote's would:

- **Home** connects to your TV, the same way it will with the real remote.
- **Volume up**, **Volume down** and **Play/Pause** change the laptop's sound and whatever is playing.

To watch what the remote sends without anything happening, set **Keys to Windows** to **Off**.

### The switches

| Switch | What it does |
| --- | --- |
| Power switch | Turns the remote off and on, like the switch on its side |
| Laptop Bluetooth | Pretends the laptop's Bluetooth is off, or that the remote is out of range. Buttons send nothing until you turn it back on. From a second computer this switch is called **Link to laptop**: see [Use it from a second computer](#use-it-from-a-second-computer) |
| Battery | The battery level the remote reports to the laptop |
| Battery chip | Which of the two battery chips the board has. Takes effect when the remote next starts |
| Skip 5 minutes | Moves the remote's clock on 5 minutes, so it falls asleep straight away |
| Keys to Windows | Off keeps the keys inside the window. From a second computer it is called **Keys to laptop** |

### Try sleep and wake

1. Select **Skip 5 minutes**. The status changes to **Asleep**.
2. Click **Mouse**. The list says it does not wake the remote. **Mouse**, **Volume up** and **Volume down** cannot wake it, because of the pins they use on the board.
3. Click **Preset 1**. The remote wakes, connects again after about two seconds, and then sends Preset 1, so quickCast runs it.

## Use it from a second computer

So far the on-screen remote and quickCast ran on the same laptop. You can also run the on-screen remote on one computer and quickCast on another, over your home Wi-Fi. That is closer to the real thing: the laptop sits by the TV with nothing touching it, and you press the buttons somewhere else. The real remote reaches the laptop over Bluetooth. Here a small helper on the laptop, the receiver, takes the keys over the network and presses them on the laptop, so quickCast sees exactly what it will see from the real remote.

Both computers must be on the same home network. This is for a home network only: the receiver presses keys for whoever knows the code, so never run it on a public or shared network.

### What each computer needs

| Computer | What it needs |
| --- | --- |
| The laptop, by the TV | quickCast set up as in [Set up the laptop](set-up-the-laptop.md), and the receiver: either the full set of helpers from [step 1](#1-install-the-full-set-of-helpers), or the file `quickcast-receiver.exe` copied from the other computer's `.tmp\emulator` folder after it has run `npm run emulator` once |
| The other computer | The full set of helpers from [step 1](#1-install-the-full-set-of-helpers) |

### On the laptop: start the receiver

1. Open a Command Prompt in the `quickCast` folder, type this line and press `Enter`:

   ```text
   npm run receiver
   ```

   If you copied only `quickcast-receiver.exe`, double-click it instead.

2. The first time, Windows asks whether to let the program through the firewall. Tick **Private networks, such as my home or work network**, leave **Public networks** unticked, and choose **Allow access**. That lets the other computer reach the receiver on your home network and nothing else.

3. The window shows what to type on the other computer. It looks like this, with your own names and numbers:

   ```text
   This computer: LIVING-ROOM-LAPTOP
   Address: 192.168.1.20 (Wi-Fi)
   Port: 47815
   Link code: 482913
   Keys: pressed on this computer
   On the controller: npm run emulator -- --laptop 192.168.1.20 --code 482913
   Waiting for the controller. Close this window to stop.
   ```

   The link code is new each time you start the receiver, so the other computer has to know it. Leave this window open: the receiver stops when it closes.

### On the other computer: start the on-screen remote

Type the line the receiver showed, in a Command Prompt in the `quickCast` folder:

```text
npm run emulator -- --laptop 192.168.1.20 --code 482913
```

You can give the laptop's name instead of its address, such as `--laptop LIVING-ROOM-LAPTOP`. If a name does not work, use the address.

The on-screen remote opens as before, but under its title it now says its keys go to the laptop, not to this computer. Within a second or two the status reads **On, connected to LIVING-ROOM-LAPTOP**, and the receiver's window says `controller connected`. From then on every button you press is pressed on the laptop, and nothing happens on the computer in front of you. Press **Home**: the quickCast screen opens on the laptop.

Two switches change their names in this mode:

| Switch | What it does from a second computer |
| --- | --- |
| Link to laptop | Off disconnects from the laptop and stays off. On connects again |
| Keys to laptop | Off keeps the keys inside the window, as **Keys to Windows** does |

If the connection drops, for example when the laptop's Wi-Fi is busy, the status says **looking for** the laptop and the remote tries again every second by itself. The receiver lets go of every key the moment it stops hearing from the remote, so a dropped connection can never leave a key held down on the laptop.

### To stop

Close the on-screen remote, then close the receiver's window on the laptop. Neither starts by itself when Windows starts: each time you want to use them, start them again.

## What it cannot show

- **Real Bluetooth.** The connection is pretend, and its two-second wait is a guess, not a measurement of the real remote. From a second computer the connection is real, but it goes over Wi-Fi, not Bluetooth.
- **The battery.** The level is whatever you set.
- **The feel of the buttons,** and whether the remote can wake the laptop from sleep.

Those need the real remote. When you are ready, see [Build the remote](build-the-remote.md).

To try quickCast on your TV with the on-screen remote first, see [Test with the TV](test-with-the-tv.md).

## If something goes wrong

| What happens | What to do |
| --- | --- |
| The window says `no g++ or clang++ found` | Install the compiler as in [Before you start](#before-you-start), then run `npm run emulator` again |
| The window says `cannot read the case's button grid` | Do step 1 again, then run `npm run emulator` again |
| Buttons do nothing in quickCast | Check that the status says **connected** and **Keys to Windows** is **On**. Then press **Home** so the quickCast screen is in front |
| The window is in the way | Drag it by its title bar |
| A key seems stuck down | Turn **Keys to Windows** off and on again, or close the window. Both release every key it holds |
| From a second computer, the status stays at **looking for** the laptop | Check the three usual causes. The name or address: type the address the receiver's window shows, not the name. The firewall: on the laptop, Windows must have been allowed to let the receiver through on **Private networks**, as in [the receiver step](#on-the-laptop-start-the-receiver). The network: the laptop's Wi-Fi must be set as a private network in Windows, under **Settings**, **Network & internet**, **Wi-Fi**, the network's properties. A network set as public blocks the receiver |
| The status says **refused by** the laptop: **wrong link code** | The code changes each time the receiver starts. Read the new code from the receiver's window, close the on-screen remote and start it again with that code |
| The status says **another on-screen remote took its place** | A second on-screen remote connected to the same receiver, and the receiver keeps only the newest. Close the one you do not want, then turn **Link to laptop** off and on |
| The receiver's window says `not a private address` | The on-screen remote came from an address outside the home network. Both computers must be on the same home Wi-Fi or wired network |
| The receiver's window closes at once, or says it could not listen | Another receiver is already running on the laptop. Close it first |

Developers: the technical notes, with every option and script step, are in [the emulator's README](esp32/emulator/README.md).
