// Compiles the ESP32 dev board's table in esp32/include/keymap.h on a desktop computer
// and checks what it holds.
// Build: g++ -std=c++11 -Wall -Wextra -Werror -Iesp32/include tests/host/keymap_h_dev_board_test.cpp -o keymap_h_dev_board_test
#define QUICKCAST_DEV_BOARD
#include <cstdio>

#include "keymap.h"

using quickcast::Button;
using quickcast::kButtonCount;
using quickcast::kButtons;
using quickcast::kWakePinMask;

static_assert(kButtonCount == 15, "the remote has 15 buttons");
static_assert(kWakePinMask == 0, "the dev board never sleeps, so nothing wakes it");

// The pins with a pull-up that the chip does not need for itself, from
// hardware/esp32-devkit-v1.json and its sources.
static const uint8_t kAllowed[] = {4, 13, 14, 16, 17, 18, 19, 21, 22, 23, 25, 26, 27, 32, 33};

int main() {
  int failures = 0;
  for (uint8_t i = 0; i < kButtonCount; ++i) {
    const Button &a = kButtons[i];
    bool allowed = false;
    for (uint8_t pin : kAllowed) allowed = allowed || pin == a.pin;
    if (!allowed) {
      std::printf("%s: GPIO %u is not a button pin on the dev board\n", a.name, a.pin);
      ++failures;
    }
    if (a.wake) {
      std::printf("%s wakes the dev board, which never sleeps\n", a.name);
      ++failures;
    }
    for (uint8_t j = i + 1; j < kButtonCount; ++j) {
      const Button &b = kButtons[j];
      if (a.pin == b.pin) {
        std::printf("%s and %s share GPIO %u\n", a.name, b.name, a.pin);
        ++failures;
      }
      if (a.usagePage == b.usagePage && a.usage == b.usage) {
        std::printf("%s and %s send the same key\n", a.name, b.name);
        ++failures;
      }
    }
  }
  std::printf(failures ? "keymap.h, dev board: %d problem(s)\n" : "keymap.h, dev board: OK\n", failures);
  return failures ? 1 : 0;
}
