<!-- Copied from hardware/power.md by tools/site.mjs for the website. Edit hardware/power.md, then run npm run site. -->
# Power: battery, switch and battery level

The remote runs from a small rechargeable battery and charges from its USB-C socket. A slide switch turns it off without touching the battery wires.

```text
  USB-C ----> [charger built into the board] <----> [battery plug] <--- battery
                          |
                          v
                 [3.3 V regulator] ----> ESP32-S3
                          ^
                          | EN pin
                   [slide switch] ----> GND = off
```

## Battery safety

Read this before the battery arrives.

- **Buy the battery from the same shop as the board.** Adafruit's battery page says: "Polarity matches all Adafruit LiPoly/LiIon chargers and boards, other brands may have reverse polarity and can destroy your battery." A battery from another shop can have the same plug with the two wires swapped, which can destroy the board or start a fire.
- **Only a 3.7 V lithium polymer or lithium ion battery.** Adafruit's guide for the board says: "Do not use alkaline or NiMH batteries and connect to the battery port - this will destroy the LiPoly charger", and "Do not use 7.4V RC batteries on the battery port - this will destroy the board".
- Never crush, bend, pierce or cut a lithium battery, and never let its two wires touch each other.
- If a battery swells, gets hot or is damaged, stop using it and take it to a battery recycling point.
- Keep the battery away from screw tips, sharp edges and anything hot, including a soldering iron.
- Unplug the battery before you solder anything on the board.

## The battery

| | |
| --- | --- |
| Part | Adafruit 3898, 3.7 V 400 mAh lithium polymer |
| Size | About 36 x 17 x 7.8 mm, from the product page |
| Plug | 2-pin JST PH on a 25 mm lead |
| Fits | The board's battery socket, about 11 mm from the USB-C end, on the same side as the 12-pin row |

Adafruit's guide says the board works with "any 250mAh or larger 3.7/4.2V Lipoly battery".

## Charging

Plug the remote into any USB charger or computer with a USB-C cable. The guide says: "If the battery is plugged in and USB is plugged in, the Feather will power itself from USB and it will charge the battery up." A yellow `CHG` light on the board is lit while it charges.

USB and battery can stay connected together. Adafruit designed the board for that, and switches between them by itself.

## The power switch

The switch turns the board off through its `EN` pin. The guide describes `EN` as "the 3.3V regulator's enable pin. It's pulled up, so connect to ground to disable the 3.3V regulator", and adds: "The BAT and USB pins will still be powered."

So the switch never carries battery current, and never cuts or joins the battery wires.

The slide switch has three legs in a row.

1. Solder a wire from the **middle leg** to the pin printed `EN` (12-pin row, pin 2 from the USB end).
2. Solder a wire from **either outer leg** to a pin printed `GND` (16-pin row, pin 4 from the USB end).
3. Leave the third leg empty.

In one position the middle leg joins `GND` and the remote is off. In the other it is on.

TODO: confirm that the battery still charges with the switch off, by watching the yellow `CHG` light with USB plugged in.

TODO: measure how much current the board draws from the battery with the switch off. The battery monitor stays connected to the battery, so a remote left switched off for months may still drain it slowly.

## Battery level

The board measures its own battery, so no extra parts are needed. Windows shows the level in **Settings**, **Bluetooth & devices**, once the remote's program reports it.

Adafruit has fitted two different battery monitor chips to this board over time. A board has one or the other, never both.

| Chip | I2C address | Which boards |
| --- | --- | --- |
| `MAX17048` | `0x36` | Current boards. The 5477 product page names it, and the back of the board is printed `MAX17048` |
| `LC709203F` | `0x0B` | Earlier boards |

The remote's program looks for both addresses and uses whichever answers.

## Battery life

Adafruit's guide says: "In deep sleep mode we can get down to ~100uA of current draw from the Lipoly connection", and to "Turn off the NeoPixel and external I2C power for the lowest quiescent current draw." On paper, 400 mAh at 100 uA lasts about 4,000 hours, which is about 5 months, without any use. Real use, Bluetooth and reconnecting will make it shorter.

TODO: measure real battery life during one evening of normal use, and while asleep.

## For developers

| Function | GPIO | Source |
| --- | --- | --- |
| NeoPixel power, set HIGH to turn on | 21 | `NEOPIXEL_POWER` in the Arduino-ESP32 3.3.12 pin file |
| NeoPixel data | 33 | `PIN_NEOPIXEL` |
| I2C and STEMMA QT power | 7 | `I2C_POWER`. The guide: "You can manually cut power to the QT port completely by setting GPIO 7 to an output and LOW" |
| Battery monitor I2C | 3 (SDA), 4 (SCL) | `SDA`, `SCL` |
| Red LED | 13 | `LED_BUILTIN` |

All six are listed as reserved in `config/keymap.json`, so no button can use them.

TODO: confirm whether the battery monitor needs GPIO 7 HIGH to answer, before the firmware turns I2C power off during sleep.
