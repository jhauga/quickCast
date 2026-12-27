// Small helpers for building the screen.

export function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [name, value] of Object.entries(attrs)) {
    if (value === false || value === null || value === undefined) continue;
    if (name === "class") el.className = value;
    else if (name.startsWith("on")) el.addEventListener(name.slice(2), value);
    else el.setAttribute(name, value === true ? "" : String(value));
  }
  for (const child of children.flat()) {
    if (child === null || child === undefined || child === false) continue;
    el.append(child instanceof Node ? child : String(child));
  }
  return el;
}

const PATHS = {
  bookmark: "M7 3h10a1 1 0 0 1 1 1v17l-6-4-6 4V4a1 1 0 0 1 1-1z",
  list: "M4 6h16M4 12h16M4 18h10",
  edit: "M4 20h4L19 9l-4-4L4 16v4zM14 6l4 4",
  tv: "M3 5h18v12H3zM8 21h8",
  power: "M12 3v9M6.5 6.5a8 8 0 1 0 11 0",
  gear: "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2",
  desktop: "M3 4h18v12H3zM9 20h6M12 16v4",
  play: "M8 5l11 7-11 7z",
  plus: "M12 5v14M5 12h14",
  check: "M5 12l5 5 9-10",
};

export function icon(name) {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  const path = document.createElementNS(ns, "path");
  path.setAttribute("d", PATHS[name] ?? PATHS.plus);
  svg.append(path);
  return svg;
}

export const ICON_NAMES = new Set(Object.keys(PATHS));
