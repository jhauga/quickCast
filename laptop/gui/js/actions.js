// Every action a button can have, in plain words, in the groups the Buttons screen lists
// them in. tools/cheat-sheet.mjs uses the same names, so the screen and the printed sheet
// always agree. config/schemas/actions.schema.json lists the same actions.

export const ACTION_GROUPS = [
  {
    name: "Video",
    actions: {
      "video.playPause": "Play or pause",
      "video.jumpBack": "Jump back",
      "video.jumpForward": "Jump forward",
      "video.previousEpisode": "Previous episode",
      "video.nextEpisode": "Next episode",
      "video.volumeUp": "Player louder",
      "video.volumeDown": "Player quieter",
      "video.fullScreen": "Full screen",
      "video.exitFullScreen": "Leave full screen",
      "video.serviceHome": "Leave full screen, then the service's home page",
      "video.exitFullScreenThenBack": "Leave full screen, then back",
    },
  },
  {
    name: "Windows",
    actions: {
      "window.minimize": "Minimize the window, then Home",
      "window.close": "Close the window, then Home",
      "window.restore": "Bring back the window minimized last, full screen",
      "mouse.toggle": "Mouse mode on or off",
    },
  },
  {
    name: "Keys",
    actions: {
      "move.up": "Up arrow",
      "move.down": "Down arrow",
      "move.left": "Left arrow",
      "move.right": "Right arrow",
      select: "Enter",
      back: "Escape",
      "browser.back": "Back a page",
      "browser.nextTab": "Next tab",
    },
  },
  {
    name: "quickCast and the TV",
    actions: {
      home: "Back to quickCast",
      "tv.connect": "Connect the TV",
      "tv.disconnect": "Disconnect the TV",
      "session.end": "Close the browser and disconnect the TV",
      "bookmark.save": "Save the page",
      "preset.1": "Run preset 1",
      "preset.2": "Run preset 2",
      "preset.3": "Run preset 3",
    },
  },
  {
    name: "Laptop sound",
    actions: {
      "media.playPause": "Play or pause",
      "media.volumeUp": "Louder",
      "media.volumeDown": "Quieter",
    },
  },
  {
    name: "Nothing",
    actions: { none: "Nothing" },
  },
];

// Every action's name, by its id.
export const ACTION_NAMES = Object.fromEntries(ACTION_GROUPS.flatMap((group) => Object.entries(group.actions)));

// The actions listed first on the Buttons screen for each place, before the groups.
export const LIKELY = {
  everywhere: ["window.minimize", "window.close", "window.restore", "mouse.toggle", "bookmark.save", "media.playPause"],
  video: ["video.playPause", "video.jumpBack", "video.jumpForward", "video.previousEpisode", "video.nextEpisode", "video.fullScreen", "video.exitFullScreen", "video.volumeUp", "video.volumeDown", "window.restore"],
  browser: ["browser.back", "browser.nextTab", "window.minimize", "window.close", "bookmark.save"],
};

// What a slot does, in words: an action's name, the keys of a key press ("keys:Shift + Tab"),
// or, for an empty hold, that the button acts at once.
export function slotText(value, slot = "press") {
  if (!value) return slot === "hold" ? "No hold" : "Nothing";
  if (value.startsWith("keys:")) return `${value.slice(5)} key`;
  return ACTION_NAMES[value] ?? value;
}
