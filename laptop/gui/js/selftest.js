// Presses all 15 buttons on every screen, and OK on every item of every screen,
// and checks that exactly one item is highlighted and visible each time.
import { applyButton, DEMO_SETUP } from "./demo.js";

function checkFocus(app) {
  const focused = app.root.querySelectorAll(".focused");
  if (focused.length !== 1) return `${focused.length} highlighted items`;
  const box = focused[0].getBoundingClientRect();
  if (box.width === 0 || box.height === 0) return "the highlighted item is hidden";
  if (box.top < -1 || box.left < -1 || box.bottom > window.innerHeight + 1 || box.right > window.innerWidth + 1) {
    return "the highlighted item is off screen";
  }
  // A row or list that hides its overflow must not cut the highlighted item off.
  for (let parent = focused[0].parentElement; parent; parent = parent.parentElement) {
    const style = getComputedStyle(parent);
    if (style.overflowX === "visible" && style.overflowY === "visible") continue;
    const clip = parent.getBoundingClientRect();
    if (box.left < clip.left - 1 || box.right > clip.right + 1 || box.top < clip.top - 1 || box.bottom > clip.bottom + 1) {
      return "the highlighted item is cut off by its row";
    }
  }
  if (!app.els.title.textContent.trim()) return "the screen has no title";
  return "";
}

function screens(app) {
  const s = app.state;
  const list = [
    ["Home", () => {}],
    ["Bookmarks", () => app.push({ id: "bookmarks" })],
    ["Presets", () => app.push({ id: "presets" })],
    ["Play bookmark", () => (app.push({ id: "presets" }), app.push({ id: "playBookmark" }))],
    ["Preset 1", () => app.push({ id: "preset", slot: 1 })],
    ["Empty preset", () => app.push({ id: "preset", slot: 3 })],
    ["Add a step", () => app.push({ id: "stepPicker", slot: 1 })],
    ["Pick a key", () => app.chooseStep(1, { do: "pressKey", needs: "key" })],
    ["Pick an app", () => app.chooseStep(1, { do: "openApp", needs: "app" })],
    ["Keyboard", () => app.keyboard({ label: "Test", value: "Example", maxLength: 40 }, () => {})],
    ["Address keyboard", () => app.keyboard({ label: "Address", value: "https://", mode: "url" }, () => {})],
    ["Settings", () => app.push({ id: "settings" })],
    ["Buttons", () => app.push({ id: "buttons" })],
    ["Buttons, streaming video", () => app.push({ id: "buttons", place: "video" })],
    ["A button's panel", () => (app.push({ id: "buttons" }), app.push({ id: "buttonEdit", place: "everywhere", button: "bookmark" }))],
    ["Home's panel", () => (app.push({ id: "buttons" }), app.push({ id: "buttonEdit", place: "everywhere", button: "home" }))],
    ["Pick an action", () => (app.push({ id: "buttons" }), app.push({ id: "buttonEdit", place: "video", button: "right" }), app.push({ id: "actionPick", place: "video", button: "right", slot: "hold" }))],
    ["Setup check", () => (app.push({ id: "setup" }), app.receive({ type: "setup", items: DEMO_SETUP }))],
    ["Setup check, waiting", () => app.push({ id: "setup" })],
    ["Confirm", () => app.push({ id: "confirm", title: "Sure?", message: "Test", confirmLabel: "Yes", onConfirm: () => {} })],
    ["Connecting", () => app.receive({ type: "connect", phase: "connecting", detail: "Living Room TV" })],
    ["Choose a TV", () => app.receive({ type: "connect", phase: "picking" })],
    ["No TV connected", () => app.receive({ type: "connect", phase: "failed", detail: "No TV connected in time" })],
    ["Disconnecting", () => app.receive({ type: "connect", phase: "disconnecting" })],
  ];
  if (s.streams.length) list.push(["Quick Streaming", () => app.focusOn(`stream-${s.streams[0].id}`)]);
  if (s.bookmarks.length) list.push(["Bookmark menu", () => (app.push({ id: "bookmarks" }), app.push({ id: "bookmarkMenu", bookmarkId: s.bookmarks[0].id }))]);
  if (s.presets.find((p) => p.slot === 1)?.steps.length) list.push(["Step menu", () => (app.push({ id: "preset", slot: 1 }), app.push({ id: "stepMenu", slot: 1, index: 0 }))]);
  return list;
}

// Runs against a copy of the state, with outgoing messages recorded instead of sent.
export function runSelfTest(app) {
  const realBridge = app.bridge;
  const saved = structuredClone(app.state);
  const sent = [];
  app.bridge = { send: (message) => sent.push(message) };
  const failures = [];
  let checks = 0;

  const reset = () => {
    app.state = structuredClone(saved);
    app.state.mouseMode = false;
    app.connect = { phase: "idle", detail: "" };
    app.drafts.clear();
    app.setupItems = null;
    app.presetStatus = null;
    app.go("home");
  };

  const record = (where) => {
    checks += 1;
    const problem = checkFocus(app);
    if (problem) failures.push(`${where}: ${problem}`);
  };

  try {
    const list = screens(app);
    for (const [name, open] of list) {
      reset();
      open();
      record(`${name}, opened`);
      for (const button of app.state.buttons) {
        for (const kind of button.hold ? ["press", "hold"] : ["press"]) {
          reset();
          open();
          applyButton(app, button, kind, { sync: true });
          record(`${name}, ${button.name}${kind === "hold" ? " held" : ""}`);
        }
      }
      reset();
      open();
      const view = app.currentView();
      view.rows.forEach((row, r) =>
        row.items.forEach((_, c) => {
          reset();
          open();
          app.focus.set(app.focusKey(), { row: r, col: c });
          app.nav("select");
          record(`${name}, OK on item ${r + 1}.${c + 1}`);
        }),
      );
    }
    return { ok: failures.length === 0, screens: list.length, checks, failures: failures.slice(0, 25), messagesRecorded: sent.length };
  } catch (error) {
    return { ok: false, screens: 0, checks, failures: [...failures.slice(0, 24), `crashed: ${error.message}`], messagesRecorded: sent.length };
  } finally {
    app.bridge = realBridge;
    app.state = saved;
    app.connect = { phase: "idle", detail: "" };
    app.go("home");
  }
}
