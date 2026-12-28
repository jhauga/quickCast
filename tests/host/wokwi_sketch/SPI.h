// Stand-in for Arduino-ESP32's SPI.h: the bus the pretend screen sits on. It records the
// pins the sketch starts the bus with.
#pragma once

#include <Arduino.h>

class SPIClass {
 public:
  void begin(int8_t sck = -1, int8_t miso = -1, int8_t mosi = -1, int8_t ss = -1) {
    host::World &w = host::world();
    w.spiSck = sck;
    w.spiMiso = miso;
    w.spiMosi = mosi;
    w.spiSs = ss;
  }
};

static SPIClass SPI;
