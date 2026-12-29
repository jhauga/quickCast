// The quickCast remote: 15 buttons sent to the laptop as Bluetooth keyboard keys.
// Pins and keys come from include/keymap.h, generated from config/keymap.json.
// What each key does is decided on the laptop, never here.
//
// Built with QUICKCAST_DEV_BOARD, it is the same remote on an ESP32 dev board on
// breadboards, with that board's pins from keymap.h. USB powers that board, so it has
// no battery monitor and no power switches, and it never sleeps.
#include <Arduino.h>
#include <driver/rtc_io.h>
#include <esp_sleep.h>

#ifndef QUICKCAST_DEV_BOARD
#include <Wire.h>

#include <Adafruit_LC709203F.h>
#include <Adafruit_MAX1704X.h>
#endif
#include <HijelHID_BLEKeyboard.h>

#include "keymap.h"
#include "remote_logic.h"

using namespace quickcast;

namespace {

HijelHID_BLEKeyboard keyboard("quickCast Remote", "quickCast");

#ifndef QUICKCAST_DEV_BOARD
// The board has one of two battery monitor chips. See hardware/power.md.
enum class Gauge : uint8_t { None, Max17048, Lc709203f };
Adafruit_MAX17048 max17048;
Adafruit_LC709203F lc709203f;
Gauge gauge = Gauge::None;
#endif

Debouncer debouncers[kButtonCount];
bool sent[kButtonCount] = {};  // a press was sent and its release is still owed
int pendingWake = -1;          // the button that woke the remote, sent once connected
bool wasPaired = false;
uint32_t lastActivity = 0;
#ifndef QUICKCAST_DEV_BOARD
uint32_t lastBattery = 0;
#endif

void sendKey(const Button& button, bool down) {
  if (button.usagePage == kPageConsumer) {
    const uint16_t usage = button.usage;
    if (down) keyboard.press(usage);
    else keyboard.release(usage);
  } else {
    const uint8_t usage = static_cast<uint8_t>(button.usage);
    if (down) keyboard.press(usage);
    else keyboard.release(usage);
  }
}

void tapKey(const Button& button) {
  if (button.usagePage == kPageConsumer) keyboard.tap(static_cast<uint16_t>(button.usage));
  else keyboard.tap(static_cast<uint8_t>(button.usage));
}

// Never leave a key down on the laptop: called when the connection drops and before sleep.
void releaseAllKeys() {
  keyboard.releaseAll();
  for (bool& owed : sent) owed = false;
}

#ifndef QUICKCAST_DEV_BOARD
void findGauge() {
  if (max17048.begin()) {
    gauge = Gauge::Max17048;
  } else if (lc709203f.begin()) {
    gauge = Gauge::Lc709203f;
    // The nearest size the library offers to the 400 mAh battery.
    lc709203f.setPackSize(LC709203F_APA_500MAH);
  }
}

void reportBattery(uint32_t now) {
  lastBattery = now;
  float percent = NAN;
  if (gauge == Gauge::Max17048) percent = max17048.cellPercent();
  else if (gauge == Gauge::Lc709203f) percent = lc709203f.cellPercent();
  const uint8_t level = batteryLevel(percent);
  if (level) keyboard.setBatteryLevel(level);
}

// Deep sleep until one of the 12 wake buttons is pressed. A press joins the pin to GND,
// so the pins wake on low, with the internal pull-ups kept on during sleep, as in
// ESP-IDF's deep sleep example for ext1 wake without external resistors.
void goToSleep() {
  releaseAllKeys();
  keyboard.beforeSleep();
  delay(100);  // lets the release reach the laptop

  digitalWrite(NEOPIXEL_POWER, LOW);
  digitalWrite(I2C_POWER, LOW);

  for (const Button& button : kButtons) {
    if (!button.wake) continue;
    const gpio_num_t pin = static_cast<gpio_num_t>(button.pin);
    rtc_gpio_pulldown_dis(pin);
    rtc_gpio_pullup_en(pin);
  }
  esp_sleep_pd_config(ESP_PD_DOMAIN_RTC_PERIPH, ESP_PD_OPTION_ON);
  esp_sleep_enable_ext1_wakeup(kWakePinMask, ESP_EXT1_WAKEUP_ANY_LOW);
  esp_deep_sleep_start();
}
#endif

}  // namespace

void setup() {
#ifndef QUICKCAST_DEV_BOARD
  // The NeoPixel is not used. I2C power feeds the battery monitor's bus.
  pinMode(NEOPIXEL_POWER, OUTPUT);
  digitalWrite(NEOPIXEL_POWER, LOW);
  pinMode(I2C_POWER, OUTPUT);
  digitalWrite(I2C_POWER, HIGH);
#endif

  const bool wokeByButton = esp_sleep_get_wakeup_cause() == ESP_SLEEP_WAKEUP_EXT1;
  const uint64_t wakeMask = wokeByButton ? esp_sleep_get_ext1_wakeup_status() : 0;

  for (const Button& button : kButtons) {
    // Wake pins come back from sleep as RTC pins. Hand them back to the normal GPIO driver.
    if (button.wake) rtc_gpio_deinit(static_cast<gpio_num_t>(button.pin));
    pinMode(button.pin, INPUT_PULLUP);
  }
  delay(5);

  const uint32_t now = millis();
  for (uint8_t i = 0; i < kButtonCount; ++i) debouncers[i].reset(digitalRead(kButtons[i].pin) == LOW, now);
  pendingWake = wakeButton(kButtons, kButtonCount, wakeMask);

#ifndef QUICKCAST_DEV_BOARD
  Wire.begin();
  findGauge();
#endif

  keyboard.begin();
  lastActivity = now;
}

void loop() {
  const uint32_t now = millis();
  const bool paired = keyboard.isPaired();

  if (wasPaired && !paired) releaseAllKeys();
  if (paired && !wasPaired) {
#ifndef QUICKCAST_DEV_BOARD
    reportBattery(now);
#endif
    if (pendingWake >= 0) {
      tapKey(kButtons[pendingWake]);
      pendingWake = -1;
      lastActivity = now;
    }
  }
  wasPaired = paired;

  bool anyHeld = false;
  for (uint8_t i = 0; i < kButtonCount; ++i) {
    const Button& button = kButtons[i];
    const Edge edge = debouncers[i].update(digitalRead(button.pin) == LOW, now);
    if (edge != Edge::None) lastActivity = now;
    if (edge == Edge::Pressed && paired) {
      sendKey(button, true);
      sent[i] = true;
    } else if (edge == Edge::Released && sent[i]) {
      sendKey(button, false);
      sent[i] = false;
    }
    anyHeld = anyHeld || debouncers[i].pressed();
  }

#ifndef QUICKCAST_DEV_BOARD
  if (paired && now - lastBattery >= kBatteryEveryMs) reportBattery(now);
  if (shouldSleep(now, lastActivity, anyHeld)) goToSleep();
#else
  (void)anyHeld;  // a dev board never sleeps
#endif
  delay(1);
}
