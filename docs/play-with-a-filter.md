<!-- explain-like-i-am-5 -->

# Play a show with one button, and a filter

This guide sets up three presets for watching one show, episode after episode, with a profanity filter in your web browser muting strong language. **Preset 1** opens the episode you are up to, full screen, **Preset 2** remembers the episode that is playing so Preset 1 opens that one next time, and **Preset 3** turns full screen on or off.

## What it does

quickCast keeps one thing for this: **the play bookmark**, one saved page, the episode Preset 1 opens. In this guide it is `Example Show` at `https://www.example.com/watch/12345`.

The profanity filter is a browser extension (an add-on you install in the web browser). It is not part of quickCast and needs no button: once installed, it is on for every page.

## Before you start

- quickCast set up as in [Set up the laptop](set-up-the-laptop.md).
- An account with the streaming service, signed in in your default web browser.

## 1. Add the profanity filter

Install **Advanced Profanity Filter** in your default web browser, with its audio muting and the player's subtitles on, as [The profanity filter](set-up-the-laptop.md#the-profanity-filter) shows.

## 2. Take the bookmarklet step out of Preset 1

Preset 1 starts with three steps: open the play bookmark, run a bookmarklet (a bookmark that runs a small script on the page that is open, instead of opening a page), and go full screen. If you have no bookmarklet to run, delete the middle step, or Preset 1 stops there and says `there is no config\bookmarklet.txt`.

1. On the quickCast screen, open **Presets** and choose **Preset 1: Play bookmark**.
2. Highlight **2. Run the bookmarklet** and press **OK**.
3. Choose **Delete step**. The list now shows two steps.

## 3. Set the play bookmark

Pick whichever is easier:

- **From the episode.** Start the episode in your web browser, then press **Preset 2**. A note says **Play bookmark:** and the episode's title.
- **On the quickCast screen.** Open **Presets**, highlight the **Play bookmark** line and press **OK**. Choose **Use a saved bookmark** to pick one of your bookmarks, or **Type the address** to type it with the on-screen keyboard.

The play bookmark is also listed with your other bookmarks. If you delete it there, Preset 1 stops at its first step until you set a new one.

## 4. Watch

1. Press **Preset 1**. Your web browser opens the play bookmark, and the video goes full screen.
2. To leave full screen, press **Preset 3**. To go full screen again, press **Preset 3** once more.
3. To carry on from the next episode another time, start it, then press **Preset 2**.

If the tab in front is already on the same site, such as the episode from last time, Preset 1 closes that tab first, because some streaming sites refuse to play in two tabs at once. For full screen, quickCast presses `f`, the player's own full screen key, and presses `F11` instead if the video does not go full screen.

## Run a bookmarklet with Preset 1

A bookmarklet changes the page it runs on. One might make a page's text larger, hide a side column, or set how fast a video plays. Preset 1 can run one bookmarklet of yours on the page it opens, once that page has loaded, so you do not need a mouse to click it. It runs again each time Preset 1 opens the page, because a bookmarklet works on one page at a time.

1. In the `quickCast` folder, open the `config` folder.
2. Make a plain text file named `bookmarklet.txt`, and paste your bookmarklet's whole text into it, as one line. It must start with `javascript:`.
3. Save it. quickCast reads it every time the step runs, so there is nothing to restart. The file stays on your laptop: it is never shared or uploaded.
4. If you deleted the step in step 2, put it back: open **Presets**, choose **Preset 1: Play bookmark**, choose **Add step**, then **Run the bookmarklet**.
5. Choose the new step, then **Move up**, so it comes before the full screen step.

The folder `config\examples` has an example `bookmarklet.txt`. It only shows a note on the page for a few seconds, so it is useful for seeing the format and for trying the step.

Only run a bookmarklet you trust. It can read and change the page it runs on, the same as if you had clicked it yourself.

### A filter as a bookmarklet

Some profanity filters come as a bookmarklet in place of an extension. If yours shows a badge on the page that says **Profanity filter on**, use the step **Run the filter bookmarklet, and wait for its badge** in place of **Run the bookmarklet**. quickCast then waits for the badge, stops the preset and says so if the badge never appears, and leaves a page alone where the badge is already showing.

Use a filter extension or a filter bookmarklet, not both. Two filters muting the same video get in each other's way.

## Ideas for other presets

There are three presets, and you can change each one on the **Presets** screen: choose the preset, then **Add step**, or choose a step to move or delete it. Some sets of steps that work well:

| Idea | Steps |
| --- | --- |
| Movie night | **Connect the TV**, **Open a bookmark** (`Example Movie`), **Full screen, pressing a key first** (`f`) |
| Morning news | **Connect the TV**, **Open a page** (`https://news.example.org/live`), **Full screen** |
| Start paused | Add **Pause when the video starts** after the step that opens the episode. quickCast pauses the episode the moment Windows reports it playing, so it waits until you press **Play/Pause**. The choice **Pause when the video starts, or else press a key** (`Space`) also presses that key if Windows reports no video by the step's time limit |
| All done | **Show a message** (`Disconnecting from the TV`), **Disconnect the TV**. Holding **Home** also disconnects, after pausing the video and closing every window of the web browser |

## If something goes wrong

| What you see | What to do |
| --- | --- |
| `config\bookmarklet.txt must start with javascript:` or `config\bookmarklet.txt must be one line` | Copy the bookmarklet's whole text again, from its very first letter, and paste it on one line, with no line breaks |
| `the web browser has no window open` | The web browser did not open in time. Press **Preset 1** again |
| `the page did not finish opening` | The streaming site may be asking you to sign in. Sign in, then press **Preset 1** again |
| `the filter did not start: its badge, Profanity filter on, never appeared, so the filter is off` | Only with the filter bookmarklet step. The page may still have been loading. Press **Preset 1** again. If it happens every time, check that `config\bookmarklet.txt` holds your filter, not the example |
| The streaming site says it is open in more than one tab or browser | quickCast closes only the tab in front, so another tab on that site is still open behind it. Close the extra tabs on the laptop, then press **Preset 1** again |
| `the web browser is not in front, so the play bookmark was not changed` | Click the browser's window, then press **Preset 2** again |
| `the page's address could not be read, so the play bookmark was not changed` | Leave full screen with **Preset 3**, then press **Preset 2** again |
| `quickCast's own screen is in front. Open a page or a program first` | **Preset 3** works on the window in front, and the quickCast screen has nothing to switch |
| The video plays with strong language | Check that the filter's audio muting is on and that the player's subtitles are on |

Developers: the steps `runBookmarklet`, `savePlayBookmark` and `toggleFullScreen`, and how a bookmarklet is run, are in [the developer notes](developers.md#presets).
