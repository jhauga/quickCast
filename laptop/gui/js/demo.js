// A stand-in for the AutoHotkey host, so the screen runs in a plain browser:
// for previews, screenshots, and trying the buttons with a keyboard.
// The data is example data only.
import { routeButton } from "./routing.js";

// The 15 buttons from config/keymap.json. A test checks that this copy matches.
export const DEMO_BUTTONS = [
  { id: "up", name: "Up", key: "F13", press: "move.up" },
  { id: "down", name: "Down", key: "F14", press: "move.down" },
  { id: "left", name: "Left", key: "F15", press: "move.left" },
  { id: "right", name: "Right", key: "F16", press: "move.right" },
  { id: "ok", name: "OK", key: "F17", press: "select" },
  { id: "back", name: "Back", key: "F18", press: "back" },
  { id: "home", name: "Home", key: "F19", press: "home", hold: "session.end" },
  { id: "mouse", name: "Mouse", key: "F20", press: "mouse.toggle" },
  { id: "bookmark", name: "Bookmark", key: "F21", press: "bookmark.save" },
  { id: "preset1", name: "Preset 1", key: "F22", press: "preset.1" },
  { id: "preset2", name: "Preset 2", key: "F23", press: "preset.2" },
  { id: "preset3", name: "Preset 3", key: "F24", press: "preset.3" },
  { id: "playPause", name: "Play/Pause", key: "Media_Play_Pause", press: "media.playPause" },
  { id: "close", name: "Close", key: "Browser_Stop", press: "window.close" },
  { id: "minimize", name: "Minimize", key: "Pause", press: "window.minimize" },
];

// A made-up paused video frame, drawn here, for the demo's Quick Streaming tile.
export function demoPicture(title) {
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 180">' +
    '<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3b2a6b"/><stop offset="1" stop-color="#0f3d5c"/></linearGradient></defs>' +
    '<rect width="320" height="180" fill="url(#g)"/>' +
    '<circle cx="250" cy="52" r="26" fill="#f4c56a" opacity="0.85"/>' +
    '<path d="M0 150 L70 96 L120 132 L190 78 L320 160 L320 180 L0 180 Z" fill="#14233f"/>' +
    `<text x="18" y="34" font-family="Segoe UI, Arial, sans-serif" font-size="18" font-weight="700" fill="#ffffff">${title}</text>` +
    '<rect x="146" y="72" width="9" height="30" rx="2" fill="#ffffff" opacity="0.9"/><rect x="163" y="72" width="9" height="30" rx="2" fill="#ffffff" opacity="0.9"/>' +
    '<rect x="18" y="164" width="284" height="4" rx="2" fill="#ffffff" opacity="0.35"/><rect x="18" y="164" width="112" height="4" rx="2" fill="#e8590c"/>' +
    "</svg>";
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

// The buttons in config/programs.json's two blocks, as the Buttons screen shows them. A
// test checks that this copy matches.
export const DEMO_BLOCKS = {
  video: {
    up: { press: "video.fullScreen" },
    down: { press: "video.exitFullScreen" },
    left: { press: "video.jumpBack", hold: "video.previousEpisode" },
    right: { press: "video.jumpForward", hold: "video.nextEpisode" },
    ok: { press: "video.playPause" },
    back: { press: "video.serviceHome" },
  },
  browser: {
    up: { press: "keys:Up" },
    down: { press: "keys:Down" },
    left: { press: "keys:Shift + Tab" },
    right: { press: "keys:Tab" },
    ok: { press: "keys:Enter" },
    back: { press: "browser.back" },
  },
};

const PLACE_NAMES = { everywhere: "Everywhere", video: "Streaming video", browser: "Web browser" };

// What each button does in each place, worked out as laptop/lib/Actions.ahk does: your
// change for the place, the block, your change for everywhere, then the key map. Home's
// press always opens quickCast, and a hold of "none" is no hold.
export function demoPlaces(custom) {
  return Object.keys(PLACE_NAMES).map((place) => ({
    id: place,
    name: PLACE_NAMES[place],
    buttons: DEMO_BUTTONS.map((button) => {
      const sources = [place !== "everywhere" && custom[place][button.id], place !== "everywhere" && DEMO_BLOCKS[place][button.id], custom.everywhere[button.id], button].filter(Boolean);
      const pick = (slot) => sources.find((source) => source[slot] !== undefined)?.[slot] ?? "";
      const hold = pick("hold");
      return {
        id: button.id,
        press: button.press === "home" ? "home" : pick("press"),
        hold: hold === "none" ? "" : hold,
        changed: ["press", "hold"].filter((slot) => custom[place][button.id]?.[slot] !== undefined),
      };
    }),
  }));
}

// An example change, so the screen shows a changed button.
export const DEMO_CUSTOM = { everywhere: { bookmark: { hold: "window.restore" } }, video: {}, browser: {} };

export function demoState() {
  return {
    type: "state",
    version: "demo",
    os: "Windows 11",
    testMode: true,
    mouseMode: false,
    tv: { cast: true, cable: false, phase: "idle", detail: "", lastTv: "Living Room TV" },
    settings: { displayMode: "automatic", afterConnect: "home", homeHoldMs: 2000, mouseSpeed: 12, testMode: true, startWithWindows: false },
    apps: [
      { id: "netflix", name: "Netflix", type: "web", url: "https://www.netflix.com/browse", available: true },
      { id: "youtube", name: "YouTube", type: "web", url: "https://www.youtube.com/", available: true },
      { id: "exampleVideo", name: "Example Video", type: "web", url: "https://video.example.com/", available: true },
      { id: "notepad", name: "Notepad", type: "program", available: true },
    ],
    bookmarks: [
      { id: "playBookmark", title: "Example Show, Season 1, Episode 1", url: "https://www.example.com/watch/12345", savedAt: "2026-01-01T20:00:00Z" },
      { id: "exampleMovie", title: "Example Movie", url: "https://www.example.com/watch/67890", savedAt: "2026-01-02T20:00:00Z" },
      { id: "exampleNews", title: "Example News Live", url: "https://news.example.org/live", savedAt: "2026-01-03T19:30:00Z" },
      { id: "exampleCooking", title: "Example Cooking, Episode 4", url: "https://video.example.com/cooking/4", savedAt: "2026-01-04T18:00:00Z" },
      { id: "exampleTrailer", title: "Example Trailer", url: "https://video.example.com/trailer", savedAt: "2026-01-05T18:00:00Z" },
    ],
    presets: [
      {
        slot: 1,
        name: "Play bookmark",
        steps: [
          { do: "openBookmark", bookmark: "playBookmark" },
          { do: "runBookmarklet", timeoutSeconds: 45 },
          { do: "fullScreen", key: "f", timeoutSeconds: 10 },
        ],
      },
      {
        slot: 2,
        name: "Update play bookmark",
        steps: [{ do: "savePlayBookmark" }],
      },
    ],
    buttons: DEMO_BUTTONS,
    programs: [
      { id: "streamingVideo", name: "Streaming video" },
      { id: "browser", name: "Web browser" },
    ],
    buttonPlaces: demoPlaces(DEMO_CUSTOM),
    streams: [
      { id: "w1001", service: "Example Video", title: "Example Show, Season 1, Episode 2", minimized: true, picture: true },
      { id: "w1002", service: "Example Movies", title: "Example Movie", minimized: true, picture: false },
    ],
    problems: [],
  };
}

export const DEMO_SETUP = [
  { id: "wirelessDisplay", label: "Wireless display", status: "pass", detail: "This laptop can cast to a TV" },
  { id: "bluetooth", label: "Bluetooth", status: "pass", detail: "On, so the remote can connect" },
  { id: "node", label: "Node.js", status: "pass", detail: "Version 22.0.0" },
  { id: "toExplorer", label: "to-explorer", status: "pass", detail: "Version 1.1.0" },
  { id: "defaultBrowser", label: "Default browser", status: "pass", detail: "browser.exe opens web pages and streaming services" },
  {
    id: "lidAction",
    label: "Closing the lid",
    status: "fix",
    detail: "Plugged in: Sleep. On battery: Do nothing. The laptop sleeps when closed while plugged in.",
    action: { kind: "fix", label: "Keep the laptop awake when closed", confirm: "Change 'Closing the lid while plugged in' from Sleep to Do nothing? You can undo this here.", token: "0123456789abcdef" },
  },
  { id: "lastTv", label: "Last TV", status: "pass", detail: "Living Room TV" },
];

// Applies a button the way the host would, while the quickCast screen is in front.
// sync: true makes everything happen at once, with no timers, for the self-test.
export function applyButton(app, button, kind, { sync = false } = {}) {
  const route = routeButton(button, kind, app.state.mouseMode);
  if (route.kind === "nav") return app.nav(route.action);
  if (route.kind === "mouse") {
    if (route.action === "leave") app.state.mouseMode = false;
    return app.render();
  }
  switch (route.action) {
    case "home":
      return app.go("home");
    case "tv.disconnect":
    case "session.end":
      app.state.tv = { ...app.state.tv, cast: false, cable: false };
      app.connect = { phase: "idle", detail: "" };
      app.render();
      return app.toast(route.action === "session.end" ? "Closed the web browser. Disconnected from the TV" : "Disconnected from the TV");
    case "mouse.toggle":
      app.state.mouseMode = !app.state.mouseMode;
      return app.render();
    case "bookmark.save":
      return app.toast("Bookmark saves the page open in your web browser");
    case "window.minimize":
      return app.windowButton("minimize");
    case "window.close":
      return app.windowButton("close");
    case "preset.1":
    case "preset.2":
    case "preset.3":
      if (!sync) app.bridge.send({ type: "runPreset", slot: Number(route.action.slice(-1)) });
      return app.toast(`Preset ${route.action.slice(-1)}`);
    default:
      return app.toast(button.name);
  }
}

export class DemoHost {
  constructor() {
    this.app = null;
    this.data = demoState();
    this.custom = structuredClone(DEMO_CUSTOM);
    this.holds = new Map();
  }

  attach(app) {
    this.app = app;
  }

  push() {
    this.app.receive(structuredClone(this.data));
    for (const stream of this.data.streams) {
      if (stream.picture) this.app.receive({ type: "streamPicture", id: stream.id, picture: demoPicture("Example Show") });
    }
  }

  later(fn, ms) {
    setTimeout(fn, ms);
  }

  send(message) {
    const app = this.app;
    switch (message.type) {
      case "ready":
        return this.push();
      case "openApp":
        return app.toast(`Opening ${this.data.apps.find((a) => a.id === message.id)?.name} in the browser`);
      case "openBookmark":
        return app.toast("Opening the bookmark in the browser");
      case "renameBookmark":
        this.data.bookmarks.find((b) => b.id === message.id).title = message.title;
        return this.push();
      case "setPlayBookmarkFrom":
      case "setPlayBookmarkUrl": {
        const from = this.data.bookmarks.find((b) => b.id === message.id);
        const url = from ? from.url : message.url;
        const play = { id: "playBookmark", title: from ? from.title : url, url, savedAt: new Date().toISOString() };
        this.data.bookmarks = [play, ...this.data.bookmarks.filter((b) => b.id !== "playBookmark")];
        return this.push();
      }
      case "deleteBookmark":
        this.data.bookmarks = this.data.bookmarks.filter((b) => b.id !== message.id);
        return this.push();
      case "savePreset":
        this.data.presets = [...this.data.presets.filter((p) => p.slot !== message.preset.slot), message.preset];
        return this.push();
      case "runPreset": {
        const preset = this.data.presets.find((p) => p.slot === message.slot);
        if (!preset) return app.toast(`Preset ${message.slot} is empty`);
        preset.steps.forEach((_, i) =>
          this.later(() => app.receive({ type: "preset", slot: message.slot, step: i + 1, total: preset.steps.length, status: "running" }), 600 * i),
        );
        return this.later(() => app.receive({ type: "preset", slot: message.slot, step: preset.steps.length, total: preset.steps.length, status: "done" }), 600 * preset.steps.length);
      }
      case "saveSetting":
        this.data.settings[message.key] = message.value;
        if (message.key === "testMode") this.data.testMode = message.value;
        return this.push();
      case "runSetupCheck":
        return this.later(() => app.receive({ type: "setup", items: DEMO_SETUP }), 500);
      case "applyFix":
      case "undoFix":
        return this.later(() => app.receive({ type: "setup", items: DEMO_SETUP }), 500);
      case "connectTv":
      case "pickTv":
        app.receive({ type: "connect", phase: message.type === "pickTv" ? "picking" : "connecting", detail: this.data.tv.lastTv });
        return this.later(() => {
          this.data.tv.cast = true;
          this.push();
          app.receive({ type: "connect", phase: "connected" });
        }, 1500);
      case "cancelConnect":
      case "continueOnLaptop":
        app.receive({ type: "connect", phase: "idle" });
        return undefined;
      case "disconnectTv":
        this.data.tv.cast = false;
        this.push();
        return app.toast("Disconnected from the TV");
      case "showDesktop":
        return app.toast("quickCast would hide now and keep waiting");
      case "saveButton": {
        const changed = (this.custom[message.place][message.button] ??= {});
        changed[message.slot] = message.action;
        this.data.buttonPlaces = demoPlaces(this.custom);
        return this.push();
      }
      case "restoreButton":
        delete this.custom[message.place][message.button];
        this.data.buttonPlaces = demoPlaces(this.custom);
        return this.push();
      case "restoreButtons":
        this.custom = { everywhere: {}, video: {}, browser: {} };
        this.data.buttonPlaces = demoPlaces(this.custom);
        this.push();
        return app.toast("Every button is as it came");
      case "openStream":
        return app.toast("The window would come back, full screen and paused");
      case "closeStream":
        this.data.streams = this.data.streams.filter((s) => s.id !== message.id);
        this.push();
        return app.toast("The window would close");
      case "testButton":
        return this.button(message.button, message.phase);
      default:
        return undefined;
    }
  }

  // Press and hold timing, as laptop/lib/Keys.ahk does it.
  button(id, phase) {
    const button = this.app.state.buttons.find((b) => b.id === id);
    if (!button) return;
    if (!button.hold) {
      if (phase === "down") applyButton(this.app, button, "press");
      return;
    }
    if (phase === "down") {
      if (this.holds.has(id)) return;
      const timer = setTimeout(() => {
        this.holds.set(id, "held");
        if (button.hold === "tv.disconnect") this.send({ type: "disconnectTv" });
        else applyButton(this.app, button, "hold");
      }, this.app.state.settings.homeHoldMs);
      this.holds.set(id, timer);
    } else {
      const timer = this.holds.get(id);
      this.holds.delete(id);
      if (timer === undefined) return;
      if (timer === "held") return;
      clearTimeout(timer);
      applyButton(this.app, button, "press");
    }
  }
}
