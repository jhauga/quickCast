// The quickCast remote on screen. It starts the emulated board, quickcast-firmware.exe,
// which runs the remote's real program, and shows the 15 buttons where they sit on the
// printed case. Clicking a button joins its pin to GND, as pressing the real one does,
// and the keys the program sends over its pretend Bluetooth go to Windows, the way the
// laptop's Bluetooth would deliver them. The window never takes the keyboard focus, so
// the keys reach whichever window is in front, as they would from the real remote.
// Windows only. See esp32/emulator/README.md.
#ifndef UNICODE
#define UNICODE
#endif
#ifndef _UNICODE
#define _UNICODE
#endif
#include <windows.h>
#include <windowsx.h>
#include <shellapi.h>

#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <cwchar>
#include <cwctype>
#include <deque>
#include <fstream>
#include <map>
#include <sstream>
#include <string>
#include <vector>

#include "hid_keys.h"
#include "remote_layout.h"

static_assert(VK_F13 == 0x7C && VK_F24 == 0x87, "hid_keys.h: function keys");
static_assert(VK_MEDIA_PLAY_PAUSE == 0xB3 && VK_VOLUME_UP == 0xAF && VK_VOLUME_DOWN == 0xAE && VK_VOLUME_MUTE == 0xAD, "hid_keys.h: media keys");

namespace {

constexpr UINT WM_FIRMWARE_LINE = WM_APP + 1;
constexpr UINT WM_FIRMWARE_EXIT = WM_APP + 2;
constexpr UINT_PTR kTickTimer = 1;
constexpr DWORD kExitSleep = 3;
constexpr int kLogLines = 9;
constexpr float kPxPerMm = 2.5f;       // the drawn remote, in logical pixels at 100% scaling
constexpr float kBodyWidthMm = 84.0f;  // the printed case is 76 mm wide, drawn wider to fit the names
constexpr int kBodyWidth = static_cast<int>(kBodyWidthMm * kPxPerMm);
constexpr int kRightWidth = 360;
constexpr int kWidth = 12 + kBodyWidth + 16 + kRightWidth + 12;
constexpr int kConnectDelayMs = 1500;  // pretend reconnection time, not a measurement

const wchar_t *const kGauges[] = {L"max17048", L"lc709203f", L"none"};
const wchar_t *const kGaugeNames[] = {L"MAX17048", L"LC709203F", L"None"};

enum class Power { Off, Awake, Asleep };

// Colours, from the project's palette: light background, dark remote, blue accent.
const COLORREF kPage = RGB(0xf8, 0xfa, 0xfc);
const COLORREF kText = RGB(0x1f, 0x23, 0x28);
const COLORREF kMuted = RGB(0x4d, 0x55, 0x60);
const COLORREF kLine = RGB(0xcb, 0xd5, 0xe1);
const COLORREF kPanel = RGB(0xff, 0xff, 0xff);
const COLORREF kBody = RGB(0x1f, 0x29, 0x37);
const COLORREF kKey = RGB(0x37, 0x41, 0x51);
const COLORREF kKeyEdge = RGB(0x6b, 0x72, 0x80);
const COLORREF kKeyText = RGB(0xf0, 0xf2, 0xf3);
const COLORREF kKeyLabel = RGB(0xcb, 0xd5, 0xe1);
const COLORREF kPressed = RGB(0x25, 0x63, 0xeb);
const COLORREF kLatched = RGB(0x0d, 0x94, 0x88);
const COLORREF kOn = RGB(0x16, 0xa3, 0x4a);
const COLORREF kWait = RGB(0xea, 0x58, 0x0c);
const COLORREF kOff = RGB(0x94, 0xa3, 0xb8);

enum Control { kPowerToggle, kLinkToggle, kBatteryDown, kBatteryUp, kGaugeCycle, kSkip, kKeysToggle, kControlCount };

struct Held {
  hid::WindowsKey key;
  DWORD nextRepeat;
};

struct App {
  HWND hwnd = nullptr;
  std::wstring firmwarePath;
  double scale = 1.0;
  HFONT title = nullptr, text = nullptr, small = nullptr, symbol = nullptr, label = nullptr;

  // The board's switches and surroundings.
  Power power = Power::Off;
  bool link = true;
  int battery = 80;
  int gauge = 0;
  bool sendKeys = true;

  // The emulated board's process.
  HANDLE process = nullptr;
  HANDLE input = nullptr;
  int generation = 0;

  // What the program reported.
  bool paired = false;
  int reportedBattery = -1;
  int neopixelPower = -1;
  int i2cPower = -1;
  std::wstring chip;

  // The buttons, pressed with the mouse or held by a right-click.
  int mouseButton = -1;
  bool latched[layout::kButtonCount] = {};
  int lastButton = -1;

  // Keys held down in Windows, and how Windows repeats a held key.
  std::map<uint8_t, Held> held;
  DWORD repeatDelay = 500;
  DWORD repeatPeriod = 33;

  std::deque<std::wstring> log;
  RECT controls[kControlCount] = {};
  RECT buttons[layout::kButtonCount] = {};

  // A script of steps, for screenshots and checks without a person at the mouse.
  std::vector<std::wstring> script;
  size_t scriptAt = 0;
  DWORD scriptWaitUntil = 0;
  bool scripted = false;
};

App app;

int S(double v) { return static_cast<int>(v * app.scale + 0.5); }

std::wstring widen(const std::string &s) {
  if (s.empty()) return L"";
  const int n = MultiByteToWideChar(CP_UTF8, 0, s.data(), static_cast<int>(s.size()), nullptr, 0);
  std::wstring out(n, L'\0');
  MultiByteToWideChar(CP_UTF8, 0, s.data(), static_cast<int>(s.size()), &out[0], n);
  return out;
}

std::string narrow(const std::wstring &s) {
  if (s.empty()) return "";
  const int n = WideCharToMultiByte(CP_UTF8, 0, s.data(), static_cast<int>(s.size()), nullptr, 0, nullptr, nullptr);
  std::string out(n, '\0');
  WideCharToMultiByte(CP_UTF8, 0, s.data(), static_cast<int>(s.size()), &out[0], n, nullptr, nullptr);
  return out;
}

void redraw() {
  if (app.hwnd) InvalidateRect(app.hwnd, nullptr, FALSE);
}

void note(const std::wstring &line) {
  app.log.push_back(line);
  while (app.log.size() > kLogLines) app.log.pop_front();
  redraw();
}

int buttonById(const std::wstring &id) {
  for (int i = 0; i < layout::kButtonCount; ++i) {
    if (id == layout::kButtons[i].id) return i;
  }
  return -1;
}

int buttonByUsage(uint8_t page, uint16_t usage) {
  for (int i = 0; i < layout::kButtonCount; ++i) {
    if (layout::kButtons[i].page == page && layout::kButtons[i].usage == usage) return i;
  }
  return -1;
}

bool isDown(int i) { return app.mouseButton == i || app.latched[i]; }

// ---- Keys to Windows ----

void sendToWindows(const hid::WindowsKey &key, bool down) {
  if (!app.sendKeys) return;
  INPUT in = {};
  in.type = INPUT_KEYBOARD;
  in.ki.wVk = key.vk;
  in.ki.wScan = static_cast<WORD>(MapVirtualKeyW(key.vk, MAPVK_VK_TO_VSC));
  in.ki.dwFlags = (down ? 0 : KEYEVENTF_KEYUP) | (key.extended ? KEYEVENTF_EXTENDEDKEY : 0);
  SendInput(1, &in, sizeof in);
}

void keyDown(const hid::WindowsKey &key) {
  sendToWindows(key, true);
  app.held[key.vk] = {key, GetTickCount() + app.repeatDelay};
}

void keyUp(const hid::WindowsKey &key) {
  if (app.held.erase(key.vk)) sendToWindows(key, false);
}

// No key may stay down in Windows when the link drops or the remote stops.
void releaseHeldKeys() {
  for (const auto &entry : app.held) sendToWindows(entry.second.key, false);
  app.held.clear();
}

void repeatHeldKeys() {
  const DWORD now = GetTickCount();
  for (auto &entry : app.held) {
    Held &h = entry.second;
    if (!h.key.repeats || static_cast<LONG>(now - h.nextRepeat) < 0) continue;
    sendToWindows(h.key, true);
    h.nextRepeat = now + app.repeatPeriod;
  }
}

void readRepeatSettings() {
  int delay = 1;
  DWORD speed = 31;
  SystemParametersInfoW(SPI_GETKEYBOARDDELAY, 0, &delay, 0);
  SystemParametersInfoW(SPI_GETKEYBOARDSPEED, 0, &speed, 0);
  app.repeatDelay = static_cast<DWORD>((delay + 1) * 250);                  // 0 to 3: 250 to 1000 ms
  const double perSecond = 2.5 + (30.0 - 2.5) * static_cast<double>(speed) / 31.0;  // 0 to 31: about 2.5 to 30
  app.repeatPeriod = static_cast<DWORD>(1000.0 / perSecond);
}

// ---- The emulated board's process ----

void tellBoard(const std::string &line) {
  if (!app.input) return;
  const std::string out = line + "\n";
  DWORD written = 0;
  WriteFile(app.input, out.data(), static_cast<DWORD>(out.size()), &written, nullptr);
}

struct Reader {
  HANDLE pipe;
  HANDLE process;
  HWND hwnd;
  int generation;
};

DWORD WINAPI readBoard(void *arg) {
  Reader r = *static_cast<Reader *>(arg);
  delete static_cast<Reader *>(arg);
  std::string buffer;
  char chunk[512];
  DWORD n = 0;
  while (ReadFile(r.pipe, chunk, sizeof chunk, &n, nullptr) && n) {
    buffer.append(chunk, n);
    size_t end;
    while ((end = buffer.find('\n')) != std::string::npos) {
      std::string line = buffer.substr(0, end);
      if (!line.empty() && line.back() == '\r') line.pop_back();
      PostMessageW(r.hwnd, WM_FIRMWARE_LINE, static_cast<WPARAM>(r.generation), reinterpret_cast<LPARAM>(new std::string(line)));
      buffer.erase(0, end + 1);
    }
  }
  WaitForSingleObject(r.process, 5000);
  DWORD code = 0;
  GetExitCodeProcess(r.process, &code);
  CloseHandle(r.pipe);
  CloseHandle(r.process);
  PostMessageW(r.hwnd, WM_FIRMWARE_EXIT, static_cast<WPARAM>(r.generation), static_cast<LPARAM>(code));
  return 0;
}

void stopBoard() {
  ++app.generation;  // messages still on their way from this process are ignored
  if (app.process) {
    TerminateProcess(app.process, 0);
    CloseHandle(app.process);
    app.process = nullptr;
  }
  if (app.input) {
    CloseHandle(app.input);
    app.input = nullptr;
  }
  app.paired = false;
  releaseHeldKeys();
}

// Starts the board's program, as switching it on or waking it does. Buttons held down
// at that moment start held, as their pins would.
bool startBoard(uint64_t wakeMask) {
  stopBoard();
  std::wstringstream cmd;
  cmd << L'"' << app.firmwarePath << L"\" --clock real --link " << (app.link ? 1 : 0) << L" --battery " << app.battery
      << L" --gauge " << kGauges[app.gauge] << L" --connect-delay " << kConnectDelayMs;
  if (wakeMask) cmd << L" --wake-mask " << std::hex << wakeMask << std::dec;
  for (int i = 0; i < layout::kButtonCount; ++i) {
    if (isDown(i)) cmd << L" --low " << layout::kButtons[i].gpio;
  }

  SECURITY_ATTRIBUTES sa = {sizeof sa, nullptr, TRUE};
  HANDLE outRead = nullptr, outWrite = nullptr, inRead = nullptr, inWrite = nullptr;
  if (!CreatePipe(&outRead, &outWrite, &sa, 0) || !CreatePipe(&inRead, &inWrite, &sa, 0)) {
    note(L"Could not start the remote's program: no pipe");
    return false;
  }
  SetHandleInformation(outRead, HANDLE_FLAG_INHERIT, 0);
  SetHandleInformation(inWrite, HANDLE_FLAG_INHERIT, 0);

  STARTUPINFOW si = {};
  si.cb = sizeof si;
  si.dwFlags = STARTF_USESTDHANDLES;
  si.hStdInput = inRead;
  si.hStdOutput = outWrite;
  si.hStdError = outWrite;
  PROCESS_INFORMATION pi = {};
  std::wstring line = cmd.str();
  const BOOL ok = CreateProcessW(nullptr, &line[0], nullptr, nullptr, TRUE, CREATE_NO_WINDOW, nullptr, nullptr, &si, &pi);
  CloseHandle(outWrite);
  CloseHandle(inRead);
  if (!ok) {
    CloseHandle(outRead);
    CloseHandle(inWrite);
    note(L"Could not start " + app.firmwarePath);
    app.power = Power::Off;
    return false;
  }
  CloseHandle(pi.hThread);
  app.process = pi.hProcess;
  app.input = inWrite;
  app.power = Power::Awake;
  app.paired = false;

  HANDLE watched = nullptr;
  DuplicateHandle(GetCurrentProcess(), pi.hProcess, GetCurrentProcess(), &watched, 0, FALSE, DUPLICATE_SAME_ACCESS);
  CloseHandle(CreateThread(nullptr, 0, readBoard, new Reader{outRead, watched, app.hwnd, app.generation}, 0, nullptr));
  redraw();
  return true;
}

uint64_t heldWakeMask() {
  uint64_t mask = 0;
  for (int i = 0; i < layout::kButtonCount; ++i) {
    if (isDown(i) && layout::kButtons[i].wake) mask |= 1ULL << layout::kButtons[i].gpio;
  }
  return mask;
}

std::wstring seconds(unsigned long ms) {
  wchar_t text[32];
  std::swprintf(text, 32, L"%6.1f s  ", ms / 1000.0);
  return text;
}

// One line from the board: "<ms> <event> ...". See esp32/emulator/README.md.
void onBoardLine(const std::string &raw) {
  std::istringstream in(raw);
  unsigned long ms = 0;
  std::string event;
  in >> ms >> event;
  const std::wstring at = seconds(ms);

  if (event == "boot") {
    std::string cause;
    in >> cause;
    note(at + (cause == "ext1" ? L"Woke up" : L"Switched on"));
  } else if (event == "paired") {
    int value = 0;
    in >> value;
    const bool was = app.paired;
    app.paired = value == 1;
    if (!app.paired) releaseHeldKeys();
    note(at + (app.paired ? L"Connected to the laptop" : was ? L"Connection to the laptop lost" : L"Waiting for the laptop to connect"));
  } else if (event == "key") {
    std::string kind, page, code, reach;
    in >> kind;
    if (kind == "release-all") {
      in >> reach;
      if (reach == "sent") releaseHeldKeys();
      note(at + L"All keys released" + (reach == "sent" ? L"" : L" (not connected)"));
      return;
    }
    in >> page >> code >> reach;
    const uint8_t pageId = page == "keyboard" ? hid::kPageKeyboard : hid::kPageConsumer;
    const uint16_t usage = static_cast<uint16_t>(std::strtoul(code.c_str(), nullptr, 16));
    hid::WindowsKey key;
    if (!hid::windowsKey(pageId, usage, key)) {
      note(at + L"Unknown key " + widen(code));
      return;
    }
    const int button = buttonByUsage(pageId, usage);
    const std::wstring who = button >= 0 ? std::wstring(L" (") + layout::kButtons[button].name + L")" : L"";
    const bool sent = reach == "sent";
    if (sent) {
      if (kind == "down") keyDown(key);
      else if (kind == "up") keyUp(key);
      else {
        keyDown(key);
        keyUp(key);
      }
    }
    const wchar_t *what = kind == "down" ? L" down" : kind == "up" ? L" up" : L" pressed and released";
    note(at + widen(key.name) + what + who + (sent ? L"" : L", not sent: not connected"));
    if (button >= 0) app.lastButton = button;
  } else if (event == "battery") {
    in >> app.reportedBattery;
    note(at + L"Battery level sent: " + std::to_wstring(app.reportedBattery) + L"%");
  } else if (event == "write") {
    int pin = -1, value = -1;
    in >> pin >> value;
    if (pin == layout::kNeopixelPowerPin) app.neopixelPower = value;
    if (pin == layout::kI2cPowerPin) app.i2cPower = value;
    redraw();
  } else if (event == "gauge") {
    std::string chip, state;
    in >> chip >> state;
    if (state == "found") app.chip = widen(chip);
  } else if (event == "sleep") {
    note(at + L"Asleep after 5 minutes without a press");
  } else if (event == "error") {
    note(at + L"Error: " + widen(raw.substr(raw.find("error") + 6)));
  }
}

void onBoardExit(DWORD code) {
  CloseHandle(app.input);
  app.input = nullptr;
  CloseHandle(app.process);
  app.process = nullptr;
  app.paired = false;
  releaseHeldKeys();
  if (code == kExitSleep) {
    app.power = Power::Asleep;
    note(L"          A button that wakes the remote starts it again");
    // A wake button already held wakes it straight away, as on the chip.
    const uint64_t mask = heldWakeMask();
    if (mask) startBoard(mask);
  } else {
    app.power = Power::Off;
    note(L"          The remote's program stopped, code " + std::to_wstring(code));
  }
  redraw();
}

// ---- Buttons and controls ----

void buttonDown(int i) {
  const layout::Button &b = layout::kButtons[i];
  app.lastButton = i;
  switch (app.power) {
    case Power::Awake:
      tellBoard("pin " + std::to_string(b.gpio) + " 0");
      break;
    case Power::Asleep:
      if (b.wake) startBoard(1ULL << b.gpio);
      else note(std::wstring(L"          ") + b.name + L" does not wake the remote");
      break;
    case Power::Off:
      note(L"          The remote is switched off");
      break;
  }
  redraw();
}

void buttonUp(int i) {
  if (app.power == Power::Awake) tellBoard("pin " + std::to_string(layout::kButtons[i].gpio) + " 1");
  redraw();
}

void setLatched(int i, bool on) {
  if (app.latched[i] == on) return;
  const bool was = isDown(i);
  app.latched[i] = on;
  if (!was && isDown(i)) buttonDown(i);
  else if (was && !isDown(i)) buttonUp(i);
}

void setPower(bool on) {
  if (on && app.power == Power::Off) {
    startBoard(0);
  } else if (!on && app.power != Power::Off) {
    stopBoard();
    app.power = Power::Off;
    note(L"          Switched off");
  }
  redraw();
}

void setLink(bool on) {
  app.link = on;
  tellBoard(on ? "link 1" : "link 0");
  note(on ? L"          Laptop Bluetooth on" : L"          Laptop Bluetooth off");
}

void setBattery(int percent) {
  app.battery = percent < 0 ? 0 : percent > 100 ? 100 : percent;
  tellBoard("battery " + std::to_string(app.battery));
  redraw();
}

void skip(unsigned long ms) {
  if (app.power != Power::Awake) return;
  tellBoard("skip " + std::to_string(ms));
  note(L"          Skipped " + std::to_wstring(ms / 60000) + L" minutes ahead");
}

void onControl(int control) {
  switch (control) {
    case kPowerToggle: setPower(app.power == Power::Off); break;
    case kLinkToggle: setLink(!app.link); break;
    case kBatteryDown: setBattery(app.battery - 5); break;
    case kBatteryUp: setBattery(app.battery + 5); break;
    case kGaugeCycle:
      app.gauge = (app.gauge + 1) % 3;
      note(std::wstring(L"          Battery monitor: ") + kGaugeNames[app.gauge] + L", from the next start");
      break;
    case kSkip: skip(5UL * 60UL * 1000UL); break;
    case kKeysToggle:
      app.sendKeys = !app.sendKeys;
      if (!app.sendKeys) releaseHeldKeys();
      redraw();
      break;
  }
}

// ---- Drawing ----

void fillRound(HDC dc, const RECT &r, int radius, COLORREF fill, COLORREF edge) {
  HBRUSH brush = CreateSolidBrush(fill);
  HPEN pen = CreatePen(PS_SOLID, 1, edge);
  HGDIOBJ oldBrush = SelectObject(dc, brush);
  HGDIOBJ oldPen = SelectObject(dc, pen);
  RoundRect(dc, r.left, r.top, r.right, r.bottom, radius, radius);
  SelectObject(dc, oldBrush);
  SelectObject(dc, oldPen);
  DeleteObject(brush);
  DeleteObject(pen);
}

void dot(HDC dc, int x, int y, int d, COLORREF colour) {
  RECT r = {x, y, x + d, y + d};
  fillRound(dc, r, d, colour, colour);
}

void write(HDC dc, HFONT font, COLORREF colour, const std::wstring &s, RECT r, UINT format) {
  SelectObject(dc, font);
  SetTextColor(dc, colour);
  DrawTextW(dc, s.c_str(), static_cast<int>(s.size()), &r, format | DT_NOPREFIX);
}

// A labelled control: its name on the left, a pill on the right.
void pill(HDC dc, int control, const std::wstring &name, const std::wstring &value, bool on, int x, int y, int w) {
  write(dc, app.small, kMuted, name, {x, y, x + S(w - 74), y + S(24)}, DT_LEFT | DT_VCENTER | DT_SINGLELINE);
  RECT r = {x + S(w - 70), y + S(1), x + S(w), y + S(23)};
  fillRound(dc, r, S(22), on ? kPressed : kPanel, on ? kPressed : kLine);
  write(dc, app.small, on ? kKeyText : kText, value, r, DT_CENTER | DT_VCENTER | DT_SINGLELINE);
  app.controls[control] = r;
}

void smallButton(HDC dc, int control, const std::wstring &s, RECT r) {
  fillRound(dc, r, S(8), kPanel, kLine);
  write(dc, app.small, kText, s, r, DT_CENTER | DT_VCENTER | DT_SINGLELINE);
  app.controls[control] = r;
}

int drawControls(HDC dc, int x, int y) {
  const int half = (kRightWidth - 12) / 2;
  const int right = x + S(half + 12);
  pill(dc, kPowerToggle, L"Power switch", app.power == Power::Off ? L"Off" : L"On", app.power != Power::Off, x, y, half);
  pill(dc, kLinkToggle, L"Laptop Bluetooth", app.link ? L"On" : L"Off", app.link, right, y, half);
  y += S(30);

  write(dc, app.small, kMuted, L"Battery", {x, y, x + S(60), y + S(24)}, DT_LEFT | DT_VCENTER | DT_SINGLELINE);
  smallButton(dc, kBatteryDown, L"-", {x + S(half - 74), y + S(1), x + S(half - 52), y + S(23)});
  write(dc, app.text, kText, std::to_wstring(app.battery) + L"%", {x + S(half - 52), y, x + S(half - 22), y + S(24)}, DT_CENTER | DT_VCENTER | DT_SINGLELINE);
  smallButton(dc, kBatteryUp, L"+", {x + S(half - 22), y + S(1), x + S(half), y + S(23)});
  pill(dc, kGaugeCycle, L"Battery chip", kGaugeNames[app.gauge], false, right, y, half);
  y += S(30);

  smallButton(dc, kSkip, L"Skip 5 minutes", {x, y + S(1), x + S(half), y + S(23)});
  pill(dc, kKeysToggle, L"Keys to Windows", app.sendKeys ? L"On" : L"Off", app.sendKeys, right, y, half);
  return y + S(34);
}

std::wstring upper(std::wstring s) {
  for (wchar_t &c : s) c = static_cast<wchar_t>(towupper(c));
  return s;
}

int drawStatus(HDC dc, int x, int y) {
  RECT box = {x, y, x + S(kRightWidth), y + S(46)};
  fillRound(dc, box, S(10), kPanel, kLine);
  COLORREF colour = kOff;
  std::wstring status = L"Off";
  if (app.power == Power::Asleep) {
    status = L"Asleep";
  } else if (app.power == Power::Awake) {
    colour = app.paired ? kOn : kWait;
    status = app.paired ? L"On, connected to the laptop" : app.link ? L"On, connecting to the laptop" : L"On, laptop Bluetooth off";
  }
  dot(dc, box.left + S(10), y + S(10), S(10), colour);
  write(dc, app.text, kText, status, {box.left + S(28), y + S(4), box.right - S(8), y + S(24)}, DT_LEFT | DT_VCENTER | DT_SINGLELINE);
  std::wstring detail;
  if (app.power == Power::Awake) {
    detail = L"Chip: " + (app.chip.empty() ? std::wstring(L"none found") : upper(app.chip));
    detail += L".  I2C power " + std::wstring(app.i2cPower == 1 ? L"on" : L"off");
    detail += L".  Battery sent: " + (app.reportedBattery < 0 ? std::wstring(L"not yet") : std::to_wstring(app.reportedBattery) + L"%");
  } else if (app.power == Power::Asleep) {
    detail = L"NeoPixel and I2C power off. A button that wakes it starts it again.";
  } else {
    detail = L"Turn the power switch on to start the remote's program.";
  }
  write(dc, app.small, kMuted, detail, {box.left + S(10), y + S(24), box.right - S(8), y + S(42)}, DT_LEFT | DT_VCENTER | DT_SINGLELINE | DT_END_ELLIPSIS);
  return y + S(56);
}

// Rows are drawn further apart than on the case, to leave room for each button's name.
constexpr float kRowStretch = 1.4f;
constexpr float kTopMm = 9.0f;
constexpr float kNameMm = 7.0f;

int drawRemote(HDC dc, int x, int y) {
  const float heightMm = kTopMm + layout::kRowMm[layout::kRows - 1] * kRowStretch + layout::kButtonMm + kNameMm + 4.0f;
  RECT body = {x, y, x + S(kBodyWidth), y + S(heightMm * kPxPerMm)};
  fillRound(dc, body, S(28), kBody, kBody);
  const int centreX = x + S(kBodyWidth) / 2;
  const int key = S(layout::kButtonMm * kPxPerMm);

  for (int i = 0; i < layout::kButtonCount; ++i) {
    const layout::Button &b = layout::kButtons[i];
    const int cx = centreX + S(layout::kColumnMm[b.col] * kPxPerMm);
    const int top = y + S((kTopMm + layout::kRowMm[b.row] * kRowStretch) * kPxPerMm);
    RECT r = {cx - key / 2, top, cx + key / 2, top + key};
    const COLORREF fill = app.mouseButton == i ? kPressed : app.latched[i] ? kLatched : kKey;
    fillRound(dc, r, S(8), fill, app.lastButton == i ? kKeyText : kKeyEdge);
    write(dc, app.symbol, kKeyText, b.symbol, r, DT_CENTER | DT_VCENTER | DT_SINGLELINE);
    write(dc, app.label, kKeyLabel, b.name, {cx - S(36), r.bottom + S(2), cx + S(36), r.bottom + S(16)}, DT_CENTER | DT_TOP | DT_SINGLELINE);
    app.buttons[i] = r;
  }
  return body.bottom + S(10);
}

int drawLast(HDC dc, int x, int y) {
  RECT box = {x, y, x + S(kRightWidth), y + S(62)};
  fillRound(dc, box, S(10), kPanel, kLine);
  std::wstring head = L"Click a button to press it.";
  std::wstring body = L"Right-click a button to hold it down until you click it again.";
  if (app.lastButton >= 0) {
    const layout::Button &b = layout::kButtons[app.lastButton];
    head = std::wstring(b.name) + L": sends " + b.key + (b.wake ? L", wakes the remote" : L", does not wake the remote");
    body = std::wstring(L"In quickCast: ") + b.description;
  }
  write(dc, app.text, kText, head, {box.left + S(10), y + S(6), box.right - S(10), y + S(24)}, DT_LEFT | DT_SINGLELINE | DT_END_ELLIPSIS);
  write(dc, app.small, kMuted, body, {box.left + S(10), y + S(26), box.right - S(10), y + S(58)}, DT_LEFT | DT_WORDBREAK | DT_END_ELLIPSIS);
  return y + S(72);
}

int drawLog(HDC dc, int x, int y) {
  write(dc, app.text, kText, L"What the remote did", {x, y, x + S(kRightWidth), y + S(20)}, DT_LEFT | DT_SINGLELINE);
  y += S(22);
  RECT box = {x, y, x + S(kRightWidth), y + S(8 + 16 * kLogLines)};
  fillRound(dc, box, S(10), kPanel, kLine);
  int line = y + S(4);
  for (const std::wstring &entry : app.log) {
    write(dc, app.small, kMuted, entry, {box.left + S(8), line, box.right - S(8), line + S(16)}, DT_LEFT | DT_SINGLELINE | DT_END_ELLIPSIS);
    line += S(16);
  }
  return box.bottom + S(12);
}

// The remote on the left, its switches, state and log on the right.
int paint(HDC dc, const RECT &client) {
  HBRUSH page = CreateSolidBrush(kPage);
  FillRect(dc, &client, page);
  DeleteObject(page);
  SetBkMode(dc, TRANSPARENT);
  write(dc, app.title, kText, L"quickCast remote", {S(12), S(8), S(kWidth - 12), S(32)}, DT_LEFT | DT_SINGLELINE);
  write(dc, app.small, kMuted, L"The remote's real program, running on this computer", {S(12), S(32), S(kWidth - 12), S(48)}, DT_LEFT | DT_SINGLELINE);
  const int top = S(58);
  const int remoteBottom = drawRemote(dc, S(12), top);
  const int x = S(12 + kBodyWidth + 16);
  int y = drawControls(dc, x, top);
  y = drawStatus(dc, x, y);
  y = drawLast(dc, x, y);
  y = drawLog(dc, x, y);
  return y > remoteBottom ? y : remoteBottom;
}

int contentHeight() {
  HDC screen = GetDC(nullptr);
  HDC dc = CreateCompatibleDC(screen);
  HBITMAP bitmap = CreateCompatibleBitmap(screen, S(kWidth), S(2000));
  HGDIOBJ old = SelectObject(dc, bitmap);
  RECT r = {0, 0, S(kWidth), S(2000)};
  const int height = paint(dc, r);
  SelectObject(dc, old);
  DeleteObject(bitmap);
  DeleteDC(dc);
  ReleaseDC(nullptr, screen);
  return height;
}

// Saves a bitmap as a 24-bit BMP file.
bool saveBitmap(HDC dc, HBITMAP bitmap, int width, int height, const std::wstring &path) {
  BITMAPINFOHEADER info = {};
  info.biSize = sizeof info;
  info.biWidth = width;
  info.biHeight = height;
  info.biPlanes = 1;
  info.biBitCount = 24;
  info.biCompression = BI_RGB;
  const DWORD stride = ((width * 3) + 3) & ~3u;
  std::vector<unsigned char> pixels(stride * height);
  GetDIBits(dc, bitmap, 0, height, pixels.data(), reinterpret_cast<BITMAPINFO *>(&info), DIB_RGB_COLORS);

  BITMAPFILEHEADER file = {};
  file.bfType = 0x4D42;
  file.bfOffBits = sizeof file + sizeof info;
  file.bfSize = file.bfOffBits + static_cast<DWORD>(pixels.size());
  std::ofstream out(narrow(path).c_str(), std::ios::binary);
  out.write(reinterpret_cast<const char *>(&file), sizeof file);
  out.write(reinterpret_cast<const char *>(&info), sizeof info);
  out.write(reinterpret_cast<const char *>(pixels.data()), static_cast<std::streamsize>(pixels.size()));
  return static_cast<bool>(out);
}

// Saves this window's picture.
bool screenshot(const std::wstring &path) {
  RECT client;
  GetClientRect(app.hwnd, &client);
  HDC screen = GetDC(nullptr);
  HDC dc = CreateCompatibleDC(screen);
  HBITMAP bitmap = CreateCompatibleBitmap(screen, client.right, client.bottom);
  HGDIOBJ old = SelectObject(dc, bitmap);
  paint(dc, client);
  SelectObject(dc, old);
  const bool ok = saveBitmap(dc, bitmap, client.right, client.bottom, path);
  DeleteObject(bitmap);
  DeleteDC(dc);
  ReleaseDC(nullptr, screen);
  return ok;
}

// Saves another window's picture, found by its exact title, such as quickCast's own
// screen. PrintWindow with full content also takes in what WebView2 draws.
bool capture(const std::wstring &title, const std::wstring &path) {
  HWND window = FindWindowW(nullptr, title.c_str());
  RECT r;
  if (!window || !IsWindowVisible(window) || !GetWindowRect(window, &r)) return false;
  const int width = r.right - r.left;
  const int height = r.bottom - r.top;
  HDC screen = GetDC(nullptr);
  HDC dc = CreateCompatibleDC(screen);
  HBITMAP bitmap = CreateCompatibleBitmap(screen, width, height);
  HGDIOBJ old = SelectObject(dc, bitmap);
  const UINT kRenderFullContent = 0x00000002;  // PW_RENDERFULLCONTENT
  if (!PrintWindow(window, dc, kRenderFullContent)) BitBlt(dc, 0, 0, width, height, screen, r.left, r.top, SRCCOPY);
  SelectObject(dc, old);
  const bool ok = saveBitmap(dc, bitmap, width, height, path);
  DeleteObject(bitmap);
  DeleteDC(dc);
  ReleaseDC(nullptr, screen);
  return ok;
}

// ---- Scripts ----

void runScript() {
  while (app.scripted && app.scriptAt < app.script.size()) {
    if (static_cast<LONG>(GetTickCount() - app.scriptWaitUntil) < 0) return;
    std::wistringstream in(app.script[app.scriptAt++]);
    std::wstring step, arg;
    in >> step >> arg;
    if (step.empty() || step[0] == L'#') continue;
    const int button = buttonById(arg);
    if (step == L"wait") {
      app.scriptWaitUntil = GetTickCount() + static_cast<DWORD>(std::wcstoul(arg.c_str(), nullptr, 10));
    } else if ((step == L"press" || step == L"release") && button >= 0) {
      setLatched(button, step == L"press");
    } else if (step == L"power") {
      setPower(arg == L"on");
    } else if (step == L"link") {
      setLink(arg == L"on");
    } else if (step == L"battery") {
      setBattery(std::wcstol(arg.c_str(), nullptr, 10));
    } else if (step == L"skip") {
      skip(std::wcstoul(arg.c_str(), nullptr, 10));
    } else if (step == L"keys") {
      app.sendKeys = arg == L"on";
      if (!app.sendKeys) releaseHeldKeys();
    } else if (step == L"screenshot") {
      if (!screenshot(arg)) note(L"          Could not save " + arg);
    } else if (step == L"capture") {
      std::wstring file;
      in >> file;
      if (!capture(arg, file)) note(L"          Could not capture the window " + arg);
    } else if (step == L"quit") {
      PostMessageW(app.hwnd, WM_CLOSE, 0, 0);
      return;
    } else {
      note(L"          Script stopped at: " + step + L" " + arg);
      app.scripted = false;
    }
  }
}

// "tap <id> [ms]" and "hold <id> <ms>" become press, wait and release.
void loadScript(const std::vector<std::wstring> &lines) {
  for (const std::wstring &line : lines) {
    std::wistringstream in(line);
    std::wstring step, id, ms;
    in >> step >> id >> ms;
    if (step == L"tap" || step == L"hold") {
      app.script.push_back(L"press " + id);
      app.script.push_back(L"wait " + (ms.empty() ? std::wstring(L"150") : ms));
      app.script.push_back(L"release " + id);
    } else {
      app.script.push_back(line);
    }
  }
  app.scripted = true;
}

// ---- The window ----

int hitControl(POINT p) {
  for (int c = 0; c < kControlCount; ++c) {
    if (PtInRect(&app.controls[c], p)) return c;
  }
  return -1;
}

int hitButton(POINT p) {
  for (int i = 0; i < layout::kButtonCount; ++i) {
    if (PtInRect(&app.buttons[i], p)) return i;
  }
  return -1;
}

void releaseMouseButton() {
  if (app.mouseButton < 0) return;
  const int i = app.mouseButton;
  app.mouseButton = -1;
  if (!isDown(i)) buttonUp(i);
}

HFONT font(const wchar_t *face, double px, int weight) {
  return CreateFontW(-S(px), 0, 0, 0, weight, FALSE, FALSE, FALSE, DEFAULT_CHARSET, OUT_DEFAULT_PRECIS, CLIP_DEFAULT_PRECIS, CLEARTYPE_QUALITY,
                     DEFAULT_PITCH, face);
}

LRESULT CALLBACK windowProc(HWND hwnd, UINT msg, WPARAM wp, LPARAM lp) {
  switch (msg) {
    case WM_MOUSEACTIVATE:
      return MA_NOACTIVATE;  // keep the keyboard focus where it is
    case WM_LBUTTONDOWN: {
      const POINT p = {GET_X_LPARAM(lp), GET_Y_LPARAM(lp)};
      const int control = hitControl(p);
      if (control >= 0) {
        onControl(control);
        return 0;
      }
      const int button = hitButton(p);
      if (button < 0) return 0;
      if (app.latched[button]) {
        setLatched(button, false);
        return 0;
      }
      app.mouseButton = button;
      SetCapture(hwnd);
      buttonDown(button);
      return 0;
    }
    case WM_LBUTTONUP:
      if (app.mouseButton >= 0) {
        ReleaseCapture();  // sends WM_CAPTURECHANGED, which releases the button
        releaseMouseButton();
      }
      return 0;
    case WM_CAPTURECHANGED:
      releaseMouseButton();
      return 0;
    case WM_RBUTTONUP: {
      const POINT p = {GET_X_LPARAM(lp), GET_Y_LPARAM(lp)};
      const int button = hitButton(p);
      if (button >= 0) setLatched(button, !app.latched[button]);
      return 0;
    }
    case WM_SETCURSOR:
      if (LOWORD(lp) == HTCLIENT) {
        POINT p;
        GetCursorPos(&p);
        ScreenToClient(hwnd, &p);
        SetCursor(LoadCursor(nullptr, hitControl(p) >= 0 || hitButton(p) >= 0 ? IDC_HAND : IDC_ARROW));
        return TRUE;
      }
      break;
    case WM_TIMER:
      repeatHeldKeys();
      runScript();
      return 0;
    case WM_FIRMWARE_LINE: {
      std::string *line = reinterpret_cast<std::string *>(lp);
      if (static_cast<int>(wp) == app.generation) onBoardLine(*line);
      delete line;
      return 0;
    }
    case WM_FIRMWARE_EXIT:
      if (static_cast<int>(wp) == app.generation) onBoardExit(static_cast<DWORD>(lp));
      return 0;
    case WM_PAINT: {
      PAINTSTRUCT ps;
      HDC dc = BeginPaint(hwnd, &ps);
      RECT client;
      GetClientRect(hwnd, &client);
      HDC buffer = CreateCompatibleDC(dc);
      HBITMAP bitmap = CreateCompatibleBitmap(dc, client.right, client.bottom);
      HGDIOBJ old = SelectObject(buffer, bitmap);
      paint(buffer, client);
      BitBlt(dc, 0, 0, client.right, client.bottom, buffer, 0, 0, SRCCOPY);
      SelectObject(buffer, old);
      DeleteObject(bitmap);
      DeleteDC(buffer);
      EndPaint(hwnd, &ps);
      return 0;
    }
    case WM_CLOSE:
      stopBoard();
      DestroyWindow(hwnd);
      return 0;
    case WM_DESTROY:
      PostQuitMessage(0);
      return 0;
  }
  return DefWindowProcW(hwnd, msg, wp, lp);
}

void makeDpiAware() {
  typedef BOOL(WINAPI * SetAware)();
  // Through void (*)(), which g++ 8 and newer accept without -Wcast-function-type.
  typedef void (*AnyFunction)();
  AnyFunction found = reinterpret_cast<AnyFunction>(GetProcAddress(GetModuleHandleW(L"user32.dll"), "SetProcessDPIAware"));
  SetAware set = reinterpret_cast<SetAware>(found);
  if (set) set();
}

std::wstring besideThisProgram(const wchar_t *file) {
  wchar_t path[MAX_PATH];
  GetModuleFileNameW(nullptr, path, MAX_PATH);
  std::wstring dir = path;
  return dir.substr(0, dir.find_last_of(L"\\/") + 1) + file;
}

void printLayout() {
  HANDLE out = GetStdHandle(STD_OUTPUT_HANDLE);
  for (int i = 0; i < layout::kButtonCount; ++i) {
    const layout::Button &b = layout::kButtons[i];
    hid::WindowsKey key = {};
    const bool known = hid::windowsKey(b.page, b.usage, key);
    char line[160];
    std::snprintf(line, sizeof line, "%s gpio=%u row=%u col=%u vk=0x%02X key=%s wake=%d\n", narrow(b.id).c_str(), b.gpio, b.row, b.col, known ? key.vk : 0,
                  known ? key.name : "?", b.wake ? 1 : 0);
    DWORD written = 0;
    WriteFile(out, line, static_cast<DWORD>(std::strlen(line)), &written, nullptr);
  }
}

}  // namespace

int WINAPI WinMain(HINSTANCE instance, HINSTANCE, LPSTR, int) {
  int argc = 0;
  wchar_t **argv = CommandLineToArgvW(GetCommandLineW(), &argc);
  app.firmwarePath = besideThisProgram(L"quickcast-firmware.exe");
  std::vector<std::wstring> script;
  bool startOn = true;
  for (int i = 1; i < argc; ++i) {
    const std::wstring option = argv[i];
    const std::wstring value = i + 1 < argc ? argv[i + 1] : L"";
    if (option == L"--list") {
      printLayout();
      return 0;
    } else if (option == L"--firmware" && !value.empty()) {
      app.firmwarePath = value, ++i;
    } else if (option == L"--script" && !value.empty()) {
      std::ifstream file(narrow(value).c_str());
      std::string line;
      while (std::getline(file, line)) script.push_back(widen(line.back() == '\r' ? line.substr(0, line.size() - 1) : line));
      ++i;
    } else if (option == L"--no-keys") {
      app.sendKeys = false;
    } else if (option == L"--off") {
      startOn = false;
    }
  }
  LocalFree(argv);

  makeDpiAware();
  HDC screen = GetDC(nullptr);
  app.scale = GetDeviceCaps(screen, LOGPIXELSX) / 96.0;
  ReleaseDC(nullptr, screen);
  app.title = font(L"Segoe UI Semibold", 17, FW_NORMAL);
  app.text = font(L"Segoe UI", 13, FW_NORMAL);
  app.small = font(L"Segoe UI", 11.5, FW_NORMAL);
  app.label = font(L"Segoe UI", 10.5, FW_NORMAL);
  app.symbol = font(L"Segoe UI Symbol", 15, FW_NORMAL);
  readRepeatSettings();

  WNDCLASSW wc = {};
  wc.lpfnWndProc = windowProc;
  wc.hInstance = instance;
  wc.hCursor = LoadCursor(nullptr, IDC_ARROW);
  wc.lpszClassName = L"quickCastRemote";
  RegisterClassW(&wc);

  RECT frame = {0, 0, S(kWidth), contentHeight()};
  const DWORD style = WS_POPUP | WS_CAPTION | WS_SYSMENU;
  const DWORD exStyle = WS_EX_TOPMOST | WS_EX_NOACTIVATE | WS_EX_TOOLWINDOW;
  AdjustWindowRectEx(&frame, style, FALSE, exStyle);
  RECT work;
  SystemParametersInfoW(SPI_GETWORKAREA, 0, &work, 0);
  const int w = frame.right - frame.left;
  const int h = frame.bottom - frame.top;
  app.hwnd = CreateWindowExW(exStyle, wc.lpszClassName, L"quickCast remote", style, work.right - w - S(16), work.top + S(16), w, h, nullptr, nullptr,
                             instance, nullptr);
  ShowWindow(app.hwnd, SW_SHOWNOACTIVATE);
  SetTimer(app.hwnd, kTickTimer, 15, nullptr);

  if (!script.empty()) loadScript(script);
  if (startOn) startBoard(0);

  MSG msg;
  while (GetMessageW(&msg, nullptr, 0, 0) > 0) {
    TranslateMessage(&msg);
    DispatchMessageW(&msg);
  }
  releaseHeldKeys();
  return 0;
}
