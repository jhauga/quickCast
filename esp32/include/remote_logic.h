// The remote's decisions that do not touch the hardware, so they can be tested on a
// desktop computer: debouncing, when to sleep, which button woke the remote, and the
// battery level to report. See tests/host/remote_logic_test.cpp.
#pragma once

#include <stdint.h>

#include "keymap.h"

namespace quickcast {

// A press or release counts only after the contacts have held still this long.
constexpr uint32_t kSettleMs = 20;

// Sleep after this long with no button activity. PLAN.md section 7.5: starting value
// 5 minutes, adjusted after testing.
constexpr uint32_t kIdleSleepMs = 5UL * 60UL * 1000UL;

// How often the battery level is sent to the laptop.
constexpr uint32_t kBatteryEveryMs = 60UL * 1000UL;

enum class Edge : uint8_t { None, Pressed, Released };

// Ignores contact bounce: one press never registers as several.
class Debouncer {
 public:
  void reset(bool pressed, uint32_t now) {
    stable_ = raw_ = pressed;
    changedAt_ = now;
  }

  Edge update(bool pressed, uint32_t now, uint32_t settleMs = kSettleMs) {
    if (pressed != raw_) {
      raw_ = pressed;
      changedAt_ = now;
      return Edge::None;
    }
    if (pressed != stable_ && now - changedAt_ >= settleMs) {
      stable_ = pressed;
      return pressed ? Edge::Pressed : Edge::Released;
    }
    return Edge::None;
  }

  bool pressed() const { return stable_; }

 private:
  bool stable_ = false;
  bool raw_ = false;
  uint32_t changedAt_ = 0;
};

// True when nothing is held and nothing has happened for idleMs. Safe when millis() wraps.
inline bool shouldSleep(uint32_t now, uint32_t lastActivity, bool anyHeld, uint32_t idleMs = kIdleSleepMs) {
  return !anyHeld && now - lastActivity >= idleMs;
}

// The index of the wake button whose GPIO is set in the wake mask, or -1.
inline int wakeButton(const Button* buttons, uint8_t count, uint64_t mask) {
  for (uint8_t i = 0; i < count; ++i) {
    if (buttons[i].wake && (mask & (1ULL << buttons[i].pin))) return i;
  }
  return -1;
}

// The battery percentage to report, from 1 to 100, or 0 when the reading is unusable.
inline uint8_t batteryLevel(float percent) {
  if (!(percent >= 0.0f)) return 0;  // also false for NaN, on every compiler
  if (percent > 100.0f) return 100;
  const int rounded = static_cast<int>(percent + 0.5f);
  return static_cast<uint8_t>(rounded < 1 ? 1 : rounded);
}

}  // namespace quickcast
