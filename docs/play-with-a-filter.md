<!-- explain-like-i-am-5 -->

# Play a show with a profanity filter

Two presets make watching one show, episode after episode, a single button press. **Preset 1** opens the episode you are up to, starts a profanity filter on its page, and makes the video full screen. **Preset 2** remembers the episode that is playing, so Preset 1 opens that one next time.

## What it does

A profanity filter here is a bookmarklet: a bookmark that, instead of opening a page, runs a small script on the page that is already open. The filter's script watches the video's subtitles. When a word on its list comes up, it mutes the video for a moment and masks the word in the subtitles. A small badge on the page says **Profanity filter on** and counts how many times it has muted.

quickCast keeps two things for this:

- **The play bookmark.** One saved page, the episode Preset 1 opens. In this guide it is `Example Show` at `https://www.example.com/watch/12345`.
- **The filter.** The bookmarklet's text, in the file `config\bookmarklet.txt` in the `quickCast` folder. That file stays on your laptop: it is never shared or uploaded.

## Before you start

- quickCast set up as in [Set up the laptop](set-up-the-laptop.md).
- An account with the streaming service, signed in in your default web browser.
- A profanity filter bookmarklet. Its text starts with `javascript:`.

## 1. Put your filter in place

1. Open the `quickCast` folder, then the `config` folder.
2. Make a plain text file named `bookmarklet.txt`, and paste your bookmarklet's whole text into it, as one line. It must start with `javascript:`.
3. Save it. quickCast reads it every time Preset 1 runs, so there is nothing to restart.

To change the filter later, replace the text in that file. The folder `config\examples` has an example `bookmarklet.txt`. It filters nothing: it only shows a note on the page, so it is useful for seeing the format.

## 2. Set the play bookmark

Pick whichever is easier:

- **From the episode.** Start the episode in your web browser, then press **Preset 2**. A note says **Play bookmark:** and the episode's title.
- **On the quickCast screen.** Open **Presets**, highlight **Play bookmark** and press **OK**. Choose **Use a saved bookmark** to pick one of your bookmarks, or **Type the address** to type it with the on-screen keyboard.

The play bookmark is also listed with your other bookmarks. If you delete it there, Preset 1 stops at its first step until you set a new one.

## 3. Watch

1. Press **Preset 1**. Your web browser opens the play bookmark.
2. Once the page has loaded, quickCast starts the filter. Its badge appears on the page.
3. quickCast presses `f`, the player's own full screen key. If the video does not go full screen, it presses `F11` instead.

The filter can only hear words through subtitles. If the badge says `Turn captions on (CC) so the filter can read them.`, quickCast shows a note saying the same. Turn the subtitles on in the player.

When the episode ends and you want to carry on from the next one later, start the next episode, then press **Preset 2**.

Pressing **Preset 1** again opens the page again and starts the filter on it. On a page where the filter is already on, quickCast leaves it alone, because running this filter a second time turns it off.

## What it cannot do

- **It depends on subtitles.** A word the subtitles leave out, or spell another way, is not caught. It is a help, not a guarantee.
- **It works on one page at a time.** A new page needs the filter again, which Preset 1 does for you. Some streaming sites move to the next episode on the same page, and the filter keeps working there.
- **The badge can hide in full screen.** The player's own full screen covers it. The filter keeps working.

## Filter extension, the other choice

The **Advanced Profanity Filter** browser extension does the same job in a different way: once installed, it is on for every page, with nothing to start. [The profanity filter](set-up-the-laptop.md#the-profanity-filter) in Set up the laptop has the links.

Use one or the other, not both. Two filters muting the same video get in each other's way. If you choose the extension, open Preset 1 on the **Presets** screen and delete its step **Run the filter bookmarklet**. Then quickCast needs no `config\bookmarklet.txt`.

## If something goes wrong

| What you see | What to do |
| --- | --- |
| `there is no config\bookmarklet.txt` | Put your filter in place, as in step 1 |
| `config\bookmarklet.txt must start with javascript:` | Copy the bookmarklet's whole text again, from its very first letter |
| `config\bookmarklet.txt must be one line` | Put the whole text on one line, with no line breaks |
| `the filter did not start: its badge, Profanity filter on, never appeared, so the filter is off` | The page may still have been loading. Press **Preset 1** again. If it happens every time, check that `config\bookmarklet.txt` holds your real filter, not the example |
| `the page did not finish opening` | The streaming site may be asking you to sign in. Sign in, then press **Preset 1** again |
| `the web browser is not in front, so the play bookmark was not changed` | Click the browser's window, then press **Preset 2** again |
| `the page's address could not be read, so the play bookmark was not changed` | Leave full screen with **Back**, then press **Preset 2** again |
| The video plays without the filter | Look for the badge. If it is missing, press **Preset 1** again |

Developers: the steps `runBookmarklet` and `savePlayBookmark`, and how the bookmarklet is run, are in [the developer notes](developers.md#presets).
