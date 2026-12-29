// Starts the quickCast screen. Inside the laptop program it talks to the
// AutoHotkey host. Opened in an ordinary browser it runs on example data.
//   ?screen=settings   open a screen
//   ?focus=<key>       highlight the item with this key there
//   ?selftest          run the self-test and show its result
import { App } from "./app.js";
import { DemoHost } from "./demo.js";
import { drawRemote } from "./remote.js";
import { TEST_KEYS } from "./routing.js";
import { runSelfTest } from "./selftest.js";

const params = new URLSearchParams(location.search);
const host = window.chrome?.webview;
const root = document.getElementById("app");
const remote = document.getElementById("remote");

let bridge;
let demo = null;
if (host) {
  bridge = { send: (message) => host.postMessage(message) };
} else {
  demo = new DemoHost();
  bridge = demo;
}

const app = new App({ root, bridge });
let remoteFor = "";
app.onRender = () => {
  const show = app.state.testMode;
  remote.hidden = !show;
  const signature = show ? app.state.buttons.map((b) => b.id).join() : "";
  if (signature !== remoteFor) {
    remoteFor = signature;
    if (show) drawRemote(remote, app.state.buttons, (id, phase) => bridge.send({ type: "testButton", button: id, phase }));
  }
};

if (host) {
  host.addEventListener("message", (event) => app.receive(event.data));
  app.onSelfTest = () => {
    const result = runSelfTest(app);
    // The host must ignore these three messages.
    host.postMessage({ type: "runCommand", command: "anything" });
    host.postMessage({ type: "openApp", id: "../outside" });
    host.postMessage({ type: "openApp", id: "netflix", extra: true });
    bridge.send({ type: "selfTestResult", result });
  };
  bridge.send({ type: "ready" });
} else {
  demo.attach(app);
  bridge.send({ type: "ready" });
  window.addEventListener("keydown", (event) => {
    const id = TEST_KEYS[event.key];
    if (!id || event.repeat) return;
    event.preventDefault();
    demo.button(id, "down");
  });
  window.addEventListener("keyup", (event) => {
    const id = TEST_KEYS[event.key];
    if (id) demo.button(id, "up");
  });
  const screen = params.get("screen");
  if (screen) app.go(screen);
  if (params.get("focus")) app.focusOn(params.get("focus"));
  if (params.has("selftest")) {
    const result = runSelfTest(app);
    const out = document.createElement("pre");
    out.id = "selftest-result";
    out.textContent = JSON.stringify(result);
    document.body.append(out);
    document.title = result.ok ? "selftest-passed" : "selftest-failed";
  }
}
