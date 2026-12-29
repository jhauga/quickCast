// quickCast remote: Wokwi simulation
//
// Real in this sketch:    the 15 buttons, their GPIO numbers, and the key each one sends.
// Pretend in this sketch: the screen (it plays the laptop and the TV, and stays dark
//                         until Home is pressed), the small light (it blinks when the
//                         pretend laptop receives a key), the battery slider, the
//                         20 second sleep timer, and Bluetooth (each key is printed to
//                         the Serial Monitor in place of being sent).
//
// The program for the real remote is a different, smaller file with no screen code.

#include <Arduino.h>
#include <SPI.h>
#include <Adafruit_GFX.h>
#include <Adafruit_ILI9341.h>

// ---------------------------------------------------------------------------
// The real remote: 15 buttons. A press joins the button's GPIO pin to GND.
// ---------------------------------------------------------------------------
enum ButtonId {
  B_UP, B_DOWN, B_LEFT, B_RIGHT, B_OK, B_BACK, B_HOME, B_MOUSE, B_BOOKMARK,
  B_PRESET1, B_PRESET2, B_PRESET3, B_PLAY, B_CLOSE, B_MINIMIZE, BUTTON_COUNT
};

struct Button {
  const char *name;
  uint8_t pin;
  const char *key;          // what the real remote sends over Bluetooth
  bool wakes;               // can this button wake the remote from sleep?
  bool down;
  bool raw;
  bool ignored;
  unsigned long changedAt;
};

Button buttons[BUTTON_COUNT] = {
  {"Up",          18, "F13",               true,  false, false, false, 0},
  {"Down",        17, "F14",               true,  false, false, false, 0},
  {"Left",        16, "F15",               true,  false, false, false, 0},
  {"Right",       15, "F16",               true,  false, false, false, 0},
  {"OK",          14, "F17",               true,  false, false, false, 0},
  {"Back",         8, "F18",               true,  false, false, false, 0},
  {"Home",         5, "F19",               true,  false, false, false, 0},
  {"Mouse",       36, "F20",               false, false, false, false, 0},
  {"Bookmark",     6, "F21",               true,  false, false, false, 0},
  {"Preset 1",     9, "F22",               true,  false, false, false, 0},
  {"Preset 2",    10, "F23",               true,  false, false, false, 0},
  {"Preset 3",    11, "F24",               true,  false, false, false, 0},
  {"Play/Pause",  12, "Media play/pause",  true,  false, false, false, 0},
  {"Close",       38, "Browser stop",      false, false, false, false, 0},
  {"Minimize",    39, "Pause",             false, false, false, false, 0},
};

const unsigned long DEBOUNCE_MS = 25;       // ignore contact bounce shorter than this
const unsigned long HOLD_MS = 2000;         // holding Home this long disconnects the TV
const unsigned long SLEEP_AFTER_MS = 20000; // pretend: the real remote waits about 5 minutes

// ---------------------------------------------------------------------------
// Pretend parts: a small screen that plays the laptop and TV, a light that blinks
// when the pretend laptop receives a key, and a slider that plays the battery.
// None of them is part of the real remote. The screen is dark until Home is pressed.
// ---------------------------------------------------------------------------
const int TV_SCK = 21, TV_MOSI = 40, TV_DC = 41, TV_CS = 42;
const int BATTERY_SLIDER = 7;
const int LAPTOP_LED = 2;
const unsigned long BLINK_MS = 150;  // the light is on this long, then off at least this long

Adafruit_ILI9341 tv(&SPI, TV_DC, TV_CS, -1);

const uint16_t C_BLACK = 0x0000, C_WHITE = 0xFFFF, C_BAR = 0x2104, C_BG = 0x10A2;
const uint16_t C_DIM = 0x8410, C_RED = 0xC000, C_GREEN = 0x0580, C_BLUE = 0x02B5;
const uint16_t C_PAGE = 0x18E3, C_ACCENT = 0xFFE0;

// S_OFF: the screen is black. S_WAKING: Home was pressed, the light is blinking and the
// screen is still black. Every screen after those two is lit.
enum Screen { S_OFF, S_WAKING, S_CONNECTING, S_HOME, S_PLAYER, S_BOOKMARKS, S_PRESETS, S_PRESET_RUN, S_SETTINGS };

const char *TILE_NAMES[6] = {"Netflix", "YouTube", "Bookmarks", "Presets", "Settings", "Disconnect"};
const uint16_t TILE_COLORS[6] = {0xC000, 0xFA20, 0x02B5, 0x0520, 0x630C, 0x8010};
const char *PRESET_NAMES[3] = {"Movie night", "Cartoons", "Music"};
const char *PRESET_STEPS[4] = {"Open browser", "Open bookmark", "Subtitles on", "Full screen"};
const int EPISODE_SECONDS = 42 * 60;

Screen screen = S_OFF;
bool tvConnected = false, mouseMode = false, playing = false, asleep = false, homeHoldDone = false;
bool ledOn = false;
int selected = 0, listIndex = 0, volume = 6, mouseSpeed = 3, batteryPercent = 0;
int playSeconds = 0, presetStep = 0, presetNumber = 1;
int bookmarks[5] = {754, 0, 0, 0, 0};
int bookmarkCount = 1;
int pointerX = 160, pointerY = 130;
const char *playerTitle = "Netflix";
unsigned long now = 0;  // millis() when this pass of loop() began. Every timer is set from it.
unsigned long lastActivity = 0, stateTimer = 0, lastSecond = 0, lastMove = 0;
unsigned long lastBattery = 0, lastAnimation = 0, homeDownAt = 0;
unsigned long ledChangedAt = 0, blinksAsked = 0, blinksShown = 0, wakeAfterBlink = 0;

void drawScreen();

void laptop(const char *what) {
  Serial.print("  [laptop] ");
  Serial.println(what);
}

// ---------------------------------------------------------------------------
// The pretend laptop's light. It blinks once for every key the remote sends, and
// three more times when Home turns the screen on. Blinks asked for close together
// are shown one after another, never merged, and nothing here waits.
// ---------------------------------------------------------------------------
void updateLaptopLed() {
  if (now - ledChangedAt < BLINK_MS) return;  // every on and every off lasts this long
  if (ledOn) {
    ledOn = false;
    blinksShown++;
  } else if (blinksShown != blinksAsked) {
    ledOn = true;
  } else {
    return;
  }
  ledChangedAt = now;
  digitalWrite(LAPTOP_LED, ledOn ? HIGH : LOW);
}

void blinkLaptopLed(unsigned long times) {
  blinksAsked += times;
  updateLaptopLed();  // starts at once when the light is free
}

// Dark means black: while this is true nothing is drawn on the screen. drawStatusBar()
// and footer() check it themselves, so their callers do not have to.
bool screenDark() {
  return screen == S_OFF || screen == S_WAKING;
}

// ---------------------------------------------------------------------------
// Drawing on the pretend screen (320 x 240 pixels)
// ---------------------------------------------------------------------------
void footer(const char *text) {
  if (screenDark()) return;
  tv.fillRect(0, 218, 320, 22, C_BAR);
  tv.setTextSize(2);
  tv.setTextColor(C_WHITE);
  tv.setCursor(4, 221);
  tv.print(text);
}

void clearMain(uint16_t color) {
  tv.fillRect(0, 24, 320, 194, color);
}

void title(const char *text) {
  tv.setTextSize(2);
  tv.setTextColor(C_WHITE);
  tv.setCursor(12, 32);
  tv.print(text);
}

void center(const char *text, int y) {
  tv.setTextSize(2);
  tv.setTextColor(C_WHITE);
  tv.setCursor((320 - (int)strlen(text) * 12) / 2, y);
  tv.print(text);
}

void printTime(int seconds) {
  int m = seconds / 60, s = seconds % 60;
  if (m < 10) tv.print('0');
  tv.print(m);
  tv.print(':');
  if (s < 10) tv.print('0');
  tv.print(s);
}

void drawStatusBar() {
  if (screenDark()) return;
  tv.fillRect(0, 0, 320, 24, C_BAR);
  tv.setTextSize(2);
  tv.setTextColor(tvConnected ? C_GREEN : C_DIM);
  tv.setCursor(4, 4);
  tv.print(tvConnected ? "TV on" : "TV off");
  if (mouseMode) {
    tv.setTextColor(C_ACCENT);
    tv.setCursor(88, 4);
    tv.print("MOUSE");
  }
  tv.setTextColor(asleep ? C_DIM : C_WHITE);
  tv.setCursor(164, 4);
  tv.print(asleep ? "asleep" : "awake");
  tv.setTextColor(C_WHITE);
  tv.setCursor(260, 4);
  tv.print(batteryPercent);
  tv.print('%');
}

void drawTile(int i) {
  int x = 8 + (i % 2) * 156, y = 30 + (i / 2) * 62;
  tv.fillRoundRect(x, y, 148, 56, 6, TILE_COLORS[i]);
  if (i == selected) {
    for (int k = 0; k < 3; k++) tv.drawRoundRect(x + k, y + k, 148 - 2 * k, 56 - 2 * k, 6, C_WHITE);
  }
  tv.setTextSize(2);
  tv.setTextColor(C_WHITE);
  tv.setCursor(x + (148 - (int)strlen(TILE_NAMES[i]) * 12) / 2, y + 20);
  tv.print(TILE_NAMES[i]);
}

void drawPlayState() {
  tv.fillRect(130, 62, 60, 52, C_BG);
  if (playing) {
    tv.fillTriangle(142, 66, 142, 110, 182, 88, C_WHITE);
  } else {
    tv.fillRect(142, 66, 12, 44, C_WHITE);
    tv.fillRect(166, 66, 12, 44, C_WHITE);
  }
  tv.fillRect(12, 122, 296, 16, C_BG);
  tv.setTextSize(2);
  tv.setTextColor(C_DIM);
  tv.setCursor(playing ? 118 : 124, 122);
  tv.print(playing ? "Playing" : "Paused");
}

void drawProgress() {
  int filled = (int)((long)playSeconds * 296 / EPISODE_SECONDS);
  tv.fillRect(12, 146, 296, 8, C_DIM);
  tv.fillRect(12, 146, filled, 8, C_RED);
  tv.fillRect(12, 162, 180, 16, C_BG);
  tv.setTextSize(2);
  tv.setTextColor(C_WHITE);
  tv.setCursor(12, 162);
  printTime(playSeconds);
  tv.print('/');
  printTime(EPISODE_SECONDS);
}

void drawVolume() {
  tv.fillRect(212, 162, 96, 16, C_BG);
  tv.setTextSize(2);
  tv.setTextColor(C_WHITE);
  tv.setCursor(212, 162);
  tv.print("Vol ");
  tv.print(volume);
}

void startRow(int row, bool chosen) {
  int y = 60 + row * 26;
  tv.fillRect(8, y - 4, 304, 24, chosen ? C_BLUE : C_BG);
  tv.setTextSize(2);
  tv.setTextColor(C_WHITE);
  tv.setCursor(14, y);
}

void drawBookmarkRow(int i) {
  startRow(i, i == listIndex);
  tv.print("Netflix at ");
  printTime(bookmarks[i]);
}

void drawPresetRow(int i) {
  startRow(i, i == listIndex);
  tv.print(i + 1);
  tv.print("  ");
  tv.print(PRESET_NAMES[i]);
}

void drawPresetSteps() {
  for (int i = 0; i < 4; i++) {
    startRow(i, false);
    tv.setTextColor(i < presetStep ? C_GREEN : C_DIM);
    tv.print(i < presetStep ? "done " : "...  ");
    tv.print(PRESET_STEPS[i]);
  }
}

void drawMouseSpeed() {
  startRow(2, true);
  tv.print("Mouse speed: ");
  tv.print(mouseSpeed);
}

void drawPointer(uint16_t color) {
  tv.fillTriangle(pointerX, pointerY, pointerX, pointerY + 14, pointerX + 10, pointerY + 10, color);
}

void movePointer(int dx, int dy) {
  drawPointer(C_PAGE);
  pointerX = constrain(pointerX + dx, 10, 304);
  pointerY = constrain(pointerY + dy, 56, 200);
  drawPointer(C_WHITE);
}

void drawScreen() {
  if (screenDark()) {
    tv.fillScreen(C_BLACK);  // the whole screen, status bar and footer included
    return;
  }
  drawStatusBar();
  if (mouseMode) {
    clearMain(C_PAGE);
    title("Mouse mode");
    drawPointer(C_WHITE);
    footer("OK clicks  Back: leave");
    return;
  }
  switch (screen) {
    case S_OFF:
    case S_WAKING:
      break;  // dark: filled with black above
    case S_CONNECTING:
      clearMain(C_BLACK);
      center("Connecting to last TV", 90);
      tv.drawRect(40, 130, 240, 16, C_WHITE);
      footer("Please wait");
      break;
    case S_HOME:
      clearMain(C_BG);
      for (int i = 0; i < 6; i++) drawTile(i);
      footer("OK opens. Hold Home: off");
      break;
    case S_PLAYER:
      clearMain(C_BG);
      title(playerTitle);
      drawPlayState();
      drawProgress();
      drawVolume();
      tv.setTextColor(C_DIM);
      tv.setCursor(12, 188);
      tv.print("Subtitles on");
      footer("OK: pause  Back: Home");
      break;
    case S_BOOKMARKS:
      clearMain(C_BG);
      title("Bookmarks");
      for (int i = 0; i < bookmarkCount; i++) drawBookmarkRow(i);
      footer("OK opens  Back: Home");
      break;
    case S_PRESETS:
      clearMain(C_BG);
      title("Presets");
      for (int i = 0; i < 3; i++) drawPresetRow(i);
      footer("OK runs it  Back: Home");
      break;
    case S_PRESET_RUN:
      clearMain(C_BG);
      title(PRESET_NAMES[presetNumber - 1]);
      drawPresetSteps();
      footer("Running preset");
      break;
    case S_SETTINGS:
      clearMain(C_BG);
      title("Settings");
      startRow(0, false);
      tv.print("Display: Automatic");
      startRow(1, false);
      tv.print("Then show: Home");
      drawMouseSpeed();
      footer("Left/Right: mouse speed");
      break;
  }
}

// ---------------------------------------------------------------------------
// The pretend laptop: what each key does. On the real system this logic lives
// on the laptop, never in the remote.
// ---------------------------------------------------------------------------
void goHome() {
  screen = S_HOME;
  mouseMode = false;
  drawScreen();
}

void startPlayer(const char *name, int atSeconds) {
  playerTitle = name;
  playSeconds = atSeconds;
  playing = true;
  mouseMode = false;
  screen = S_PLAYER;
  lastSecond = now;
  drawScreen();
}

void startConnecting() {
  screen = S_CONNECTING;
  stateTimer = now;
  laptop("connect to the TV used last");
  drawScreen();
}

// Home was pressed while the screen was dark, and the pretend laptop heard it. Its light
// blinks three times with the screen still black. loop() turns the screen on after that.
void startWaking() {
  screen = S_WAKING;
  laptop("heard Home, turning the screen on");
  blinkLaptopLed(3);
  wakeAfterBlink = blinksAsked;  // blinks asked for later do not hold the screen back
}

void disconnectTv() {
  tvConnected = false;
  playing = false;
  mouseMode = false;
  screen = S_OFF;
  laptop("disconnect from the TV");
  drawScreen();
}

void startPreset(int number) {
  presetNumber = number;
  presetStep = 0;
  mouseMode = false;
  screen = S_PRESET_RUN;
  stateTimer = now;
  laptop("run a preset");
  drawScreen();
}

void togglePlay() {
  playing = !playing;
  lastSecond = now;
  laptop(playing ? "play" : "pause");
  drawPlayState();
}

void changeVolume(int by) {
  volume = constrain(volume + by, 0, 10);
  laptop(by > 0 ? "volume up" : "volume down");
  if (screen == S_PLAYER && !mouseMode) {
    drawVolume();
  } else {
    char line[27];
    snprintf(line, sizeof(line), "Volume %d of 10", volume);
    footer(line);
  }
}

// Minimize and Close act on the window in front of quickCast, here the pretend video,
// then show quickCast's Home. On quickCast's own screen they only say so.
bool otherWindowInFront() {
  if (screen == S_PLAYER) return true;
  footer("For other windows only");
  return false;
}

void minimizeWindow() {
  if (!otherWindowInFront()) return;
  bool wasPlaying = playing;
  if (playing) {
    playing = false;
    laptop("pause the video");
  }
  laptop("minimize the window, show quickCast Home");
  goHome();
  footer(wasPlaying ? "Minimized, paused" : "Minimized");
}

void closeWindow() {
  if (!otherWindowInFront()) return;
  playing = false;
  laptop("close the window, show quickCast Home");
  goHome();
  footer("Closed the window");
}

void saveBookmark() {
  if (screen != S_PLAYER || mouseMode) {
    footer("Open a video first");
    return;
  }
  if (bookmarkCount < 5) bookmarkCount++;
  bookmarks[bookmarkCount - 1] = playSeconds;
  laptop("save this page as a bookmark");
  footer("Bookmark saved");
}

void openTile() {
  switch (selected) {
    case 0: laptop("open Netflix in the browser"); startPlayer("Netflix", 0); break;
    case 1: laptop("open YouTube in the browser"); startPlayer("YouTube", 0); break;
    case 2: listIndex = 0; screen = S_BOOKMARKS; drawScreen(); break;
    case 3: listIndex = 0; screen = S_PRESETS; drawScreen(); break;
    case 4: screen = S_SETTINGS; drawScreen(); break;
    default: disconnectTv(); break;
  }
}

void moveList(int by, int count, bool bookmarkList) {
  int was = listIndex;
  listIndex = constrain(listIndex + by, 0, count - 1);
  if (listIndex == was) return;
  if (bookmarkList) {
    drawBookmarkRow(was);
    drawBookmarkRow(listIndex);
  } else {
    drawPresetRow(was);
    drawPresetRow(listIndex);
  }
}

void homeTapped() {
  if (screen == S_WAKING || screen == S_CONNECTING) return;  // already on its way
  if (!tvConnected) {
    startWaking();
  } else {
    laptop("show quickCast Home");
    goHome();
  }
}

void handlePress(int b) {
  if (b == B_HOME) return;  // Home is decided when it is released or held
  if (screen == S_WAKING || screen == S_CONNECTING || screen == S_PRESET_RUN) return;
  if (!tvConnected) {  // the screen is dark, so the hint goes to the Serial Monitor
    laptop("the TV is off. Press Home to turn it on");
    return;
  }

  // Buttons that mean the same thing on every screen
  switch (b) {
    case B_MOUSE:
      mouseMode = !mouseMode;
      laptop(mouseMode ? "mouse mode on" : "mouse mode off");
      drawScreen();
      return;
    case B_MINIMIZE: minimizeWindow(); return;
    case B_CLOSE: closeWindow(); return;
    case B_PRESET1: startPreset(1); return;
    case B_PRESET2: startPreset(2); return;
    case B_PRESET3: startPreset(3); return;
    case B_BOOKMARK: saveBookmark(); return;
    case B_PLAY:
      if (screen == S_PLAYER && !mouseMode) togglePlay();
      else footer("Nothing is playing");
      return;
    default: break;
  }

  if (mouseMode) {  // the arrows are read while held, in loop()
    if (b == B_OK) {
      laptop("left click");
      tv.drawCircle(pointerX, pointerY, 9, C_ACCENT);
      drawPointer(C_WHITE);
    }
    if (b == B_BACK) {
      mouseMode = false;
      laptop("mouse mode off");
      drawScreen();
    }
    return;
  }

  switch (screen) {
    case S_HOME: {
      int was = selected;
      if (b == B_UP && selected >= 2) selected -= 2;
      else if (b == B_DOWN && selected <= 3) selected += 2;
      else if (b == B_LEFT && selected % 2 == 1) selected -= 1;
      else if (b == B_RIGHT && selected % 2 == 0) selected += 1;
      if (selected != was) {
        drawTile(was);
        drawTile(selected);
      }
      if (b == B_OK) openTile();
      if (b == B_BACK) footer("Already on Home");
      break;
    }
    case S_PLAYER:
      if (b == B_LEFT || b == B_RIGHT) {
        playSeconds = constrain(playSeconds + (b == B_RIGHT ? 10 : -10), 0, EPISODE_SECONDS);
        laptop(b == B_RIGHT ? "skip forward 10 seconds" : "skip back 10 seconds");
        drawProgress();
      }
      if (b == B_UP) changeVolume(1);
      if (b == B_DOWN) changeVolume(-1);
      if (b == B_OK) togglePlay();
      if (b == B_BACK) {
        playing = false;
        laptop("leave the video, show quickCast Home");
        goHome();
      }
      break;
    case S_BOOKMARKS:
      if (b == B_UP) moveList(-1, bookmarkCount, true);
      if (b == B_DOWN) moveList(1, bookmarkCount, true);
      if (b == B_OK) {
        laptop("open the bookmarked page");
        startPlayer("Netflix", bookmarks[listIndex]);
      }
      if (b == B_BACK) goHome();
      break;
    case S_PRESETS:
      if (b == B_UP) moveList(-1, 3, false);
      if (b == B_DOWN) moveList(1, 3, false);
      if (b == B_OK) startPreset(listIndex + 1);
      if (b == B_BACK) goHome();
      break;
    case S_SETTINGS:
      if (b == B_LEFT || b == B_RIGHT) {
        mouseSpeed = constrain(mouseSpeed + (b == B_RIGHT ? 1 : -1), 1, 5);
        drawMouseSpeed();
      }
      if (b == B_BACK) goHome();
      break;
    default:
      break;
  }
}

// ---------------------------------------------------------------------------
// The real remote's job: notice a press, say which key it sends, notice the release
// ---------------------------------------------------------------------------
void pressed(int b) {
  Button &btn = buttons[b];
  if (asleep) {
    if (!btn.wakes) {
      btn.ignored = true;
      Serial.print("[remote] asleep. ");
      Serial.print(btn.name);
      Serial.println(" cannot wake it. Press a different button first.");
      footer("Can't wake the remote");
      return;
    }
    asleep = false;
    Serial.print("[remote] woken by ");
    Serial.println(btn.name);
    drawStatusBar();
  }
  btn.ignored = false;
  lastActivity = now;
  Serial.print("[remote] ");
  Serial.print(btn.name);
  Serial.print(" pressed: sends ");
  Serial.println(btn.key);
  blinkLaptopLed(1);  // the pretend laptop received the key
  if (b == B_HOME) {
    homeDownAt = now;
    homeHoldDone = false;
  }
  handlePress(b);
}

void released(int b) {
  Button &btn = buttons[b];
  if (btn.ignored) {
    btn.ignored = false;
    return;
  }
  lastActivity = now;
  Serial.print("[remote] ");
  Serial.print(btn.name);
  Serial.println(" released");
  if (b == B_HOME && !homeHoldDone) homeTapped();
}

void readButtons() {
  for (int i = 0; i < BUTTON_COUNT; i++) {
    Button &btn = buttons[i];
    bool raw = digitalRead(btn.pin) == LOW;
    if (raw != btn.raw) {
      btn.raw = raw;
      btn.changedAt = now;
    }
    if (raw != btn.down && now - btn.changedAt >= DEBOUNCE_MS) {
      btn.down = raw;
      if (raw) pressed(i);
      else released(i);
    }
  }
}

void readBattery() {
  int percent = (int)map(analogRead(BATTERY_SLIDER), 0, 4095, 0, 100);
  if (percent != batteryPercent) {
    batteryPercent = percent;
    drawStatusBar();
  }
}

void setup() {
  Serial.begin(115200);
  for (int i = 0; i < BUTTON_COUNT; i++) pinMode(buttons[i].pin, INPUT_PULLUP);
  pinMode(LAPTOP_LED, OUTPUT);
  digitalWrite(LAPTOP_LED, LOW);

  SPI.begin(TV_SCK, -1, TV_MOSI, TV_CS);
  tv.begin();
  tv.setRotation(1);

  batteryPercent = (int)map(analogRead(BATTERY_SLIDER), 0, 4095, 0, 100);
  now = millis();
  lastActivity = now;
  Serial.println("quickCast remote simulation. Click the diagram, then press Home or the H key.");
  Serial.println("The screen stays dark until Home is pressed.");
  drawScreen();
}

void loop() {
  now = millis();
  readButtons();
  updateLaptopLed();

  // The screen turns on once the three blinks that answered Home have been shown.
  if (screen == S_WAKING && blinksShown >= wakeAfterBlink) startConnecting();

  // Holding Home disconnects. A hold never also counts as a press.
  Button &home = buttons[B_HOME];
  if (home.down && !home.ignored && !homeHoldDone && now - homeDownAt >= HOLD_MS) {
    homeHoldDone = true;
    if (tvConnected) disconnectTv();
    else if (screenDark()) laptop("already disconnected from the TV");
    else footer("Already disconnected");
  }

  // Mouse mode: the pointer moves for as long as an arrow is held down.
  if (mouseMode && now - lastMove >= 30) {
    lastMove = now;
    int dx = ((int)buttons[B_RIGHT].down - (int)buttons[B_LEFT].down) * mouseSpeed;
    int dy = ((int)buttons[B_DOWN].down - (int)buttons[B_UP].down) * mouseSpeed;
    if (dx != 0 || dy != 0) movePointer(dx, dy);
  }

  if (screen == S_CONNECTING && now - lastAnimation >= 100) {
    lastAnimation = now;
    unsigned long elapsed = now - stateTimer;
    int width = (int)(elapsed * 236 / 1800);
    if (width > 236) width = 236;
    tv.fillRect(42, 132, width, 12, C_GREEN);
    if (elapsed >= 1800) {
      tvConnected = true;
      laptop("TV connected, show quickCast Home");
      goHome();
    }
  }

  if (screen == S_PRESET_RUN && now - stateTimer >= 700) {
    stateTimer = now;
    if (presetStep < 4) {
      presetStep++;
      drawPresetSteps();
    } else {
      startPlayer(PRESET_NAMES[presetNumber - 1], 0);
    }
  }

  if (screen == S_PLAYER && playing && now - lastSecond >= 1000) {
    lastSecond = now;
    if (playSeconds < EPISODE_SECONDS) playSeconds++;
    if (!mouseMode) drawProgress();
  }

  if (now - lastBattery >= 500) {
    lastBattery = now;
    readBattery();
  }

  if (!asleep && now - lastActivity >= SLEEP_AFTER_MS) {
    bool anyDown = false;
    for (int i = 0; i < BUTTON_COUNT; i++) anyDown = anyDown || buttons[i].down;
    if (!anyDown) {
      asleep = true;
      Serial.println("[remote] no presses for 20 seconds: asleep. The real remote waits about 5 minutes.");
      drawStatusBar();
    }
  }

  delay(5);
}
