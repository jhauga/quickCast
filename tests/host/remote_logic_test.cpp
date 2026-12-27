// Tests for esp32/include/remote_logic.h, run on a desktop computer.
// Build: g++ -std=c++11 -Wall -Wextra -Werror -Iesp32/include tests/host/remote_logic_test.cpp
#include <math.h>
#include <stdio.h>

#include "remote_logic.h"

using namespace quickcast;

static int failures = 0;
static int checks = 0;

static void check(bool ok, const char* what) {
  ++checks;
  if (!ok) {
    ++failures;
    printf("not ok - %s\n", what);
  }
}

static void debounce() {
  Debouncer d;
  d.reset(false, 0);
  check(d.update(true, 0) == Edge::None, "a new press is not counted at once");
  check(d.update(false, 5) == Edge::None, "bounce: released after 5 ms");
  check(d.update(true, 8) == Edge::None, "bounce: pressed again at 8 ms");
  check(d.update(true, 27) == Edge::None, "19 ms of steady contact is not enough");
  check(d.update(true, 28) == Edge::Pressed, "20 ms of steady contact is one press");
  check(d.pressed(), "the button reads as pressed");
  check(d.update(true, 500) == Edge::None, "holding does not press again");
  check(d.update(false, 600) == Edge::None, "a release is not counted at once");
  check(d.update(false, 620) == Edge::Released, "20 ms released is one release");
  check(!d.pressed(), "the button reads as released");

  Debouncer held;
  held.reset(true, 100);
  check(held.update(true, 1000) == Edge::None, "a button held at start up does not press");
  check(held.update(false, 1010) == Edge::None && held.update(false, 1030) == Edge::Released, "it still releases");

  Debouncer chatter;
  chatter.reset(false, 0);
  int presses = 0;
  for (uint32_t t = 0; t < 200; t += 3) {
    if (chatter.update((t / 3) % 2 == 0, t) == Edge::Pressed) ++presses;
  }
  check(presses == 0, "contacts that never settle never press");
}

static void sleep() {
  check(!shouldSleep(1000, 0, false), "awake after 1 second");
  check(shouldSleep(kIdleSleepMs, 0, false), "asleep after the idle time");
  check(!shouldSleep(kIdleSleepMs * 2, 0, true), "never asleep while a button is held");
  check(shouldSleep(kIdleSleepMs - 100, 0xFFFFFF00UL, false), "the idle time is right across the millis() wrap");
  check(!shouldSleep(100, 0xFFFFFF00UL, false), "and not too early across it");
}

static void wake() {
  for (uint8_t i = 0; i < kButtonCount; ++i) {
    const int found = wakeButton(kButtons, kButtonCount, 1ULL << kButtons[i].pin);
    if (kButtons[i].wake) check(found == i, "each wake pin finds its own button");
    else check(found == -1, "a pin that cannot wake finds no button");
  }
  check(wakeButton(kButtons, kButtonCount, 0) == -1, "no wake pin, no button");
  check((kWakePinMask & (1ULL << 13)) == 0, "the red LED pin never wakes the remote");
}

static void battery() {
  check(batteryLevel(NAN) == 0, "no reading is not reported");
  check(batteryLevel(-1.0f) == 0, "a negative reading is not reported");
  check(batteryLevel(0.2f) == 1, "almost empty reports 1");
  check(batteryLevel(57.5f) == 58, "readings are rounded");
  check(batteryLevel(104.3f) == 100, "readings over 100 report 100");
}

int main() {
  debounce();
  sleep();
  wake();
  battery();
  printf(failures ? "remote_logic: %d of %d checks failed\n" : "remote_logic: all %d checks passed\n", failures ? failures : checks, checks);
  return failures ? 1 : 0;
}
