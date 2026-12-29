<!-- explain-like-i-am-5 -->

<p align="center"><img src="brand/logo.svg" alt="quickCast" width="300" height="64"></p>

# quickCast

- `ctrl + click` To read the [docs](https://jhauga.github.io/quickCast/)
- `ctrl + click` To try the [remote on Wokwi](https://wokwi.com/projects/484547742133869569)

quickCast puts your laptop on your TV with one button, using a small remote you build yourself. The laptop can stay closed on a shelf while you watch.

> **Status:** early development. The laptop program works with ordinary keys in test mode, and with every button of an on-screen copy of the remote, and is waiting for a first try with a TV. The parts list, wiring guide, a first printable case and the remote's program are ready, waiting for the parts to arrive.

## What it does

Press **Home** on the remote and the laptop appears on your TV. Pick a streaming service, a saved page or a preset (a saved list of steps, such as "open Netflix and go full screen") with the arrows and **OK**. When you are done, hold **Home** and the TV disconnects.

It works by casting (sending the laptop's picture to the TV over Wi-Fi, with no cable), or over an HDMI cable (the usual video cable between a computer and a TV) if one is plugged in.

## How it works

1. You press **Home** on the remote.
2. The remote sends one key press to the laptop over Bluetooth (short-range wireless), as if it were a small keyboard.
3. A program on the laptop opens the quickCast screen and connects to the TV it used last, or uses the HDMI cable if one is plugged in.
4. You pick a streaming service, a saved page or a preset with the arrows and **OK**.
5. Holding **Home** disconnects the TV.

The remote only says which button was pressed. The laptop decides what that means, so changing what a button does never needs the remote to be reprogrammed.

## Before you start

- A laptop with Windows 11 or Windows 10.
- A TV the laptop can cast to, or an HDMI cable. To check casting, press `Windows key + K` on the laptop. If your TV appears in the list, the laptop can cast to it.
- About $75 of parts for the remote, $31 of it a carton of 100 screws for the case. [hardware/parts-list.md](hardware/parts-list.md) lists every part with a link.
- A soldering iron, and a 3D printer or a print shop for the case.

You can set up the laptop and try everything with its own keyboard before buying any parts.

## Get started

Work through these in order:

1. **Try the remote in your browser.** [hardware/wokwi/README.md](hardware/wokwi/README.md) runs a model of the remote on Wokwi (a free website that runs a pretend circuit board), so you can press all 15 buttons before buying anything.
2. **Set up the laptop.** [docs/set-up-the-laptop.md](docs/set-up-the-laptop.md) installs quickCast and connects your TV once. Test mode lets the laptop's keys stand in for the remote.
3. **Try every button on the laptop.** [docs/try-without-the-remote.md](docs/try-without-the-remote.md) runs the remote's own program on your laptop, with its 15 buttons in a window, so you can use quickCast as if the remote were in your hand.
4. **Watch with a filter.** [docs/play-with-a-filter.md](docs/play-with-a-filter.md) adds a profanity filter to your web browser, and sets Preset 1 to open the episode you are up to full screen, Preset 2 to remember the episode playing, and Preset 3 to turn full screen on or off.
5. **Test with your TV.** [docs/test-with-the-tv.md](docs/test-with-the-tv.md) tries quickCast on your TV with the on-screen remote: connecting, an episode full screen, disconnecting and the lid closed, with a short table for the results.
6. **Put the program on the remote.** [docs/program-the-remote.md](docs/program-the-remote.md) copies the remote's program onto the board through a USB cable, once, and connects the remote to the laptop over Bluetooth. After that the remote works with no cable.
7. **Build the remote.** [docs/build-the-remote.md](docs/build-the-remote.md) prints the case, tests the board, and solders and fits the parts. The wiring is in [hardware/wiring.md](hardware/wiring.md), battery safety in [hardware/power.md](hardware/power.md), and the case files in [hardware/case/](hardware/case/README.md). To try every button before anything goes into the case, [hardware/breadboard.md](hardware/breadboard.md) sets the buttons out on two breadboards. It uses a second board, which keeps the pin strips it needs and stays on the breadboards, so the board inside the remote stays thin enough for the case.
8. **Check it all works.** [docs/end-to-end-checklist.md](docs/end-to-end-checklist.md) walks through one evening of normal use.
9. **Keep the cheat sheet by the TV.** [docs/key-map-cheat-sheet.md](docs/key-map-cheat-sheet.md) prints on one page and shows what every button does.

## If something goes wrong

Each guide ends with an **If something goes wrong** section for the problems people meet at that stage. quickCast also keeps a log on the laptop, described in [docs/set-up-the-laptop.md](docs/set-up-the-laptop.md).

## Guides

The same guides are on the quickCast website, <https://jhauga.github.io/quickCast/>.

| Guide | For |
| --- | --- |
| [docs/index.md](docs/index.md) | What quickCast is and what you need |
| [docs/set-up-the-laptop.md](docs/set-up-the-laptop.md) | Installing quickCast, connecting your TV once, and using the laptop closed |
| [docs/try-without-the-remote.md](docs/try-without-the-remote.md) | Trying every button with the remote's own program, on the laptop, before buying parts |
| [docs/test-with-the-tv.md](docs/test-with-the-tv.md) | Testing quickCast on your TV with the on-screen remote, before the real remote exists |
| [docs/play-with-a-filter.md](docs/play-with-a-filter.md) | Playing the next episode of a show with one button, with a profanity filter, and running a bookmarklet from a preset |
| [docs/program-the-remote.md](docs/program-the-remote.md) | Copying the remote's program onto the board, pairing the remote over Bluetooth, and the first button press |
| [docs/build-the-remote.md](docs/build-the-remote.md) | Printing the case, testing the board, soldering and putting the remote together |
| [docs/end-to-end-checklist.md](docs/end-to-end-checklist.md) | One evening of normal use, to prove it all works |
| [docs/key-map-cheat-sheet.md](docs/key-map-cheat-sheet.md) | What every button does, on one printable page |
| [docs/developers.md](docs/developers.md) | Technical details, checks and file formats |
| [CHANGELOG.md](CHANGELOG.md) | What changed in each version |

[config/keymap.json](config/keymap.json) lists each button, the key it sends, the pin it uses and what it does.

## For developers

```text
npm ci
npm test
npm run check
```

See [docs/developers.md](docs/developers.md) for what each check does.

## License

[MIT](LICENSE)
