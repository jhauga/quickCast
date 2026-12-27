// Stand-in for ESP-IDF's driver/gpio.h: the GPIO number type.
#pragma once

typedef enum : int {
  GPIO_NUM_NC = -1,
  GPIO_NUM_0 = 0,
  GPIO_NUM_MAX = 49,
} gpio_num_t;
