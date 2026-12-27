// keymap.h
// Generated from config/keymap.json by tools/generate-keymap-h.mjs.
// Do not edit. Change config/keymap.json, then run: npm run generate:keymap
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
  uint8_t pin;        // ESP32-S3 GPIO number
  uint8_t usagePage;  // kPageKeyboard or kPageConsumer
  uint16_t usage;     // HID usage ID on that page
  bool wake;          // wakes the remote from deep sleep
};

constexpr uint8_t kButtonCount = 15;

constexpr Button kButtons[kButtonCount] = {
  // id, name, GPIO, HID page, HID usage, wakes    // board label, key
  {"up", "Up", 18, kPageKeyboard, 0x68, true},                    // A0, F13
  {"down", "Down", 17, kPageKeyboard, 0x69, true},                // A1, F14
  {"left", "Left", 16, kPageKeyboard, 0x6A, true},                // A2, F15
  {"right", "Right", 15, kPageKeyboard, 0x6B, true},              // A3, F16
  {"ok", "OK", 14, kPageKeyboard, 0x6C, true},                    // A4, F17
  {"back", "Back", 8, kPageKeyboard, 0x6D, true},                 // A5, F18
  {"home", "Home", 5, kPageKeyboard, 0x6E, true},                 // D5, F19
  {"mouse", "Mouse", 36, kPageKeyboard, 0x6F, false},             // SCK, F20
  {"bookmark", "Bookmark", 6, kPageKeyboard, 0x70, true},         // D6, F21
  {"preset1", "Preset 1", 9, kPageKeyboard, 0x71, true},          // D9, F22
  {"preset2", "Preset 2", 10, kPageKeyboard, 0x72, true},         // D10, F23
  {"preset3", "Preset 3", 11, kPageKeyboard, 0x73, true},         // D11, F24
  {"playPause", "Play/Pause", 12, kPageConsumer, 0xCD, true},     // D12, Media_Play_Pause
  {"volumeUp", "Volume up", 38, kPageConsumer, 0xE9, false},      // RX, Volume_Up
  {"volumeDown", "Volume down", 39, kPageConsumer, 0xEA, false},  // TX, Volume_Down
};

// GPIOs that wake the remote, for esp_sleep_enable_ext1_wakeup().
constexpr uint64_t kWakePinMask = 0x000000000007DF60ULL;

}  // namespace quickcast
