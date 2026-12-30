<!-- explain-like-i-am-5 -->

# quickCast

quickCast puts your laptop on your TV with one button, using a small remote you build yourself. The laptop can stay closed on a shelf while you watch.

## How it works

1. You press **Home** on the remote.
2. The remote sends one key press to the laptop over Bluetooth (short-range wireless), as if it were a small keyboard.
3. A program on the laptop sees the key and opens the quickCast screen.
4. The laptop connects to the TV it used last by casting (sending its picture to the TV over Wi-Fi, with no cable). If an HDMI cable (the usual video cable between a computer and a TV) is plugged in, it uses that instead.
5. You choose a streaming service, a saved page or a preset (a saved list of steps, such as "open Netflix and go full screen") with the arrows and **OK**.
6. When you are done, you hold **Home**. The web browser closes and the TV disconnects.

The remote only ever says "button 5 was pressed". The laptop decides what that means, so you can change what a button does by editing a file on the laptop, without opening or reprogramming the remote.

Streaming services such as Netflix play in your normal web browser, with your usual logins.

## What you need

- A laptop with Windows 11 or Windows 10.
- A TV that the laptop can cast to, or an HDMI cable. To check casting, press `Windows key + K` on the laptop. If your TV appears in the list, the laptop can cast to it.
- About $75 of parts for the remote, $31 of it a carton of 100 screws for the case, plus a soldering iron. A 3D printer, or a print shop, makes the case.

## Status

quickCast is in early development and is not ready for everyday use yet.

| Part | State |
| --- | --- |
| Key map: which button sends which key | Done, with automatic checks |
| Remote simulation in the browser | Ready to try, not yet run on the Wokwi website |
| Laptop program | Built and tested on a laptop, waiting for a first try with a TV |
| Parts list, wiring guide and breadboard layout | Ready, with prices checked on 2026-12-27 |
| Remote program | Written and builds, waiting for a first test on the board. Runs on the laptop with an on-screen remote, tried with quickCast |
| Printable case | Drawn with printed M8 threads and a test piece, not printed yet |

## Guides

Work through them in this order:

1. [Try the remote in your browser](hardware/wokwi/README.md): press all 15 buttons on a model of the remote, before buying anything.
2. [Set up the laptop](set-up-the-laptop.md): install quickCast, connect your TV once, and use the laptop closed.
3. [Try without the remote](try-without-the-remote.md): use every button of the remote in a window on the laptop, before buying parts.
4. [Play with a filter](play-with-a-filter.md): one button opens the episode you are up to, full screen, with a profanity filter in your web browser.
5. [Test with the TV](test-with-the-tv.md): connect to your TV, play an episode and disconnect with the on-screen remote, and note the results.
6. [Program the remote](program-the-remote.md): copy the remote's program onto the board through a USB cable, once, then connect it to the laptop over Bluetooth. After that it works with no cable.
7. [Build the remote](build-the-remote.md): print the case, test the board, solder the buttons and put it together.
8. [End-to-end checklist](end-to-end-checklist.md): one evening of normal use, to prove it all works.
9. [Cheat sheet](key-map-cheat-sheet.md): what every button does, on one printable page.

The hardware guides: [parts list](hardware/parts-list.md), [compatible ESP32 boards](compatible-esp32-boards.md), [wiring](hardware/wiring.md), [breadboard layout](hardware/breadboard.md), [breadboard mockup](breadboard-mockup.md), [power and battery safety](hardware/power.md), [printable case](hardware/case/README.md) and [the remote's program](esp32/README.md).

Developers: see [For developers](developers.md).

## License

quickCast is free to use, change and share under the MIT license.
