// The on-screen remote sending its keys to a second computer, with --laptop. Windows
// only, because the on-screen remote is. It always runs with --hidden and talks only to
// 127.0.0.1, so no window opens and no key reaches this computer. First against a Node
// stand-in for the receiver, then end to end with the real quickcast-receiver on
// --no-keys. See esp32/emulator/README.md.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import net from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, describe, it } from "node:test";
import { HID_USAGES, KEYMAP_PATH, readJson } from "../tools/lib/config.mjs";
import { compilerEnv, findCompiler } from "../tools/host-tests.mjs";
import { build } from "../tools/emulator.mjs";

const compiler = findCompiler();
const keymap = readJson(KEYMAP_PATH);
const CODE = "123456";
// As the link writes a usage: two hex digits, or four above 0xFF.
const hex = (n) => `0x${n.toString(16).toUpperCase().padStart(n > 0xff ? 4 : 2, "0")}`;
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const keyLine = (button) => `${HID_USAGES[button.key].page === 0x07 ? "keyboard" : "consumer"} ${hex(HID_USAGES[button.key].usage)}`;

async function until(test, ms, what) {
  const end = Date.now() + ms;
  while (!test()) {
    if (Date.now() > end) throw new Error(`timed out after ${ms} ms waiting for ${what}`);
    await sleep(20);
  }
}

const skip = (process.platform !== "win32" && "the on-screen remote is for Windows") || (!compiler && "no g++ or clang++ found");

describe("the on-screen remote with --laptop", { skip }, () => {
  let dir;
  let built;
  let scripts = 0;
  const children = [];

  before(async () => {
    dir = mkdtempSync(join(tmpdir(), "quickcast-two-"));
    built = await build({ outDir: dir, force: true, compiler });
    assert.deepEqual(built.errors, []);
  });
  after(async () => {
    for (const child of children) child.kill();
    await until(() => children.every((child) => child.exitCode !== null || child.signalCode !== null), 5000, "the programs to end").catch(() => {});
    rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  });

  // Starts the on-screen remote hidden, pointed at 127.0.0.1:port, running a script.
  function startRemote(port, lines, extra = []) {
    const script = join(dir, `script-${(scripts += 1)}.txt`);
    writeFileSync(script, `${lines.join("\n")}\n`);
    const child = spawn(built.remote, ["--hidden", "--laptop", `127.0.0.1:${port}`, "--code", CODE, "--script", script, ...extra], { env: compilerEnv(compiler), stdio: "ignore" });
    const r = { child, exited: false, code: null };
    child.on("exit", (code) => {
      r.exited = true;
      r.code = code;
    });
    children.push(child);
    return r;
  }

  // A stand-in for quickcast-receiver: answers the first line, pings every second, and
  // records every line with its time.
  async function standIn(port = 0, { answer = "ok" } = {}) {
    const s = { connections: [], port };
    s.server = net.createServer((socket) => {
      const c = { socket, lines: [], at: [], closed: false, opened: Date.now() };
      s.connections.push(c);
      let buffer = "";
      socket.on("data", (chunk) => {
        buffer += chunk;
        const parts = buffer.split(/\r?\n/);
        buffer = parts.pop();
        for (const line of parts) {
          c.lines.push(line);
          c.at.push(Date.now());
          if (c.lines.length === 1) socket.write(`${answer}\n`);
        }
      });
      socket.on("error", () => {});
      socket.on("close", () => (c.closed = true));
      c.pinger = setInterval(() => socket.destroyed || socket.write("ping\n"), 1000);
      socket.on("close", () => clearInterval(c.pinger));
    });
    await new Promise((resolve) => s.server.listen(port, "127.0.0.1", resolve));
    s.port = s.server.address().port;
    s.close = async () => {
      for (const c of s.connections) c.socket.destroy();
      await new Promise((resolve) => s.server.close(resolve));
    };
    return s;
  }

  it("sends the link code first, then each key as the board reports it, with keep-alives while a key is held", async () => {
    const s = await standIn();
    const remote = startRemote(s.port, ["wait 1000", "tap home", "wait 400", "hold up 700", "wait 2600", "quit"]);
    await until(() => s.connections.length === 1 && s.connections[0].lines.length >= 1, 5000, "the first line");
    const c = s.connections[0];
    assert.equal(c.lines[0], `quickcast-link 1 ${CODE}`);
    await until(() => remote.exited, 10000, "the script to finish");
    assert.equal(remote.code, 0);
    const keys = c.lines.filter((line) => line.startsWith("key "));
    assert.deepEqual(keys, ["key down keyboard 0x6E", "key up keyboard 0x6E", "key down keyboard 0x68", "key up keyboard 0x68"]);

    // While Up was held, a line came at least every 200 ms, give or take the timer.
    const down = c.lines.indexOf("key down keyboard 0x68");
    const up = c.lines.indexOf("key up keyboard 0x68");
    const gaps = [];
    for (let i = down + 1; i <= up; i += 1) gaps.push(c.at[i] - c.at[i - 1]);
    assert.ok(gaps.length >= 3, `${gaps.length} lines during a 700 ms hold`);
    assert.ok(gaps.every((gap) => gap < 450), `gaps while held: ${gaps.join(", ")} ms`);
    for (let i = down + 1; i < up; i += 1) assert.equal(c.lines[i], "ping");

    // Idle afterwards: pings about every second, none closer than 500 ms.
    const idle = c.lines.slice(up + 1).filter((line) => line === "ping");
    assert.ok(idle.length >= 2 && idle.length <= 4, `${idle.length} idle pings in 2.6 s`);
    assert.equal(c.lines[c.lines.length - 1], "bye closing", "the remote says goodbye when it quits");
    await s.close();
  });

  it("connects again on its own after the receiver comes back", async () => {
    const s = await standIn();
    const remote = startRemote(s.port, ["wait 1000", "tap home", "wait 7000", "tap ok", "wait 500", "quit"]);
    await until(() => s.connections.length === 1 && s.connections[0].lines.includes("key up keyboard 0x6E"), 5000, "Home over the first connection");
    const port = s.port;
    await s.close();
    await sleep(1500);
    const again = await standIn(port);
    await until(() => again.connections.length === 1 && again.connections[0].lines.includes("key up keyboard 0x6C"), 9000, "OK over the second connection");
    assert.equal(again.connections[0].lines[0], `quickcast-link 1 ${CODE}`);
    await until(() => remote.exited, 5000, "the script to finish");
    await again.close();
  });

  it("stops trying after the receiver refuses the code", async () => {
    const s = await standIn(0, { answer: "refused wrong-code" });
    const remote = startRemote(s.port, ["wait 3500", "tap home", "wait 300", "quit"]);
    await until(() => remote.exited, 10000, "the script to finish");
    assert.equal(s.connections.length, 1, "one try, then it waits for the switch");
    assert.ok(!s.connections.some((c) => c.lines.some((line) => line.startsWith("key "))), "no key was sent");
    await s.close();
  });

  it("sends nothing to the laptop while Keys to laptop is off", async () => {
    const s = await standIn();
    const remote = startRemote(s.port, ["wait 1000", "tap home", "wait 300", "keys on", "wait 100", "tap ok", "wait 300", "quit"], ["--no-keys"]);
    await until(() => remote.exited, 10000, "the script to finish");
    const keys = s.connections.flatMap((c) => c.lines.filter((line) => line.startsWith("key ")));
    assert.deepEqual(keys, ["key down keyboard 0x6C", "key up keyboard 0x6C"]);
    await s.close();
  });

  describe("end to end with quickcast-receiver on 127.0.0.1", () => {
    let receiver;

    // The real receiver on a free loopback port, with --no-keys.
    before(async () => {
      const child = spawn(built.receiver, ["--bind", "127.0.0.1", "--port", "0", "--no-keys", "--code", CODE], { env: compilerEnv(compiler), stdio: ["ignore", "pipe", "pipe"] });
      children.push(child);
      receiver = { child, lines: [] };
      let buffer = "";
      child.stdout.on("data", (chunk) => {
        buffer += chunk;
        const parts = buffer.split(/\r?\n/);
        buffer = parts.pop();
        receiver.lines.push(...parts);
      });
      await until(() => receiver.lines.includes("Waiting for the controller. Close this window to stop."), 5000, "the receiver to listen");
      receiver.port = Number(receiver.lines.find((line) => line.startsWith("Port: ")).split(" ")[1]);
    });

    it("presses all 15 buttons on the laptop by name, closes the link when the remote sleeps, and sends the waking key once", async () => {
      const steps = ["wait 1000"];
      for (const button of keymap.buttons) steps.push(`tap ${button.id}`, "wait 250");
      steps.push("wait 500", "skip 300000", "wait 1500", "tap preset3", "wait 2500", "quit");
      const remote = startRemote(receiver.port, steps);
      await until(() => remote.exited, 30000, "the script to finish");
      assert.equal(remote.code, 0);

      const lines = receiver.lines;
      const connected = lines.indexOf(lines.find((line) => line.startsWith("controller connected ")));
      assert.ok(connected >= 0, "the remote connected");
      const gone = lines.findIndex((line) => /^controller gone .*: closed by the controller \(closing\)$/.test(line));
      assert.ok(gone > connected, "the remote closed the link when the board slept");
      const keys = lines.slice(connected, gone).filter((line) => line.startsWith("key "));
      assert.deepEqual(keys, keymap.buttons.flatMap((b) => [`key down ${b.key}`, `key up ${b.key}`]));
      assert.ok(!lines.slice(connected, gone).some((line) => line.startsWith("keys released")), "no key was left down");

      const again = lines.findIndex((line, i) => i > gone && line.startsWith("controller connected "));
      assert.ok(again > gone, "the remote connected again when Preset 3 woke it");
      const afterWake = lines.slice(again).filter((line) => line.startsWith("key "));
      assert.deepEqual(afterWake, ["key tap F24"], "the waking key arrived once, as a tap, after the link was open again");
      assert.ok(lines.slice(again).some((line) => /closed by the controller \(closing\)/.test(line)), "quit closed the link");
    });

    it("the receiver's lines match keymap.json for every button", () => {
      for (const button of keymap.buttons) {
        assert.ok(receiver.lines.includes(`key down ${button.key}`), `${button.name} sends ${button.key} (${keyLine(button)})`);
      }
    });
  });
});
