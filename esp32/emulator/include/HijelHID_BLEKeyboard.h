// Stand-in for HijelHID_BLEKeyboard 0.6.0: the Bluetooth keyboard. The methods main.cpp
// uses keep the library's signatures. Instead of radio, each report is written to the
// emulated board's output, marked "sent" while the laptop is connected and "dropped"
// otherwise, for the on-screen remote to pass on to Windows.
#pragma once

#include <stdint.h>

class HijelHID_BLEKeyboard {
 public:
  HijelHID_BLEKeyboard(const char *deviceName = "HijelHID KB", const char *manufacturer = "Hijel", uint8_t batteryLevel = 100);

  void begin();
  bool isPaired() const;
  void setBatteryLevel(uint8_t level);

  void press(uint8_t keycode, uint8_t modifiers = 0);
  void press(uint16_t usageId);
  void release(uint8_t keycode);
  void release(uint16_t usageId);
  void releaseAll();
  void tap(uint8_t keycode, uint8_t modifiers = 0, uint16_t delayMs = 0, uint16_t keyGap = 0);
  void tap(uint16_t usageId, uint16_t delayMs = 0, uint16_t keyGap = 0);

  void beforeSleep();

 private:
  const char *name_;
  const char *manufacturer_;
};
