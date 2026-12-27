// Compiles esp32/include/keymap.h on a desktop computer and checks what it holds.
// Build: g++ -std=c++11 -Wall -Wextra -Werror -Iesp32/include tests/host/keymap_h_test.cpp -o keymap_h_test
#include <cstdio>

#include "keymap.h"

using quickcast::Button;
using quickcast::kButtonCount;
using quickcast::kButtons;
using quickcast::kWakePinMask;

static_assert(kButtonCount == 15, "the remote has 15 buttons");

int main() {
  int failures = 0;
  uint64_t mask = 0;
  for (uint8_t i = 0; i < kButtonCount; ++i) {
    const Button &a = kButtons[i];
    if (a.wake) mask |= 1ULL << a.pin;
    if (a.wake && a.pin > 21) {
      std::printf("%s: GPIO %u cannot wake the remote\n", a.name, a.pin);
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
  if (mask != kWakePinMask) {
    std::printf("kWakePinMask does not match the wake buttons\n");
    ++failures;
  }
  std::printf(failures ? "keymap.h: %d problem(s)\n" : "keymap.h: OK\n", failures);
  return failures ? 1 : 0;
}
