// Stand-in for Adafruit MAX1704X 1.0.3: one of the two battery monitor chips the board
// may have. Which chip is fitted, and the battery level, are set from outside.
#pragma once

#include <Wire.h>

class Adafruit_MAX17048 {
 public:
  bool begin(TwoWire *wire = &Wire);
  float cellPercent();
};
