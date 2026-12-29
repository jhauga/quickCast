// The clickable remote shown in test mode. Pressing and releasing a button
// sends "down" and "up", so holding Home works the same as on the real remote.
import { h } from "./dom.js";

// The button layout from PLAN.md section 7.2, five columns wide. The Buttons screen draws
// the remote from it too.
export const LAYOUT = [
  ["home", null, null, null, "mouse"],
  [null, null, "up", null, null],
  [null, "left", "ok", "right", null],
  [null, null, "down", null, null],
  ["back", null, null, null, "bookmark"],
  ["minimize", null, "playPause", null, "close"],
  ["preset1", null, "preset2", null, "preset3"],
];

// Minimize and Close show the signs of a window's own buttons: a short line and an X.
const SHORT = { minimize: "─", close: "✕", playPause: "Play", preset1: "P1", preset2: "P2", preset3: "P3" };

export function drawRemote(container, buttons, onButton) {
  const byId = new Map(buttons.map((b) => [b.id, b]));
  const pressed = new Set();
  const release = (id) => {
    if (!pressed.delete(id)) return;
    onButton(id, "up");
  };
  const cells = LAYOUT.flat().map((id) => {
    const button = id && byId.get(id);
    if (!button) return h("span", { class: "remote-gap" });
    return h(
      "button",
      {
        class: "remote-button",
        type: "button",
        title: `${button.name} (${button.key})`,
        onpointerdown: (event) => {
          event.preventDefault();
          if (pressed.has(id)) return;
          pressed.add(id);
          onButton(id, "down");
        },
        onpointerup: () => release(id),
        onpointerleave: () => release(id),
        onpointercancel: () => release(id),
      },
      SHORT[id] ?? button.name,
    );
  });
  container.replaceChildren(h("p", { class: "remote-title" }, "Test remote"), h("div", { class: "remote-grid" }, cells));
}
