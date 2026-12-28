// Stand-in for Arduino-ESP32's Arduino.h, for tests/host/wokwi_sketch_test.cpp: only what
// hardware/wokwi/src/sketch.ino uses, with the same names and signatures, so the sketch
// builds unchanged on a desktop computer. It also keeps a record of what the sketch does:
// the level of every output pin, every line printed to Serial and, through the screen
// stand-ins beside it, every draw call. The real remote's program has its own stand-in in
// esp32/emulator/include.
#pragma once

#include <stddef.h>
#include <stdint.h>
#include <stdio.h>
#include <string.h>

#include <string>
#include <vector>

#define LOW 0x0
#define HIGH 0x1

#define OUTPUT 0x03
#define INPUT_PULLUP 0x05

#define DEC 10

#define constrain(amt, low, high) ((amt) < (low) ? (low) : ((amt) > (high) ? (high) : (amt)))

// ---------------------------------------------------------------------------
// The record. The test sets the inputs and the clock, and reads everything else.
// ---------------------------------------------------------------------------
namespace host {

const int kPinCount = 49;  // GPIO 0 to 48 on an ESP32-S3

struct PinChange {
  uint8_t pin;
  uint8_t level;
  unsigned long at;
};

struct Line {
  std::string text;
  unsigned long at;  // when the line was finished
};

// One call that draws on the screen. x, y, w and h are the box the shape covers.
struct Draw {
  const char *shape;  // the name of the call, or "text" for a run of printed characters
  int x, y, w, h;
  uint16_t color;
  std::string text;  // only for "text"
  unsigned long at;
  int screenWidth, screenHeight;  // the screen's size when it was drawn
};

struct World {
  // Set by the test.
  unsigned long clockMs;     // millis() returns this, then moves it on by 1 ms
  bool contact[kPinCount];   // true joins the pin to GND, as a pressed button does
  int analog[kPinCount];     // what analogRead() returns, 0 to 4095

  // Written by the sketch.
  int mode[kPinCount];       // the last pinMode(), or -1
  int level[kPinCount];      // the last digitalWrite(), or -1
  std::vector<PinChange> pins;
  std::vector<Line> lines;
  std::string unfinishedLine;
  unsigned long baud;
  int spiSck, spiMiso, spiMosi, spiSs;
  int screenDc, screenCs, screenRst;
  bool screenBegun;
  int rotation;
  std::vector<Draw> draws;

  World() : clockMs(0), baud(0), spiSck(0), spiMiso(0), spiMosi(0), spiSs(0), screenDc(0), screenCs(0), screenRst(0), screenBegun(false), rotation(0) {
    for (int i = 0; i < kPinCount; ++i) {
      contact[i] = false;
      analog[i] = 0;
      mode[i] = -1;
      level[i] = -1;
    }
  }
};

inline World &world() {
  static World w;
  return w;
}

}  // namespace host

// ---------------------------------------------------------------------------
// Pins and time
// ---------------------------------------------------------------------------
inline void pinMode(uint8_t pin, uint8_t mode) {
  if (pin < host::kPinCount) host::world().mode[pin] = mode;
}

inline void digitalWrite(uint8_t pin, uint8_t val) {
  host::World &w = host::world();
  if (pin < host::kPinCount) w.level[pin] = val;
  const host::PinChange change = {pin, val, w.clockMs};
  w.pins.push_back(change);
}

// A button pin rests high through its pull-up, and reads low while its contact is closed.
inline int digitalRead(uint8_t pin) {
  return pin < host::kPinCount && host::world().contact[pin] ? LOW : HIGH;
}

inline uint16_t analogRead(uint8_t pin) {
  return pin < host::kPinCount ? (uint16_t)host::world().analog[pin] : 0;
}

// Time never stands still here: every reading moves the clock on by 1 ms. Two readings in
// one pass of loop() therefore never agree, and a loop that waits for the clock still ends.
inline unsigned long millis() {
  return host::world().clockMs++;
}

inline void delay(uint32_t ms) {
  host::world().clockMs += ms;
}

inline long map(long x, long in_min, long in_max, long out_min, long out_max) {
  const long run = in_max - in_min;
  if (run == 0) return -1;
  return (x - in_min) * (out_max - out_min) / run + out_min;
}

// ---------------------------------------------------------------------------
// Print and Serial
// ---------------------------------------------------------------------------
class Print {
 public:
  virtual ~Print() {}
  virtual size_t write(uint8_t c) = 0;

  size_t print(const char text[]) {
    size_t n = 0;
    while (*text) n += write((uint8_t)*text++);
    return n;
  }
  size_t print(char c) { return write((uint8_t)c); }
  size_t print(int value, int = DEC) {
    char digits[16];
    snprintf(digits, sizeof(digits), "%d", value);
    return print(digits);
  }
  size_t println(const char text[]) {
    const size_t n = print(text);
    return n + write('\r') + write('\n');
  }
};

class HardwareSerial : public Print {
 public:
  void begin(unsigned long baud) { host::world().baud = baud; }
  size_t write(uint8_t c) {
    host::World &w = host::world();
    if (c == '\n') {
      const host::Line line = {w.unfinishedLine, w.clockMs};
      w.lines.push_back(line);
      w.unfinishedLine.clear();
    } else if (c != '\r') {
      w.unfinishedLine += (char)c;
    }
    return 1;
  }
};

static HardwareSerial Serial;

// The sketch's own functions.
void setup();
void loop();
