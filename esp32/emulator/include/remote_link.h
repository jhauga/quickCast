// The link between the on-screen remote on one computer and quickcast-receiver on the
// laptop, standing in for the Bluetooth connection of the real remote. Lines of plain
// text travel over one TCP connection, one event each, in the words the emulated board
// already prints: "key down keyboard 0x6E". This header holds the vocabulary, its
// limits, the line reader, the constant-time code check and the private-address test,
// so both programs and the host tests share one copy. No system include besides
// stdint.h, as hid_keys.h, so it compiles anywhere. See esp32/emulator/README.md.
#pragma once

#include <stdint.h>

// Not "link": unistd.h declares a function of that name on Linux.
namespace remote_link {

constexpr int kVersion = 1;
constexpr uint16_t kDefaultPort = 47815;
constexpr int kCodeLength = 6;   // the link code is six digits
constexpr int kMaxLine = 64;     // longer lines end the connection
constexpr int kMaxReason = 32;

// Timing, in milliseconds. A stalled network must never turn a press into a hold:
// holding Home disconnects the TV. While a key is down the controller sends a line at
// least every kHeldKeepAliveMs, and the receiver lets go of every key after
// kHeldSilenceMs without one. That is shorter than the shortest Home hold time
// quickCast accepts, 800 ms. With no key down a line every kIdleKeepAliveMs is enough,
// and kIdleSilenceMs of silence ends the connection on either side.
constexpr uint32_t kHelloTimeoutMs = 3000;
constexpr uint32_t kHeldKeepAliveMs = 200;
constexpr uint32_t kHeldSilenceMs = 600;
constexpr uint32_t kIdleKeepAliveMs = 1000;
constexpr uint32_t kIdleSilenceMs = 5000;

// Every line either side may send. The controller speaks first.
enum class Kind {
  Hello,       // controller: "quickcast-link <version> <code>"
  Ok,          // receiver: "ok", the code was right
  Refused,     // receiver: "refused <reason>", then it closes
  Bye,         // either: "bye <reason>", then it closes
  Ping,        // either: "ping", a keep-alive
  KeyDown,     // controller: "key down keyboard|consumer 0x<usage>"
  KeyUp,       // controller: "key up keyboard|consumer 0x<usage>"
  KeyTap,      // controller: "key tap keyboard|consumer 0x<usage>"
  ReleaseAll,  // controller: "key release-all"
  Unknown
};

struct Message {
  Kind kind;
  int version;                  // Hello
  char code[kCodeLength + 1];   // Hello
  uint8_t page;                 // the key lines: 0x07 keyboard, 0x0C consumer
  uint16_t usage;               // the key lines
  char reason[kMaxReason + 1];  // Refused and Bye
};

// Reasons, as they travel in "refused" and "bye" lines. One word each.
constexpr const char *kReasonWrongCode = "wrong-code";
constexpr const char *kReasonWrongVersion = "wrong-version";
constexpr const char *kReasonNoHello = "no-hello";
constexpr const char *kReasonNotPrivate = "not-private";
constexpr const char *kReasonLineTooLong = "line-too-long";
constexpr const char *kReasonUnknownLine = "unknown-line";
constexpr const char *kReasonUnknownKey = "unknown-key";
constexpr const char *kReasonSilence = "silence";
constexpr const char *kReasonReplaced = "replaced";
constexpr const char *kReasonClosing = "closing";

namespace detail {

inline int length(const char *s) {
  int n = 0;
  while (s[n]) ++n;
  return n;
}

inline bool same(const char *a, const char *b) {
  while (*a && *a == *b) ++a, ++b;
  return *a == *b;
}

inline bool isDigit(char c) { return c >= '0' && c <= '9'; }

inline bool isSpace(char c) { return c == ' ' || c == '\t'; }

// Copies one word of the line into out, up to cap - 1 characters, and moves on.
inline bool word(const char *&at, char *out, int cap) {
  while (isSpace(*at)) ++at;
  int n = 0;
  while (*at && !isSpace(*at)) {
    if (n + 1 >= cap) return false;
    out[n++] = *at++;
  }
  out[n] = '\0';
  return n > 0;
}

inline bool atEnd(const char *at) {
  while (isSpace(*at)) ++at;
  return *at == '\0';
}

inline bool number(const char *s, long &out) {
  if (!*s) return false;
  long v = 0;
  for (; *s; ++s) {
    if (!isDigit(*s)) return false;
    v = v * 10 + (*s - '0');
    if (v > 1000000L) return false;
  }
  out = v;
  return true;
}

// "0x6E" or "0xCD": two to four hex digits after 0x.
inline bool hexUsage(const char *s, uint16_t &out) {
  if (s[0] != '0' || (s[1] != 'x' && s[1] != 'X')) return false;
  s += 2;
  int digits = 0;
  uint32_t v = 0;
  for (; *s; ++s, ++digits) {
    char c = *s;
    uint32_t d;
    if (isDigit(c)) d = static_cast<uint32_t>(c - '0');
    else if (c >= 'a' && c <= 'f') d = static_cast<uint32_t>(c - 'a' + 10);
    else if (c >= 'A' && c <= 'F') d = static_cast<uint32_t>(c - 'A' + 10);
    else return false;
    v = v * 16 + d;
    if (digits >= 4) return false;
  }
  if (digits < 1) return false;
  out = static_cast<uint16_t>(v);
  return true;
}

inline int append(char *out, int cap, int at, const char *s) {
  for (; *s && at + 1 < cap; ++s) out[at++] = *s;
  out[at] = '\0';
  return at;
}

inline int appendNumber(char *out, int cap, int at, unsigned long v) {
  char digits[12];
  int n = 0;
  do {
    digits[n++] = static_cast<char>('0' + v % 10);
    v /= 10;
  } while (v);
  while (n && at + 1 < cap) out[at++] = digits[--n];
  out[at] = '\0';
  return at;
}

}  // namespace detail

// A link code is exactly six digits.
inline bool isValidCode(const char *code) {
  if (detail::length(code) != kCodeLength) return false;
  for (int i = 0; i < kCodeLength; ++i) {
    if (!detail::isDigit(code[i])) return false;
  }
  return true;
}

// Compares two codes in constant time, so how long the answer takes says nothing about
// how many digits were right. Both must be valid codes.
inline bool codeMatches(const char *given, const char *expected) {
  const bool shapes = isValidCode(given) & isValidCode(expected);
  unsigned char diff = 0;
  for (int i = 0; i < kCodeLength; ++i) {
    const unsigned char a = static_cast<unsigned char>(given[i] ? given[i] : '\0');
    const unsigned char b = static_cast<unsigned char>(expected[i] ? expected[i] : '\0');
    diff = static_cast<unsigned char>(diff | (a ^ b));
  }
  return shapes & (diff == 0);
}

// Parses one line, without its line break. Returns false and Kind::Unknown for a line
// that is not in the vocabulary, including a known line with the wrong shape.
inline bool parse(const char *line, Message &out) {
  out.kind = Kind::Unknown;
  out.version = 0;
  out.code[0] = '\0';
  out.page = 0;
  out.usage = 0;
  out.reason[0] = '\0';
  const char *at = line;
  char w[kMaxLine + 1];
  if (!detail::word(at, w, sizeof w)) return false;

  if (detail::same(w, "quickcast-link")) {
    char v[kMaxLine + 1], c[kMaxLine + 1];
    long version = 0;
    if (!detail::word(at, v, sizeof v) || !detail::word(at, c, sizeof c) || !detail::atEnd(at)) return false;
    if (!detail::number(v, version) || detail::length(c) > kCodeLength) return false;
    out.kind = Kind::Hello;
    out.version = static_cast<int>(version);
    detail::append(out.code, sizeof out.code, 0, c);
    return true;
  }
  if (detail::same(w, "ok")) {
    if (!detail::atEnd(at)) return false;
    out.kind = Kind::Ok;
    return true;
  }
  if (detail::same(w, "ping")) {
    if (!detail::atEnd(at)) return false;
    out.kind = Kind::Ping;
    return true;
  }
  if (detail::same(w, "refused") || detail::same(w, "bye")) {
    char r[kMaxLine + 1];
    if (!detail::word(at, r, sizeof r) || !detail::atEnd(at) || detail::length(r) > kMaxReason) return false;
    out.kind = detail::same(w, "bye") ? Kind::Bye : Kind::Refused;
    detail::append(out.reason, sizeof out.reason, 0, r);
    return true;
  }
  if (detail::same(w, "key")) {
    char what[kMaxLine + 1];
    if (!detail::word(at, what, sizeof what)) return false;
    if (detail::same(what, "release-all")) {
      if (!detail::atEnd(at)) return false;
      out.kind = Kind::ReleaseAll;
      return true;
    }
    Kind kind;
    if (detail::same(what, "down")) kind = Kind::KeyDown;
    else if (detail::same(what, "up")) kind = Kind::KeyUp;
    else if (detail::same(what, "tap")) kind = Kind::KeyTap;
    else return false;
    char page[kMaxLine + 1], usage[kMaxLine + 1];
    if (!detail::word(at, page, sizeof page) || !detail::word(at, usage, sizeof usage) || !detail::atEnd(at)) return false;
    if (detail::same(page, "keyboard")) out.page = 0x07;
    else if (detail::same(page, "consumer")) out.page = 0x0C;
    else return false;
    if (!detail::hexUsage(usage, out.usage)) return false;
    out.kind = kind;
    return true;
  }
  return false;
}

// ---- Writing lines ----
// Each writes the line with its line break into out, which must hold kMaxLine + 2
// characters, and returns its length.

inline int writeHello(char *out, int cap, const char *code) {
  int at = detail::append(out, cap, 0, "quickcast-link ");
  at = detail::appendNumber(out, cap, at, static_cast<unsigned long>(kVersion));
  at = detail::append(out, cap, at, " ");
  at = detail::append(out, cap, at, code);
  return detail::append(out, cap, at, "\n");
}

inline int writeWord(char *out, int cap, const char *word) {
  const int at = detail::append(out, cap, 0, word);
  return detail::append(out, cap, at, "\n");
}

inline int writeWithReason(char *out, int cap, const char *word, const char *reason) {
  int at = detail::append(out, cap, 0, word);
  at = detail::append(out, cap, at, " ");
  at = detail::append(out, cap, at, reason);
  return detail::append(out, cap, at, "\n");
}

// "key down keyboard 0x6E". kind is "down", "up" or "tap".
inline int writeKey(char *out, int cap, const char *kind, uint8_t page, uint16_t usage) {
  static const char hex[] = "0123456789ABCDEF";
  int at = detail::append(out, cap, 0, "key ");
  at = detail::append(out, cap, at, kind);
  at = detail::append(out, cap, at, page == 0x07 ? " keyboard 0x" : " consumer 0x");
  char digits[5];
  int n = 0;
  if (usage > 0xFF) {
    digits[n++] = hex[(usage >> 12) & 0xF];
    digits[n++] = hex[(usage >> 8) & 0xF];
  }
  digits[n++] = hex[(usage >> 4) & 0xF];
  digits[n++] = hex[usage & 0xF];
  digits[n] = '\0';
  at = detail::append(out, cap, at, digits);
  return detail::append(out, cap, at, "\n");
}

// ---- Reading lines ----

// Gathers bytes into lines. Feed it each byte; when it returns Line, line() holds the
// line without its break. A line longer than kMaxLine gives TooLong, once, and the rest
// of that line is thrown away.
class LineReader {
 public:
  enum Result { Nothing, Line, TooLong };

  LineReader() : size_(0), overflow_(false) { buffer_[0] = '\0'; }

  Result push(char c) {
    if (c == '\n') {
      const bool over = overflow_;
      buffer_[size_] = '\0';
      size_ = 0;
      overflow_ = false;
      return over ? Nothing : Line;
    }
    if (c == '\r' || overflow_) return Nothing;
    if (size_ >= kMaxLine) {
      overflow_ = true;
      size_ = 0;
      buffer_[0] = '\0';
      return TooLong;
    }
    buffer_[size_++] = c;
    return Nothing;
  }

  const char *line() const { return buffer_; }

 private:
  char buffer_[kMaxLine + 1];
  int size_;
  bool overflow_;
};

// ---- Addresses ----

// "192.168.1.20" to its 32-bit value in host order.
inline bool parseIPv4(const char *text, uint32_t &out) {
  uint32_t value = 0;
  int parts = 0;
  const char *at = text;
  while (true) {
    if (!detail::isDigit(*at)) return false;
    long part = 0;
    int digits = 0;
    while (detail::isDigit(*at)) {
      part = part * 10 + (*at++ - '0');
      if (++digits > 3) return false;
    }
    if (part > 255) return false;
    value = (value << 8) | static_cast<uint32_t>(part);
    ++parts;
    if (*at == '\0') break;
    if (*at != '.' || parts == 4) return false;
    ++at;
  }
  if (parts != 4) return false;
  out = value;
  return true;
}

// The receiver takes connections only from this computer (127.x) and from addresses
// a home network hands out: 10.x, 172.16 to 172.31, 192.168.x and 169.254.x.
inline bool isPrivateIPv4(uint32_t address) {
  const uint32_t a = address >> 24;
  const uint32_t b = (address >> 16) & 0xFF;
  if (a == 127) return true;
  if (a == 10) return true;
  if (a == 172 && b >= 16 && b <= 31) return true;
  if (a == 192 && b == 168) return true;
  if (a == 169 && b == 254) return true;
  return false;
}

inline bool isPrivateIPv4(const char *text) {
  uint32_t address = 0;
  return parseIPv4(text, address) && isPrivateIPv4(address);
}

}  // namespace remote_link
