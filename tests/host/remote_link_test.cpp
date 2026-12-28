// Checks esp32/emulator/include/remote_link.h and held_keys.h: every line in the link's
// vocabulary parses and writes back the same, the code check accepts only the right
// six digits, the line reader keeps to kMaxLine, the private-address test matches the
// ranges the receiver accepts, and held keys repeat and release as Windows would.
// Build: g++ -std=c++11 -Wall -Wextra -Werror -Iesp32/include -Iesp32/emulator/include tests/host/remote_link_test.cpp -o remote_link_test
#include <cstdio>
#include <cstring>
#include <string>
#include <vector>

#include "held_keys.h"
#include "remote_link.h"

namespace {

int failures = 0;

void check(bool ok, const char *what) {
  if (ok) return;
  std::printf("FAILED: %s\n", what);
  ++failures;
}

remote_link::Message parsed(const char *line) {
  remote_link::Message m;
  remote_link::parse(line, m);
  return m;
}

std::vector<std::string> sent;

void recordKey(const hid::WindowsKey &key, bool down, void *) {
  sent.push_back(std::string(key.name) + (down ? " down" : " up"));
}

void testParse() {
  remote_link::Message m = parsed("quickcast-link 1 123456");
  check(m.kind == remote_link::Kind::Hello && m.version == 1 && std::strcmp(m.code, "123456") == 0, "hello parses");
  check(parsed("quickcast-link 2 123456").version == 2, "hello carries its version");
  check(parsed("quickcast-link 1").kind == remote_link::Kind::Unknown, "hello without a code is unknown");
  check(parsed("quickcast-link 1 1234567").kind == remote_link::Kind::Unknown, "a code longer than six is unknown");
  check(parsed("quickcast-link x 123456").kind == remote_link::Kind::Unknown, "a version that is not a number is unknown");
  check(parsed("ok").kind == remote_link::Kind::Ok, "ok");
  check(parsed("ping").kind == remote_link::Kind::Ping, "ping");
  check(parsed("ping now").kind == remote_link::Kind::Unknown, "ping with a word after it is unknown");
  m = parsed("refused wrong-code");
  check(m.kind == remote_link::Kind::Refused && std::strcmp(m.reason, "wrong-code") == 0, "refused with its reason");
  m = parsed("bye silence");
  check(m.kind == remote_link::Kind::Bye && std::strcmp(m.reason, "silence") == 0, "bye with its reason");
  check(parsed("bye").kind == remote_link::Kind::Unknown, "bye without a reason is unknown");

  m = parsed("key down keyboard 0x6E");
  check(m.kind == remote_link::Kind::KeyDown && m.page == 0x07 && m.usage == 0x6E, "key down keyboard");
  m = parsed("key up keyboard 0x6e");
  check(m.kind == remote_link::Kind::KeyUp && m.page == 0x07 && m.usage == 0x6E, "key up, lower-case hex");
  m = parsed("key tap consumer 0xCD");
  check(m.kind == remote_link::Kind::KeyTap && m.page == 0x0C && m.usage == 0xCD, "key tap consumer");
  check(parsed("key release-all").kind == remote_link::Kind::ReleaseAll, "release-all");
  check(parsed("key down keyboard 0x6E sent").kind == remote_link::Kind::Unknown, "the board's 'sent' word is not part of the link");
  check(parsed("key down mouse 0x01").kind == remote_link::Kind::Unknown, "an unknown page is unknown");
  check(parsed("key down keyboard 6E").kind == remote_link::Kind::Unknown, "a usage without 0x is unknown");
  check(parsed("key down keyboard 0x12345").kind == remote_link::Kind::Unknown, "a usage over four digits is unknown");
  check(parsed("key hold keyboard 0x6E").kind == remote_link::Kind::Unknown, "hold is not a key line");
  check(parsed("").kind == remote_link::Kind::Unknown, "an empty line is unknown");
  check(parsed("start notepad").kind == remote_link::Kind::Unknown, "a command is unknown");
  check(parsed("  key   down  keyboard   0x6E  ").kind == remote_link::Kind::KeyDown, "extra spaces are allowed");
}

void testWrite() {
  char out[remote_link::kMaxLine + 2];
  remote_link::writeHello(out, sizeof out, "123456");
  check(std::strcmp(out, "quickcast-link 1 123456\n") == 0, "writeHello");
  remote_link::writeKey(out, sizeof out, "down", 0x07, 0x6E);
  check(std::strcmp(out, "key down keyboard 0x6E\n") == 0, "writeKey keyboard");
  remote_link::writeKey(out, sizeof out, "tap", 0x0C, 0xCD);
  check(std::strcmp(out, "key tap consumer 0xCD\n") == 0, "writeKey consumer");
  remote_link::writeKey(out, sizeof out, "up", 0x0C, 0x1E9);
  check(std::strcmp(out, "key up consumer 0x01E9\n") == 0, "writeKey four digits");
  remote_link::writeWord(out, sizeof out, "ping");
  check(std::strcmp(out, "ping\n") == 0, "writeWord");
  remote_link::writeWithReason(out, sizeof out, "refused", remote_link::kReasonWrongCode);
  check(std::strcmp(out, "refused wrong-code\n") == 0, "writeWithReason");

  // Every written line parses back to what was written.
  const char *lines[] = {"quickcast-link 1 123456\n", "key down keyboard 0x6E\n", "key tap consumer 0xCD\n", "ping\n", "refused wrong-code\n", "key release-all\n"};
  const remote_link::Kind kinds[] = {remote_link::Kind::Hello, remote_link::Kind::KeyDown, remote_link::Kind::KeyTap, remote_link::Kind::Ping, remote_link::Kind::Refused, remote_link::Kind::ReleaseAll};
  for (int i = 0; i < 6; ++i) {
    remote_link::LineReader reader;
    remote_link::LineReader::Result result = remote_link::LineReader::Nothing;
    for (const char *c = lines[i]; *c; ++c) result = reader.push(*c);
    remote_link::Message m;
    check(result == remote_link::LineReader::Line && remote_link::parse(reader.line(), m) && m.kind == kinds[i], lines[i]);
  }
}

void testCode() {
  check(remote_link::isValidCode("123456"), "six digits are a code");
  check(!remote_link::isValidCode("12345"), "five digits are not");
  check(!remote_link::isValidCode("1234567"), "seven digits are not");
  check(!remote_link::isValidCode("12345a"), "a letter is not");
  check(!remote_link::isValidCode(""), "empty is not");
  check(remote_link::codeMatches("123456", "123456"), "the same code matches");
  check(!remote_link::codeMatches("123457", "123456"), "one digit off does not");
  check(!remote_link::codeMatches("12345", "123456"), "a short code does not");
  check(!remote_link::codeMatches("", "123456"), "an empty code does not");
  check(!remote_link::codeMatches("123456", ""), "no expected code matches nothing");
}

void testReader() {
  remote_link::LineReader reader;
  const char *text = "ok\r\nping\n";
  std::vector<std::string> lines;
  for (const char *c = text; *c; ++c) {
    if (reader.push(*c) == remote_link::LineReader::Line) lines.push_back(reader.line());
  }
  check(lines.size() == 2 && lines[0] == "ok" && lines[1] == "ping", "two lines, with and without a carriage return");

  remote_link::LineReader longReader;
  int tooLong = 0;
  int got = 0;
  for (int i = 0; i < remote_link::kMaxLine + 10; ++i) {
    const remote_link::LineReader::Result r = longReader.push('a');
    if (r == remote_link::LineReader::TooLong) ++tooLong;
    if (r == remote_link::LineReader::Line) ++got;
  }
  check(tooLong == 1 && got == 0, "a line over kMaxLine is reported once");
  check(longReader.push('\n') == remote_link::LineReader::Nothing, "the rest of a long line is thrown away");
  check(longReader.push('o') == remote_link::LineReader::Nothing && longReader.push('k') == remote_link::LineReader::Nothing && longReader.push('\n') == remote_link::LineReader::Line &&
            std::strcmp(longReader.line(), "ok") == 0,
        "the reader works again after a long line");

  remote_link::LineReader exact;
  remote_link::LineReader::Result r = remote_link::LineReader::Nothing;
  for (int i = 0; i < remote_link::kMaxLine; ++i) r = exact.push('b');
  check(r == remote_link::LineReader::Nothing && exact.push('\n') == remote_link::LineReader::Line, "a line of exactly kMaxLine is allowed");
}

void testAddresses() {
  uint32_t a = 0;
  check(remote_link::parseIPv4("192.168.1.20", a) && a == 0xC0A80114u, "parseIPv4");
  check(!remote_link::parseIPv4("192.168.1", a), "three parts are not an address");
  check(!remote_link::parseIPv4("192.168.1.256", a), "a part over 255 is not");
  check(!remote_link::parseIPv4("192.168.1.20.1", a), "five parts are not");
  check(!remote_link::parseIPv4("fe80::1", a), "IPv6 is not an IPv4 address");
  check(!remote_link::parseIPv4("", a), "empty is not");
  check(remote_link::isPrivateIPv4("127.0.0.1"), "this computer");
  check(remote_link::isPrivateIPv4("10.0.0.5"), "10.x");
  check(remote_link::isPrivateIPv4("172.16.0.1") && remote_link::isPrivateIPv4("172.31.255.255"), "172.16 to 172.31");
  check(!remote_link::isPrivateIPv4("172.15.0.1") && !remote_link::isPrivateIPv4("172.32.0.1"), "172.15 and 172.32 are public");
  check(remote_link::isPrivateIPv4("192.168.1.20"), "192.168.x");
  check(remote_link::isPrivateIPv4("169.254.10.10"), "169.254.x");
  check(!remote_link::isPrivateIPv4("8.8.8.8") && !remote_link::isPrivateIPv4("192.169.0.1") && !remote_link::isPrivateIPv4("0.0.0.0"), "public addresses");
}

void testHeldKeys() {
  hid::WindowsKey f19, play;
  hid::windowsKey(hid::kPageKeyboard, 0x6E, f19);
  hid::windowsKey(hid::kPageConsumer, 0xCD, play);

  hid::HeldKeys keys;
  keys.setSender(recordKey, nullptr);
  keys.setRepeat(500, 100);
  sent.clear();
  keys.down(f19, 1000);
  keys.down(play, 1000);
  check(keys.count() == 2 && sent.size() == 2 && sent[0] == "F19 down" && sent[1] == "Media_Play_Pause down", "two keys down");
  check(keys.repeat(1400) == 0 && sent.size() == 2, "nothing repeats before the delay");
  check(keys.nextRepeatIn(1400) == 100, "the next repeat is due in 100 ms");
  check(keys.repeat(1500) == 1 && sent.size() == 3 && sent[2] == "F19 down", "the keyboard key repeats after the delay, the media key never");
  check(keys.repeat(1550) == 0, "not again before the period");
  check(keys.repeat(1600) == 1 && sent.back() == "F19 down", "repeats each period");
  keys.up(f19);
  check(keys.count() == 1 && sent.back() == "F19 up", "up releases");
  keys.up(f19);
  check(sent.back() == "F19 up" && sent.size() == 5, "a second up sends nothing");
  check(keys.nextRepeatIn(1600) == -1, "a media key alone never repeats");
  keys.releaseAll();
  check(keys.count() == 0 && sent.back() == "Media_Play_Pause up", "release-all releases the rest");
  keys.releaseAll();
  check(sent.size() == 6, "release-all with nothing down sends nothing");

  sent.clear();
  keys.down(f19, 0);
  keys.down(f19, 0);
  check(keys.count() == 1 && sent.size() == 2, "a key pressed twice is down once, and sent twice");
}

}  // namespace

int main() {
  testParse();
  testWrite();
  testCode();
  testReader();
  testAddresses();
  testHeldKeys();
  std::printf(failures ? "remote_link.h: %d problem(s)\n" : "remote_link.h and held_keys.h: OK\n", failures);
  return failures ? 1 : 0;
}
