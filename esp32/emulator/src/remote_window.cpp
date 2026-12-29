// The quickCast remote on screen. It starts the emulated board, quickcast-firmware.exe,
// which runs the remote's real program, and shows the 15 buttons where they sit on the
// printed case. Clicking a button joins its pin to GND, as pressing the real one does,
// and the keys the program sends over its pretend Bluetooth go to Windows, the way the
// laptop's Bluetooth would deliver them. The window never takes the keyboard focus, so
// the keys reach whichever window is in front, as they would from the real remote.
//
// With --laptop, the pretend Bluetooth becomes a real connection over the home network
// to quickcast-receiver on a second computer, and every key goes there instead. No key
// reaches this computer's Windows in that mode. Windows only. See esp32/emulator/README.md.
#ifndef UNICODE
#define UNICODE
#endif
#ifndef _UNICODE
#define _UNICODE
#endif
#ifndef _WIN32_WINNT
#define _WIN32_WINNT 0x0600
#endif
#include <winsock2.h>
#include <ws2tcpip.h>
#include <windows.h>
#include <windowsx.h>
#include <shellapi.h>

#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <cwchar>
#include <chrono>
#include <condition_variable>
#include <cwctype>
#include <deque>
#include <fstream>
#include <mutex>
#include <sstream>
#include <string>
#include <vector>

#include "held_keys.h"
#include "hid_keys.h"
#include "remote_layout.h"
#include "remote_link.h"

static_assert(VK_F13 == 0x7C && VK_F24 == 0x87, "hid_keys.h: function keys");
static_assert(VK_MEDIA_PLAY_PAUSE == 0xB3 && VK_VOLUME_UP == 0xAF && VK_VOLUME_DOWN == 0xAE && VK_VOLUME_MUTE == 0xAD, "hid_keys.h: media keys");
static_assert(VK_PAUSE == 0x13 && VK_BROWSER_STOP == 0xA9, "hid_keys.h: Pause and Browser Stop");

namespace {

constexpr UINT WM_FIRMWARE_LINE = WM_APP + 1;
constexpr UINT WM_FIRMWARE_EXIT = WM_APP + 2;
constexpr UINT WM_LINK_STATE = WM_APP + 3;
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

// The link to the laptop, with --laptop. Off: not wanted. Looking: trying about once a
// second. Connected: the receiver accepted the code. Refused: it said no, and the
// window stops trying until the link switch is turned off and on.
enum class LinkState { Off, Looking, Connected, Refused };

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

  // Keys held down in Windows, and how Windows repeats a held key. The press, repeat
  // and release-all logic is shared with quickcast-receiver in held_keys.h.
  hid::HeldKeys held;

  std::deque<std::wstring> log;
  RECT controls[kControlCount] = {};
  RECT buttons[layout::kButtonCount] = {};

  // A script of steps, for screenshots and checks without a person at the mouse.
  std::vector<std::wstring> script;
  size_t scriptAt = 0;
  DWORD scriptWaitUntil = 0;
  bool scripted = false;
  bool hidden = false;
};

App app;

// The link to the laptop. The window thread asks for a connection and sends key lines;
// a worker thread connects, reads, sends keep-alives and posts each change of state
// to the window, as readBoard does for the board's lines.
struct Link {
  bool enabled = false;      // --laptop was given
  std::wstring laptop;       // the name or address as typed, for the window
  std::string host;
  std::string port = std::to_string(remote_link::kDefaultPort);
  std::string code;

  // Shared with the worker thread, under lock.
  std::mutex lock;
  std::condition_variable changed;
  bool want = false;              // the window wants a connection
  bool stop = false;              // the program is ending
  SOCKET sock = INVALID_SOCKET;   // the accepted connection, or none
  DWORD lastSent = 0;
  int heldCount = 0;              // keys down on the laptop, for the keep-alive rate

  // The window's view.
  LinkState state = LinkState::Off;
  std::wstring reason;
  HANDLE thread = nullptr;
};

Link lk;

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

// ---- The link to the laptop ----

// What a refusal or a lost connection means, in plain words for the window.
std::wstring plainReason(const std::string &reason) {
  if (reason == remote_link::kReasonWrongCode) return L"wrong link code";
  if (reason == remote_link::kReasonWrongVersion) return L"its link version differs from this one";
  if (reason == remote_link::kReasonNotPrivate) return L"this computer's address is not on a private network";
  if (reason == remote_link::kReasonReplaced) return L"another on-screen remote took its place";
  if (reason == remote_link::kReasonClosing) return L"the receiver stopped";
  if (reason == remote_link::kReasonSilence) return L"it heard nothing for 5 s";
  if (reason == remote_link::kReasonNoHello) return L"the link code did not arrive in time";
  if (reason == remote_link::kReasonLineTooLong || reason == remote_link::kReasonUnknownLine || reason == remote_link::kReasonUnknownKey) return L"it did not understand a line";
  return widen(reason);
}

// A refusal the window must not retry on its own: trying again would get the same
// answer, or would fight another on-screen remote for the laptop.
bool finalRefusal(const std::string &reason) {
  return reason == remote_link::kReasonWrongCode || reason == remote_link::kReasonWrongVersion || reason == remote_link::kReasonNotPrivate || reason == remote_link::kReasonReplaced;
}

void postLinkState(LinkState state, const std::wstring &reason) {
  PostMessageW(app.hwnd, WM_LINK_STATE, static_cast<WPARAM>(state), reinterpret_cast<LPARAM>(new std::wstring(reason)));
}

bool sendRaw(SOCKET s, const char *data, int size) {
  while (size > 0) {
    const int n = send(s, data, size, 0);
    if (n <= 0) return false;
    data += n;
    size -= n;
  }
  return true;
}

// Sends one line to the laptop, if connected. Called on the window thread for keys
// and on the worker thread for keep-alives, so it takes the lock.
void linkSend(const std::string &text) {
  std::lock_guard<std::mutex> guard(lk.lock);
  if (lk.sock == INVALID_SOCKET) return;
  const std::string line = text + "\n";
  sendRaw(lk.sock, line.data(), static_cast<int>(line.size()));
  lk.lastSent = GetTickCount();
}

// Resolves the laptop's IPv4 address, connects, and sends the first line. Returns the
// accepted connection, or INVALID_SOCKET with the reason and whether to stop trying.
SOCKET connectToLaptop(std::string &why, bool &final) {
  final = false;
  addrinfo hints = {};
  hints.ai_family = AF_INET;  // the receiver listens on IPv4 only
  hints.ai_socktype = SOCK_STREAM;
  addrinfo *found = nullptr;
  if (getaddrinfo(lk.host.c_str(), lk.port.c_str(), &hints, &found) != 0 || !found) {
    why = "no computer with that name was found";
    return INVALID_SOCKET;
  }
  SOCKET s = socket(AF_INET, SOCK_STREAM, 0);
  if (s == INVALID_SOCKET) {
    freeaddrinfo(found);
    why = "no socket";
    return INVALID_SOCKET;
  }
  u_long nonBlocking = 1;
  ioctlsocket(s, FIONBIO, &nonBlocking);
  const int started = connect(s, found->ai_addr, static_cast<int>(found->ai_addrlen));
  freeaddrinfo(found);
  if (started != 0 && WSAGetLastError() != WSAEWOULDBLOCK) {
    closesocket(s);
    why = "could not connect";
    return INVALID_SOCKET;
  }
  fd_set writable, failed;
  FD_ZERO(&writable);
  FD_ZERO(&failed);
  FD_SET(s, &writable);
  FD_SET(s, &failed);
  timeval wait = {1, 500000};
  const int ready = select(0, nullptr, &writable, &failed, &wait);
  int error = 0;
  int errorSize = sizeof error;
  getsockopt(s, SOL_SOCKET, SO_ERROR, reinterpret_cast<char *>(&error), &errorSize);
  if (ready <= 0 || FD_ISSET(s, &failed) || error != 0) {
    closesocket(s);
    why = ready == 0 ? "no answer from that address" : error == WSAECONNREFUSED ? "no receiver is listening there" : "could not connect";
    return INVALID_SOCKET;
  }
  nonBlocking = 0;
  ioctlsocket(s, FIONBIO, &nonBlocking);

  char hello[remote_link::kMaxLine + 2];
  const int n = remote_link::writeHello(hello, sizeof hello, lk.code.c_str());
  if (!sendRaw(s, hello, n)) {
    closesocket(s);
    why = "could not send the link code";
    return INVALID_SOCKET;
  }
  remote_link::LineReader reader;
  const DWORD until = GetTickCount() + remote_link::kHelloTimeoutMs;
  while (static_cast<LONG>(until - GetTickCount()) > 0) {
    fd_set readable;
    FD_ZERO(&readable);
    FD_SET(s, &readable);
    timeval slice = {0, 100000};
    if (select(0, &readable, nullptr, nullptr, &slice) <= 0) continue;
    char chunk[64];
    const int got = recv(s, chunk, sizeof chunk, 0);
    if (got <= 0) break;
    for (int i = 0; i < got; ++i) {
      if (reader.push(chunk[i]) != remote_link::LineReader::Line) continue;
      remote_link::Message m;
      if (remote_link::parse(reader.line(), m) && m.kind == remote_link::Kind::Ok) return s;
      closesocket(s);
      if (remote_link::parse(reader.line(), m) && (m.kind == remote_link::Kind::Refused || m.kind == remote_link::Kind::Bye)) {
        why = m.reason;
        final = finalRefusal(m.reason);
      } else {
        why = "an unexpected first answer";
      }
      return INVALID_SOCKET;
    }
  }
  closesocket(s);
  why = "no answer to the link code";
  return INVALID_SOCKET;
}

// The worker thread: connects whenever the window wants a connection, reads the
// receiver's lines, sends keep-alives, and reports each change.
DWORD WINAPI linkWorker(void *) {
  for (;;) {
    std::unique_lock<std::mutex> guard(lk.lock);
    lk.changed.wait(guard, [] { return lk.want || lk.stop; });
    if (lk.stop) return 0;
    guard.unlock();

    std::string why;
    bool final = false;
    const SOCKET s = connectToLaptop(why, final);
    if (s == INVALID_SOCKET) {
      guard.lock();
      if (final) lk.want = false;
      const bool wanted = lk.want;
      guard.unlock();
      if (final) postLinkState(LinkState::Refused, plainReason(why));
      else if (wanted) postLinkState(LinkState::Looking, widen(why));
      guard.lock();
      lk.changed.wait_for(guard, std::chrono::milliseconds(1000), [] { return !lk.want || lk.stop; });
      continue;
    }

    guard.lock();
    if (!lk.want || lk.stop) {
      guard.unlock();
      closesocket(s);
      continue;
    }
    lk.sock = s;
    lk.lastSent = GetTickCount();
    lk.heldCount = 0;
    guard.unlock();
    postLinkState(LinkState::Connected, L"");

    remote_link::LineReader reader;
    DWORD lastHeard = GetTickCount();
    std::string downWhy;
    bool retry = true;
    bool ended = false;
    while (!ended) {
      fd_set readable;
      FD_ZERO(&readable);
      FD_SET(s, &readable);
      timeval slice = {0, 50000};
      const int ready = select(0, &readable, nullptr, nullptr, &slice);
      if (ready > 0) {
        char chunk[256];
        const int got = recv(s, chunk, sizeof chunk, 0);
        if (got <= 0) {
          downWhy = "the connection closed";
          break;
        }
        lastHeard = GetTickCount();
        for (int i = 0; i < got && !ended; ++i) {
          if (reader.push(chunk[i]) != remote_link::LineReader::Line) continue;
          remote_link::Message m;
          if (!remote_link::parse(reader.line(), m) || m.kind != remote_link::Kind::Bye) continue;  // ping, and anything else, means only "still here"
          downWhy = m.reason;
          retry = !finalRefusal(m.reason);
          ended = true;
        }
        if (ended) break;
      }
      const DWORD now = GetTickCount();
      if (now - lastHeard >= remote_link::kIdleSilenceMs) {
        downWhy = remote_link::kReasonSilence;
        break;
      }
      guard.lock();
      const bool wanted = lk.want && !lk.stop;
      const DWORD every = lk.heldCount > 0 ? remote_link::kHeldKeepAliveMs : remote_link::kIdleKeepAliveMs;
      const bool due = now - lk.lastSent >= every;
      guard.unlock();
      if (!wanted) {
        downWhy = "";
        break;
      }
      if (due) linkSend("ping");
    }

    guard.lock();
    closesocket(lk.sock);
    lk.sock = INVALID_SOCKET;
    lk.heldCount = 0;
    const bool wanted = lk.want && !lk.stop;
    if (!retry) lk.want = false;
    guard.unlock();
    if (!wanted) postLinkState(LinkState::Off, L"");
    else if (!retry) postLinkState(LinkState::Refused, plainReason(downWhy));
    else postLinkState(LinkState::Looking, plainReason(downWhy));
  }
}

// The window asks for the connection, or asks for it to end.
void linkWant(bool on) {
  if (!lk.enabled) return;
  {
    std::lock_guard<std::mutex> guard(lk.lock);
    lk.want = on;
    if (!on && lk.sock != INVALID_SOCKET) {
      const char bye[] = "bye closing\n";
      sendRaw(lk.sock, bye, sizeof bye - 1);
      shutdown(lk.sock, SD_BOTH);  // the worker's recv returns, and it reports Off
    }
  }
  lk.changed.notify_all();
  if (on && lk.state != LinkState::Connected) {
    lk.state = LinkState::Looking;
    lk.reason.clear();
    redraw();
  }
}

void linkStart() {
  lk.thread = CreateThread(nullptr, 0, linkWorker, nullptr, 0, nullptr);
}

void linkStop() {
  if (!lk.enabled) return;
  linkWant(false);
  {
    std::lock_guard<std::mutex> guard(lk.lock);
    lk.stop = true;
  }
  lk.changed.notify_all();
  if (lk.thread) {
    WaitForSingleObject(lk.thread, 2000);
    CloseHandle(lk.thread);
    lk.thread = nullptr;
  }
}

// A key line for the laptop: "key down keyboard 0x6E". Nothing goes when Keys to
// laptop is off, as nothing goes to Windows when Keys to Windows is off.
void linkKey(const char *kind, uint8_t page, uint16_t usage) {
  if (!app.sendKeys) return;
  char line[remote_link::kMaxLine + 2];
  const int n = remote_link::writeKey(line, sizeof line, kind, page, usage);
  std::lock_guard<std::mutex> guard(lk.lock);
  if (lk.sock == INVALID_SOCKET) return;
  sendRaw(lk.sock, line, n);
  lk.lastSent = GetTickCount();
  if (std::strcmp(kind, "down") == 0) ++lk.heldCount;
  else if (std::strcmp(kind, "up") == 0 && lk.heldCount > 0) --lk.heldCount;
}

void linkReleaseAll() {
  {
    std::lock_guard<std::mutex> guard(lk.lock);
    if (lk.sock == INVALID_SOCKET) return;
    lk.heldCount = 0;
  }
  linkSend("key release-all");
}

// ---- Keys to Windows ----

// The one place a key reaches Windows. hid::HeldKeys calls it for each press, repeat
// and release. With --laptop nothing is ever held here, so nothing reaches it.
void sendToWindows(const hid::WindowsKey &key, bool down, void *) {
  if (!app.sendKeys || lk.enabled) return;
  INPUT in = {};
  in.type = INPUT_KEYBOARD;
  in.ki.wVk = key.vk;
  in.ki.wScan = static_cast<WORD>(MapVirtualKeyW(key.vk, MAPVK_VK_TO_VSC));
  in.ki.dwFlags = (down ? 0 : KEYEVENTF_KEYUP) | (key.extended ? KEYEVENTF_EXTENDEDKEY : 0);
  SendInput(1, &in, sizeof in);
}

void keyDown(const hid::WindowsKey &key) {
  if (lk.enabled) return;
  app.held.down(key, GetTickCount());
}

void keyUp(const hid::WindowsKey &key) {
  if (lk.enabled) return;
  app.held.up(key);
}

// No key may stay down in Windows when the link drops or the remote stops. With
// --laptop the receiver lets go of its keys on its own when the connection ends, and
// is asked to when Keys to laptop is turned off.
void releaseHeldKeys() {
  if (lk.enabled) linkReleaseAll();
  else app.held.releaseAll();
}

void repeatHeldKeys() { app.held.repeat(GetTickCount()); }

void readRepeatSettings() {
  int delay = 1;
  DWORD speed = 31;
  SystemParametersInfoW(SPI_GETKEYBOARDDELAY, 0, &delay, 0);
  SystemParametersInfoW(SPI_GETKEYBOARDSPEED, 0, &speed, 0);
  const DWORD repeatDelay = static_cast<DWORD>((delay + 1) * 250);                    // 0 to 3: 250 to 1000 ms
  const double perSecond = 2.5 + (30.0 - 2.5) * static_cast<double>(speed) / 31.0;  // 0 to 31: about 2.5 to 30
  app.held.setRepeat(repeatDelay, static_cast<DWORD>(1000.0 / perSecond));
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
  linkWant(false);   // the remote sleeps or is switched off: the connection closes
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
  // With --laptop the board starts with no link, and is told "link 1" when the
  // receiver accepts the code. The pretend connection delay is only for the pretend link.
  std::wstringstream cmd;
  cmd << L'"' << app.firmwarePath << L"\" --clock real --link " << (app.link && !lk.enabled ? 1 : 0) << L" --battery " << app.battery
      << L" --gauge " << kGauges[app.gauge] << L" --connect-delay " << (lk.enabled ? 0 : kConnectDelayMs);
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
  if (lk.enabled && app.link) linkWant(true);  // the remote woke or was switched on: connect again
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
    if (sent && lk.enabled) {
      linkKey(kind.c_str(), pageId, usage);
    } else if (sent) {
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
  linkWant(false);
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
  if (lk.enabled) {
    // The switch is the link to the laptop: off disconnects and stays off, on connects.
    if (on && app.power == Power::Awake) linkWant(true);
    if (!on) {
      linkWant(false);
      lk.state = LinkState::Off;
      lk.reason.clear();
    }
    note(on ? L"          Link to laptop on" : L"          Link to laptop off");
    redraw();
    return;
  }
  tellBoard(on ? "link 1" : "link 0");
  note(on ? L"          Laptop Bluetooth on" : L"          Laptop Bluetooth off");
}

// A change the worker thread reported. The board is told "link 1" and "link 0" here,
// so the real connection stands in for the Bluetooth link.
void onLinkState(LinkState state, const std::wstring &reason) {
  const LinkState was = lk.state;
  if (state == LinkState::Looking && was == LinkState::Looking && reason == lk.reason) return;  // the same failure, once a second
  lk.state = state;
  lk.reason = reason;
  if (state == LinkState::Connected) {
    tellBoard("link 1");
    note(L"          Connected to " + lk.laptop);
  } else {
    if (was == LinkState::Connected) tellBoard("link 0");
    if (state == LinkState::Refused) note(L"          Refused by " + lk.laptop + L": " + reason);
    else if (was == LinkState::Connected && !reason.empty()) note(L"          Connection to " + lk.laptop + L" lost: " + reason);
    else if (was == LinkState::Connected) note(L"          Disconnected from " + lk.laptop);
    else if (state == LinkState::Looking && !reason.empty()) note(L"          Looking for " + lk.laptop + L": " + reason);
  }
  redraw();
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
  pill(dc, kLinkToggle, lk.enabled ? L"Link to laptop" : L"Laptop Bluetooth", app.link ? L"On" : L"Off", app.link, right, y, half);
  y += S(30);

  write(dc, app.small, kMuted, L"Battery", {x, y, x + S(60), y + S(24)}, DT_LEFT | DT_VCENTER | DT_SINGLELINE);
  smallButton(dc, kBatteryDown, L"-", {x + S(half - 74), y + S(1), x + S(half - 52), y + S(23)});
  write(dc, app.text, kText, std::to_wstring(app.battery) + L"%", {x + S(half - 52), y, x + S(half - 22), y + S(24)}, DT_CENTER | DT_VCENTER | DT_SINGLELINE);
  smallButton(dc, kBatteryUp, L"+", {x + S(half - 22), y + S(1), x + S(half), y + S(23)});
  pill(dc, kGaugeCycle, L"Battery chip", kGaugeNames[app.gauge], false, right, y, half);
  y += S(30);

  smallButton(dc, kSkip, L"Skip 5 minutes", {x, y + S(1), x + S(half), y + S(23)});
  pill(dc, kKeysToggle, lk.enabled ? L"Keys to laptop" : L"Keys to Windows", app.sendKeys ? L"On" : L"Off", app.sendKeys, right, y, half);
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
  } else if (app.power == Power::Awake && lk.enabled) {
    colour = lk.state == LinkState::Connected ? kOn : kWait;
    if (lk.state == LinkState::Connected) status = L"On, connected to " + lk.laptop;
    else if (lk.state == LinkState::Refused) status = L"On, refused by " + lk.laptop + L": " + lk.reason;
    else if (!app.link) status = L"On, link to the laptop off";
    else status = L"On, looking for " + lk.laptop + (lk.reason.empty() ? L"" : L": " + lk.reason);
  } else if (app.power == Power::Awake) {
    colour = app.paired ? kOn : kWait;
    status = app.paired ? L"On, connected to the laptop" : app.link ? L"On, connecting to the laptop" : L"On, laptop Bluetooth off";
  }
  dot(dc, box.left + S(10), y + S(10), S(10), colour);
  write(dc, app.text, kText, status, {box.left + S(28), y + S(4), box.right - S(8), y + S(24)}, DT_LEFT | DT_VCENTER | DT_SINGLELINE);
  std::wstring detail;
  if (app.power == Power::Awake && lk.enabled && lk.state == LinkState::Refused) {
    detail = L"Turn Link to laptop off and on to try again.";
  } else if (app.power == Power::Awake) {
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
  const std::wstring where = lk.enabled ? L"The remote's real program. Its keys go to " + lk.laptop + L" over the home network, not to this computer"
                                        : L"The remote's real program, running on this computer";
  write(dc, app.small, kMuted, where, {S(12), S(32), S(kWidth - 12), S(48)}, DT_LEFT | DT_SINGLELINE | DT_END_ELLIPSIS);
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
    case WM_LINK_STATE: {
      std::wstring *reason = reinterpret_cast<std::wstring *>(lp);
      onLinkState(static_cast<LinkState>(wp), *reason);
      delete reason;
      return 0;
    }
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
      linkStop();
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
    } else if (option == L"--hidden") {
      app.hidden = true;
    } else if (option == L"--laptop" && !value.empty()) {
      // "LIVING-ROOM-LAPTOP", "192.168.1.20" or either with ":47815".
      lk.enabled = true;
      lk.laptop = value;
      std::string target = narrow(value);
      const size_t colon = target.find_last_of(':');
      if (colon != std::string::npos && colon + 1 < target.size() && target.find_first_not_of("0123456789", colon + 1) == std::string::npos) {
        lk.port = target.substr(colon + 1);
        target = target.substr(0, colon);
      }
      lk.host = target;
      ++i;
    } else if (option == L"--code" && !value.empty()) {
      lk.code = narrow(value);
      ++i;
    }
  }
  LocalFree(argv);
  if (lk.enabled && !remote_link::isValidCode(lk.code.c_str())) {
    MessageBoxW(nullptr, L"--laptop needs --code with the six-digit link code the receiver shows.", L"quickCast remote", MB_OK | MB_ICONWARNING);
    return 2;
  }
  WSADATA wsa;
  if (lk.enabled && WSAStartup(MAKEWORD(2, 2), &wsa) != 0) return 2;

  makeDpiAware();
  HDC screen = GetDC(nullptr);
  app.scale = GetDeviceCaps(screen, LOGPIXELSX) / 96.0;
  ReleaseDC(nullptr, screen);
  app.title = font(L"Segoe UI Semibold", 17, FW_NORMAL);
  app.text = font(L"Segoe UI", 13, FW_NORMAL);
  app.small = font(L"Segoe UI", 11.5, FW_NORMAL);
  app.label = font(L"Segoe UI", 10.5, FW_NORMAL);
  app.symbol = font(L"Segoe UI Symbol", 15, FW_NORMAL);
  app.held.setSender(sendToWindows, nullptr);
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
  if (!app.hidden) ShowWindow(app.hwnd, SW_SHOWNOACTIVATE);
  SetTimer(app.hwnd, kTickTimer, 15, nullptr);

  if (lk.enabled) linkStart();
  if (!script.empty()) loadScript(script);
  if (startOn) startBoard(0);

  MSG msg;
  while (GetMessageW(&msg, nullptr, 0, 0) > 0) {
    TranslateMessage(&msg);
    DispatchMessageW(&msg);
  }
  releaseHeldKeys();
  linkStop();
  if (lk.enabled) WSACleanup();
  return 0;
}
