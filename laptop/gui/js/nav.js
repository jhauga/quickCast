// Moving the highlight. A screen is a list of rows, each with a list of items.
// Rows with no items are skipped, and the highlight never leaves the screen.

export function firstFocus(rows) {
  const row = rows.findIndex((r) => r.items.length > 0);
  return row === -1 ? null : { row, col: 0 };
}

// Puts a remembered highlight back on a real item after the items changed.
export function clampFocus(rows, focus) {
  if (!focus) return firstFocus(rows);
  let row = Math.min(Math.max(focus.row, 0), rows.length - 1);
  if (!rows[row]?.items.length) {
    let found = -1;
    for (let distance = 1; distance < rows.length && found === -1; distance += 1) {
      if (rows[row - distance]?.items.length) found = row - distance;
      else if (rows[row + distance]?.items.length) found = row + distance;
    }
    if (found === -1) return null;
    row = found;
  }
  const col = Math.min(Math.max(focus.col, 0), rows[row].items.length - 1);
  return { row, col };
}

export function move(rows, focus, direction) {
  const current = clampFocus(rows, focus);
  if (!current) return null;
  const { row, col } = current;
  if (direction === "left") return { row, col: Math.max(0, col - 1) };
  if (direction === "right") return { row, col: Math.min(rows[row].items.length - 1, col + 1) };
  const step = direction === "up" ? -1 : 1;
  const from = rows[row].items[col];
  for (let r = row + step; r >= 0 && r < rows.length; r += step) {
    const items = rows[r].items;
    if (!items.length) continue;
    // Items that carry a position, x, go to the nearest one above or below, the leftmost on a tie.
    if (from?.x !== undefined && items.every((item) => item.x !== undefined)) {
      let best = 0;
      items.forEach((item, c) => {
        if (Math.abs(item.x - from.x) < Math.abs(items[best].x - from.x)) best = c;
      });
      return { row: r, col: best };
    }
    return { row: r, col: Math.min(col, items.length - 1) };
  }
  return current;
}

export function itemAt(rows, focus) {
  const current = clampFocus(rows, focus);
  return current ? rows[current.row].items[current.col] : null;
}
