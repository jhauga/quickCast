// What a remote button does while the quickCast screen is in front.
// This mirrors laptop/lib/Actions.ahk, for the demo, test mode in a browser,
// and the self-test. The real remote is routed by the AutoHotkey host.

export const NAV_ACTIONS = new Set(["move.up", "move.down", "move.left", "move.right", "select", "back"]);
export const MOUSE_BUTTONS = new Set(["up", "down", "left", "right", "ok", "back"]);

// Returns { kind: "nav", action }, { kind: "host", action } or { kind: "mouse", action }.
export function routeButton(button, kind, mouseMode) {
  if (mouseMode && MOUSE_BUTTONS.has(button.id)) {
    const action = button.id === "ok" ? "click" : button.id === "back" ? "leave" : "move";
    return { kind: "mouse", action };
  }
  const action = kind === "hold" ? button.hold : button.press;
  if (NAV_ACTIONS.has(action)) return { kind: "nav", action };
  return { kind: "host", action };
}

// Ordinary keys used in test mode and in the browser demo, matching the Wokwi model.
export const TEST_KEYS = {
  ArrowUp: "up",
  ArrowDown: "down",
  ArrowLeft: "left",
  ArrowRight: "right",
  Enter: "ok",
  Backspace: "back",
  h: "home",
  m: "mouse",
  b: "bookmark",
  1: "preset1",
  2: "preset2",
  3: "preset3",
  p: "playPause",
  PageUp: "volumeUp",
  PageDown: "volumeDown",
};
