// Plain data helpers for the screen: no page elements here, so Node can test them.

export const SETTINGS = {
  displayMode: {
    label: "Display mode",
    values: [
      ["automatic", "Automatic"],
      ["castOnly", "Cast only"],
      ["hdmiOnly", "HDMI only"],
    ],
  },
  afterConnect: {
    label: "After connecting, show",
    values: [
      ["home", "quickCast Home"],
      ["desktop", "The plain desktop"],
    ],
  },
  homeHoldMs: {
    label: "Hold Home to end the session for",
    values: [
      [1500, "1.5 seconds"],
      [2000, "2 seconds"],
      [3000, "3 seconds"],
    ],
  },
  mouseSpeed: {
    label: "Mouse speed",
    values: [
      [6, "Slow"],
      [12, "Medium"],
      [20, "Fast"],
      [30, "Very fast"],
    ],
  },
  testMode: {
    label: "Test mode",
    values: [
      [false, "Off"],
      [true, "On"],
    ],
  },
  startWithWindows: {
    label: "Start with Windows",
    values: [
      [false, "Off"],
      [true, "On"],
    ],
    confirm: {
      true: ["Start with Windows?", "quickCast will start each time you sign in to Windows. You can turn this off here.", "Turn on"],
      false: ["Stop starting with Windows?", "quickCast will no longer start when you sign in. Start it yourself by opening quickCast.ahk in the laptop folder.", "Turn off"],
    },
  },
};

export const SETTING_KEYS = Object.keys(SETTINGS);

// The next value of a setting, moving left (-1) or right (+1) through its list.
export function cycleSetting(key, current, direction) {
  const values = SETTINGS[key].values;
  const index = values.findIndex(([value]) => value === current);
  const next = index === -1 ? (direction > 0 ? 0 : values.length - 1) : (index + direction + values.length) % values.length;
  return values[next][0];
}

export function settingLabel(key, current) {
  const found = SETTINGS[key].values.find(([value]) => value === current);
  if (found) return found[1];
  if (key === "homeHoldMs") return `${current / 1000} seconds`;
  return String(current);
}

export const STEP_TYPES = [
  { do: "connectTv", label: "Connect the TV" },
  { do: "openApp", label: "Open an app", needs: "app" },
  { do: "openBookmark", label: "Open a bookmark", needs: "bookmark" },
  { do: "openPage", label: "Open a page", needs: "url" },
  { do: "waitForWindow", label: "Wait for a window", needs: "title" },
  { do: "fullScreen", label: "Full screen" },
  { do: "fullScreen", label: "Full screen, pressing a key first", needs: "key" },
  { do: "toggleFullScreen", label: "Full screen on or off" },
  { do: "toggleFullScreen", label: "Full screen on or off, pressing a key first", needs: "key" },
  { do: "pauseWhenPlaying", label: "Pause when the video starts" },
  { do: "pauseWhenPlaying", label: "Pause when the video starts, or else press a key", needs: "key" },
  { do: "runBookmarklet", label: "Run the bookmarklet" },
  { do: "runBookmarklet", label: "Run the filter bookmarklet, and wait for its badge", fields: { filterBadge: true } },
  { do: "savePlayBookmark", label: "Save the page as the play bookmark" },
  { do: "checkSubtitles", label: "Check subtitles" },
  { do: "pressKey", label: "Press a key", needs: "key" },
  { do: "showMessage", label: "Show a message", needs: "text" },
  { do: "disconnectTv", label: "Disconnect the TV" },
];

// The bookmark the Play bookmark preset opens, and Preset 2 replaces.
export const PLAY_BOOKMARK = "playBookmark";

export const PICK_KEYS = ["Space", "Enter", "Escape", "f", "m", "Up", "Down", "Left", "Right", "Tab"];

export function stepText(step, { apps = [], bookmarks = [] } = {}) {
  switch (step.do) {
    case "connectTv":
      return "Connect the TV";
    case "disconnectTv":
      return "Disconnect the TV";
    case "openApp":
      return `Open ${apps.find((a) => a.id === step.app)?.name ?? "a missing app"}`;
    case "openBookmark":
      return `Open ${bookmarks.find((b) => b.id === step.bookmark)?.title ?? "a missing bookmark"}`;
    case "openPage":
      return `Open ${hostOf(step.url) || step.url}`;
    case "waitForWindow":
      return `Wait for ${step.titleContains ?? step.exe}`;
    case "fullScreen":
      return step.key ? `Full screen, pressing ${step.key}` : "Full screen";
    case "toggleFullScreen":
      return step.key ? `Full screen on or off, pressing ${step.key}` : "Full screen on or off";
    case "pauseWhenPlaying":
      return step.key ? `Pause when the video starts, or else press ${step.key}` : "Pause when the video starts";
    case "runBookmarklet":
      return step.filterBadge ? "Run the filter bookmarklet" : "Run the bookmarklet";
    case "savePlayBookmark":
      return "Save the page as the play bookmark";
    case "checkSubtitles":
      return "Check subtitles";
    case "pressKey": {
      const mods = (step.modifiers ?? []).map((m) => m[0].toUpperCase() + m.slice(1));
      return `Press ${[...mods, step.key].join(" + ")}`;
    }
    case "showMessage":
      return `Show "${step.text}"`;
    default:
      return step.do;
  }
}

export function hostOf(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

export function dateOf(iso) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

export function initial(name) {
  const letter = [...String(name).trim()][0] ?? "?";
  return letter.toUpperCase();
}

export function normalizeState(s = {}) {
  return {
    version: s.version ?? "",
    os: s.os ?? "",
    testMode: Boolean(s.testMode),
    mouseMode: Boolean(s.mouseMode),
    tv: {
      cast: Boolean(s.tv?.cast),
      cable: Boolean(s.tv?.cable),
      phase: s.tv?.phase ?? "idle",
      detail: s.tv?.detail ?? "",
      lastTv: s.tv?.lastTv ?? "",
    },
    settings: { displayMode: "automatic", afterConnect: "home", homeHoldMs: 2000, mouseSpeed: 12, testMode: false, startWithWindows: false, ...s.settings },
    apps: s.apps ?? [],
    bookmarks: s.bookmarks ?? [],
    presets: s.presets ?? [],
    buttons: s.buttons ?? [],
    programs: s.programs ?? [],
    streams: s.streams ?? [],
    buttonPlaces: s.buttonPlaces ?? [],
    problems: s.problems ?? [],
  };
}

// The Quick Streaming row on Home, or null while no streaming window is open. A tile shows
// the window's picture, or the service's first letter when it has none. Either way the
// service's name and the page's title are under it.
export const QUICK_STREAMING = { label: "Quick Streaming", note: "Current open streaming services." };

export function streamRow(streams, pictures = new Map()) {
  if (!streams.length) return null;
  return {
    ...QUICK_STREAMING,
    items: streams.map((s) => ({
      key: `stream-${s.id}`,
      id: s.id,
      label: s.service,
      sub: s.title || (s.minimized ? "Minimized" : "Open"),
      picture: pictures.get(s.id) ?? "",
      letter: initial(s.service),
    })),
  };
}

// Only small pictures made for these tiles are shown.
export function isTilePicture(value) {
  return typeof value === "string" && value.length <= 200000 && /^data:image\/(jpeg;base64|svg\+xml),/.test(value);
}

export const MODAL_PHASES = new Set(["connecting", "picking", "failed", "disconnecting"]);
