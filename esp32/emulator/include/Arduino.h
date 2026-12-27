// Stand-in for Arduino-ESP32's Arduino.h: only what src/remote/main.cpp uses, with the
// same names and signatures, so that file builds unchanged on a desktop computer.
// The emulated board behind these is in ../src/board.cpp.
#pragma once

#include <math.h>
#include <stdint.h>

#define LOW 0x0
#define HIGH 0x1

#define INPUT 0x01
#define OUTPUT 0x03
#define INPUT_PULLUP 0x05

// From variants/adafruit_feather_esp32s3/pins_arduino.h in Arduino-ESP32 3.3.12.
#define NEOPIXEL_POWER 21
#define I2C_POWER 7

void pinMode(uint8_t pin, uint8_t mode);
void digitalWrite(uint8_t pin, uint8_t val);
int digitalRead(uint8_t pin);

unsigned long millis();
void delay(uint32_t ms);

// The sketch's own functions.
void setup();
void loop();
