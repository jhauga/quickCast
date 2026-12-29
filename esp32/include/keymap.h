// keymap.h
// Generated from config/keymap.json and hardware/esp32-devkit-v1.json by
// tools/generate-keymap-h.mjs. Do not edit. Change either, then run:
// npm run generate:keymap
// Actions are not stored here. The laptop decides what each key does.

#pragma once

#include <stdint.h>

namespace quickcast {

// HID usage pages, from the USB HID Usage Tables.
constexpr uint8_t kPageKeyboard = 0x07;
constexpr uint8_t kPageConsumer = 0x0C;

struct Button {
  const char *id;
  const char *name;
  uint8_t pin;        // GPIO number on the board it is built for
  uint8_t usagePage;  // kPageKeyboard or kPageConsumer
  uint16_t usage;     // HID usage ID on that page
  bool wake;          // wakes the remote from deep sleep
};

constexpr uint8_t kButtonCount = 15;

#ifndef QUICKCAST_DEV_BOARD

// Adafruit ESP32-S3 Feather, 4 MB Flash, 2 MB PSRAM, from config/keymap.json.
constexpr Button kButtons[kButtonCount] = {
  // id, name, GPIO, HID page, HID usage, wakes    // board label, key
  {"up", "Up", 18, kPageKeyboard, 0x68, true},                 // A0, F13
  {"down", "Down", 17, kPageKeyboard, 0x69, true},             // A1, F14
  {"left", "Left", 16, kPageKeyboard, 0x6A, true},             // A2, F15
  {"right", "Right", 15, kPageKeyboard, 0x6B, true},           // A3, F16
  {"ok", "OK", 14, kPageKeyboard, 0x6C, true},                 // A4, F17
  {"back", "Back", 8, kPageKeyboard, 0x6D, true},              // A5, F18
  {"home", "Home", 5, kPageKeyboard, 0x6E, true},              // D5, F19
  {"mouse", "Mouse", 36, kPageKeyboard, 0x6F, false},          // SCK, F20
  {"bookmark", "Bookmark", 6, kPageKeyboard, 0x70, true},      // D6, F21
  {"preset1", "Preset 1", 9, kPageKeyboard, 0x71, true},       // D9, F22
  {"preset2", "Preset 2", 10, kPageKeyboard, 0x72, true},      // D10, F23
  {"preset3", "Preset 3", 11, kPageKeyboard, 0x73, true},      // D11, F24
  {"playPause", "Play/Pause", 12, kPageConsumer, 0xCD, true},  // D12, Media_Play_Pause
  {"close", "Close", 38, kPageConsumer, 0x226, false},         // RX, Browser_Stop
  {"minimize", "Minimize", 39, kPageKeyboard, 0x48, false},    // TX, Pause
};

// GPIOs that wake the remote, for esp_sleep_enable_ext1_wakeup().
constexpr uint64_t kWakePinMask = 0x000000000007DF60ULL;

#else

// An ESP32 dev board on breadboards, built with QUICKCAST_DEV_BOARD. Its pins come from
// hardware/esp32-devkit-v1.json. It never sleeps, so no button wakes it.
constexpr Button kButtons[kButtonCount] = {
  // id, name, GPIO, HID page, HID usage, wakes    // board label, key
  {"up", "Up", 13, kPageKeyboard, 0x68, false},                 // D13, F13
  {"down", "Down", 14, kPageKeyboard, 0x69, false},             // D14, F14
  {"left", "Left", 27, kPageKeyboard, 0x6A, false},             // D27, F15
  {"right", "Right", 26, kPageKeyboard, 0x6B, false},           // D26, F16
  {"ok", "OK", 25, kPageKeyboard, 0x6C, false},                 // D25, F17
  {"back", "Back", 33, kPageKeyboard, 0x6D, false},             // D33, F18
  {"home", "Home", 32, kPageKeyboard, 0x6E, false},             // D32, F19
  {"mouse", "Mouse", 23, kPageKeyboard, 0x6F, false},           // D23, F20
  {"bookmark", "Bookmark", 22, kPageKeyboard, 0x70, false},     // D22, F21
  {"preset1", "Preset 1", 21, kPageKeyboard, 0x71, false},      // D21, F22
  {"preset2", "Preset 2", 19, kPageKeyboard, 0x72, false},      // D19, F23
  {"preset3", "Preset 3", 18, kPageKeyboard, 0x73, false},      // D18, F24
  {"playPause", "Play/Pause", 17, kPageConsumer, 0xCD, false},  // TX2, Media_Play_Pause
  {"close", "Close", 16, kPageConsumer, 0x226, false},          // RX2, Browser_Stop
  {"minimize", "Minimize", 4, kPageKeyboard, 0x48, false},      // D4, Pause
};

// GPIOs that wake the remote, for esp_sleep_enable_ext1_wakeup().
constexpr uint64_t kWakePinMask = 0x0000000000000000ULL;

#endif

}  // namespace quickcast
