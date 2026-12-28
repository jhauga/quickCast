<!-- explain-like-i-am-5 -->

# Play a show with one button, and a filter

Three presets make watching one show, episode after episode, a matter of single button presses. **Preset 1** opens the episode you are up to and makes the video full screen. **Preset 2** remembers the episode that is playing, so Preset 1 opens that one next time. **Preset 3** turns full screen on or off. A profanity filter in your web browser mutes strong language while you watch.

## What it does

quickCast keeps one thing for this: **the play bookmark**, one saved page, the episode Preset 1 opens. In this guide it is `Example Show` at `https://www.example.com/watch/12345`.

The profanity filter is a browser extension (an add-on you install in the web browser). It is not part of quickCast and needs no button: once installed, it is on for every page.

Preset 1 can also run a bookmarklet (a bookmark that runs a small script on the page that is open, instead of opening a page). That is optional, and [Run a bookmarklet with Preset 1](#run-a-bookmarklet-with-preset-1) explains it.

## Before you start

- quickCast set up as in [Set up the laptop](set-up-the-laptop.md).
- An account with the streaming service, signed in in your default web browser.

## 1. Add the profanity filter

Install the free **Advanced Profanity Filter** extension in your default web browser. [The profanity filter](set-up-the-laptop.md#the-profanity-filter) in Set up the laptop has the links, and the two things to switch on so that it mutes video: its audio muting, and the subtitles in the player.

## 2. Take the bookmarklet step out of Preset 1

Preset 1 starts with three steps: open the play bookmark, run a bookmarklet, go full screen. If you have no bookmarklet to run, delete the middle step. Otherwise Preset 1 stops there and says `there is no config\bookmarklet.txt`.

1. On the quickCast screen, open **Presets** and choose **Preset 1: Play bookmark**.
2. Highlight **2. Run the bookmarklet** and press **OK**.
3. Choose **Delete step**. The list now shows two steps.

## 3. Set the play bookmark

Pick whichever is easier:

- **From the episode.** Start the episode in your web browser, then press **Preset 2**. A note says **Play bookmark:** and the episode's title.
- **On the quickCast screen.** Open **Presets**, highlight the **Play bookmark** line and press **OK**. Choose **Use a saved bookmark** to pick one of your bookmarks, or **Type the address** to type it with the on-screen keyboard.

The play bookmark is also listed with your other bookmarks. If you delete it there, Preset 1 stops at its first step until you set a new one.

## 4. Watch

1. Press **Preset 1**. Your web browser opens the play bookmark. If the tab in front is already on the same site, such as the episode from last time, quickCast closes that tab first, because some streaming sites refuse to play in two tabs at once.
2. quickCast presses `f`, the player's own full screen key. If the video does not go full screen, it presses `F11` instead.
3. To leave full screen, press **Preset 3**. To go full screen again, press **Preset 3** once more.

When the episode ends and you want to carry on from the next one later, start the next episode, then press **Preset 2**.

## Run a bookmarklet with Preset 1

A bookmarklet changes the page it runs on. One might make a page's text larger, hide a side column, or set how fast a video plays. Preset 1 can run one bookmarklet of yours on the page it opens, once that page has loaded, so you do not need a mouse to click it.

1. Open the `quickCast` folder, then the `config` folder.
2. Make a plain text file named `bookmarklet.txt`, and paste your bookmarklet's whole text into it, as one line. It must start with `javascript:`.
3. Save it. quickCast reads it every time the step runs, so there is nothing to restart. The file stays on your laptop: it is never shared or uploaded.
4. If you deleted the step earlier, put it back: open **Presets**, choose **Preset 1: Play bookmark**, choose **Add step**, then **Run the bookmarklet**. Then choose the new step and **Move up**, so it comes before the full screen step.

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
| Start paused | Add **Press a key** (`Space`) as the last step of Preset 1. In many web video players `Space` pauses, so the episode waits, full screen, until you press **Play/Pause**. Your streaming service's help pages list its keys |
| All done | **Show a message** (`Disconnecting from the TV`), **Disconnect the TV**. Holding **Home** does the same without a preset |

## What it cannot do

- **The filter depends on subtitles.** A word the subtitles leave out, or spell another way, is not caught. It is a help, not a guarantee.
- **quickCast closes only the tab in front.** A tab on the same site that sits behind other tabs stays open, and the site may then refuse to play. Close it once on the laptop.
- **A bookmarklet works on one page at a time.** A new page needs it again, which Preset 1 does for you each time it opens the page.

## If something goes wrong

| What you see | What to do |
| --- | --- |
| `there is no config\bookmarklet.txt` | Preset 1 still has its bookmarklet step. Delete the step, as in step 2, or put a bookmarklet in place |
| `config\bookmarklet.txt must start with javascript:` | Copy the bookmarklet's whole text again, from its very first letter |
| `config\bookmarklet.txt must be one line` | Put the whole text on one line, with no line breaks |
| `the web browser has no window open` | The web browser did not open in time. Press **Preset 1** again |
| `the page did not finish opening` | The streaming site may be asking you to sign in. Sign in, then press **Preset 1** again |
| `the filter did not start: its badge, Profanity filter on, never appeared, so the filter is off` | Only with the filter bookmarklet step. The page may still have been loading. Press **Preset 1** again. If it happens every time, check that `config\bookmarklet.txt` holds your filter, not the example |
| The streaming site says it is open in more than one tab or browser | Another tab on that site is open behind the one in front. Close the extra tabs on the laptop, then press **Preset 1** again |
| `the web browser is not in front, so the play bookmark was not changed` | Click the browser's window, then press **Preset 2** again |
| `the page's address could not be read, so the play bookmark was not changed` | Leave full screen with **Preset 3**, then press **Preset 2** again |
| `quickCast's own screen is in front. Open a page or a program first` | **Preset 3** turns full screen on or off for the window in front, and the quickCast screen has nothing to switch. Open the page first |
| The video plays with strong language | Check that the filter's audio muting is on and that the player's subtitles are on, as in [The profanity filter](set-up-the-laptop.md#the-profanity-filter) |

Developers: the steps `runBookmarklet`, `savePlayBookmark` and `toggleFullScreen`, and how a bookmarklet is run, are in [the developer notes](developers.md#presets).
