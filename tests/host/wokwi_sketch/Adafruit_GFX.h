// Stand-in for the Adafruit GFX Library's Adafruit_GFX.h: only the calls the sketch makes,
// with the same names and signatures. Nothing is drawn. Each call is recorded with the box
// it covers, and characters printed one after another are recorded as one run of text, so
// a test can read the screen the way a person would.
#pragma once

#include <Arduino.h>

class Adafruit_GFX : public Print {
 public:
  Adafruit_GFX(int16_t w, int16_t h)
      : WIDTH(w), HEIGHT(h), _width(w), _height(h), cursor_x(0), cursor_y(0), textcolor(0xFFFF), textsize_x(1), textsize_y(1), rotation(0), runOpen(false) {}

  virtual void fillRect(int16_t x, int16_t y, int16_t w, int16_t h, uint16_t color) { shape("fillRect", x, y, w, h, color); }
  virtual void fillScreen(uint16_t color) { shape("fillScreen", 0, 0, _width, _height, color); }
  virtual void drawRect(int16_t x, int16_t y, int16_t w, int16_t h, uint16_t color) { shape("drawRect", x, y, w, h, color); }
  void drawCircle(int16_t x0, int16_t y0, int16_t r, uint16_t color) { shape("drawCircle", x0 - r, y0 - r, 2 * r + 1, 2 * r + 1, color); }
  void fillTriangle(int16_t x0, int16_t y0, int16_t x1, int16_t y1, int16_t x2, int16_t y2, uint16_t color) {
    const int left = least(x0, x1, x2), top = least(y0, y1, y2);
    shape("fillTriangle", left, top, most(x0, x1, x2) - left + 1, most(y0, y1, y2) - top + 1, color);
  }
  void drawRoundRect(int16_t x0, int16_t y0, int16_t w, int16_t h, int16_t, uint16_t color) { shape("drawRoundRect", x0, y0, w, h, color); }
  void fillRoundRect(int16_t x0, int16_t y0, int16_t w, int16_t h, int16_t, uint16_t color) { shape("fillRoundRect", x0, y0, w, h, color); }

  void setTextSize(uint8_t s) {
    textsize_x = textsize_y = s > 0 ? s : 1;
    runOpen = false;
  }
  void setCursor(int16_t x, int16_t y) {
    cursor_x = x;
    cursor_y = y;
    runOpen = false;
  }
  void setTextColor(uint16_t c) {
    textcolor = c;
    runOpen = false;
  }
  virtual void setRotation(uint8_t r) {
    rotation = r & 3;
    _width = (rotation & 1) ? HEIGHT : WIDTH;
    _height = (rotation & 1) ? WIDTH : HEIGHT;
    host::world().rotation = rotation;
    runOpen = false;
  }

  // One character is 6 pixels wide and 8 high, times the text size.
  virtual size_t write(uint8_t c) {
    if (c == '\r') return 1;
    if (c == '\n') {
      cursor_x = 0;
      cursor_y += 8 * textsize_y;
      runOpen = false;
      return 1;
    }
    std::vector<host::Draw> &draws = host::world().draws;
    if (!runOpen) {
      shape("text", cursor_x, cursor_y, 0, 8 * textsize_y, textcolor);
      runOpen = true;
    }
    draws.back().text += (char)c;
    draws.back().w += 6 * textsize_x;
    cursor_x += 6 * textsize_x;
    return 1;
  }

  int16_t width(void) const { return _width; }
  int16_t height(void) const { return _height; }

 protected:
  int16_t WIDTH, HEIGHT;    // the panel as it was made
  int16_t _width, _height;  // the screen as it is turned now
  int16_t cursor_x, cursor_y;
  uint16_t textcolor;
  uint8_t textsize_x, textsize_y;
  uint8_t rotation;

 private:
  bool runOpen;  // the last record is a run of text that the next character joins

  static int least(int a, int b, int c) { return a < b ? (a < c ? a : c) : (b < c ? b : c); }
  static int most(int a, int b, int c) { return a > b ? (a > c ? a : c) : (b > c ? b : c); }

  void shape(const char *name, int x, int y, int w, int h, uint16_t color) {
    host::World &world = host::world();
    const host::Draw draw = {name, x, y, w, h, color, std::string(), world.clockMs, _width, _height};
    world.draws.push_back(draw);
    runOpen = false;
  }
};
