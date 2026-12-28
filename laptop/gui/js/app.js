// The quickCast screen: Home, Bookmarks, Presets and Settings, driven only by
// the arrows, OK and Back. The AutoHotkey host sends "nav" messages for those
// buttons and does everything else itself.
import { ACTION_LABELS, ACTIONS, createKeyboard, keyRows, pressKey } from "./keyboard.js";
import { h, icon, ICON_NAMES } from "./dom.js";
import {
  MODAL_PHASES,
  PICK_KEYS,
  PLAY_BOOKMARK,
  SETTINGS,
  SETTING_KEYS,
  STEP_TYPES,
  cycleSetting,
  dateOf,
  hostOf,
  initial,
  normalizeState,
  settingLabel,
  stepText,
} from "./model.js";
import { clampFocus, itemAt, move } from "./nav.js";

const TITLES = { castOnly: "Cast only", hdmiOnly: "HDMI only" };

export class App {
  constructor({ root, bridge }) {
    this.root = root;
    this.bridge = bridge;
    this.state = normalizeState();
    this.uid = 0;
    this.stack = [this.entry({ id: "home" })];
    this.focus = new Map();
    this.connect = { phase: "idle", detail: "" };
    this.setupItems = null;
    this.presetStatus = null;
    this.drafts = new Map();
    this.toastText = "";
    this.toastTimer = null;
    this.onSelfTest = null;
    this.els = {
      title: root.querySelector("#screen-title"),
      screen: root.querySelector("#screen"),
      overlay: root.querySelector("#overlay"),
      toast: root.querySelector("#toast"),
      tvChip: root.querySelector("#tv-chip"),
      mouseChip: root.querySelector("#mouse-chip"),
      testChip: root.querySelector("#test-chip"),
    };
  }

  entry(fields) {
    this.uid += 1;
    return { uid: this.uid, ...fields };
  }

  send(message) {
    this.bridge.send(message);
  }

  // ---- Messages from the host ----

  receive(message) {
    switch (message.type) {
      case "state":
        this.state = normalizeState(message);
        this.connect = { phase: this.state.tv.phase, detail: this.state.tv.detail };
        break;
      case "nav":
        this.nav(message.action);
        return;
      case "go":
        this.go(message.screen);
        return;
      case "toast":
        this.toast(message.text);
        return;
      case "connect":
        this.connect = { phase: message.phase, detail: message.detail ?? "" };
        break;
      case "setup":
        this.setupItems = message.items;
        break;
      case "preset":
        this.presetStatus = message;
        if (message.status === "failed" && message.why) this.toast(message.why);
        break;
      case "selfTest":
        this.onSelfTest?.();
        return;
      default:
        return;
    }
    this.render();
  }

  // ---- Screens ----

  top() {
    return this.stack[this.stack.length - 1];
  }

  connectIsModal() {
    return MODAL_PHASES.has(this.connect.phase);
  }

  focusKey() {
    return this.connectIsModal() ? `connect-${this.connect.phase}` : this.top().uid;
  }

  push(fields) {
    const entry = this.entry(fields);
    this.stack.push(entry);
    if (entry.id === "setup") this.requestSetupCheck();
    this.render();
    return entry;
  }

  pop() {
    if (this.stack.length > 1) this.focus.delete(this.stack.pop().uid);
    this.render();
  }

  popTo(id) {
    while (this.stack.length > 1 && this.top().id !== id) this.focus.delete(this.stack.pop().uid);
    this.render();
  }

  go(id) {
    this.stack = [this.entry({ id: "home" })];
    this.focus.clear();
    if (id && id !== "home") this.push({ id });
    else this.render();
  }

  requestSetupCheck() {
    this.setupItems = null;
    this.send({ type: "runSetupCheck" });
  }

  currentView() {
    return this.connectIsModal() ? this.connectView() : this.build(this.top());
  }

  build(entry) {
    switch (entry.id) {
      case "home":
        return this.homeView();
      case "bookmarks":
        return this.bookmarksView();
      case "bookmarkMenu":
        return this.bookmarkMenuView(entry);
      case "keyboard":
        return this.keyboardView(entry);
      case "confirm":
        return this.confirmView(entry);
      case "presets":
        return this.presetsView();
      case "preset":
        return this.presetView(entry);
      case "stepMenu":
        return this.stepMenuView(entry);
      case "stepPicker":
        return this.stepPickerView(entry);
      case "playBookmark":
        return this.playBookmarkView();
      case "pick":
        return this.pickView(entry);
      case "settings":
        return this.settingsView();
      case "programs":
        return this.programsView();
      case "setup":
        return this.setupView();
      default:
        return this.homeView();
    }
  }

  homeView() {
    const s = this.state;
    const apps = s.apps.map((app) => ({
      key: `app-${app.id}`,
      label: app.name,
      sub: app.type === "program" ? (app.available === false ? "Not found on this laptop" : "Program") : hostOf(app.url ?? "") || "",
      letter: initial(app.name),
      disabled: app.available === false ? `${app.name} was not found on this laptop` : false,
      onSelect: () => this.send({ type: "openApp", id: app.id }),
    }));
    if (!apps.length) {
      apps.push({ key: "no-apps", label: "No apps yet", sub: "Add them to config/apps.json", icon: "plus", onSelect: () => this.toast("Add streaming sites and programs to config/apps.json") });
    }
    const recent = s.bookmarks.slice(0, 4).map((b) => ({
      key: `bookmark-${b.id}`,
      label: b.title,
      sub: hostOf(b.url),
      icon: "bookmark",
      onSelect: () => this.send({ type: "openBookmark", id: b.id }),
    }));
    recent.push({ key: "all-bookmarks", label: "All bookmarks", sub: `${s.bookmarks.length} saved`, icon: "list", onSelect: () => this.push({ id: "bookmarks" }) });
    const presets = [1, 2, 3].map((slot) => {
      const preset = this.preset(slot);
      return {
        key: `preset-${slot}`,
        label: preset ? preset.name : `Preset ${slot}`,
        sub: preset ? `Preset button ${slot}` : "Empty, choose to set up",
        letter: String(slot),
        onSelect: () => (preset ? this.send({ type: "runPreset", slot }) : this.push({ id: "preset", slot })),
      };
    });
    presets.push({ key: "edit-presets", label: "Edit presets", icon: "edit", onSelect: () => this.push({ id: "presets" }) });
    const connected = s.tv.cast || s.tv.cable;
    const more = [
      connected
        ? { key: "disconnect", label: "Disconnect TV", sub: "Or hold Home", icon: "power", tone: "danger", onSelect: () => this.send({ type: "disconnectTv" }) }
        : { key: "connect", label: "Connect TV", sub: s.tv.lastTv || "Choose a TV", icon: "tv", onSelect: () => this.send({ type: "connectTv" }) },
      { key: "settings", label: "Settings", icon: "gear", onSelect: () => this.push({ id: "settings" }) },
      { key: "desktop", label: "Show desktop", sub: "quickCast keeps waiting", icon: "desktop", onSelect: () => this.send({ type: "showDesktop" }) },
    ];
    return {
      title: "Home",
      layout: "tiles",
      rows: [
        { label: "Watch", items: apps },
        { label: "Recent bookmarks", items: recent },
        { label: "Presets", items: presets },
        { label: "More", items: more },
      ],
      back: () => {},
    };
  }

  bookmarksView() {
    const items = this.state.bookmarks.map((b) => ({
      key: `bookmark-${b.id}`,
      label: b.title,
      sub: [hostOf(b.url), dateOf(b.savedAt) && `saved ${dateOf(b.savedAt)}`].filter(Boolean).join(", "),
      icon: "bookmark",
      onSelect: () => this.push({ id: "bookmarkMenu", bookmarkId: b.id }),
    }));
    if (!items.length) {
      items.push({ key: "empty", label: "No bookmarks yet", sub: "Press Bookmark on the remote while a page is open in your browser", icon: "bookmark", onSelect: () => this.pop() });
    }
    return { title: "Bookmarks", layout: "list", rows: items.map((item) => ({ items: [item] })) };
  }

  bookmarkMenuView(entry) {
    const b = this.state.bookmarks.find((x) => x.id === entry.bookmarkId);
    if (!b) return this.dialog("Bookmark", "This bookmark no longer exists.", [{ key: "back", label: "Back", onSelect: () => this.pop() }]);
    return this.dialog(b.title, b.url, [
      { key: "open", label: "Open", icon: "play", onSelect: () => (this.pop(), this.send({ type: "openBookmark", id: b.id })) },
      {
        key: "rename",
        label: "Rename",
        icon: "edit",
        onSelect: () =>
          this.keyboard({ label: "Rename bookmark", value: b.title, maxLength: 200 }, (title) => {
            this.send({ type: "renameBookmark", id: b.id, title });
            b.title = title;
          }),
      },
      {
        key: "delete",
        label: "Delete",
        tone: "danger",
        onSelect: () =>
          this.push({
            id: "confirm",
            title: "Delete bookmark?",
            message: b.title,
            confirmLabel: "Delete",
            onConfirm: () => {
              this.send({ type: "deleteBookmark", id: b.id });
              this.state.bookmarks = this.state.bookmarks.filter((x) => x.id !== b.id);
              this.popTo("bookmarks");
            },
          }),
      },
      { key: "cancel", label: "Cancel", onSelect: () => this.pop() },
    ]);
  }

  dialog(title, message, items, back) {
    return { title, message, layout: "dialog", rows: items.map((item) => ({ items: [item] })), back };
  }

  keyboard(options, onDone) {
    return this.push({ id: "keyboard", model: createKeyboard(options), onDone });
  }

  keyboardView(entry) {
    const model = entry.model;
    const rows = keyRows(model.mode, model.upper).map((keys, r) => ({
      items: keys.map((key) => ({
        key: `key-${r}-${key}`,
        label: ACTION_LABELS[key] ?? key,
        action: ACTIONS.includes(key),
        onSelect: () => this.typeKey(entry, key),
      })),
    }));
    return { title: model.label, layout: "keyboard", value: model.value, error: model.error, rows };
  }

  typeKey(entry, key) {
    entry.model = pressKey(entry.model, key);
    if (entry.model.cancelled) this.pop();
    else if (entry.model.done) {
      this.pop();
      entry.onDone(entry.model.value.trim());
      this.render();
    }
  }

  confirmView(entry) {
    return {
      title: entry.title,
      message: entry.message,
      layout: "dialog",
      rows: [
        {
          items: [
            { key: "cancel", label: "Cancel", onSelect: () => this.pop() },
            { key: "confirm", label: entry.confirmLabel, tone: "danger", onSelect: () => (this.pop(), entry.onConfirm()) },
          ],
        },
      ],
    };
  }

  preset(slot) {
    return this.state.presets.find((p) => p.slot === slot) ?? null;
  }

  presetDraft(slot) {
    return this.preset(slot) ?? this.drafts.get(slot) ?? { slot, name: `Preset ${slot}`, steps: [] };
  }

  presetsView() {
    const rows = [1, 2, 3].map((slot) => {
      const preset = this.preset(slot);
      return {
        items: [
          {
            key: `slot-${slot}`,
            label: `Preset ${slot}: ${preset ? preset.name : "empty"}`,
            sub: preset ? preset.steps.map((step) => stepText(step, this.state)).join(", ") : "Choose to add steps",
            letter: String(slot),
            onSelect: () => this.push({ id: "preset", slot }),
          },
        ],
      };
    });
    const play = this.state.bookmarks.find((b) => b.id === PLAY_BOOKMARK);
    rows.push({
      items: [
        {
          key: "play-bookmark",
          label: `Play bookmark: ${play ? play.title : "not set"}`,
          sub: play ? hostOf(play.url) || play.url : "Choose to set the page Preset 1 plays",
          icon: "bookmark",
          onSelect: () => this.push({ id: "playBookmark" }),
        },
      ],
    });
    return { title: "Presets", layout: "list", rows };
  }

  // The page the Play bookmark preset opens. Preset 2 sets it from the page playing.
  playBookmarkView() {
    const play = this.state.bookmarks.find((b) => b.id === PLAY_BOOKMARK);
    const others = this.state.bookmarks.filter((b) => b.id !== PLAY_BOOKMARK);
    const set = (message) => {
      this.send(message);
      this.toast("Play bookmark changed");
      this.popTo("presets");
    };
    return this.dialog("Play bookmark", play ? `${play.title}, ${hostOf(play.url) || play.url}` : "Not set yet", [
      {
        key: "from-bookmark",
        label: "Use a saved bookmark",
        onSelect: () =>
          this.push({ id: "pick", title: "Which bookmark?", options: others.map((b) => [b.title, () => set({ type: "setPlayBookmarkFrom", id: b.id })]), empty: "No other bookmarks yet" }),
      },
      {
        key: "type-address",
        label: "Type the address",
        onSelect: () =>
          this.keyboard({ label: "Play bookmark address", value: play ? play.url : "https://", mode: "url", maxLength: 300 }, (url) => set({ type: "setPlayBookmarkUrl", url })),
      },
      { key: "cancel", label: "Cancel", onSelect: () => this.pop() },
    ]);
  }

  presetView(entry) {
    const { slot } = entry;
    const preset = this.presetDraft(slot);
    const actions = [];
    if (this.preset(slot)) actions.push({ key: "run", label: "Run", icon: "play", onSelect: () => this.send({ type: "runPreset", slot }) });
    actions.push({ key: "add", label: "Add step", icon: "plus", onSelect: () => this.push({ id: "stepPicker", slot }) });
    actions.push({
      key: "rename",
      label: "Rename",
      icon: "edit",
      onSelect: () => this.keyboard({ label: "Preset name", value: preset.name, maxLength: 40 }, (name) => this.updatePreset(slot, (p) => ({ ...p, name }))),
    });
    const steps = preset.steps.map((step, index) => ({
      items: [
        {
          key: `step-${index}`,
          label: `${index + 1}. ${stepText(step, this.state)}`,
          sub: step.timeoutSeconds ? `Time limit ${step.timeoutSeconds} seconds` : "",
          onSelect: () => this.push({ id: "stepMenu", slot, index }),
        },
      ],
    }));
    let message = preset.steps.length ? "" : "No steps yet. Choose Add step.";
    const status = this.presetStatus;
    if (status && status.slot === slot) {
      message =
        status.status === "running" ? `Running step ${status.step} of ${status.total}`
          : status.status === "done" ? "Finished"
            : status.status === "failed" ? status.why
              : "Stopped";
    }
    return { title: `Preset ${slot}: ${preset.name}`, message, layout: "list", rows: [{ label: "Actions", inline: true, items: actions }, ...steps] };
  }

  updatePreset(slot, change) {
    const next = change(structuredClone(this.presetDraft(slot)));
    if (!next.steps.length) {
      this.drafts.set(slot, next);
      this.toast("A preset needs at least one step. It is saved when you add one.");
    } else {
      this.drafts.delete(slot);
      this.state.presets = [...this.state.presets.filter((p) => p.slot !== slot), next];
      this.send({ type: "savePreset", preset: next });
    }
    this.render();
  }

  addStep(slot, step) {
    this.updatePreset(slot, (p) => ({ ...p, steps: [...p.steps, step] }));
    this.popTo("preset");
  }

  stepMenuView(entry) {
    const { slot, index } = entry;
    const steps = this.presetDraft(slot).steps;
    const last = steps.length - 1;
    const moveStep = (to) => {
      this.updatePreset(slot, (p) => {
        const list = [...p.steps];
        const [step] = list.splice(index, 1);
        list.splice(to, 0, step);
        return { ...p, steps: list };
      });
      this.pop();
    };
    return this.dialog(`Step ${index + 1}`, steps[index] ? stepText(steps[index], this.state) : "", [
      { key: "up", label: "Move up", disabled: index === 0 ? "This is already the first step" : false, onSelect: () => moveStep(index - 1) },
      { key: "down", label: "Move down", disabled: index >= last ? "This is already the last step" : false, onSelect: () => moveStep(index + 1) },
      {
        key: "delete",
        label: "Delete step",
        tone: "danger",
        onSelect: () => {
          this.updatePreset(slot, (p) => ({ ...p, steps: p.steps.filter((_, i) => i !== index) }));
          this.pop();
        },
      },
      { key: "cancel", label: "Cancel", onSelect: () => this.pop() },
    ]);
  }

  stepPickerView(entry) {
    const { slot } = entry;
    const items = STEP_TYPES.map((type) => ({
      key: `type-${type.do}${type.needs ? `-${type.needs}` : ""}${type.fields ? `-${Object.keys(type.fields).join("-")}` : ""}`,
      label: type.label,
      onSelect: () => this.chooseStep(slot, type),
    }));
    return { title: "Add a step", layout: "list", rows: items.map((item) => ({ items: [item] })) };
  }

  chooseStep(slot, type) {
    const add = (fields) => this.addStep(slot, { do: type.do, ...type.fields, ...fields });
    switch (type.needs) {
      case "app":
        return this.push({ id: "pick", title: "Which app?", options: this.state.apps.map((a) => [a.name, () => add({ app: a.id })]), empty: "No apps on your list" });
      case "bookmark":
        return this.push({ id: "pick", title: "Which bookmark?", options: this.state.bookmarks.map((b) => [b.title, () => add({ bookmark: b.id })]), empty: "No bookmarks yet" });
      case "key":
        return this.push({ id: "pick", title: "Which key?", options: PICK_KEYS.map((k) => [k, () => add({ key: k })]), empty: "" });
      case "url":
        return this.keyboard({ label: "Page address", value: "https://", mode: "url", maxLength: 300 }, (url) => add({ url }));
      case "title":
        return this.keyboard({ label: "Part of the window title", maxLength: 100 }, (titleContains) => add({ titleContains }));
      case "text":
        return this.keyboard({ label: "Message", maxLength: 200 }, (text) => add({ text, seconds: 3 }));
      default:
        return add({});
    }
  }

  pickView(entry) {
    const items = entry.options.map(([label, choose], index) => ({ key: `option-${index}`, label, onSelect: choose }));
    if (!items.length) items.push({ key: "none", label: entry.empty || "Nothing to choose", onSelect: () => this.pop() });
    return { title: entry.title, layout: "list", rows: items.map((item) => ({ items: [item] })) };
  }

  settingsView() {
    const s = this.state.settings;
    const rows = SETTING_KEYS.map((key) => ({
      items: [
        {
          key: `setting-${key}`,
          label: SETTINGS[key].label,
          value: settingLabel(key, s[key]),
          hint: true,
          onLeft: () => this.changeSetting(key, -1),
          onRight: () => this.changeSetting(key, 1),
          onSelect: () => this.changeSetting(key, 1),
        },
      ],
    }));
    rows.push({ items: [{ key: "programs", label: "Buttons in each program", value: `${this.state.programs.length} programs`, onSelect: () => this.push({ id: "programs" }) }] });
    rows.push({ items: [{ key: "setup", label: "Setup check", value: "Run", onSelect: () => this.push({ id: "setup" }) }] });
    rows.push({
      items: [
        {
          key: "about",
          label: "About",
          value: [this.state.version && `quickCast ${this.state.version}`, this.state.os].filter(Boolean).join(", ") || "quickCast",
          onSelect: () => this.toast("quickCast is free to use under the MIT license"),
        },
      ],
    });
    return { title: "Settings", message: "Left and right change a setting.", layout: "list", rows };
  }

  changeSetting(key, direction) {
    const value = cycleSetting(key, this.state.settings[key], direction);
    const confirm = SETTINGS[key].confirm?.[value];
    if (confirm) {
      const [title, message, confirmLabel] = confirm;
      this.push({ id: "confirm", title, message, confirmLabel, onConfirm: () => this.applySetting(key, value) });
      return;
    }
    this.applySetting(key, value);
  }

  applySetting(key, value) {
    this.state.settings = { ...this.state.settings, [key]: value };
    if (key === "testMode") this.state.testMode = value;
    this.send({ type: "saveSetting", key, value });
    this.render();
  }

  programsView() {
    const items = this.state.programs.map((p) => ({
      key: `program-${p.id}`,
      label: p.name,
      sub: "Set in config/programs.json",
      onSelect: () => this.toast("Change what buttons do here in config/programs.json"),
    }));
    if (!items.length) items.push({ key: "none", label: "No program blocks", sub: "Buttons always do their usual action", onSelect: () => this.pop() });
    return {
      title: "Buttons in each program",
      message: "The first matching block wins. Home always returns to quickCast.",
      layout: "list",
      rows: items.map((item) => ({ items: [item] })),
    };
  }

  setupView() {
    const rows = [{ items: [{ key: "again", label: "Check again", icon: "check", onSelect: () => (this.requestSetupCheck(), this.render()) }] }];
    if (!this.setupItems) {
      return { title: "Setup check", message: "Checking this laptop...", layout: "list", rows };
    }
    for (const item of this.setupItems) {
      const action = item.action;
      rows.push({
        items: [
          {
            key: `check-${item.id}`,
            label: item.label,
            sub: item.detail,
            status: item.status,
            value: action ? action.label : item.status === "pass" ? "OK" : item.status === "fix" ? "Needs attention" : "",
            onSelect: action
              ? () =>
                  this.push({
                    id: "confirm",
                    title: action.kind === "undo" ? "Undo this change?" : "Change this setting?",
                    message: action.confirm,
                    confirmLabel: action.kind === "undo" ? "Undo" : "Change",
                    onConfirm: () => {
                      this.send({ type: action.kind === "undo" ? "undoFix" : "applyFix", id: item.id, token: action.token });
                      this.setupItems = null;
                      this.render();
                    },
                  })
              : () => this.toast(item.detail),
          },
        ],
      });
    }
    return { title: "Setup check", layout: "list", rows };
  }

  connectView() {
    const { phase, detail } = this.connect;
    const stop = { key: "stop", label: "Stop", onSelect: () => this.send({ type: "cancelConnect" }) };
    switch (phase) {
      case "connecting":
        return this.dialog("Connecting", `Connecting to ${detail || "your TV"}...`, [stop], () => this.send({ type: "cancelConnect" }));
      case "picking":
        return this.dialog("Choose your TV", "The Cast panel is open. Choose your TV with the arrows and OK.", [stop], () => this.send({ type: "cancelConnect" }));
      case "disconnecting":
        return this.dialog("Disconnecting", "Stopping the picture on the TV...", [
          { key: "ok", label: "OK", onSelect: () => ((this.connect = { phase: "idle", detail: "" }), this.render()) },
        ]);
      default: {
        const leave = () => {
          this.connect = { phase: "idle", detail: "" };
          this.send({ type: "continueOnLaptop" });
          this.render();
        };
        return this.dialog(
          "No TV connected",
          detail || "The TV did not connect.",
          [
            { key: "retry", label: "Try again", icon: "tv", onSelect: () => this.send({ type: "connectTv" }) },
            { key: "pick", label: "Pick another TV", icon: "list", onSelect: () => this.send({ type: "pickTv" }) },
            { key: "laptop", label: "Continue on laptop", icon: "desktop", onSelect: leave },
          ],
          leave,
        );
      }
    }
  }

  // ---- Buttons ----

  nav(action) {
    const view = this.currentView();
    const key = this.focusKey();
    const focus = clampFocus(view.rows, this.focus.get(key));
    const item = itemAt(view.rows, focus);
    if (action.startsWith("move.")) {
      const direction = action.slice(5);
      if (direction === "left" && item?.onLeft) item.onLeft();
      else if (direction === "right" && item?.onRight) item.onRight();
      else this.focus.set(key, move(view.rows, focus, direction));
    } else if (action === "select") {
      if (item?.disabled) this.toast(item.disabled === true ? "Not available" : item.disabled);
      else item?.onSelect?.();
    } else if (action === "back") {
      if (view.back) view.back();
      else this.pop();
    }
    this.render();
  }

  toast(text) {
    this.toastText = text;
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => {
      this.toastText = "";
      this.renderToast();
    }, 4000);
    this.renderToast();
  }

  // ---- Drawing ----

  render() {
    const view = this.currentView();
    const key = this.focusKey();
    const focus = clampFocus(view.rows, this.focus.get(key));
    this.focus.set(key, focus);
    const modal = this.connectIsModal() || view.layout === "dialog" || view.layout === "keyboard";

    this.els.title.textContent = view.title;
    this.renderStatus();

    const background = modal ? this.backgroundView() : view;
    this.els.screen.replaceChildren(this.drawView(background, modal ? null : focus));
    this.els.screen.classList.toggle("dimmed", modal);
    if (modal) {
      this.els.overlay.replaceChildren(this.drawView(view, focus));
      this.els.overlay.hidden = false;
    } else {
      this.els.overlay.replaceChildren();
      this.els.overlay.hidden = true;
    }
    this.root.querySelector(".focused")?.scrollIntoView({ block: "nearest", inline: "nearest" });
    this.renderToast();
    this.onRender?.();
  }

  backgroundView() {
    for (let i = this.stack.length - 1; i >= 0; i -= 1) {
      const view = this.build(this.stack[i]);
      if (view.layout !== "dialog" && view.layout !== "keyboard") return view;
    }
    return this.homeView();
  }

  renderStatus() {
    const { tv, mouseMode, testMode, settings } = this.state;
    const mode = TITLES[settings.displayMode] ? ` (${TITLES[settings.displayMode]})` : "";
    this.els.tvChip.textContent = tv.cast ? `TV: casting${mode}` : tv.cable ? `TV: HDMI${mode}` : `No TV${mode}`;
    this.els.tvChip.classList.toggle("chip-on", tv.cast || tv.cable);
    this.els.mouseChip.hidden = !mouseMode;
    this.els.testChip.hidden = !testMode;
    this.root.classList.toggle("test-mode", testMode);
  }

  renderToast() {
    this.els.toast.textContent = this.toastText;
    this.els.toast.hidden = !this.toastText;
  }

  drawView(view, focus) {
    const isFocused = (r, c) => focus && focus.row === r && focus.col === c;
    if (view.layout === "keyboard") {
      return h(
        "div",
        { class: "dialog keyboard" },
        h("h2", { class: "dialog-title" }, view.title),
        h("div", { class: "kb-field" }, view.value, h("span", { class: "caret" })),
        h("p", { class: "kb-error" }, view.error || ""),
        h(
          "div",
          { class: "kb-rows" },
          view.rows.map((row, r) =>
            h(
              "div",
              { class: "kb-row" },
              row.items.map((item, c) => h("div", { class: `key${item.action ? " key-action" : ""}${isFocused(r, c) ? " focused" : ""}` }, item.label)),
            ),
          ),
        ),
      );
    }
    if (view.layout === "tiles") {
      return h(
        "div",
        { class: "tiles" },
        view.rows.map((row, r) =>
          h(
            "section",
            { class: "tile-row" },
            h("h2", { class: "row-label" }, row.label),
            h("div", { class: "row-items" }, row.items.map((item, c) => this.drawTile(item, isFocused(r, c)))),
          ),
        ),
      );
    }
    const list = h(
      "div",
      { class: "list" },
      view.rows.map((row, r) =>
        h(
          "div",
          { class: `list-row${row.inline ? " list-row-inline" : ""}` },
          row.label && !row.inline ? h("h2", { class: "row-label" }, row.label) : null,
          row.items.map((item, c) => this.drawItem(item, isFocused(r, c))),
        ),
      ),
    );
    if (view.layout === "dialog") {
      return h("div", { class: "dialog" }, h("h2", { class: "dialog-title" }, view.title), view.message ? h("p", { class: "dialog-message" }, view.message) : null, list);
    }
    return h("div", { class: "page" }, view.message ? h("p", { class: "page-message" }, view.message) : null, list);
  }

  drawBadge(item) {
    if (item.icon && ICON_NAMES.has(item.icon)) return h("span", { class: "badge" }, icon(item.icon));
    if (item.letter) return h("span", { class: "badge badge-letter" }, item.letter);
    return null;
  }

  drawTile(item, focused) {
    const classes = ["tile", focused && "focused", item.tone && `tone-${item.tone}`, item.disabled && "disabled"].filter(Boolean).join(" ");
    return h("div", { class: classes }, this.drawBadge(item), h("span", { class: "tile-label" }, item.label), item.sub ? h("span", { class: "tile-sub" }, item.sub) : null);
  }

  drawItem(item, focused) {
    const classes = ["item", focused && "focused", item.tone && `tone-${item.tone}`, item.disabled && "disabled", item.status && `status-${item.status}`]
      .filter(Boolean)
      .join(" ");
    return h(
      "div",
      { class: classes },
      item.status ? h("span", { class: "status-dot", "aria-hidden": "true" }) : this.drawBadge(item),
      h("span", { class: "item-text" }, h("span", { class: "item-label" }, item.label), item.sub ? h("span", { class: "item-sub" }, item.sub) : null),
      item.value !== undefined && item.value !== "" ? h("span", { class: "item-value" }, item.hint ? `< ${item.value} >` : item.value) : null,
    );
  }
}
