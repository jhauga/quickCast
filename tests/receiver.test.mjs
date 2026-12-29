// quickcast-receiver over loopback, with Node playing the on-screen remote. The receiver
// always runs on 127.0.0.1 with --no-keys, so nothing is pressed on this computer and
// no firewall question is asked. The lines it prints are the ones esp32/emulator/README.md
// lists, and the owner's instruction reads the same lines.
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import net from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, describe, it } from "node:test";
import { HID_USAGES, KEYMAP_PATH, ROOT, readJson } from "../tools/lib/config.mjs";
import { compilerEnv, findCompiler } from "../tools/host-tests.mjs";
import { build } from "../tools/emulator.mjs";

const compiler = findCompiler();
const keymap = readJson(KEYMAP_PATH);
const CODE = "123456";
// As the link writes a usage: two hex digits, or four above 0xFF.
const hex = (n) => `0x${n.toString(16).toUpperCase().padStart(n > 0xff ? 4 : 2, "0")}`;
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// A line of the key as the board prints it: "keyboard 0x6E" or "consumer 0xCD".
function keyLine(button) {
  const { page, usage } = HID_USAGES[button.key];
  return `${page === 0x07 ? "keyboard" : "consumer"} ${hex(usage)}`;
}

describe("quickcast-receiver", { skip: !compiler && "no g++ or clang++ found" }, () => {
  let dir;
  let built;
  const running = [];

  before(async () => {
    dir = mkdtempSync(join(tmpdir(), "quickcast-receiver-"));
    built = await build({ outDir: dir, force: true, compiler, remote: false });
    assert.deepEqual(built.errors, []);
  });
  after(async () => {
    for (const r of running) r.process.kill();
    const end = Date.now() + 5000;
    while (running.some((r) => r.process.exitCode === null && r.process.signalCode === null) && Date.now() < end) await sleep(20);
    rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  });

  // Starts a receiver on a free loopback port and waits for it to listen. Returns its
  // port, the lines it has printed so far, and a way to wait for a line.
  async function startReceiver(extra = []) {
    const process_ = spawn(built.receiver, ["--bind", "127.0.0.1", "--port", "0", "--no-keys", "--code", CODE, ...extra], { env: compilerEnv(compiler), stdio: ["ignore", "pipe", "pipe"] });
    const r = { process: process_, lines: [], stderr: "" };
    let buffer = "";
    process_.stdout.on("data", (chunk) => {
      buffer += chunk;
      const parts = buffer.split(/\r?\n/);
      buffer = parts.pop();
      r.lines.push(...parts);
    });
    process_.stderr.on("data", (chunk) => (r.stderr += chunk));
    r.waitFor = async (test, ms = 5000) => {
      const from = r.lines.length;
      const until = Date.now() + ms;
      for (;;) {
        const found = r.lines.find((line) => (typeof test === "string" ? line === test : test.test(line)));
        if (found) return found;
        if (Date.now() > until) throw new Error(`no line matching ${test} within ${ms} ms. Lines from ${from}: ${JSON.stringify(r.lines.slice(from))}\n${r.stderr}`);
        await sleep(20);
      }
    };
    r.stop = () => process_.kill();
    running.push(r);
    await r.waitFor("Waiting for the controller. Close this window to stop.");
    r.port = Number(r.lines.find((line) => line.startsWith("Port: ")).split(" ")[1]);
    return r;
  }

  // Connects as a controller. Replies are gathered as lines.
  function connect(port) {
    const socket = net.connect(port, "127.0.0.1");
    const c = { socket, lines: [], closed: false };
    let buffer = "";
    socket.on("data", (chunk) => {
      buffer += chunk;
      const parts = buffer.split(/\r?\n/);
      buffer = parts.pop();
      c.lines.push(...parts);
    });
    socket.on("close", () => (c.closed = true));
    socket.on("error", () => {});
    c.send = (line) => socket.write(`${line}\n`);
    c.waitFor = async (test, ms = 5000) => {
      const until = Date.now() + ms;
      for (;;) {
        const found = c.lines.find((line) => (typeof test === "string" ? line === test : test.test(line)));
        if (found) return found;
        if (Date.now() > until) throw new Error(`no reply matching ${test} within ${ms} ms. Replies: ${JSON.stringify(c.lines)}`);
        await sleep(20);
      }
    };
    c.waitClosed = async (ms = 5000) => {
      const until = Date.now() + ms;
      while (!c.closed) {
        if (Date.now() > until) throw new Error("the connection stayed open");
        await sleep(20);
      }
    };
    c.hello = async (code = CODE, version = 1) => {
      await new Promise((resolve) => socket.on("connect", resolve));
      c.send(`quickcast-link ${version} ${code}`);
    };
    return c;
  }

  it("says who it is, where to connect, and that keys are not pressed", async () => {
    const r = await startReceiver();
    assert.equal(r.lines[0], "quickCast receiver: presses the keys the on-screen remote sends from another computer.");
    assert.ok(r.lines.some((line) => line.startsWith("This computer: ")));
    assert.ok(r.lines.some((line) => line.startsWith("Address: ")));
    assert.ok(r.lines.includes(`Link code: ${CODE}`));
    assert.ok(r.lines.some((line) => line.startsWith("Keys: not pressed")));
    assert.ok(r.lines.some((line) => line.startsWith("On the controller: npm run emulator -- --laptop ") && line.endsWith(` --code ${CODE}`)));
    assert.ok(r.port > 0);
    r.stop();
  });

  it("accepts the right code and refuses a wrong code, a wrong version and no code", async () => {
    const r = await startReceiver();
    const good = connect(r.port);
    await good.hello();
    await good.waitFor("ok");
    await r.waitFor(/^controller connected 127\.0\.0\.1:\d+$/);
    good.socket.destroy();
    await r.waitFor(/^controller gone 127\.0\.0\.1:\d+: closed$/);

    const wrong = connect(r.port);
    await wrong.hello("654321");
    await wrong.waitFor("refused wrong-code");
    await wrong.waitClosed();
    await r.waitFor(/^controller refused 127\.0\.0\.1:\d+: wrong code$/);

    const version = connect(r.port);
    await version.hello(CODE, 2);
    await version.waitFor("refused wrong-version");
    await version.waitClosed();
    await r.waitFor(/^controller refused 127\.0\.0\.1:\d+: wrong version \(it sent 2, this is 1\)$/);

    const noHello = connect(r.port);
    await new Promise((resolve) => noHello.socket.on("connect", resolve));
    noHello.send("key down keyboard 0x6E");
    await noHello.waitFor("refused no-hello");
    await noHello.waitClosed();
    await r.waitFor(/: no link code in its first line$/);
    assert.ok(!r.lines.some((line) => line.startsWith("key ")), "nothing was pressed before a hello");
    r.stop();
  });

  it("refuses a controller that says nothing for 3 seconds", async () => {
    const r = await startReceiver();
    const silent = connect(r.port);
    await new Promise((resolve) => silent.socket.on("connect", resolve));
    await silent.waitFor("refused no-hello", 4500);
    await silent.waitClosed();
    await r.waitFor(/: no link code within 3 s$/);
    r.stop();
  });

  it("ends the connection on a line that is too long, an unknown line, or a key the remote never sends", async () => {
    const r = await startReceiver();
    const long = connect(r.port);
    await long.hello();
    await long.waitFor("ok");
    long.send(`key down keyboard ${"0".repeat(80)}`);
    await long.waitFor("bye line-too-long");
    await long.waitClosed();
    await r.waitFor(/^controller gone .*: line too long$/);

    const unknown = connect(r.port);
    await unknown.hello();
    await unknown.waitFor("ok");
    unknown.send("start notepad");
    await unknown.waitFor("bye unknown-line");
    await unknown.waitClosed();
    await r.waitFor(/^controller gone .*: unknown line$/);

    const stray = connect(r.port);
    await stray.hello();
    await stray.waitFor("ok");
    stray.send("key down keyboard 0x04");
    await stray.waitFor("bye unknown-key");
    await stray.waitClosed();
    await r.waitFor(/^controller gone .*: unknown key keyboard 0x04$/);
    assert.ok(!r.lines.some((line) => line.startsWith("key ")), "no key was pressed");
    r.stop();
  });

  it("presses and releases every key in keymap.json by name", async () => {
    const r = await startReceiver();
    const c = connect(r.port);
    await c.hello();
    await c.waitFor("ok");
    for (const button of keymap.buttons) {
      c.send(`key down ${keyLine(button)}`);
      c.send(`key up ${keyLine(button)}`);
    }
    const last = keymap.buttons[keymap.buttons.length - 1];
    await r.waitFor(`key up ${last.key}`);
    const keys = r.lines.filter((line) => line.startsWith("key "));
    assert.deepEqual(keys, keymap.buttons.flatMap((b) => [`key down ${b.key}`, `key up ${b.key}`]));
    c.send("key tap consumer 0xCD");
    await r.waitFor("key tap Media_Play_Pause");
    c.socket.destroy();
    await r.waitFor(/^controller gone .*: closed$/);
    assert.ok(!r.lines.some((line) => line.startsWith("keys released")), "nothing was held when the connection ended");
    r.stop();
  });

  it("repeats a held keyboard key, never a media key, while keep-alives arrive", async () => {
    const r = await startReceiver();
    const c = connect(r.port);
    await c.hello();
    await c.waitFor("ok");
    c.send("key down keyboard 0x68");
    c.send("key down consumer 0xE9");
    for (let i = 0; i < 9; i += 1) {
      await sleep(180);
      c.send("ping");
    }
    c.send("key release-all");
    await r.waitFor("keys released: controller asked");
    const repeats = r.lines.filter((line) => line.startsWith("key repeat "));
    assert.ok(repeats.length >= 2, `F13 repeated ${repeats.length} times in about 1.6 s`);
    assert.ok(repeats.every((line) => line === "key repeat F13"), `only F13 repeats: ${JSON.stringify(repeats)}`);
    assert.ok(!r.lines.some((line) => /without a line/.test(line)), "keep-alives every 180 ms kept the keys down");
    c.socket.destroy();
    r.stop();
  });

  it("lets go of every key when the connection ends", async () => {
    const r = await startReceiver();
    const c = connect(r.port);
    await c.hello();
    await c.waitFor("ok");
    c.send("key down keyboard 0x6E");
    await r.waitFor("key down F19");
    c.socket.destroy();
    await r.waitFor("keys released: connection ended");
    await r.waitFor(/^controller gone .*: closed$/);
    r.stop();
  });

  it("lets go of a held key after 600 ms of silence, and ends the connection after 5 s", async () => {
    const r = await startReceiver();
    const c = connect(r.port);
    await c.hello();
    await c.waitFor("ok");
    c.send("key down keyboard 0x6E");
    await r.waitFor("key down F19");
    const started = Date.now();
    await r.waitFor("keys released: 600 ms without a line", 1500);
    const after600 = Date.now() - started;
    assert.ok(after600 >= 550 && after600 < 1200, `released after ${after600} ms`);
    assert.ok(!c.closed, "the connection stays open after the keys are let go");
    await c.waitFor("bye silence", 6000);
    await c.waitClosed();
    await r.waitFor(/^controller gone .*: 5 s without a line$/);
    const total = Date.now() - started;
    assert.ok(total >= 4500 && total < 6500, `ended after ${total} ms`);
    r.stop();
  });

  it("sends a keep-alive about every second", async () => {
    const r = await startReceiver();
    const c = connect(r.port);
    await c.hello();
    await c.waitFor("ok");
    for (let i = 0; i < 12; i += 1) {
      await sleep(200);
      c.send("ping");
    }
    const pings = c.lines.filter((line) => line === "ping").length;
    assert.ok(pings >= 2 && pings <= 3, `${pings} pings in 2.4 s`);
    c.socket.destroy();
    r.stop();
  });

  it("lets a second controller with the right code replace the first, after letting go of its keys", async () => {
    const r = await startReceiver();
    const first = connect(r.port);
    await first.hello();
    await first.waitFor("ok");
    first.send("key down keyboard 0x6E");
    await r.waitFor("key down F19");

    const second = connect(r.port);
    await second.hello();
    await second.waitFor("ok");
    await first.waitFor("bye replaced");
    await first.waitClosed();
    await r.waitFor("keys released: controller replaced");
    await r.waitFor(/^controller gone 127\.0\.0\.1:\d+: replaced by 127\.0\.0\.1:\d+$/);
    const connected = r.lines.filter((line) => line.startsWith("controller connected "));
    assert.equal(connected.length, 2);

    // A second controller with the wrong code changes nothing for the first.
    const intruder = connect(r.port);
    await intruder.hello("000000");
    await intruder.waitFor("refused wrong-code");
    await intruder.waitClosed();
    assert.ok(!second.closed, "the connected controller stayed");
    second.send("key tap keyboard 0x71");
    await r.waitFor("key tap F22");
    second.socket.destroy();
    r.stop();
  });

  it("writes the same lines to a log file, with the time", async () => {
    const log = join(dir, "receiver.log");
    const r = await startReceiver(["--log", log]);
    const c = connect(r.port);
    await c.hello();
    await c.waitFor("ok");
    c.send("key tap keyboard 0x6E");
    await r.waitFor("key tap F19");
    c.socket.destroy();
    await r.waitFor(/^controller gone/);
    r.stop();
    await sleep(100);
    const text = readFileSync(log, "utf8");
    assert.match(text, /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2} key tap F19$/m);
    assert.match(text, /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2} Link code: 123456$/m);
  });

  it("refuses a bad option, a bad code and a bad port with exit code 2", () => {
    const env = compilerEnv(compiler);
    assert.equal(spawnSync(built.receiver, ["--colour", "red"], { encoding: "utf8", env }).status, 2);
    assert.equal(spawnSync(built.receiver, ["--code", "12345"], { encoding: "utf8", env }).status, 2);
    assert.equal(spawnSync(built.receiver, ["--port", "70000"], { encoding: "utf8", env }).status, 2);
    assert.equal(spawnSync(built.receiver, ["--bind", "laptop"], { encoding: "utf8", env }).status, 2);
    const help = spawnSync(built.receiver, ["--help"], { encoding: "utf8", env });
    assert.equal(help.status, 2);
    assert.match(help.stderr, /usage: quickcast-receiver/);
  });
});

describe("receiver sources", () => {
  it("is built by tools/emulator.mjs on every system, and npm run receiver runs it", () => {
    const tool = readFileSync(join(ROOT, "tools", "emulator.mjs"), "utf8");
    assert.match(tool, /join\(EMULATOR_DIR, "src", "receiver\.cpp"\)/);
    const pkg = readJson(join(ROOT, "package.json"));
    assert.equal(pkg.scripts.receiver, "node tools/emulator.mjs --receiver");
  });

  it("keeps the link's timing shorter than the shortest Home hold quickCast accepts", () => {
    const header = readFileSync(join(ROOT, "esp32", "emulator", "include", "remote_link.h"), "utf8");
    const value = (name) => Number(new RegExp(`constexpr uint32_t ${name} = (\\d+);`).exec(header)[1]);
    const app = readFileSync(join(ROOT, "laptop", "lib", "App.ahk"), "utf8");
    const shortestHold = Number(/Validate\.IsInt\(value, (\d+), 5000\)/.exec(app)[1]);
    assert.ok(shortestHold >= 800, `App.ahk's shortest hold is ${shortestHold}`);
    assert.ok(value("kHeldSilenceMs") < shortestHold);
    assert.ok(value("kHeldKeepAliveMs") * 2 < value("kHeldSilenceMs"));
    assert.ok(value("kIdleKeepAliveMs") * 2 < value("kIdleSilenceMs"));
  });

  it("has the shared key logic in one header, used by both programs", () => {
    const window = readFileSync(join(ROOT, "esp32", "emulator", "src", "remote_window.cpp"), "utf8");
    const receiver = readFileSync(join(ROOT, "esp32", "emulator", "src", "receiver.cpp"), "utf8");
    assert.match(window, /#include "held_keys\.h"/);
    assert.match(receiver, /#include "held_keys\.h"/);
    assert.equal((window.match(/SendInput\(/g) ?? []).length, 1, "the window calls SendInput in one place");
    assert.equal((receiver.match(/SendInput\(/g) ?? []).length, 1, "the receiver calls SendInput in one place");
    assert.ok(existsSync(join(ROOT, "tests", "host", "remote_link_test.cpp")));
  });
});
