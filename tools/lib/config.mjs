// Shared helpers for reading and validating the files in config/.
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import Ajv from "ajv";

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
export const CONFIG_DIR = join(ROOT, "config");
export const SCHEMA_DIR = join(CONFIG_DIR, "schemas");
export const EXAMPLES_DIR = join(CONFIG_DIR, "examples");
export const KEYMAP_PATH = join(CONFIG_DIR, "keymap.json");
export const PROGRAMS_PATH = join(CONFIG_DIR, "programs.json");
export const SERVICES_PATH = join(CONFIG_DIR, "services.json");
export const HEADER_PATH = join(ROOT, "esp32", "include", "keymap.h");

// ESP32-S3 pins that can wake the chip from deep sleep (RTC GPIO 0-21).
export const RTC_GPIO_MAX = 21;

// Personal files: kept out of Git, created from config/examples/ on first run.
export const PERSONAL_FILES = ["settings", "apps", "bookmarks", "presets", "buttons"];

const SCHEMA_NAMES = ["actions", "keymap", "programs", "services", "settings", "apps", "bookmarks", "presets", "buttons"];

// HID usage page and usage ID for every key the schema allows.
// Keyboard page 0x07 and Consumer page 0x0C, from the USB HID Usage Tables.
export const HID_USAGES = {
  F13: { page: 0x07, usage: 0x68 },
  F14: { page: 0x07, usage: 0x69 },
  F15: { page: 0x07, usage: 0x6a },
  F16: { page: 0x07, usage: 0x6b },
  F17: { page: 0x07, usage: 0x6c },
  F18: { page: 0x07, usage: 0x6d },
  F19: { page: 0x07, usage: 0x6e },
  F20: { page: 0x07, usage: 0x6f },
  F21: { page: 0x07, usage: 0x70 },
  F22: { page: 0x07, usage: 0x71 },
  F23: { page: 0x07, usage: 0x72 },
  F24: { page: 0x07, usage: 0x73 },
  Media_Play_Pause: { page: 0x0c, usage: 0xcd },
  Volume_Up: { page: 0x0c, usage: 0xe9 },
  Volume_Down: { page: 0x0c, usage: 0xea },
  Volume_Mute: { page: 0x0c, usage: 0xe2 },
  // Pause: keyboard page, Keyboard Pause. Browser_Stop: consumer page, AC Stop.
  Pause: { page: 0x07, usage: 0x48 },
  Browser_Stop: { page: 0x0c, usage: 0x226 },
};

export function rel(path) {
  return relative(ROOT, path).split("\\").join("/");
}

export function readJson(path) {
  let text;
  try {
    text = readFileSync(path, "utf8");
  } catch (error) {
    throw new Error(`${rel(path)}: cannot read file (${error.code ?? error.message})`);
  }
  try {
    return JSON.parse(text.replace(/^\uFEFF/, ""));
  } catch (error) {
    throw new Error(`${rel(path)}: not valid JSON (${error.message})`);
  }
}

let ajv;

function getAjv() {
  if (!ajv) {
    ajv = new Ajv({ allErrors: true, allowUnionTypes: true, discriminator: true, strict: true, strictRequired: false });
    for (const name of SCHEMA_NAMES) {
      ajv.addSchema(readJson(join(SCHEMA_DIR, `${name}.schema.json`)), `${name}.schema.json`);
    }
  }
  return ajv;
}

function schemaErrors(name, data) {
  const validate = getAjv().getSchema(`${name}.schema.json`);
  if (validate(data)) return [];
  const seen = new Set();
  const errors = [];
  for (const error of validate.errors) {
    const where = error.instancePath || "(top level)";
    let message = `${where} ${error.message}`;
    if (error.keyword === "enum") message += `: ${error.params.allowedValues.join(", ")}`;
    if (error.keyword === "additionalProperties") message += `: ${error.params.additionalProperty}`;
    if (!seen.has(message)) {
      seen.add(message);
      errors.push(message);
    }
  }
  return errors;
}

function duplicates(items, pick) {
  const counts = new Map();
  for (const item of items) {
    const value = pick(item);
    counts.set(value, (counts.get(value) ?? 0) + 1);
  }
  return [...counts].filter(([, count]) => count > 1).map(([value]) => value);
}

export function homeButton(keymap) {
  return keymap.buttons.find((button) => button.action.press === "home");
}

export function validateKeymap(keymap) {
  const errors = schemaErrors("keymap", keymap);
  if (errors.length) return errors;

  const { buttons } = keymap;
  for (const id of duplicates(buttons, (b) => b.id)) errors.push(`button id "${id}" is used more than once`);
  for (const key of duplicates(buttons, (b) => b.key)) errors.push(`key ${key} is sent by more than one button`);
  for (const pin of duplicates(buttons, (b) => b.pin)) errors.push(`GPIO ${pin} is used by more than one button`);
  for (const label of duplicates(buttons, (b) => b.label)) errors.push(`pin label ${label} is used by more than one button`);
  for (const pin of duplicates(keymap.board.reservedPins, (r) => r.pin)) errors.push(`GPIO ${pin} is reserved more than once`);

  const reserved = new Map(keymap.board.reservedPins.map((r) => [r.pin, r.reason]));
  for (const button of buttons) {
    if (reserved.has(button.pin)) {
      errors.push(`${button.name} uses GPIO ${button.pin}, which is reserved: ${reserved.get(button.pin)}`);
    }
    if (button.wake && button.pin > RTC_GPIO_MAX) {
      errors.push(`${button.name} is set to wake the remote, but GPIO ${button.pin} cannot wake it (only GPIO 0-${RTC_GPIO_MAX} can)`);
    }
  }

  const homes = buttons.filter((b) => b.action.press === "home");
  if (homes.length !== 1) {
    errors.push(`exactly one button must have the press action "home", found ${homes.length}`);
  } else if (homes[0].action.hold !== "session.end") {
    errors.push(`${homes[0].name} must have the hold action "session.end", so a hold always ends the session`);
  }
  return errors;
}

export function validatePrograms(programs, keymap) {
  const errors = schemaErrors("programs", programs);
  if (errors.length) return errors;

  for (const id of duplicates(programs.programs, (p) => p.id)) errors.push(`program id "${id}" is used more than once`);
  const buttonIds = new Set(keymap.buttons.map((b) => b.id));
  const home = homeButton(keymap);
  for (const program of programs.programs) {
    for (const id of Object.keys(program.buttons)) {
      if (!buttonIds.has(id)) errors.push(`${program.id}: no button with id "${id}" in keymap.json`);
      if (home && id === home.id) errors.push(`${program.id}: ${home.name} cannot be changed per program, so it always returns to quickCast`);
    }
  }
  return errors;
}

// The host of an http or https address, in lower case and without a port, or "".
export function hostOf(url) {
  const match = /^https?:\/\/(?:[^/?#@]*@)?([^/?#:]+)/i.exec(url);
  return match ? match[1].toLowerCase() : "";
}

export function validateServices(services) {
  const errors = schemaErrors("services", services);
  if (errors.length) return errors;
  for (const id of duplicates(services.services, (s) => s.id)) errors.push(`service id "${id}" is used more than once`);
  const owners = new Map();
  for (const service of services.services) {
    for (const host of service.hosts) {
      if (owners.has(host)) errors.push(`${host} belongs to both ${owners.get(host)} and ${service.id}`);
      owners.set(host, service.id);
    }
    if (!service.hosts.includes(hostOf(service.home))) errors.push(`${service.id}: its home page is not on one of its hosts`);
    for (const start of service.video) {
      if (!service.hosts.includes(hostOf(start))) errors.push(`${service.id}: the video address ${start} is not on one of its hosts`);
    }
  }
  return errors;
}

export function validateSettings(settings) {
  return schemaErrors("settings", settings);
}

// The buttons changed on the Buttons screen: every id is a button in the key map, and
// Home's press is never changed, so Home always opens quickCast.
export function validateButtons(buttons, keymap) {
  const errors = schemaErrors("buttons", buttons);
  if (errors.length || !keymap) return errors;
  const ids = new Set(keymap.buttons.map((b) => b.id));
  const home = homeButton(keymap);
  for (const [place, changed] of Object.entries(buttons.places)) {
    for (const [id, entry] of Object.entries(changed)) {
      if (!ids.has(id)) errors.push(`${place}: no button with id "${id}" in keymap.json`);
      if (home && id === home.id && "press" in entry) errors.push(`${place}: ${home.name}'s press cannot be changed, so it always opens quickCast`);
    }
  }
  return errors;
}

export function validateApps(apps) {
  const errors = schemaErrors("apps", apps);
  if (errors.length) return errors;
  for (const id of duplicates(apps.apps, (a) => a.id)) errors.push(`app id "${id}" is used more than once`);
  return errors;
}

export function validateBookmarks(bookmarks) {
  const errors = schemaErrors("bookmarks", bookmarks);
  if (errors.length) return errors;
  for (const id of duplicates(bookmarks.bookmarks, (b) => b.id)) errors.push(`bookmark id "${id}" is used more than once`);
  return errors;
}

export function validatePresets(presets, { apps, bookmarks } = {}) {
  const errors = schemaErrors("presets", presets);
  if (errors.length) return errors;
  for (const slot of duplicates(presets.presets, (p) => p.slot)) errors.push(`preset slot ${slot} is used more than once`);

  const appIds = apps ? new Set(apps.apps.map((a) => a.id)) : null;
  const bookmarkIds = bookmarks ? new Set(bookmarks.bookmarks.map((b) => b.id)) : null;
  for (const preset of presets.presets) {
    preset.steps.forEach((step, index) => {
      const where = `preset ${preset.slot}, step ${index + 1}`;
      if (step.do === "openApp" && appIds && !appIds.has(step.app)) errors.push(`${where}: no app with id "${step.app}"`);
      if (step.do === "openBookmark" && bookmarkIds && !bookmarkIds.has(step.bookmark)) {
        errors.push(`${where}: no bookmark with id "${step.bookmark}"`);
      }
    });
  }
  return errors;
}

// Validates a set of personal files (settings, apps, bookmarks, presets, buttons) found in one folder.
// Missing files are skipped. Returns { checked: [paths], errors: [messages] }.
export function validatePersonalFolder(folder) {
  const checked = [];
  const errors = [];
  const data = {};
  for (const name of PERSONAL_FILES) {
    const path = join(folder, `${name}.json`);
    if (!existsSync(path)) continue;
    checked.push(path);
    try {
      data[name] = readJson(path);
    } catch (error) {
      errors.push(error.message);
    }
  }
  const report = (name, list) => list.forEach((message) => errors.push(`${rel(join(folder, `${name}.json`))}: ${message}`));
  const appErrors = data.apps ? validateApps(data.apps) : [];
  const bookmarkErrors = data.bookmarks ? validateBookmarks(data.bookmarks) : [];
  if (data.settings) report("settings", validateSettings(data.settings));
  if (data.buttons) report("buttons", validateButtons(data.buttons, existsSync(KEYMAP_PATH) ? readJson(KEYMAP_PATH) : undefined));
  if (data.apps) report("apps", appErrors);
  if (data.bookmarks) report("bookmarks", bookmarkErrors);
  if (data.presets) {
    const refs = {
      apps: data.apps && !appErrors.length ? data.apps : undefined,
      bookmarks: data.bookmarks && !bookmarkErrors.length ? data.bookmarks : undefined,
    };
    report("presets", validatePresets(data.presets, refs));
  }
  return { checked, errors };
}
