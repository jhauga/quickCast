// The keys held down in Windows on behalf of the remote, and how Windows repeats a held
// key. One copy for the on-screen remote and for quickcast-receiver: press, repeat and
// release-all, with the SendInput call behind a function the caller supplies, so a test
// can replace it. No system include besides stdint.h, as hid_keys.h.
#pragma once

#include <stdint.h>

#include "hid_keys.h"

namespace hid {

// Called for each press (down) and release (up) that should reach Windows.
typedef void (*SendKey)(const WindowsKey &key, bool down, void *context);

class HeldKeys {
 public:
  HeldKeys() : send_(nullptr), context_(nullptr), repeatDelay_(500), repeatPeriod_(33), count_(0) {}

  void setSender(SendKey send, void *context) {
    send_ = send;
    context_ = context;
  }

  // How long Windows waits before repeating a held key, and how often it repeats it.
  void setRepeat(uint32_t delayMs, uint32_t periodMs) {
    repeatDelay_ = delayMs;
    repeatPeriod_ = periodMs;
  }

  int count() const { return count_; }

  // A key already down is pressed again, as the real keyboard driver would, and keeps
  // its place in the repeat schedule.
  void down(const WindowsKey &key, uint32_t nowMs) {
    emit(key, true);
    for (int i = 0; i < count_; ++i) {
      if (held_[i].key.vk == key.vk) return;
    }
    if (count_ >= kMax) return;
    held_[count_].key = key;
    held_[count_].nextRepeat = nowMs + repeatDelay_;
    ++count_;
  }

  // Released only if it was down, so a stray release sends nothing.
  void up(const WindowsKey &key) {
    for (int i = 0; i < count_; ++i) {
      if (held_[i].key.vk != key.vk) continue;
      emit(key, false);
      held_[i] = held_[--count_];
      return;
    }
  }

  // No key may stay down when the link drops or the remote stops.
  void releaseAll() {
    for (int i = 0; i < count_; ++i) emit(held_[i].key, false);
    count_ = 0;
  }

  // Repeats each held keyboard key that is due. Media keys never repeat. Returns how
  // many were repeated.
  int repeat(uint32_t nowMs) {
    int repeated = 0;
    for (int i = 0; i < count_; ++i) {
      Held &h = held_[i];
      if (!h.key.repeats || static_cast<int32_t>(nowMs - h.nextRepeat) < 0) continue;
      emit(h.key, true);
      h.nextRepeat = nowMs + repeatPeriod_;
      ++repeated;
    }
    return repeated;
  }

  // Milliseconds until the next repeat is due, or -1 when nothing will repeat.
  int32_t nextRepeatIn(uint32_t nowMs) const {
    int32_t soonest = -1;
    for (int i = 0; i < count_; ++i) {
      if (!held_[i].key.repeats) continue;
      int32_t in = static_cast<int32_t>(held_[i].nextRepeat - nowMs);
      if (in < 0) in = 0;
      if (soonest < 0 || in < soonest) soonest = in;
    }
    return soonest;
  }

 private:
  static constexpr int kMax = 16;  // every key config/keymap.json allows

  struct Held {
    WindowsKey key;
    uint32_t nextRepeat;
  };

  void emit(const WindowsKey &key, bool down) {
    if (send_) send_(key, down, context_);
  }

  SendKey send_;
  void *context_;
  uint32_t repeatDelay_;
  uint32_t repeatPeriod_;
  Held held_[kMax];
  int count_;
};

}  // namespace hid
