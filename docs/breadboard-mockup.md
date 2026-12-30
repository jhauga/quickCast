<!-- explain-like-i-am-5 -->

# Breadboard mockup

A mockup is a picture of the finished thing. These pictures show how the parts look in place on the two breadboards: the board, the 15 buttons, the wires and the USB plug. Look at one before you start, and compare it with your breadboards when you finish.

There is one picture for each board that has a layout. On the website, the **Board** list above the picture changes which one shows. The steps, hole by hole, are in each board's breadboard guide.

## Feather ESP32-S3

![The Feather, the 15 buttons and their wires on two breadboards, drawn as real parts](assets/mockup/feather-esp32-s3.svg)

- The two breadboards stand side by side, breadboard 1 on the left.
- The Feather sits on breadboard 2, with its USB-C end at the top and the cable plugged in. Its row of 16 pins is on the left.
- Some of the buttons run down the middle of breadboard 1. The rest sit below the Feather on breadboard 2. Each one crosses the gap in the middle of its breadboard.
- A coloured wire runs from each button to the hole beside its pin on the Feather.
- A short black wire runs from each button to the ground rail, the strip of holes marked `-` at the left of its breadboard. One more runs from the Feather's `GND` pin.
- A long black wire near the bottom joins the ground rails of the two breadboards.

The Feather's other versions, products 5323 and 5885, share this picture: [Compatible ESP32 boards](compatible-esp32-boards.md#boards-that-fit-as-they-are).

The steps: [Trying the remote on breadboards](hardware/breadboard.md).

## ESP32 dev board

![The ESP32 dev board, the 15 buttons and their wires on two breadboards, drawn as real parts](assets/mockup/esp32-dev-board.svg)

- The two breadboards stand side by side, breadboard 1 on the left.
- The dev board sits on breadboard 2, with its USB end at the top and the cable plugged in. Its `3V3` pin is at the top left, and its `VIN` pin at the top right.
- Some of the small buttons run down the middle of breadboard 1. The rest sit below the dev board on breadboard 2. Each one crosses the gap in the middle of its breadboard.
- A coloured wire runs from each button to the hole beside its pin on the dev board.
- A short black wire runs from each button to the ground rail, the strip of holes marked `-` at the left of its breadboard. One more runs from the dev board's `GND` pin on the left.
- A long black wire near the bottom joins the ground rails of the two breadboards.

A 30-pin dev board from another maker shares this picture when its two edges read the same labels: [Compatible ESP32 boards](compatible-esp32-boards.md#boards-that-fit-as-they-are).

The steps: [Trying the remote with an ESP32 dev board](hardware/breadboard-dev-board.md).

## For developers

- `tools/lib/mockup.mjs` draws both pictures from `breadboardLayout()` in `tools/lib/breadboard.mjs`, which also makes the tables of both breadboard guides, and from the art in `hardware/mockup/art/`.
- `npm run generate:wiring` writes them to `docs/assets/mockup/`, and `npm run check:hardware` fails when one is out of date.
- The **Board** list is made by `docs/assets/js/site.js`, from the `##` sections of this page that hold a picture from `assets/mockup/`. With scripts off, every section shows.
- More under [The breadboard layout](developers.md#the-breadboard-layout) and [Website](developers.md#website).
