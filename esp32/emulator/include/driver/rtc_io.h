// Stand-in for ESP-IDF's driver/rtc_io.h: the pull-ups kept on during deep sleep.
#pragma once

#include "driver/gpio.h"

typedef int esp_err_t;

esp_err_t rtc_gpio_pullup_en(gpio_num_t gpio_num);
esp_err_t rtc_gpio_pulldown_dis(gpio_num_t gpio_num);
esp_err_t rtc_gpio_deinit(gpio_num_t gpio_num);
