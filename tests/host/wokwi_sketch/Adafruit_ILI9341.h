// Stand-in for the Adafruit ILI9341 library's Adafruit_ILI9341.h: the pretend screen. The
// real class draws through Adafruit_SPITFT. This one only keeps the record that
// Adafruit_GFX.h beside it makes.
#pragma once

#include <Adafruit_GFX.h>
#include <SPI.h>

#define ILI9341_TFTWIDTH 240
#define ILI9341_TFTHEIGHT 320

class Adafruit_ILI9341 : public Adafruit_GFX {
 public:
  Adafruit_ILI9341(SPIClass *, int16_t dc, int16_t cs = -1, int16_t rst = -1) : Adafruit_GFX(ILI9341_TFTWIDTH, ILI9341_TFTHEIGHT) {
    host::World &w = host::world();
    w.screenDc = dc;
    w.screenCs = cs;
    w.screenRst = rst;
  }

  void begin(uint32_t = 0) { host::world().screenBegun = true; }
  void setRotation(uint8_t r) { Adafruit_GFX::setRotation(r); }
};
