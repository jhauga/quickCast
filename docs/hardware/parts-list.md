<!-- Copied from hardware/parts-list.md by tools/site.mjs for the website. Edit hardware/parts-list.md, then run npm run site. -->
# Parts list

Everything needed to build one quickCast remote. Prices and stock were checked on Adafruit's website, and the screws on Fastener SuperStore's website, on **2026-12-27**, before shipping and tax. They change, so check again before you order.

## Parts

| Part | Buy | Qty | Price each | Stock on 2026-12-27 | Cost |
| --- | --- | --- | --- | --- | --- |
| ESP32-S3 Feather, 4 MB Flash, 2 MB PSRAM | [Adafruit 5477](https://www.adafruit.com/product/5477) | 1 | $17.50 | In stock (29) | $17.50 |
| 3.7 V 400 mAh lithium polymer battery | [Adafruit 3898](https://www.adafruit.com/product/3898) | 1 | $6.95 | In stock | $6.95 |
| 12 mm push buttons, pack of 10 | [Adafruit 1119](https://www.adafruit.com/product/1119) | 2 | $2.50 | In stock | $5.00 |
| Slide switch | [Adafruit 805](https://www.adafruit.com/product/805) | 1 | $0.95 | In stock | $0.95 |
| USB-A to USB-C cable, about 1 m | [Adafruit 4474](https://www.adafruit.com/product/4474) | 1 | $4.95 | In stock | $4.95 |
| Male/male jumper wires, 40 pack | [Adafruit 758](https://www.adafruit.com/product/758) | 1 | $3.95 | In stock | $3.95 |
| Thin flexible wire, 26 AWG silicone, 25 ft | [Adafruit 1970](https://www.adafruit.com/product/1970) | 1 | $4.95 | 25 ft in red: in stock | $4.95 |
| M8 x 1.25 x 10 mm button head socket cap screws, alloy steel, black oxide, carton of 100 | [Fastener SuperStore 227436](https://www.fastenersuperstore.com/products/227436/button-head-socket-cap-screws) | 1 | $31.16 | The page shows no stock level | $31.16 |
| **Total** | | | | | **$75.41** |

Five buttons in the second pack are spares.

## Optional

| Part | Buy | Qty | Price | Stock on 2026-12-27 | Why |
| --- | --- | --- | --- | --- | --- |
| ESP32-S3 Feather, a second one | [Adafruit 5477](https://www.adafruit.com/product/5477) | 1 | $17.50 | In stock (29) | Only for the breadboards. It gets pin strips and stays there, so the board inside the remote never needs any |
| Full-size breadboard, 830 holes | [Adafruit 239](https://www.adafruit.com/product/239) | 2 | $5.95 | In stock | For trying every button before anything goes into the case, as [breadboard.md](breadboard.md) shows |
| Break-away pin strips, 36 pins, pack of 10 | [Adafruit 392](https://www.adafruit.com/product/392) | 1 | $4.95 | In stock | Only for the breadboards' board, and only if it arrives without pin strips |
| ESP32 dev board with an ESP-WROOM-32 module, 30 pins | Many makers | 1 | Not checked | Not checked | In place of the second Feather, on the breadboards only, with small 6 mm buttons, as [breadboard-dev-board.md](breadboard-dev-board.md) shows. It does not fit the case and has no battery |

## Notes

- **Screws.** The case needs three, and the carton holds 100. Any M8 x 1.25 x 10 mm button head socket cap screw works, to ISO 7380 or ASME B18.3.4M, with a head no more than 14 mm across and 4.4 mm tall. A shop that sells them singly costs less. They turn with a 5 mm hex key. [The case guide](case/README.md#the-screws) shows how they fit.
- **USB cable.** A USB-C cable you already own works if it carries data. Some cables only charge.
- **Breadboards.** Optional. A board needs pin strips soldered to it to sit in a breadboard, and the printed case has no room for them, so the breadboards get a second board of their own, which stays on them. The breadboard set costs $29.40: the second board and two breadboards, plus $4.95 for pin strips if that board arrives without them. Without it, [the build guide](../build-the-remote.md) tests the remote's board with jumper wires alone. Any full-size solderless breadboard with 830 holes works. The smaller half-size breadboard, [Adafruit 64](https://www.adafruit.com/product/64), was out of stock on 2026-12-26, and has room for the board and only one or two buttons.
- **No solder board.** The printed case holds each button in its own socket, so no Perma-Proto or other solder board is needed.
- **Wire.** The 25 ft spool was checked in red, [Adafruit 2513](https://www.adafruit.com/product/2513). Other colors are sold as separate spools, and any color works. The 2 m size was out of stock. Thinner 30 AWG silicone wire, [Adafruit 2051](https://www.adafruit.com/product/2051), also works but is harder to strip. Any thin stranded wire does the job.
- **Case.** The printable case files are in [case/](case/README.md). The tray and lid hold 74 cm³ of plastic, which is 91 g of PLA if printed completely solid, and the test piece 4 cm³, or 5 g. With normal infill a slicer will report less: OrcaSlicer 2.5.4, with its Creality Ender 3 V3 SE profile and 6 walls, reports 84 g of PLA for the tray and lid, and 4.75 g for the test piece.

- **Not included:** a soldering iron, solder, safety glasses, wire strippers, flush cutters, a 5 mm hex key, a hot glue gun, a 3D printer and filament. A multimeter with a continuity beep is optional.

## Compatible ESP32 boards

Adafruit sells the Feather in other versions that share its circuit board, and many makers sell 30-pin ESP32 dev boards. Before buying a board other than the two in the tables, check it against [Compatible ESP32 boards](../compatible-esp32-boards.md).

## Battery warning

Buy the battery from the same shop as the board. Lithium batteries from other shops can use the same plug with the two wires swapped, which can destroy the board or start a fire. Adafruit's battery page says: "Polarity matches all Adafruit LiPoly/LiIon chargers and boards, other brands may have reverse polarity and can destroy your battery." Read [power.md](power.md) before the battery arrives.

## Sizes, for the case

| Part | Size | Source |
| --- | --- | --- |
| Board | 50.8 x 22.86 mm, 1.57 mm thick, tallest part 6.37 mm from the underside | Adafruit's board file and 3D model, see [feather-esp32-s3.json](feather-esp32-s3.json) |
| Board, with USB-C socket | 52.3 x 22.7 x 7.2 mm | Adafruit 5477 product page |
| Battery | About 36 x 17 x 7.8 mm, 25 mm lead | Adafruit 3898 product page |
| Buttons | 12 mm square, 6 mm tall | Adafruit 1119 product title |
| Slide switch | 0.1 in leg spacing | Adafruit 805 product page |
| Screw | M8 x 1.25 x 10 mm button head: head up to 14.00 mm across and 4.4 mm tall, 5 mm hex socket | Fastener SuperStore's spec sheet for metric button head socket cap screws (ASME B18.3.4M) |

TODO: measure the button's body height and plunger size, and the slide switch's body and lever, when the parts arrive. The case has values to adjust for each.
