// Stand-in for ESP-IDF's esp_sleep.h: deep sleep with ext1 wake, as main.cpp uses it.
// Deep sleep ends the emulated board's process. Waking starts a new one, which is
// what the chip does: it starts again from setup().
#pragma once

#include <stdint.h>

#include "driver/gpio.h"

typedef int esp_err_t;
#define ESP_OK 0

typedef enum {
  ESP_SLEEP_WAKEUP_UNDEFINED,
  ESP_SLEEP_WAKEUP_ALL,
  ESP_SLEEP_WAKEUP_EXT0,
  ESP_SLEEP_WAKEUP_EXT1,
  ESP_SLEEP_WAKEUP_TIMER,
} esp_sleep_wakeup_cause_t;

typedef enum {
  ESP_PD_DOMAIN_RTC_PERIPH,
  ESP_PD_DOMAIN_RTC_SLOW_MEM,
  ESP_PD_DOMAIN_RTC_FAST_MEM,
} esp_sleep_pd_domain_t;

typedef enum {
  ESP_PD_OPTION_OFF,
  ESP_PD_OPTION_ON,
  ESP_PD_OPTION_AUTO,
} esp_sleep_pd_option_t;

typedef enum {
  ESP_EXT1_WAKEUP_ANY_LOW = 0,
  ESP_EXT1_WAKEUP_ANY_HIGH = 1,
} esp_sleep_ext1_wakeup_mode_t;

esp_sleep_wakeup_cause_t esp_sleep_get_wakeup_cause();
uint64_t esp_sleep_get_ext1_wakeup_status();
esp_err_t esp_sleep_pd_config(esp_sleep_pd_domain_t domain, esp_sleep_pd_option_t option);
esp_err_t esp_sleep_enable_ext1_wakeup(uint64_t io_mask, esp_sleep_ext1_wakeup_mode_t level_mode);
[[noreturn]] void esp_deep_sleep_start();
