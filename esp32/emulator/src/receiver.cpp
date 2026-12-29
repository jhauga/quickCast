// quickcast-receiver: the laptop's half of the link between two computers. It listens
// on the home network for the on-screen remote, checks its link code, and presses on
// this computer the keys the remote's program sends, with SendInput, exactly as the
// laptop's Bluetooth keyboard driver would from the real remote. quickCast then sees
// F13 to F24 and the media keys arrive through the same hotkeys as always.
//
// It is narrow by design: it runs only when started, takes connections only from
// private addresses, one controller at a time, presses only the keys hid_keys.h knows,
// ends the connection on any line it does not know, and lets go of every key when the
// connection ends, on request, and after a short silence, so a stalled network can
// never turn a press into a hold. One loop around select, no threads.
//
// It builds on Windows and Linux. Only the Windows build can press keys; elsewhere, and
// with --no-keys, it prints what it would press. See esp32/emulator/README.md.
#ifdef _WIN32
#ifndef _WIN32_WINNT
#define _WIN32_WINNT 0x0600
#endif
#include <winsock2.h>
#include <ws2tcpip.h>
#include <iphlpapi.h>
#include <windows.h>
typedef SOCKET Socket;
const Socket kNoSocket = INVALID_SOCKET;
#else
#include <arpa/inet.h>
#include <errno.h>
#include <ifaddrs.h>
#include <net/if.h>
#include <netinet/in.h>
#include <signal.h>
#include <sys/select.h>
#include <sys/socket.h>
#include <unistd.h>
typedef int Socket;
const Socket kNoSocket = -1;
#endif

#include <chrono>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <ctime>
#include <string>
#include <vector>

#include "held_keys.h"
#include "hid_keys.h"
#include "remote_link.h"

#ifdef _WIN32
static_assert(VK_F13 == 0x7C && VK_F24 == 0x87, "hid_keys.h: function keys");
static_assert(VK_MEDIA_PLAY_PAUSE == 0xB3 && VK_VOLUME_UP == 0xAF && VK_VOLUME_DOWN == 0xAE && VK_VOLUME_MUTE == 0xAD, "hid_keys.h: media keys");
static_assert(VK_PAUSE == 0x13 && VK_BROWSER_STOP == 0xA9, "hid_keys.h: Pause and Browser Stop");
#endif

namespace {

constexpr int kExitBadOption = 2;
constexpr int kExitNoSocket = 1;
constexpr uint32_t kLoopMs = 250;  // the longest the loop waits before looking around

// A controller: connected and waiting for its first line, or accepted.
struct Client {
  Socket sock = kNoSocket;
  std::string from;  // "192.168.1.30:51234"
  remote_link::LineReader reader;
  uint32_t connectedAt = 0;
  uint32_t lastHeard = 0;
  uint32_t lastSent = 0;
};

struct Receiver {
  // Options.
  uint16_t port = remote_link::kDefaultPort;
  std::string bind = "0.0.0.0";
  std::string code;
  bool pressKeys = true;
  std::string logPath;

  Socket listener = kNoSocket;
  Client current;   // the accepted controller, if sock is set
  Client pending;   // a controller that has not sent its first line yet
  hid::HeldKeys held;
  bool repeating = false;
  std::FILE *log = nullptr;
  std::chrono::steady_clock::time_point start = std::chrono::steady_clock::now();
};

Receiver r;
volatile bool stopping = false;
volatile bool finished = false;

uint32_t nowMs() {
  const auto elapsed = std::chrono::duration_cast<std::chrono::milliseconds>(std::chrono::steady_clock::now() - r.start).count();
  return static_cast<uint32_t>(elapsed);
}

// One line to the console and to the log file, which gets the time as well.
void say(const std::string &line) {
  std::printf("%s\n", line.c_str());
  std::fflush(stdout);
  if (!r.log) return;
  std::time_t t = std::time(nullptr);
  char stamp[32];
  std::strftime(stamp, sizeof stamp, "%Y-%m-%d %H:%M:%S", std::localtime(&t));
  std::fprintf(r.log, "%s %s\n", stamp, line.c_str());
  std::fflush(r.log);
}

std::string dotted(uint32_t hostOrder) {
  char text[16];
  std::snprintf(text, sizeof text, "%u.%u.%u.%u", (hostOrder >> 24) & 0xFF, (hostOrder >> 16) & 0xFF, (hostOrder >> 8) & 0xFF, hostOrder & 0xFF);
  return text;
}

std::string endpoint(const sockaddr_in &addr) { return dotted(ntohl(addr.sin_addr.s_addr)) + ":" + std::to_string(ntohs(addr.sin_port)); }

// ---- Sockets, the same on both systems ----

void closeSocket(Socket &s) {
  if (s == kNoSocket) return;
#ifdef _WIN32
  closesocket(s);
#else
  close(s);
#endif
  s = kNoSocket;
}

bool sendAll(Socket s, const char *data, int size) {
  while (size > 0) {
    const int n = static_cast<int>(send(s, data, size, 0));
    if (n <= 0) return false;
    data += n;
    size -= n;
  }
  return true;
}

bool sendWord(Client &c, const char *word) {
  char line[remote_link::kMaxLine + 2];
  const int n = remote_link::writeWord(line, sizeof line, word);
  c.lastSent = nowMs();
  return sendAll(c.sock, line, n);
}

bool sendWithReason(Client &c, const char *word, const char *reason) {
  char line[remote_link::kMaxLine + 2];
  const int n = remote_link::writeWithReason(line, sizeof line, word, reason);
  c.lastSent = nowMs();
  return sendAll(c.sock, line, n);
}

// ---- Keys ----

// Presses or releases the key in Windows. Elsewhere, and with --no-keys, nothing
// happens: the lines the loop prints are what would have been pressed.
void sendKey(const hid::WindowsKey &key, bool down, void *) {
  if (r.repeating && down) say(std::string("key repeat ") + key.name);
  if (!r.pressKeys) return;
#ifdef _WIN32
  INPUT in = {};
  in.type = INPUT_KEYBOARD;
  in.ki.wVk = key.vk;
  in.ki.wScan = static_cast<WORD>(MapVirtualKeyA(key.vk, MAPVK_VK_TO_VSC));
  in.ki.dwFlags = (down ? 0 : KEYEVENTF_KEYUP) | (key.extended ? KEYEVENTF_EXTENDEDKEY : 0);
  SendInput(1, &in, sizeof in);
#else
  (void)key;
  (void)down;
#endif
}

void readRepeatSettings() {
#ifdef _WIN32
  int delay = 1;
  DWORD speed = 31;
  SystemParametersInfoA(SPI_GETKEYBOARDDELAY, 0, &delay, 0);
  SystemParametersInfoA(SPI_GETKEYBOARDSPEED, 0, &speed, 0);
  const uint32_t delayMs = static_cast<uint32_t>((delay + 1) * 250);                      // 0 to 3: 250 to 1000 ms
  const double perSecond = 2.5 + (30.0 - 2.5) * static_cast<double>(speed) / 31.0;  // 0 to 31: about 2.5 to 30
  r.held.setRepeat(delayMs, static_cast<uint32_t>(1000.0 / perSecond));
#else
  r.held.setRepeat(500, 33);
#endif
}

void releaseKeys(const char *why) {
  if (r.held.count() == 0) return;
  r.held.releaseAll();
  say(std::string("keys released: ") + why);
}

// ---- Controllers ----

void dropPending(const char *reason, const std::string &shown) {
  if (r.pending.sock == kNoSocket) return;
  sendWithReason(r.pending, "refused", reason);
  closeSocket(r.pending.sock);
  say("controller refused " + r.pending.from + ": " + shown);
  r.pending = Client();
}

void dropCurrent(const char *reason, const std::string &shown, bool tell) {
  if (r.current.sock == kNoSocket) return;
  releaseKeys("connection ended");
  if (tell) sendWithReason(r.current, "bye", reason);
  closeSocket(r.current.sock);
  say("controller gone " + r.current.from + ": " + shown);
  r.current = Client();
}

void accept() {
  sockaddr_in addr = {};
  socklen_t size = sizeof addr;
  const Socket s = ::accept(r.listener, reinterpret_cast<sockaddr *>(&addr), &size);
  if (s == kNoSocket) return;
  Client c;
  c.sock = s;
  c.from = endpoint(addr);
  c.connectedAt = c.lastHeard = c.lastSent = nowMs();
  if (!remote_link::isPrivateIPv4(ntohl(addr.sin_addr.s_addr))) {
    sendWithReason(c, "refused", remote_link::kReasonNotPrivate);
    closeSocket(c.sock);
    say("controller refused " + c.from + ": not a private address");
    return;
  }
  dropPending(remote_link::kReasonReplaced, "another controller connected first");
  r.pending = c;
}

// The first line from a new controller: the right version and code, or it is refused.
void onPendingLine(const char *text) {
  remote_link::Message m;
  if (!remote_link::parse(text, m)) return dropPending(remote_link::kReasonUnknownLine, "unknown line");
  if (m.kind != remote_link::Kind::Hello) return dropPending(remote_link::kReasonNoHello, "no link code in its first line");
  if (m.version != remote_link::kVersion) {
    return dropPending(remote_link::kReasonWrongVersion, "wrong version (it sent " + std::to_string(m.version) + ", this is " + std::to_string(remote_link::kVersion) + ")");
  }
  if (!remote_link::codeMatches(m.code, r.code.c_str())) return dropPending(remote_link::kReasonWrongCode, "wrong code");
  if (r.current.sock != kNoSocket) {
    releaseKeys("controller replaced");
    dropCurrent(remote_link::kReasonReplaced, "replaced by " + r.pending.from, true);
  }
  r.current = r.pending;
  r.pending = Client();
  r.current.lastHeard = nowMs();
  sendWord(r.current, "ok");
  say("controller connected " + r.current.from);
}

void onLine(const char *text) {
  remote_link::Message m;
  if (!remote_link::parse(text, m)) return dropCurrent(remote_link::kReasonUnknownLine, "unknown line", true);
  switch (m.kind) {
    case remote_link::Kind::Ping:
      return;
    case remote_link::Kind::Bye:
      return dropCurrent(remote_link::kReasonClosing, std::string("closed by the controller (") + m.reason + ")", false);
    case remote_link::Kind::ReleaseAll:
      releaseKeys("controller asked");
      return;
    case remote_link::Kind::KeyDown:
    case remote_link::Kind::KeyUp:
    case remote_link::Kind::KeyTap: {
      hid::WindowsKey key;
      if (!hid::windowsKey(m.page, m.usage, key)) {
        char usage[8];
        std::snprintf(usage, sizeof usage, "0x%02X", m.usage);
        return dropCurrent(remote_link::kReasonUnknownKey, std::string("unknown key ") + (m.page == hid::kPageKeyboard ? "keyboard " : "consumer ") + usage, true);
      }
      const uint32_t now = nowMs();
      if (m.kind == remote_link::Kind::KeyDown) {
        say(std::string("key down ") + key.name);
        r.held.down(key, now);
      } else if (m.kind == remote_link::Kind::KeyUp) {
        say(std::string("key up ") + key.name);
        r.held.up(key);
      } else {
        say(std::string("key tap ") + key.name);
        r.held.down(key, now);
        r.held.up(key);
      }
      return;
    }
    case remote_link::Kind::Hello:
    case remote_link::Kind::Ok:
    case remote_link::Kind::Refused:
    case remote_link::Kind::Unknown:
      return dropCurrent(remote_link::kReasonUnknownLine, "unknown line", true);
  }
}

// Reads what has arrived from a controller. Returns false when the connection ended.
bool readFrom(Client &c, bool accepted) {
  char chunk[256];
  const int n = static_cast<int>(recv(c.sock, chunk, sizeof chunk, 0));
  if (n <= 0) return false;
  c.lastHeard = nowMs();
  for (int i = 0; i < n; ++i) {
    const remote_link::LineReader::Result result = c.reader.push(chunk[i]);
    if (result == remote_link::LineReader::TooLong) {
      if (accepted) dropCurrent(remote_link::kReasonLineTooLong, "line too long", true);
      else dropPending(remote_link::kReasonLineTooLong, "line too long");
      return true;
    }
    if (result != remote_link::LineReader::Line) continue;
    if (accepted) onLine(c.reader.line());
    else onPendingLine(c.reader.line());
    if (c.sock == kNoSocket) return true;  // the line ended the connection
  }
  return true;
}

// ---- Time ----

// Lets go of keys and ends silent connections, sends keep-alives, repeats held keys.
void tick() {
  const uint32_t now = nowMs();
  if (r.pending.sock != kNoSocket && now - r.pending.connectedAt >= remote_link::kHelloTimeoutMs) {
    dropPending(remote_link::kReasonNoHello, "no link code within " + std::to_string(remote_link::kHelloTimeoutMs / 1000) + " s");
  }
  if (r.current.sock != kNoSocket) {
    const uint32_t silence = now - r.current.lastHeard;
    if (r.held.count() > 0 && silence >= remote_link::kHeldSilenceMs) releaseKeys((std::to_string(remote_link::kHeldSilenceMs) + " ms without a line").c_str());
    if (silence >= remote_link::kIdleSilenceMs) {
      dropCurrent(remote_link::kReasonSilence, std::to_string(remote_link::kIdleSilenceMs / 1000) + " s without a line", true);
    } else if (now - r.current.lastSent >= remote_link::kIdleKeepAliveMs) {
      if (!sendWord(r.current, "ping")) dropCurrent(remote_link::kReasonClosing, "could not send", false);
    }
  }
  r.repeating = true;
  r.held.repeat(now);
  r.repeating = false;
}

// How long select may wait before something is due.
uint32_t waitMs() {
  const uint32_t now = nowMs();
  uint32_t wait = kLoopMs;
  auto sooner = [&](int64_t due) {
    if (due < 0) due = 0;
    if (static_cast<uint32_t>(due) < wait) wait = static_cast<uint32_t>(due);
  };
  if (r.pending.sock != kNoSocket) sooner(static_cast<int64_t>(r.pending.connectedAt) + remote_link::kHelloTimeoutMs - now);
  if (r.current.sock != kNoSocket) {
    if (r.held.count() > 0) sooner(static_cast<int64_t>(r.current.lastHeard) + remote_link::kHeldSilenceMs - now);
    sooner(static_cast<int64_t>(r.current.lastHeard) + remote_link::kIdleSilenceMs - now);
    sooner(static_cast<int64_t>(r.current.lastSent) + remote_link::kIdleKeepAliveMs - now);
  }
  const int32_t repeatIn = r.held.nextRepeatIn(now);
  if (repeatIn >= 0) sooner(repeatIn);
  return wait;
}

// ---- This computer ----

std::string hostName() {
  char name[256] = {};
  if (gethostname(name, sizeof name - 1) != 0) return "(unknown)";
  return name;
}

#ifdef _WIN32
std::string ascii(const wchar_t *text) {
  std::string out;
  for (; text && *text; ++text) out += *text < 0x80 ? static_cast<char>(*text) : '?';
  return out;
}
#endif

// Each private IPv4 address of this computer, with the adapter it belongs to.
std::vector<std::string> addresses() {
  std::vector<std::string> out;
#ifdef _WIN32
  ULONG size = 16 * 1024;
  std::vector<unsigned char> buffer(size);
  const ULONG flags = GAA_FLAG_SKIP_ANYCAST | GAA_FLAG_SKIP_MULTICAST | GAA_FLAG_SKIP_DNS_SERVER;
  ULONG result = GetAdaptersAddresses(AF_INET, flags, nullptr, reinterpret_cast<IP_ADAPTER_ADDRESSES *>(buffer.data()), &size);
  if (result == ERROR_BUFFER_OVERFLOW) {
    buffer.resize(size);
    result = GetAdaptersAddresses(AF_INET, flags, nullptr, reinterpret_cast<IP_ADAPTER_ADDRESSES *>(buffer.data()), &size);
  }
  if (result != NO_ERROR) return out;
  for (const IP_ADAPTER_ADDRESSES *a = reinterpret_cast<IP_ADAPTER_ADDRESSES *>(buffer.data()); a; a = a->Next) {
    if (a->IfType == IF_TYPE_SOFTWARE_LOOPBACK || a->OperStatus != IfOperStatusUp) continue;
    for (const IP_ADAPTER_UNICAST_ADDRESS *u = a->FirstUnicastAddress; u; u = u->Next) {
      if (u->Address.lpSockaddr->sa_family != AF_INET) continue;
      const uint32_t ip = ntohl(reinterpret_cast<const sockaddr_in *>(u->Address.lpSockaddr)->sin_addr.s_addr);
      if (remote_link::isPrivateIPv4(ip) && (ip >> 24) != 127) out.push_back(dotted(ip) + " (" + ascii(a->FriendlyName) + ")");
    }
  }
#else
  ifaddrs *list = nullptr;
  if (getifaddrs(&list) != 0) return out;
  for (const ifaddrs *a = list; a; a = a->ifa_next) {
    if (!a->ifa_addr || a->ifa_addr->sa_family != AF_INET || (a->ifa_flags & IFF_LOOPBACK) || !(a->ifa_flags & IFF_UP)) continue;
    const uint32_t ip = ntohl(reinterpret_cast<const sockaddr_in *>(a->ifa_addr)->sin_addr.s_addr);
    if (remote_link::isPrivateIPv4(ip)) out.push_back(dotted(ip) + " (" + a->ifa_name + ")");
  }
  freeifaddrs(list);
#endif
  return out;
}

// Six digits from the clock and the process, mixed. A link code for a home network,
// not a secret that must survive an attacker on the same network reading the traffic.
std::string randomCode() {
  uint64_t seed = static_cast<uint64_t>(std::chrono::system_clock::now().time_since_epoch().count());
  seed ^= static_cast<uint64_t>(std::chrono::steady_clock::now().time_since_epoch().count()) << 7;
#ifdef _WIN32
  seed ^= static_cast<uint64_t>(GetCurrentProcessId()) << 32;
  seed ^= static_cast<uint64_t>(GetTickCount());
#else
  seed ^= static_cast<uint64_t>(getpid()) << 32;
#endif
  seed ^= seed >> 33;
  seed *= 0xff51afd7ed558ccdULL;
  seed ^= seed >> 33;
  seed *= 0xc4ceb9fe1a85ec53ULL;
  seed ^= seed >> 33;
  char text[8];
  std::snprintf(text, sizeof text, "%06u", static_cast<unsigned>(seed % 1000000u));
  return text;
}

// ---- Stopping ----

#ifdef _WIN32
BOOL WINAPI onConsoleEvent(DWORD) {
  stopping = true;
  for (int i = 0; i < 200 && !finished; ++i) Sleep(10);  // let the loop release the keys
  return TRUE;
}
#else
void onSignal(int) { stopping = true; }
#endif

void usage() {
  std::fprintf(stderr,
               "usage: quickcast-receiver [--port <number>] [--bind <IPv4 address>] [--code <six digits>]\n"
               "       [--no-keys] [--log <file>]\n"
               "Listens for the on-screen remote on another computer and presses the keys it sends.\n"
               "Default port %u, listening on every address of this computer. With no --code, a\n"
               "random code is made and printed. --no-keys prints the keys instead of pressing them.\n",
               static_cast<unsigned>(remote_link::kDefaultPort));
}

bool parseOptions(int argc, char **argv) {
  for (int i = 1; i < argc; ++i) {
    const std::string option = argv[i];
    const char *value = i + 1 < argc ? argv[i + 1] : nullptr;
    if (option == "--no-keys") {
      r.pressKeys = false;
      continue;
    }
    if (option == "--help" || option == "-h") return false;
    if (!value) return false;
    ++i;
    if (option == "--port") {
      char *end = nullptr;
      const long port = std::strtol(value, &end, 10);
      if (!*value || *end || port < 0 || port > 65535) return false;
      r.port = static_cast<uint16_t>(port);
    } else if (option == "--bind") {
      uint32_t ip = 0;
      if (!remote_link::parseIPv4(value, ip)) return false;
      r.bind = value;
    } else if (option == "--code") {
      if (!remote_link::isValidCode(value)) return false;
      r.code = value;
    } else if (option == "--log") {
      r.logPath = value;
    } else {
      return false;
    }
  }
  return true;
}

bool listenOn() {
  r.listener = socket(AF_INET, SOCK_STREAM, 0);
  if (r.listener == kNoSocket) return false;
#ifdef _WIN32
  const int one = 1;
  setsockopt(r.listener, SOL_SOCKET, SO_EXCLUSIVEADDRUSE, reinterpret_cast<const char *>(&one), sizeof one);
#else
  const int one = 1;
  setsockopt(r.listener, SOL_SOCKET, SO_REUSEADDR, &one, sizeof one);
#endif
  uint32_t ip = 0;
  remote_link::parseIPv4(r.bind.c_str(), ip);
  sockaddr_in addr = {};
  addr.sin_family = AF_INET;
  addr.sin_addr.s_addr = htonl(ip);
  addr.sin_port = htons(r.port);
  if (bind(r.listener, reinterpret_cast<const sockaddr *>(&addr), sizeof addr) != 0) return false;
  if (listen(r.listener, 2) != 0) return false;
  socklen_t size = sizeof addr;
  if (getsockname(r.listener, reinterpret_cast<sockaddr *>(&addr), &size) == 0) r.port = ntohs(addr.sin_port);
  return true;
}

void announce() {
  say("quickCast receiver: presses the keys the on-screen remote sends from another computer.");
  say("This computer: " + hostName());
  const std::vector<std::string> list = addresses();
  if (list.empty()) say("Address: none found on a private network. Is this computer on the home network?");
  for (const std::string &a : list) say("Address: " + a);
  say("Port: " + std::to_string(r.port) + (r.port == remote_link::kDefaultPort ? "" : " (not the default, give it after the address)"));
  say("Link code: " + r.code);
#ifdef _WIN32
  say(r.pressKeys ? "Keys: pressed on this computer" : "Keys: not pressed (--no-keys), only printed");
#else
  say("Keys: not pressed (only Windows can press them), only printed");
#endif
  if (r.log) say("Log: " + r.logPath);
  const std::string where = (list.empty() ? std::string("<this computer's address>") : list.front().substr(0, list.front().find(' '))) +
                            (r.port == remote_link::kDefaultPort ? "" : ":" + std::to_string(r.port));
  say("On the controller: npm run emulator -- --laptop " + where + " --code " + r.code);
  say("Waiting for the controller. Close this window to stop.");
}

}  // namespace

int main(int argc, char **argv) {
  if (!parseOptions(argc, argv)) {
    usage();
    return kExitBadOption;
  }
#ifdef _WIN32
  WSADATA wsa;
  if (WSAStartup(MAKEWORD(2, 2), &wsa) != 0) {
    std::fprintf(stderr, "quickcast-receiver: Windows sockets did not start\n");
    return kExitNoSocket;
  }
  SetConsoleCtrlHandler(onConsoleEvent, TRUE);
#else
  signal(SIGINT, onSignal);
  signal(SIGTERM, onSignal);
  signal(SIGPIPE, SIG_IGN);
#endif
  if (!r.logPath.empty()) {
    r.log = std::fopen(r.logPath.c_str(), "a");
    if (!r.log) std::fprintf(stderr, "quickcast-receiver: could not open the log file %s\n", r.logPath.c_str());
  }
  if (r.code.empty()) r.code = randomCode();
  r.held.setSender(sendKey, nullptr);
  readRepeatSettings();
  if (!listenOn()) {
    std::fprintf(stderr, "quickcast-receiver: could not listen on %s port %u. Is another receiver running?\n", r.bind.c_str(), static_cast<unsigned>(r.port));
    return kExitNoSocket;
  }
  announce();

  while (!stopping) {
    fd_set readable;
    FD_ZERO(&readable);
    FD_SET(r.listener, &readable);
    Socket highest = r.listener;
    if (r.current.sock != kNoSocket) {
      FD_SET(r.current.sock, &readable);
      if (r.current.sock > highest) highest = r.current.sock;
    }
    if (r.pending.sock != kNoSocket) {
      FD_SET(r.pending.sock, &readable);
      if (r.pending.sock > highest) highest = r.pending.sock;
    }
    const uint32_t wait = waitMs();
    timeval timeout;
    timeout.tv_sec = static_cast<long>(wait / 1000);
    timeout.tv_usec = static_cast<long>((wait % 1000) * 1000);
    const int ready = select(static_cast<int>(highest + 1), &readable, nullptr, nullptr, &timeout);
    if (ready > 0) {
      if (r.current.sock != kNoSocket && FD_ISSET(r.current.sock, &readable) && !readFrom(r.current, true)) dropCurrent(remote_link::kReasonClosing, "closed", false);
      if (r.pending.sock != kNoSocket && FD_ISSET(r.pending.sock, &readable) && !readFrom(r.pending, false)) {
        closeSocket(r.pending.sock);
        say("controller refused " + r.pending.from + ": closed before its first line");
        r.pending = Client();
      }
      if (FD_ISSET(r.listener, &readable)) accept();
    }
    tick();
  }

  releaseKeys("stopping");
  dropCurrent(remote_link::kReasonClosing, "receiver stopping", true);
  dropPending(remote_link::kReasonClosing, "receiver stopping");
  closeSocket(r.listener);
  say("stopped");
  if (r.log) std::fclose(r.log);
#ifdef _WIN32
  WSACleanup();
#endif
  finished = true;
  return 0;
}
