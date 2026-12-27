// Stand-in for Arduino-ESP32's Wire.h: the I2C bus the battery monitor sits on.
#pragma once

#include <stdint.h>

class TwoWire {
 public:
  bool begin(int sda = -1, int scl = -1, uint32_t frequency = 0);
};

extern TwoWire Wire;
