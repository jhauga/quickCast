// Tests for hardware/wokwi/src/sketch.ino, the Wokwi simulation, run on a desktop computer.
// The sketch itself is included, unchanged, and driven through setup() and loop() against a
// clock the test controls. The stand-ins in tests/host/wokwi_sketch/ take the place of the
// Arduino core and the two screen libraries, and record the level of every output pin,
// every line printed to Serial and every draw call on the screen.
// Build: g++ -std=c++11 -Wall -Wextra -Werror -Itests/host/wokwi_sketch tests/host/wokwi_sketch_test.cpp
//
// A program cannot start the sketch twice, so the scenes run in order as one sitting, the
// way a person would try the demo. Each scene starts from what the one before it left.
#include <stdio.h>
#include <string.h>

#include <string>
#include <vector>

#include "../../hardware/wokwi/src/sketch.ino"

static host::World &sim = host::world();

static int failures = 0;
static int checks = 0;
static unsigned long longestPass = 0;

static void check(bool ok, const char *what) {
  ++checks;
  if (!ok) {
    ++failures;
    printf("not ok - %s\n", what);
  }
}

static void check(bool ok, const std::string &what) {
  check(ok, what.c_str());
}

// ---------------------------------------------------------------------------
// Driving the sketch
// ---------------------------------------------------------------------------

// One pass of loop(). Here a pass takes 6 ms: 1 ms for reading the clock and the sketch's
// own delay(5).
static void pass() {
  const unsigned long before = sim.clockMs;
  loop();
  if (sim.clockMs - before > longestPass) longestPass = sim.clockMs - before;
}

static void runFor(unsigned long ms) {
  const unsigned long until = sim.clockMs + ms;
  while (sim.clockMs < until) pass();
}

static void hold(ButtonId b) {
  sim.contact[buttons[b].pin] = true;
}

static void letGo(ButtonId b) {
  sim.contact[buttons[b].pin] = false;
}

// A press and a release, then a pause long enough for the light to finish its blink.
static void tap(ButtonId b) {
  hold(b);
  runFor(100);
  letGo(b);
  runFor(300);
}

// ---------------------------------------------------------------------------
// Reading the record. A Mark is a place in it, and every question is asked since one.
// ---------------------------------------------------------------------------
struct Mark {
  size_t lines, draws, pins;
  unsigned long at;
};

static Mark markNow() {
  const Mark m = {sim.lines.size(), sim.draws.size(), sim.pins.size(), sim.clockMs};
  return m;
}

static const unsigned long NEVER = ~0UL;

static int linesSaying(const Mark &since, const std::string &text) {
  int n = 0;
  for (size_t i = since.lines; i < sim.lines.size(); ++i) n += sim.lines[i].text == text;
  return n;
}

static int linesWith(const Mark &since, const char *part) {
  int n = 0;
  for (size_t i = since.lines; i < sim.lines.size(); ++i) n += sim.lines[i].text.find(part) != std::string::npos;
  return n;
}

static unsigned long whenLine(const Mark &since, const std::string &text) {
  for (size_t i = since.lines; i < sim.lines.size(); ++i) {
    if (sim.lines[i].text == text) return sim.lines[i].at;
  }
  return NEVER;
}

static bool sawLine(const Mark &since, const std::string &text) {
  return whenLine(since, text) != NEVER;
}

static bool isText(const host::Draw &d) {
  return strcmp(d.shape, "text") == 0;
}

static int drawsSince(const Mark &since) {
  return (int)(sim.draws.size() - since.draws);
}

static int textsWith(const Mark &since, const char *part) {
  int n = 0;
  for (size_t i = since.draws; i < sim.draws.size(); ++i) n += isText(sim.draws[i]) && sim.draws[i].text.find(part) != std::string::npos;
  return n;
}

static unsigned long whenText(const Mark &since, const std::string &text) {
  for (size_t i = since.draws; i < sim.draws.size(); ++i) {
    if (isText(sim.draws[i]) && sim.draws[i].text == text) return sim.draws[i].at;
  }
  return NEVER;
}

static bool sawText(const Mark &since, const std::string &text) {
  return whenText(since, text) != NEVER;
}

// How the screen goes dark: one fill of all of it with black.
static bool isBlackFill(const host::Draw &d) {
  return strcmp(d.shape, "fillScreen") == 0 && d.color == C_BLACK && d.x == 0 && d.y == 0 && d.w == 320 && d.h == 240;
}

static int blackFills(const Mark &since) {
  int n = 0;
  for (size_t i = since.draws; i < sim.draws.size(); ++i) n += isBlackFill(sim.draws[i]);
  return n;
}

static bool lastDrawIsBlackFill() {
  return !sim.draws.empty() && isBlackFill(sim.draws.back());
}

static unsigned long firstDrawAt(const Mark &since) {
  return since.draws < sim.draws.size() ? sim.draws[since.draws].at : NEVER;
}

// One blink of the light: when its pin went high and when it went low again.
struct Pulse {
  unsigned long on, off;
};

static std::vector<Pulse> pulsesSince(const Mark &since) {
  std::vector<Pulse> found;
  bool high = false;
  for (size_t i = since.pins; i < sim.pins.size(); ++i) {
    const host::PinChange &change = sim.pins[i];
    if (change.pin != LAPTOP_LED) continue;
    if (change.level == HIGH && !high) {
      const Pulse pulse = {change.at, NEVER};
      found.push_back(pulse);
      high = true;
    } else if (change.level == LOW && high) {
      found.back().off = change.at;
      high = false;
    }
  }
  return found;
}

static std::vector<Pulse> pulsesFrom(const Mark &since, unsigned long time) {
  std::vector<Pulse> found;
  const std::vector<Pulse> all = pulsesSince(since);
  for (size_t i = 0; i < all.size(); ++i) {
    if (all[i].on >= time) found.push_back(all[i]);
  }
  return found;
}

// The time wanted, or up to two passes more.
static bool about(unsigned long ms, unsigned long wanted) {
  return ms >= wanted && ms <= wanted + 12;
}

// Every blink about 150 ms on, and at least 150 ms off before the next.
static bool steadyBlinks(const std::vector<Pulse> &pulses) {
  for (size_t i = 0; i < pulses.size(); ++i) {
    if (!about(pulses[i].off - pulses[i].on, 150)) return false;
    if (i > 0 && pulses[i].on - pulses[i - 1].off < 150) return false;
  }
  return true;
}

// All six tile names and "TV on", drawn 1.8 seconds after the time given. The bar that
// fills meanwhile moves every 100 ms, which is why this allows up to 1.92 seconds.
static bool tilesFollow(const Mark &since, unsigned long lit) {
  for (int i = 0; i < 6; ++i) {
    const unsigned long when = whenText(since, TILE_NAMES[i]);
    if (when == NEVER || when < lit + 1800 || when > lit + 1920) return false;
  }
  const unsigned long tvOn = whenText(since, "TV on");
  return tvOn != NEVER && tvOn >= lit + 1800 && tvOn <= lit + 1920;
}

// ---------------------------------------------------------------------------
// The scenes
// ---------------------------------------------------------------------------

// After setup(): one full black fill, no text, and the light low.
static void startsDark() {
  const Mark start = markNow();
  setup();
  check(sim.lines.size() == 2 && sim.lines[0].text == "quickCast remote simulation. Click the diagram, then press Home or the H key.", "start up: the first line is printed as before");
  check(sim.lines.size() == 2 && sim.lines[1].text == "The screen stays dark until Home is pressed.", "start up: the second line says the screen stays dark until Home is pressed");
  check(sim.screenBegun && sim.rotation == 1, "start up: the screen is started and turned to 320 x 240");
  check(sim.spiSck == TV_SCK && sim.spiMosi == TV_MOSI && sim.screenDc == TV_DC && sim.screenCs == TV_CS, "start up: the screen's four pins are passed in the order the libraries take them");
  check(sim.draws.size() == 1 && isBlackFill(sim.draws[0]), "after setup(): the screen got one full black fill");
  check(textsWith(start, "") == 0, "after setup(): no text is on the screen");
  int pullUps = 0;
  for (int i = 0; i < BUTTON_COUNT; ++i) pullUps += sim.mode[buttons[i].pin] == INPUT_PULLUP;
  check(pullUps == BUTTON_COUNT, "start up: all 15 button pins are inputs with a pull-up");
  check(sim.mode[LAPTOP_LED] == OUTPUT, "start up: the light's pin is an output");
  check(sim.level[LAPTOP_LED] == LOW && pulsesSince(start).empty(), "after setup(): the light is low");
}

// Dark and idle for 5 seconds while the battery slider moves: still nothing drawn.
static void staysDarkWhileIdle() {
  const Mark start = markNow();
  const int slider[5] = {0, 1024, 4095, 2048, 3000};
  for (int i = 0; i < 5; ++i) {
    sim.analog[BATTERY_SLIDER] = slider[i];
    runFor(1000);
  }
  check(drawsSince(start) == 0, "dark and idle for 5 seconds with the slider moving: nothing is drawn");
  check(pulsesSince(start).empty() && sim.lines.size() == start.lines, "dark and idle: the light stays low and nothing is printed");
}

// Contact that bounces for less than 25 ms is not a press.
static void bounceIsNotAPress() {
  const Mark start = markNow();
  for (int i = 0; i < 10; ++i) {  // closed for 18 ms, open for 12 ms, ten times over
    hold(B_UP);
    runFor(18);
    letGo(B_UP);
    runFor(12);
  }
  check(sim.lines.size() == start.lines, "contact that bounces for 18 ms at a time is not a press");

  hold(B_UP);
  pass();             // the sketch sees the contact close, and 6 ms go by
  sim.clockMs += 18;
  pass();             // 24 ms after it closed
  letGo(B_UP);
  runFor(100);
  check(sim.lines.size() == start.lines, "contact for 24 ms, one short of the limit, is not a press");
  check(pulsesSince(start).empty() && drawsSince(start) == 0, "bouncing contact: the light stays low and nothing is drawn");
}

// Dark, press Up: the key is sent, the light blinks once, the text panel gives the hint,
// and the screen stays black.
static void darkButtonGetsAHint() {
  const Mark start = markNow();
  hold(B_UP);
  pass();             // the contact closes
  sim.clockMs += 19;
  pass();             // 25 ms after it closed
  check(linesSaying(start, "[remote] Up pressed: sends F13") == 1, "contact for 25 ms is a press: Up pressed: sends F13 is printed");
  const unsigned long sent = whenLine(start, "[remote] Up pressed: sends F13");
  runFor(400);
  letGo(B_UP);
  runFor(400);
  const std::vector<Pulse> pulses = pulsesSince(start);
  check(pulses.size() == 1 && pulses[0].on == sent, "dark, Up: the light goes high once, in the pass that sends the key");
  check(pulses.size() == 1 && about(pulses[0].off - pulses[0].on, 150), "dark, Up: the light goes low again after about 150 ms");
  check(linesSaying(start, "  [laptop] the TV is off. Press Home to turn it on") == 1, "dark, Up: the text panel says the TV is off and to press Home");
  check(linesSaying(start, "[remote] Up released") == 1 && linesWith(start, "pressed: sends") == 1, "dark, Up: one press and one release are printed");
  check(drawsSince(start) == 0, "dark, Up: nothing is drawn");
}

// Dark, tap Home: three blinks with the screen still black, then Connecting to last TV,
// then the tiles.
static void homeTurnsTheScreenOn() {
  const Mark start = markNow();
  hold(B_HOME);
  runFor(400);  // a slow tap, so the blink for the key itself has finished
  const Mark release = markNow();
  letGo(B_HOME);
  runFor(700);
  check(drawsSince(start) == 0, "dark, Home: the screen is still black 700 ms after Home is let go");
  runFor(3300);

  check(linesSaying(start, "[remote] Home pressed: sends F19") == 1, "dark, Home: the key is sent");
  check(linesSaying(release, "  [laptop] heard Home, turning the screen on") == 1, "dark, Home: the text panel says the laptop heard Home");
  const unsigned long letGoAt = whenLine(release, "[remote] Home released");
  const std::vector<Pulse> pulses = pulsesSince(release);
  check(pulses.size() == 3, "dark, Home: the light pulses three times after Home is let go");
  check(steadyBlinks(pulses), "dark, Home: each pulse is about 150 ms on, then at least 150 ms off");
  const unsigned long lastOff = pulses.empty() ? NEVER : pulses.back().off;
  const unsigned long lit = whenText(start, "Connecting to last TV");
  check(lastOff != NEVER && firstDrawAt(start) == lastOff, "dark, Home: nothing is drawn until the pulses end");
  check(lit != NEVER && lit == lastOff, "dark, Home: then Connecting to last TV is drawn");
  check(about(lit - letGoAt, 750), "dark, Home: the screen turns on 750 ms after Home is let go");
  check(whenLine(start, "  [laptop] connect to the TV used last") == lit, "dark, Home: the text panel says the laptop is connecting");
  check(whenText(start, "TV off") == lit && whenText(start, "awake") == lit, "dark, Home: the status bar appears with the screen");
  check(whenText(start, "73%") == lit, "dark, Home: it shows the battery level the slider was left at while dark");
  check(tilesFollow(start, lit), "dark, Home: all six tile names and TV on are drawn 1.8 seconds later");
  check(whenLine(start, "  [laptop] TV connected, show quickCast Home") == whenText(start, "TV on"), "dark, Home: the text panel says the TV connected");
}

// With the screen on, each of the 15 buttons prints its own line and blinks the light once.
static void everyButtonSendsItsKey() {
  const Mark start = markNow();
  for (int i = 0; i < BUTTON_COUNT; ++i) {
    const Mark before = markNow();
    const std::string name = buttons[i].name;
    const std::string line = "[remote] " + name + " pressed: sends " + buttons[i].key;
    tap((ButtonId)i);
    check(linesSaying(before, line) == 1 && linesWith(before, "pressed: sends") == 1, "screen on, " + name + ": its own sends line is printed, with the key from the table");
    const std::vector<Pulse> pulses = pulsesSince(before);
    check(pulses.size() == 1 && pulses[0].on == whenLine(before, line) && about(pulses[0].off - pulses[0].on, 150), "screen on, " + name + ": the light pulses once");
  }
  check(linesSaying(start, "  [laptop] show quickCast Home") == 1 && linesWith(start, "heard Home") == 0, "screen on, Home: a tap shows the tiles and does not blink three times");
  runFor(2500);  // the preset that Preset 1 started ends in its video
}

// With the screen on, holding Home for 2 seconds: one full black fill and nothing after it.
static void holdHomeGoesDark() {
  const Mark start = markNow();
  hold(B_HOME);
  runFor(2300);
  const unsigned long sent = whenLine(start, "[remote] Home pressed: sends F19");
  check(blackFills(start) == 1 && lastDrawIsBlackFill(), "screen on, Home held: one full black fill, and it is the last thing drawn");
  check(lastDrawIsBlackFill() && about(sim.draws.back().at - sent, 2000), "screen on, Home held: the screen goes black 2 seconds after the press");
  check(linesSaying(start, "  [laptop] disconnect from the TV") == 1, "screen on, Home held: disconnect from the TV is printed");
  sim.analog[BATTERY_SLIDER] = 1000;
  runFor(1200);
  check(lastDrawIsBlackFill(), "screen on, Home held: nothing is drawn after the fill, though the slider moved");
  letGo(B_HOME);
  runFor(2000);
  check(linesSaying(start, "[remote] Home released") == 1 && linesWith(start, "heard Home") == 0, "screen on, Home held: letting go does not turn the screen back on");
  check(lastDrawIsBlackFill() && blackFills(start) == 1 && pulsesSince(start).size() == 1, "screen on, Home held: the screen stays black and the light blinked only for the key");
}

// Dark, holding Home for 2 seconds: nothing drawn, and the text panel says why.
static void holdHomeWhileDark() {
  const Mark start = markNow();
  hold(B_HOME);
  runFor(2300);
  const unsigned long sent = whenLine(start, "[remote] Home pressed: sends F19");
  check(linesSaying(start, "  [laptop] already disconnected from the TV") == 1, "dark, Home held: already disconnected from the TV is printed once");
  check(about(whenLine(start, "  [laptop] already disconnected from the TV") - sent, 2000), "dark, Home held: it is printed 2 seconds after the press");
  letGo(B_HOME);
  runFor(2000);
  check(drawsSince(start) == 0, "dark, Home held: nothing is drawn");
  check(linesWith(start, "heard Home") == 0 && pulsesSince(start).size() == 1, "dark, Home held: letting go does not start the three blinks");
}

// Buttons pressed during the three blinks and during connecting change nothing: the blinks
// are not cut short, the screen turns on at the same moment, and the tiles appear.
static void pressesCannotStopTheScreen() {
  const Mark start = markNow();
  hold(B_HOME);
  runFor(400);
  const Mark release = markNow();
  letGo(B_HOME);
  runFor(100);

  const Mark okDown = markNow();  // during the three blinks: OK, Home again, and Up
  hold(B_OK);
  runFor(60);
  letGo(B_OK);
  runFor(120);
  hold(B_HOME);
  runFor(60);
  letGo(B_HOME);
  runFor(120);
  hold(B_UP);
  runFor(60);
  letGo(B_UP);
  runFor(460);

  const ButtonId whileConnecting[4] = {B_DOWN, B_MOUSE, B_PRESET1, B_HOME};
  for (int i = 0; i < 4; ++i) {
    hold(whileConnecting[i]);
    runFor(60);
    letGo(whileConnecting[i]);
    runFor(120);
  }
  runFor(3000);

  const unsigned long letGoAt = whenLine(release, "[remote] Home released");
  const std::vector<Pulse> answer = pulsesFrom(release, letGoAt);
  const std::vector<Pulse> firstThree(answer.begin(), answer.begin() + (answer.size() < 3 ? answer.size() : 3));
  const unsigned long lit = whenText(start, "Connecting to last TV");
  check(firstThree.size() == 3 && steadyBlinks(firstThree), "presses during the blinks: the three blinks are not cut short");
  check(firstThree.size() == 3 && lit == firstThree[2].off && firstDrawAt(start) == lit, "presses during the blinks: nothing is drawn before the third blink ends");
  check(about(lit - letGoAt, 750), "presses during the blinks: the screen still turns on 750 ms after Home is let go");
  check(whenLine(okDown, "[remote] OK pressed: sends F17") - okDown.at <= 40, "presses during the blinks: a button is still read at once");
  check(linesWith(start, "heard Home") == 1 && linesSaying(start, "  [laptop] connect to the TV used last") == 1, "presses during the blinks: a second Home tap does not start them again");
  check(tilesFollow(start, lit), "presses during connecting: all six tile names and TV on still appear on time");
  check(linesWith(start, "mouse mode") == 0 && linesWith(start, "run a preset") == 0 && linesWith(start, "the TV is off") == 0, "presses during the blinks and connecting: the pretend laptop ignores them");
  check(linesWith(start, "pressed: sends") == 8 && pulsesSince(start).size() == 8 + 3, "presses during the blinks and connecting: each of the 8 keys still gets its own blink");
}

// A walk through every screen, so the check that nothing is drawn off the screen has seen
// all of them, and so the parts of the demo around the dark start are known to still work.
static void tourOfEveryScreen() {
  tap(B_UP);  // the white frame was left on Presets: move it to Netflix
  tap(B_LEFT);

  Mark step = markNow();
  tap(B_OK);
  runFor(2700);
  check(sawLine(step, "  [laptop] open Netflix in the browser") && sawText(step, "Playing") && sawText(step, "Subtitles on") && sawText(step, "Vol 6"), "tour: OK on Netflix opens the pretend video");
  check(sawText(step, "00:03/42:00") && !sawText(step, "00:04/42:00"), "tour: the video's timer counts one second each second");

  step = markNow();
  tap(B_PLAY);
  runFor(1500);
  check(sawLine(step, "  [laptop] pause") && sawText(step, "Paused") && textsWith(step, "/42:00") == 0, "tour: Play/Pause pauses the video and its timer");

  step = markNow();
  tap(B_RIGHT);
  check(sawLine(step, "  [laptop] skip forward 10 seconds") && sawText(step, "00:13/42:00"), "tour: Right skips forward 10 seconds");
  step = markNow();
  tap(B_LEFT);
  check(sawLine(step, "  [laptop] skip back 10 seconds") && sawText(step, "00:03/42:00"), "tour: Left skips back 10 seconds");

  step = markNow();
  tap(B_UP);
  check(linesSaying(step, "  [laptop] volume up") == 1 && sawText(step, "Vol 7"), "tour: Up raises the player's volume");
  step = markNow();
  tap(B_DOWN);
  check(linesSaying(step, "  [laptop] volume down") == 1 && sawText(step, "Vol 6"), "tour: Down lowers it");

  step = markNow();
  tap(B_BOOKMARK);
  check(sawLine(step, "  [laptop] save this page as a bookmark") && sawText(step, "Bookmark saved"), "tour: Bookmark saves the place in the video");

  step = markNow();
  tap(B_BACK);
  check(sawLine(step, "  [laptop] leave the video, show quickCast Home") && sawText(step, "Disconnect"), "tour: Back leaves the video for the tiles");

  step = markNow();
  tap(B_DOWN);
  tap(B_OK);
  check(sawText(step, "Netflix at 12:34") && sawText(step, "Netflix at 00:03"), "tour: the Bookmarks tile lists the saved places");
  step = markNow();
  tap(B_DOWN);
  tap(B_OK);
  check(sawLine(step, "  [laptop] open the bookmarked page") && sawText(step, "00:03/42:00"), "tour: OK on a bookmark opens the video at that place");
  step = markNow();
  tap(B_MINIMIZE);
  check(sawLine(step, "  [laptop] pause the video") && sawLine(step, "  [laptop] minimize the window, show quickCast Home")
            && sawText(step, "Minimized, paused") && sawText(step, "Disconnect"),
        "tour: Minimize pauses the playing video, then shows the tiles");

  step = markNow();
  tap(B_RIGHT);
  tap(B_OK);
  check(sawText(step, "1  Movie night") && sawText(step, "2  Cartoons") && sawText(step, "3  Music"), "tour: the Presets tile lists the three presets");
  step = markNow();
  tap(B_DOWN);
  tap(B_OK);
  runFor(3500);
  check(sawLine(step, "  [laptop] run a preset") && sawText(step, "...  Open browser") && sawText(step, "done Full screen"), "tour: a preset ticks off its four steps");
  check(sawText(step, "Cartoons") && sawText(step, "Playing") && sawText(step, "00:00/42:00"), "tour: then the preset's video plays from the start");

  step = markNow();
  tap(B_HOME);
  check(sawLine(step, "  [laptop] show quickCast Home") && linesWith(step, "heard Home") == 0 && sawText(step, "Settings"), "tour: with the screen on, Home shows the tiles");

  step = markNow();
  tap(B_DOWN);
  tap(B_LEFT);
  tap(B_OK);
  check(sawText(step, "Display: Automatic") && sawText(step, "Then show: Home") && sawText(step, "Mouse speed: 3"), "tour: the Settings tile opens the settings");
  step = markNow();
  tap(B_RIGHT);
  tap(B_RIGHT);
  tap(B_RIGHT);
  check(sawText(step, "Mouse speed: 4") && sawText(step, "Mouse speed: 5") && !sawText(step, "Mouse speed: 6"), "tour: Right raises the mouse speed, and it stops at 5");
  tap(B_BACK);

  step = markNow();
  tap(B_MOUSE);
  check(sawLine(step, "  [laptop] mouse mode on") && sawText(step, "Mouse mode") && sawText(step, "MOUSE"), "tour: Mouse turns mouse mode on");

  step = markNow();  // hold two arrows to push the pointer into one corner, then the other
  hold(B_LEFT);
  hold(B_UP);
  runFor(1500);
  letGo(B_LEFT);
  letGo(B_UP);
  tap(B_OK);
  hold(B_RIGHT);
  hold(B_DOWN);
  runFor(2200);
  letGo(B_RIGHT);
  letGo(B_DOWN);
  tap(B_OK);
  std::vector<host::Draw> clicks;
  for (size_t i = step.draws; i < sim.draws.size(); ++i) {
    if (strcmp(sim.draws[i].shape, "drawCircle") == 0) clicks.push_back(sim.draws[i]);
  }
  check(linesSaying(step, "  [laptop] left click") == 2 && clicks.size() == 2, "tour: in mouse mode OK clicks");
  check(clicks.size() == 2 && clicks[0].x == 1 && clicks[0].y == 47 && clicks[1].x == 295 && clicks[1].y == 191, "tour: the pointer stops at the top left and bottom right corners");

  step = markNow();
  tap(B_CLOSE);
  tap(B_PLAY);
  tap(B_BOOKMARK);
  check(sawText(step, "For other windows only") && sawText(step, "Nothing is playing") && sawText(step, "Open a video first")
            && linesWith(step, "close the window") == 0,
        "tour: in mouse mode the bottom line answers the other buttons, and Close leaves quickCast alone");
  step = markNow();
  tap(B_BACK);
  check(sawLine(step, "  [laptop] mouse mode off") && sawText(step, "Netflix"), "tour: Back leaves mouse mode for the tiles");
  step = markNow();
  tap(B_BACK);
  check(sawText(step, "Already on Home"), "tour: Back on the tiles says so");

  step = markNow();
  sim.analog[BATTERY_SLIDER] = 4095;
  runFor(600);
  check(sawText(step, "100%"), "tour: the slider at its top shows 100%");

  step = markNow();
  runFor(20100);
  check(linesWith(step, "no presses for 20 seconds: asleep") == 1 && sawText(step, "asleep"), "tour: after 20 idle seconds the status bar says asleep");
  step = markNow();
  hold(B_MOUSE);
  runFor(200);
  letGo(B_MOUSE);
  runFor(200);
  check(linesWith(step, "Mouse cannot wake it") == 1 && sawText(step, "Can't wake the remote"), "tour: asleep with the screen on, Mouse cannot wake the remote and the bottom line says so");
  check(pulsesSince(step).empty() && linesWith(step, "pressed: sends") == 0 && linesWith(step, "released") == 0, "tour: nothing is sent and the light stays low");
  step = markNow();
  tap(B_UP);
  check(sawLine(step, "[remote] woken by Up") && sawText(step, "awake") && pulsesSince(step).size() == 1, "tour: Up wakes the remote");
}

// Close on the pretend video closes it and shows the tiles. Minimize on a paused video
// does not say it paused it.
static void closeAndMinimizeTheVideo() {
  Mark step = markNow();
  tap(B_PRESET2);
  runFor(4000);
  check(sawText(step, "Playing"), "Preset 2 ends in a playing video");
  step = markNow();
  tap(B_CLOSE);
  check(sawLine(step, "  [laptop] close the window, show quickCast Home") && sawText(step, "Closed the window") && sawText(step, "Disconnect"),
        "Close on the video closes it and shows the tiles");
  step = markNow();
  tap(B_PRESET2);
  runFor(4000);
  tap(B_PLAY);
  tap(B_MINIMIZE);
  check(linesWith(step, "pause the video") == 0 && sawText(step, "Minimized") && !sawText(step, "Minimized, paused"),
        "Minimize on a paused video minimizes it without a pause");
}

// Choosing the Disconnect tile goes dark the same way as holding Home.
static void disconnectTileGoesDark() {
  tap(B_DOWN);  // from any tile, these three reach the last one
  tap(B_DOWN);
  tap(B_RIGHT);
  const Mark start = markNow();
  tap(B_OK);
  sim.analog[BATTERY_SLIDER] = 2048;
  runFor(1200);
  check(linesSaying(start, "  [laptop] disconnect from the TV") == 1, "the Disconnect tile: disconnect from the TV is printed");
  check(blackFills(start) == 1 && lastDrawIsBlackFill(), "the Disconnect tile: one full black fill and nothing drawn after it");
}

// Asleep after 20 idle seconds: Mouse cannot wake the remote and the light stays low. Then
// Home wakes it, and the three blinks and the screen follow from dark.
static void asleepThenHome() {
  Mark start = markNow();
  runFor(20100);
  check(linesWith(start, "no presses for 20 seconds: asleep") == 1 && drawsSince(start) == 0, "dark and idle for 20 seconds: the remote falls asleep and nothing is drawn");

  start = markNow();
  hold(B_MOUSE);
  runFor(200);
  letGo(B_MOUSE);
  runFor(200);
  check(linesWith(start, "Mouse cannot wake it") == 1, "asleep, Mouse: the text panel says it cannot wake the remote");
  check(pulsesSince(start).empty() && linesWith(start, "pressed: sends") == 0, "asleep, Mouse: nothing is sent and the light stays low");
  check(drawsSince(start) == 0, "asleep, Mouse: nothing is drawn while dark");

  start = markNow();
  hold(B_HOME);
  runFor(60);  // a quick tap: the blink for the key itself is still showing
  const Mark release = markNow();
  letGo(B_HOME);
  runFor(4000);
  check(sawLine(start, "[remote] woken by Home") && sawLine(start, "[remote] Home pressed: sends F19"), "asleep, Home: Home wakes the remote and its key is sent");
  const unsigned long letGoAt = whenLine(release, "[remote] Home released");
  const std::vector<Pulse> answer = pulsesFrom(start, letGoAt);
  check(pulsesSince(start).size() == 4 && answer.size() == 3 && steadyBlinks(pulsesSince(start)), "asleep, Home: the light blinks once for the key, then three times after Home is let go");
  const unsigned long lit = whenText(start, "Connecting to last TV");
  check(answer.size() == 3 && lit == answer[2].off && firstDrawAt(start) == lit, "asleep, Home: nothing is drawn until the blinks end, then the screen turns on");
  check(whenText(start, "awake") == lit && whenText(start, "50%") == lit, "asleep, Home: the status bar shows awake and the battery level set while dark");
  check(tilesFollow(start, lit), "asleep, Home: the tiles follow");
}

// Every draw call in every scene stays inside 320 x 240.
static void everyDrawFits() {
  int outside = 0;
  for (size_t i = 0; i < sim.draws.size(); ++i) {
    const host::Draw &d = sim.draws[i];
    const bool fits = d.screenWidth == 320 && d.screenHeight == 240 && d.w >= 0 && d.h >= 0 && d.x >= 0 && d.y >= 0 && d.x + d.w <= 320 && d.y + d.h <= 240;
    if (fits) continue;
    if (++outside <= 5) printf("  outside the screen: %s at %d,%d, %d x %d %s\n", d.shape, d.x, d.y, d.w, d.h, d.text.c_str());
  }
  check(outside == 0, "every draw call stays inside 320 x 240");
}

// The sketch never waits: no single call of loop() moves the clock by more than 10 ms.
static void noPassWaits() {
  check(longestPass > 0 && longestPass <= 10, "no single call of loop() moves the clock by more than 10 ms");
}

int main() {
  startsDark();
  staysDarkWhileIdle();
  bounceIsNotAPress();
  darkButtonGetsAHint();
  homeTurnsTheScreenOn();
  everyButtonSendsItsKey();
  holdHomeGoesDark();
  holdHomeWhileDark();
  pressesCannotStopTheScreen();
  tourOfEveryScreen();
  closeAndMinimizeTheVideo();
  disconnectTileGoesDark();
  asleepThenHome();
  everyDrawFits();
  noPassWaits();
  printf(failures ? "wokwi_sketch: %d of %d checks failed\n" : "wokwi_sketch: all %d checks passed\n", failures ? failures : checks, checks);
  return failures ? 1 : 0;
}
