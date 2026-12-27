// The on-screen keyboard, driven by the arrows and OK.
// Keys are single characters, or one of the action names below.

const DIGITS = [..."1234567890"];
const LETTERS = ["qwertyuiop", "asdfghjkl'", "zxcvbnm,.-"];
const SYMBOLS = ["!", "?", "&", "(", ")", ":", '"', "/", "_", "@"];
const URL_SYMBOLS = [":", "/", ".", "?", "=", "&", "-", "_", "#", "%"];

export const ACTIONS = ["shift", "space", "delete", "clear", "done", "cancel"];

export const ACTION_LABELS = {
  shift: "Shift",
  space: "Space",
  delete: "Delete",
  clear: "Clear",
  done: "Done",
  cancel: "Cancel",
};

export function keyRows(mode = "text", upper = false) {
  const letters = LETTERS.map((row) => [...row].map((c) => (upper ? c.toUpperCase() : c)));
  return [DIGITS, ...letters, mode === "url" ? URL_SYMBOLS : SYMBOLS, ACTIONS];
}

export function createKeyboard({ value = "", maxLength = 200, mode = "text", label = "" } = {}) {
  return { value: [...value].slice(0, maxLength).join(""), maxLength, mode, label, upper: false, done: false, cancelled: false, error: "" };
}

// Returns a new keyboard model after one key press.
export function pressKey(model, key) {
  const next = { ...model, error: "" };
  const chars = [...model.value];
  switch (key) {
    case "shift":
      next.upper = !model.upper;
      return next;
    case "space":
      key = " ";
      break;
    case "delete":
      next.value = chars.slice(0, -1).join("");
      return next;
    case "clear":
      next.value = "";
      return next;
    case "cancel":
      next.cancelled = true;
      return next;
    case "done": {
      const problem = checkValue(model);
      if (problem) next.error = problem;
      else next.done = true;
      return next;
    }
    default:
      break;
  }
  if (chars.length >= model.maxLength) {
    next.error = `At most ${model.maxLength} characters`;
    return next;
  }
  next.value = model.value + key;
  return next;
}

export function checkValue(model) {
  const value = model.value.trim();
  if (!value) return "Type something first";
  if (model.mode === "url" && !/^https?:\/\/\S+$/i.test(value)) return "Start the address with https://";
  return "";
}
