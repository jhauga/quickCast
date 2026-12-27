// Stand-in for Adafruit LC709203F 1.3.4: the other battery monitor chip the board may have.
#pragma once

#include <Wire.h>

typedef enum {
  LC709203F_APA_100MAH = 0x08,
  LC709203F_APA_200MAH = 0x0B,
  LC709203F_APA_500MAH = 0x10,
  LC709203F_APA_1000MAH = 0x19,
  LC709203F_APA_2000MAH = 0x2D,
  LC709203F_APA_3000MAH = 0x36,
} lc709203_adjustment_t;

class Adafruit_LC709203F {
 public:
  bool begin(TwoWire *wire = &Wire);
  float cellPercent();
  bool setPackSize(lc709203_adjustment_t apa);
};
