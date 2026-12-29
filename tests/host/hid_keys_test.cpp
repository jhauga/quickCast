// Checks esp32/emulator/include/hid_keys.h: every key the remote sends becomes a Windows
// key, and no two buttons become the same one.
// Build: g++ -std=c++11 -Wall -Wextra -Werror -Iesp32/include -Iesp32/emulator/include tests/host/hid_keys_test.cpp -o hid_keys_test
#include <cstdio>
#include <cstring>

#include "hid_keys.h"
#include "keymap.h"

using quickcast::kButtonCount;
using quickcast::kButtons;

int main() {
  int failures = 0;
  hid::WindowsKey keys[kButtonCount] = {};
  for (uint8_t i = 0; i < kButtonCount; ++i) {
    if (!hid::windowsKey(kButtons[i].usagePage, kButtons[i].usage, keys[i])) {
      std::printf("%s: no Windows key for usage 0x%02X\n", kButtons[i].name, kButtons[i].usage);
      ++failures;
      continue;
    }
    const bool media = kButtons[i].usagePage == quickcast::kPageConsumer;
    const bool pause = kButtons[i].usagePage == quickcast::kPageKeyboard && kButtons[i].usage == 0x48;
    if (keys[i].extended != media || keys[i].repeats != (!media && !pause)) {
      std::printf("%s: media keys are extended and sent once, keyboard keys repeat except Pause\n", kButtons[i].name);
      ++failures;
    }
    for (uint8_t k = 0; k < i; ++k) {
      if (keys[k].vk && keys[k].vk == keys[i].vk) {
        std::printf("%s and %s become the same Windows key\n", kButtons[k].name, kButtons[i].name);
        ++failures;
      }
    }
  }

  hid::WindowsKey key = {};
  if (!hid::windowsKey(hid::kPageKeyboard, 0x68, key) || key.vk != 0x7C || std::strcmp(key.name, "F13") != 0) {
    std::printf("F13 is not VK_F13\n");
    ++failures;
  }
  if (!hid::windowsKey(hid::kPageKeyboard, 0x73, key) || key.vk != 0x87 || std::strcmp(key.name, "F24") != 0) {
    std::printf("F24 is not VK_F24\n");
    ++failures;
  }
  if (!hid::windowsKey(hid::kPageKeyboard, 0x48, key) || key.vk != 0x13 || key.extended || key.repeats || std::strcmp(key.name, "Pause") != 0) {
    std::printf("Pause is not VK_PAUSE, sent once\n");
    ++failures;
  }
  if (!hid::windowsKey(hid::kPageConsumer, 0x226, key) || key.vk != 0xA9 || !key.extended || std::strcmp(key.name, "Browser_Stop") != 0) {
    std::printf("AC Stop is not VK_BROWSER_STOP\n");
    ++failures;
  }
  if (hid::windowsKey(hid::kPageKeyboard, 0x04, key) || hid::windowsKey(hid::kPageConsumer, 0x01, key)) {
    std::printf("a usage the remote never sends became a Windows key\n");
    ++failures;
  }
  std::printf(failures ? "hid_keys.h: %d problem(s)\n" : "hid_keys.h: OK\n", failures);
  return failures ? 1 : 0;
}
