// The emulated board: pins, clock, battery monitor, Bluetooth link and deep sleep, so the
// remote's real program, src/remote/main.cpp, runs unchanged on a desktop computer.
// It reads commands on standard input and writes what the program does on standard
// output, one line each. The on-screen remote and the tests both drive it this way.
// See esp32/emulator/README.md for every command, event and option.
#include <Arduino.h>
#include <Adafruit_LC709203F.h>
#include <Adafruit_MAX1704X.h>
#include <HijelHID_BLEKeyboard.h>
#include <Wire.h>
#include <driver/rtc_io.h>
#include <esp_sleep.h>

#include <chrono>
#include <condition_variable>
#include <cstdarg>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <deque>
#include <iostream>
#include <mutex>
#include <sstream>
#include <string>
#include <thread>

#ifdef _WIN32
// From winmm. windows.h is not included: its INPUT clashes with Arduino's.
extern "C" __declspec(dllimport) unsigned int __stdcall timeBeginPeriod(unsigned int period);
#endif

namespace {

constexpr int kPins = GPIO_NUM_MAX;
constexpr int kExitSleep = 3;
constexpr int kExitBadOption = 2;

enum class Gauge { None, Max17048, Lc709203f };

struct Board {
  // Set from the command line.
  bool stepClock = false;
  Gauge gauge = Gauge::Max17048;
  uint32_t connectDelayMs = 0;
  uint64_t wakeMask = 0;

  // Changed by commands.
  uint8_t level[kPins];  // what the outside world does to each pin: LOW while its button is pressed
  bool linkUp = true;    // the laptop is in range, with Bluetooth on
  float battery = 80.0f;

  // The program's side.
  uint8_t mode[kPins] = {};
  uint8_t written[kPins] = {};
  bool pullupInSleep[kPins] = {};
  bool begun = false;
  uint32_t linkSince = 0;  // when the link last came up, or the keyboard began
  int reportedPaired = -1;
  bool wakeSet = false;
  uint64_t sleepMask = 0;
  esp_sleep_ext1_wakeup_mode_t sleepMode = ESP_EXT1_WAKEUP_ANY_LOW;

  // The clock: real time plus skips, or advanced only by delay() in step mode.
  std::chrono::steady_clock::time_point start = std::chrono::steady_clock::now();
  uint64_t skippedMs = 0;
  uint64_t steppedMs = 0;
  uint64_t stepUntil = 0;

  // Commands, read on another thread.
  std::mutex lock;
  std::condition_variable arrived;
  std::deque<std::string> queue;
  bool inputClosed = false;
};

Board board;

uint32_t now() {
  if (board.stepClock) return static_cast<uint32_t>(board.steppedMs);
  const auto elapsed = std::chrono::duration_cast<std::chrono::milliseconds>(std::chrono::steady_clock::now() - board.start).count();
  return static_cast<uint32_t>(static_cast<uint64_t>(elapsed) + board.skippedMs);
}

void emit(const char *format, ...) {
  std::printf("%lu ", static_cast<unsigned long>(now()));
  va_list args;
  va_start(args, format);
  std::vprintf(format, args);
  va_end(args);
  std::printf("\n");
  std::fflush(stdout);
}

bool paired() { return board.begun && board.linkUp && now() - board.linkSince >= board.connectDelayMs; }
const char *reach() { return paired() ? "sent" : "dropped"; }

// ---- Commands ----

bool apply(const std::string &line) {
  std::istringstream in(line);
  std::string command;
  in >> command;
  if (command.empty()) return true;
  if (command == "pin") {
    int pin = -1;
    int value = -1;
    in >> pin >> value;
    if (pin < 0 || pin >= kPins || (value != 0 && value != 1)) {
      emit("error pin needs a GPIO from 0 to %d and 0 or 1: %s", kPins - 1, line.c_str());
    } else {
      board.level[pin] = static_cast<uint8_t>(value);
    }
  } else if (command == "link") {
    int value = -1;
    in >> value;
    const bool up = value == 1;
    if (up && !board.linkUp) board.linkSince = now();
    board.linkUp = up;
  } else if (command == "battery") {
    std::string value;
    in >> value;
    board.battery = value == "nan" ? NAN : static_cast<float>(std::atof(value.c_str()));
  } else if (command == "skip") {
    unsigned long ms = 0;
    in >> ms;
    if (board.stepClock) board.steppedMs += ms;
    else board.skippedMs += ms;
  } else if (command == "step") {
    unsigned long ms = 0;
    in >> ms;
    board.stepUntil = board.steppedMs + ms;
    return false;  // let the program run
  } else if (command == "quit") {
    std::fflush(stdout);
    std::_Exit(0);
  } else {
    emit("error unknown command: %s", line.c_str());
  }
  return true;
}

bool nextCommand(std::string &line, bool wait) {
  std::unique_lock<std::mutex> guard(board.lock);
  if (wait) board.arrived.wait(guard, [] { return !board.queue.empty() || board.inputClosed; });
  if (board.queue.empty()) {
    if (board.inputClosed) {
      std::fflush(stdout);
      std::_Exit(0);  // nobody is driving the board any more
    }
    return false;
  }
  line = board.queue.front();
  board.queue.pop_front();
  return true;
}

// Real clock: applies whatever has arrived. Step clock: once the step is used up, waits
// for commands until the next step.
void serviceCommands() {
  std::string line;
  if (!board.stepClock) {
    while (nextCommand(line, false)) apply(line);
    return;
  }
  while (board.steppedMs >= board.stepUntil) {
    nextCommand(line, true);
    apply(line);
  }
}

void readCommands() {
  std::string line;
  while (std::getline(std::cin, line)) {
    if (!line.empty() && line.back() == '\r') line.pop_back();
    std::lock_guard<std::mutex> guard(board.lock);
    board.queue.push_back(line);
    board.arrived.notify_one();
  }
  std::lock_guard<std::mutex> guard(board.lock);
  board.inputClosed = true;
  board.arrived.notify_one();
}

const char *modeName(uint8_t mode) {
  switch (mode) {
    case INPUT: return "input";
    case OUTPUT: return "output";
    case INPUT_PULLUP: return "input-pullup";
    default: return "other";
  }
}

void reportLink() {
  const int state = paired() ? 1 : 0;
  if (state != board.reportedPaired) {
    board.reportedPaired = state;
    emit("paired %d", state);
  }
}

void usage() {
  std::fprintf(stderr,
               "usage: quickcast-firmware [--clock real|step] [--gauge max17048|lc709203f|none]\n"
               "       [--battery <percent>] [--link 0|1] [--connect-delay <ms>]\n"
               "       [--wake-mask <hex>] [--low <gpio>]...\n");
}

}  // namespace

// ---- Arduino ----

void pinMode(uint8_t pin, uint8_t mode) {
  if (pin >= kPins) return;
  board.mode[pin] = mode;
  emit("mode %u %s", pin, modeName(mode));
}

void digitalWrite(uint8_t pin, uint8_t val) {
  if (pin >= kPins) return;
  board.written[pin] = val ? HIGH : LOW;
  emit("write %u %u", pin, board.written[pin]);
}

int digitalRead(uint8_t pin) {
  if (pin >= kPins) return LOW;
  if (board.mode[pin] == OUTPUT) return board.written[pin];
  // A pressed button joins the pin to GND. Otherwise the pull-up holds it high.
  return board.level[pin] == LOW ? LOW : (board.mode[pin] == INPUT_PULLUP ? HIGH : LOW);
}

unsigned long millis() { return now(); }

void delay(uint32_t ms) {
  if (board.stepClock) {
    board.steppedMs += ms;
  } else {
    std::this_thread::sleep_for(std::chrono::milliseconds(ms));
  }
  serviceCommands();
}

TwoWire Wire;

bool TwoWire::begin(int, int, uint32_t) {
  emit("i2c begin");
  return true;
}

// ---- Battery monitors ----

bool Adafruit_MAX17048::begin(TwoWire *) {
  const bool found = board.gauge == Gauge::Max17048;
  emit("gauge max17048 %s", found ? "found" : "missing");
  return found;
}

float Adafruit_MAX17048::cellPercent() { return board.battery; }

bool Adafruit_LC709203F::begin(TwoWire *) {
  const bool found = board.gauge == Gauge::Lc709203f;
  emit("gauge lc709203f %s", found ? "found" : "missing");
  return found;
}

float Adafruit_LC709203F::cellPercent() { return board.battery; }

bool Adafruit_LC709203F::setPackSize(lc709203_adjustment_t apa) {
  emit("gauge lc709203f pack 0x%02X", static_cast<unsigned>(apa));
  return true;
}

// ---- Bluetooth keyboard ----

HijelHID_BLEKeyboard::HijelHID_BLEKeyboard(const char *deviceName, const char *manufacturer, uint8_t)
    : name_(deviceName), manufacturer_(manufacturer) {}

void HijelHID_BLEKeyboard::begin() {
  board.begun = true;
  board.linkSince = now();
  emit("ble begin \"%s\" \"%s\"", name_, manufacturer_);
}

bool HijelHID_BLEKeyboard::isPaired() const {
  reportLink();
  return paired();
}

void HijelHID_BLEKeyboard::setBatteryLevel(uint8_t level) { emit("battery %u", level); }

void HijelHID_BLEKeyboard::press(uint8_t keycode, uint8_t) { emit("key down keyboard 0x%02X %s", keycode, reach()); }
void HijelHID_BLEKeyboard::press(uint16_t usageId) { emit("key down consumer 0x%02X %s", usageId, reach()); }
void HijelHID_BLEKeyboard::release(uint8_t keycode) { emit("key up keyboard 0x%02X %s", keycode, reach()); }
void HijelHID_BLEKeyboard::release(uint16_t usageId) { emit("key up consumer 0x%02X %s", usageId, reach()); }
void HijelHID_BLEKeyboard::releaseAll() { emit("key release-all %s", reach()); }
void HijelHID_BLEKeyboard::tap(uint8_t keycode, uint8_t, uint16_t, uint16_t) { emit("key tap keyboard 0x%02X %s", keycode, reach()); }
void HijelHID_BLEKeyboard::tap(uint16_t usageId, uint16_t, uint16_t) { emit("key tap consumer 0x%02X %s", usageId, reach()); }

void HijelHID_BLEKeyboard::beforeSleep() { emit("ble before-sleep"); }

// ---- Sleep ----

esp_err_t rtc_gpio_pullup_en(gpio_num_t gpio) {
  if (gpio >= 0 && gpio < kPins) board.pullupInSleep[gpio] = true;
  return ESP_OK;
}

esp_err_t rtc_gpio_pulldown_dis(gpio_num_t) { return ESP_OK; }
esp_err_t rtc_gpio_deinit(gpio_num_t) { return ESP_OK; }

esp_sleep_wakeup_cause_t esp_sleep_get_wakeup_cause() { return board.wakeMask ? ESP_SLEEP_WAKEUP_EXT1 : ESP_SLEEP_WAKEUP_UNDEFINED; }
uint64_t esp_sleep_get_ext1_wakeup_status() { return board.wakeMask; }
esp_err_t esp_sleep_pd_config(esp_sleep_pd_domain_t, esp_sleep_pd_option_t) { return ESP_OK; }

esp_err_t esp_sleep_enable_ext1_wakeup(uint64_t mask, esp_sleep_ext1_wakeup_mode_t mode) {
  board.wakeSet = true;
  board.sleepMask = mask;
  board.sleepMode = mode;
  return ESP_OK;
}

// The chip powers down and later starts again from setup(). Here the process ends, and
// whoever started it starts a new one with --wake-mask when a wake button is pressed.
void esp_deep_sleep_start() {
  if (!board.wakeSet) {
    emit("sleep forever");
  } else {
    std::string pullups;
    for (int pin = 0; pin < kPins; ++pin) {
      if (!board.pullupInSleep[pin]) continue;
      if (!pullups.empty()) pullups += ",";
      pullups += std::to_string(pin);
    }
    emit("sleep ext1 %s mask=0x%llX pullups=%s", board.sleepMode == ESP_EXT1_WAKEUP_ANY_LOW ? "any-low" : "any-high",
         static_cast<unsigned long long>(board.sleepMask), pullups.c_str());
  }
  std::fflush(stdout);
  std::_Exit(kExitSleep);
}

// ---- Start ----

int main(int argc, char **argv) {
  std::memset(board.level, HIGH, sizeof board.level);
  for (int i = 1; i < argc; ++i) {
    const std::string option = argv[i];
    const char *value = i + 1 < argc ? argv[i + 1] : nullptr;
    if (!value) {
      usage();
      return kExitBadOption;
    }
    ++i;
    if (option == "--clock" && (std::strcmp(value, "real") == 0 || std::strcmp(value, "step") == 0)) {
      board.stepClock = std::strcmp(value, "step") == 0;
    } else if (option == "--gauge") {
      if (std::strcmp(value, "max17048") == 0) board.gauge = Gauge::Max17048;
      else if (std::strcmp(value, "lc709203f") == 0) board.gauge = Gauge::Lc709203f;
      else if (std::strcmp(value, "none") == 0) board.gauge = Gauge::None;
      else return usage(), kExitBadOption;
    } else if (option == "--battery") {
      board.battery = std::strcmp(value, "nan") == 0 ? NAN : static_cast<float>(std::atof(value));
    } else if (option == "--link") {
      board.linkUp = std::strcmp(value, "1") == 0;
    } else if (option == "--connect-delay") {
      board.connectDelayMs = static_cast<uint32_t>(std::strtoul(value, nullptr, 10));
    } else if (option == "--wake-mask") {
      board.wakeMask = std::strtoull(value, nullptr, 16);
    } else if (option == "--low") {
      const int pin = std::atoi(value);
      if (pin < 0 || pin >= kPins) return usage(), kExitBadOption;
      board.level[pin] = LOW;
    } else {
      usage();
      return kExitBadOption;
    }
  }

#ifdef _WIN32
  timeBeginPeriod(1);  // delay(1) sleeps about 1 ms instead of a 15 ms scheduler tick
#endif
  std::thread(readCommands).detach();

  if (board.wakeMask) emit("boot ext1 mask=0x%llX", static_cast<unsigned long long>(board.wakeMask));
  else emit("boot power");
  setup();
  for (;;) loop();
}
