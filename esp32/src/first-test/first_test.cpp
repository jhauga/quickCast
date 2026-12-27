// First test on the bare board, before any button is wired (PLAN.md Phase 4).
// It proves that Windows sees F13, F24, Play/Pause and the battery level from this
// board and library. Press the board's Boot button: the remote sends F13, then F24,
// then Play/Pause. Progress is printed to the serial monitor at 115200 baud.
#include <Arduino.h>
#include <Wire.h>

#include <Adafruit_LC709203F.h>
#include <Adafruit_MAX1704X.h>
#include <HijelHID_BLEKeyboard.h>

#include "remote_logic.h"

using namespace quickcast;

namespace {

// The Boot button: GPIO 0, the BOOT0 signal in Adafruit's board file.
constexpr uint8_t kBootPin = 0;

HijelHID_BLEKeyboard keyboard("quickCast Test", "quickCast");
Adafruit_MAX17048 max17048;
Adafruit_LC709203F lc709203f;
const char* gaugeName = "none";
Debouncer boot;
uint32_t lastBattery = 0;

float readBattery() {
  if (strcmp(gaugeName, "MAX17048") == 0) return max17048.cellPercent();
  if (strcmp(gaugeName, "LC709203F") == 0) return lc709203f.cellPercent();
  return NAN;
}

}  // namespace

void setup() {
  Serial.begin(115200);
  pinMode(NEOPIXEL_POWER, OUTPUT);
  digitalWrite(NEOPIXEL_POWER, LOW);
  pinMode(I2C_POWER, OUTPUT);
  digitalWrite(I2C_POWER, HIGH);
  pinMode(kBootPin, INPUT_PULLUP);
  boot.reset(digitalRead(kBootPin) == LOW, millis());

  Wire.begin();
  if (max17048.begin()) {
    gaugeName = "MAX17048";
  } else if (lc709203f.begin()) {
    gaugeName = "LC709203F";
    lc709203f.setPackSize(LC709203F_APA_500MAH);
  }

  keyboard.setLogLevel(HIDLogLevel::Normal);
  keyboard.begin();
  Serial.printf("quickCast first test. Battery monitor: %s\n", gaugeName);
  Serial.println("Pair \"quickCast Test\" in Windows, then press the Boot button.");
}

void loop() {
  const uint32_t now = millis();
  if (boot.update(digitalRead(kBootPin) == LOW, now) == Edge::Pressed) {
    if (!keyboard.isPaired()) {
      Serial.println("Not connected yet: pair \"quickCast Test\" in Windows first.");
    } else {
      Serial.println("Sending F13");
      keyboard.tap(static_cast<uint8_t>(KEY_F13));
      delay(400);
      Serial.println("Sending F24");
      keyboard.tap(static_cast<uint8_t>(KEY_F24));
      delay(400);
      Serial.println("Sending Play/Pause");
      keyboard.tap(static_cast<uint16_t>(MEDIA_PLAY_PAUSE));
    }
  }

  if (now - lastBattery >= 10000) {
    lastBattery = now;
    const float percent = readBattery();
    const uint8_t level = batteryLevel(percent);
    Serial.printf("Battery: %s %.1f%% -> reporting %u\n", gaugeName, percent, level);
    if (level && keyboard.isPaired()) keyboard.setBatteryLevel(level);
  }
  delay(2);
}
