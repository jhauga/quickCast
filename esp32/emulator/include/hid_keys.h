// The Windows key for each HID usage the remote can send: what the laptop's Bluetooth
// keyboard driver turns a report into. Covers every key config/keymap.json allows. The
// values are Windows virtual-key codes, checked against windows.h in remote_window.cpp,
// and this header has no Windows include so the host tests can use it anywhere.
#pragma once

#include <stdint.h>

namespace hid {

struct WindowsKey {
  uint8_t vk;     // virtual-key code
  bool extended;  // sent with KEYEVENTF_EXTENDEDKEY, as media keys are
  bool repeats;   // Windows repeats it while held, as it does for keyboard keys
  const char *name;
};

constexpr uint8_t kPageKeyboard = 0x07;
constexpr uint8_t kPageConsumer = 0x0C;

// Returns false for a usage the remote never sends.
inline bool windowsKey(uint8_t page, uint16_t usage, WindowsKey &out) {
  static const char *const kFunctionNames[] = {"F13", "F14", "F15", "F16", "F17", "F18", "F19", "F20", "F21", "F22", "F23", "F24"};
  if (page == kPageKeyboard && usage >= 0x68 && usage <= 0x73) {
    out = {static_cast<uint8_t>(0x7C + (usage - 0x68)), false, true, kFunctionNames[usage - 0x68]};  // VK_F13 to VK_F24
    return true;
  }
  // Keyboard Pause has a make code and no break code (Microsoft's scan code table, in
  // "About Keyboard Input"), so Windows never repeats it.
  if (page == kPageKeyboard && usage == 0x48) {
    out = {0x13, false, false, "Pause"};  // VK_PAUSE
    return true;
  }
  if (page != kPageConsumer) return false;
  switch (usage) {
    case 0x226: out = {0xA9, true, false, "Browser_Stop"}; return true;    // AC Stop, VK_BROWSER_STOP
    case 0xCD: out = {0xB3, true, false, "Media_Play_Pause"}; return true;  // VK_MEDIA_PLAY_PAUSE
    case 0xE9: out = {0xAF, true, false, "Volume_Up"}; return true;         // VK_VOLUME_UP
    case 0xEA: out = {0xAE, true, false, "Volume_Down"}; return true;       // VK_VOLUME_DOWN
    case 0xE2: out = {0xAD, true, false, "Volume_Mute"}; return true;       // VK_VOLUME_MUTE
    default: return false;
  }
}

}  // namespace hid
