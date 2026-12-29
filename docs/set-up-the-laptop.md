<!-- explain-like-i-am-5 -->

# Set up the laptop

This guide installs quickCast on a Windows laptop, connects it to your TV once, and sets it up so the laptop can stay closed. It takes about 20 minutes. You do not need the remote yet: test mode lets ordinary keys stand in for it.

## What you need

- A laptop with Windows 11 or Windows 10.
- A TV the laptop can cast to, or an HDMI cable. Casting sends the laptop's picture to the TV over Wi-Fi, with no cable. An HDMI cable is the usual video cable between a computer and a TV. To check casting, press `Windows key + K`. If your TV appears in the list, the laptop can cast to it.
- An internet connection for the downloads.

## 1. Install AutoHotkey

AutoHotkey is the free program that runs quickCast in the background.

1. Go to `https://www.autohotkey.com` and download **v2.0**. Version 1.1 does not work with quickCast.
2. Open the downloaded file and choose **Install**.

## 2. Install Node.js

Node.js is a free program that quickCast uses to open web pages and programs.

1. Go to `https://nodejs.org` and download the version marked **LTS** (long-term support, the steady version most people use).
2. Open the downloaded file and accept the suggested choices.

Any version from 18.17 onwards works.

## 3. Download quickCast

1. Open the quickCast project page, <https://github.com/jhauga/quickCast>, choose **Code**, then **Download ZIP**.
2. Right-click the downloaded file, choose **Extract All**, and put the folder somewhere you keep programs, such as your Documents folder.
3. Open the extracted `quickCast` folder. Click the address bar at the top of the window, type `cmd` and press `Enter`. A black Command Prompt window opens in that folder.
4. Type this line and press `Enter`:

   ```text
   npm install --omit=dev
   ```

   It downloads `to-explorer`, the helper that opens pages and programs. When it finishes, the window shows a new line ending in `>`. Close the window.

## 4. Start quickCast

In the `quickCast` folder, open the `laptop` folder and double-click `quickCast.ahk`.

Nothing seems to happen, and that is expected: quickCast waits quietly in the background. A blue TV icon appears in the corner of the taskbar, near the clock. You may need to click the small arrow there to see it.

The first time it starts, quickCast creates your personal files in the `config` folder: `settings.json`, `apps.json`, `bookmarks.json` and `presets.json`. They start as copies of the examples and stay on this laptop.

## 5. Run the setup check

Right-click the blue TV icon and choose **Setup check**. The quickCast screen opens and lists the things quick connecting depends on, with a green dot for each line that is fine and an orange dot for each line that needs attention.

| Line | If it needs attention |
| --- | --- |
| Wireless display | The laptop cannot cast. Use an HDMI cable instead |
| Bluetooth | Turn it on in **Settings**, **Bluetooth & devices**. The remote needs it |
| Node.js | Repeat step 2, then restart quickCast |
| to-explorer | Repeat step 3. quickCast also tries it out: it asks to-explorer to plan opening a page, and nothing opens. If that fails, the line ends with `a test run failed:` and the reason. Repeat step 3, then restart quickCast |
| Default browser | Choose one in **Settings**, **Apps**, **Default apps** |
| Closing the lid | See [Using the laptop closed](#using-the-laptop-closed) below |
| Last TV | Connect once, as in step 6 |

## 6. Connect to your TV once

1. Turn on the TV.
2. Press `Windows key + K`. A list of displays opens.
3. Choose your TV. After a few seconds the laptop's screen appears on the TV.

quickCast notes the name of the TV. From then on, pressing **Home** connects to it by itself. If you get a new TV, connect to it once the same way and quickCast follows. If this laptop cast to a TV before quickCast noted one, **Home** connects to the TV it cast to last.

If you use an HDMI cable instead, plug it in and choose that input on the TV. quickCast sees the cable and uses it.

## 7. Try it with test mode

Test mode lets ordinary keys stand in for the remote. Right-click the blue TV icon and choose **Test mode**, or turn it on in **Settings** on the quickCast screen.

Hold `Ctrl` and `Alt` together, then press:

| Key | Remote button | Key | Remote button |
| --- | --- | --- | --- |
| `H` | Home | `Backspace` | Back |
| Arrow keys | Up, Down, Left, Right | `B` | Bookmark |
| `Enter` | OK | `P` | Play/Pause |
| `M` | Mouse | `Page Up`, `Page Down` | Volume up and down |
| `1`, `2`, `3` | Preset 1, 2, 3 | | |

Hold `Ctrl` + `Alt` + `H` for two seconds to disconnect from the TV.

While test mode is on, the quickCast screen also shows a small picture of the remote on the right. You can click its buttons with the mouse.

## The quickCast screen

| Screen | What you can do |
| --- | --- |
| Home | Open a streaming service, a recent bookmark or a preset. Connect or disconnect the TV, open Settings, or show the plain desktop |
| Bookmarks | Open, rename or delete saved pages. Renaming uses an on-screen keyboard you work with the arrows and OK |
| Presets | See and run each preset, rename it, and add, move or delete its steps |
| Settings | Display mode, what shows after connecting, how long to hold Home, mouse speed, test mode, starting with Windows, and the setup check |

**Back** always returns to the previous screen.

### Display mode

| Mode | What Home does |
| --- | --- |
| Automatic | Uses a TV that is already connected, by cable or casting. Otherwise casts to the TV used last |
| Cast only | Only casts, even if a cable is plugged in |
| HDMI only | Only uses the cable, and says so if none is plugged in |

If no TV connects in time, quickCast offers **Try again**, **Pick another TV** and **Continue on laptop**.

### Bookmarks

While a page is open in your web browser, press **Bookmark** on the remote. quickCast saves the page's address and title. A Netflix episode saved this way opens straight back into that episode.

If the video is full screen and quickCast says to leave full screen first, press **Back** once, then **Bookmark** again.

### Your apps

The **Watch** row on Home comes from `config/apps.json`. Each line is a web page or a program:

```json
{ "id": "exampleVideo", "name": "Example Video", "type": "web", "url": "https://video.example.com/" }
```

Only `http` and `https` pages open, and only programs listed in this file start. Restart quickCast after editing it.

## The profanity filter

Streaming plays in your default web browser, the one the setup check lists. To have strong language muted or hidden, install the free **Advanced Profanity Filter** extension in that browser:

- Google Chrome: [Advanced Profanity Filter in the Chrome Web Store](https://chromewebstore.google.com/detail/advanced-profanity-filter/piajkpdbaniagacofgklljacgjhefjeh)
- Microsoft Edge: [Advanced Profanity Filter in Edge Add-ons](https://microsoftedge.microsoft.com/addons/detail/lhnbdlbhcokmgpjenkjolnhdnkphnkam)

Open the link in your default browser and choose **Add to Chrome** or **Get**. Then switch on two things, or it will not mute a video:

1. **Its audio muting.** The extension filters the words on web pages. Muting a video's sound is a separate feature that you turn on in the extension's options. Its own guide, [Audio](https://github.com/FrostCo/AdvancedProfanityFilter/wiki/Audio), shows where.
2. **The subtitles in the player.** The filter mutes when a word on its list comes up in a video's subtitles, so the subtitles must be on.

Because it works from subtitles, it can miss words the subtitles leave out or spell another way. It is a help, not a guarantee. The extension is made by others, not by quickCast: its home is [Advanced Profanity Filter on GitHub](https://github.com/FrostCo/AdvancedProfanityFilter).

[Play with a filter](play-with-a-filter.md) puts this together with the presets: one button opens the episode you are up to, full screen, with the filter on.

## Using the laptop closed

The remote can only reach a laptop that is awake and signed in.

- **Lid setting.** Many laptops go to sleep when the lid closes while plugged in. The setup check shows what yours does. If it says the laptop sleeps, choose that line, then **Change**. quickCast sets it to **Do nothing** and remembers the old setting. To put it back, run the setup check again and choose **Undo**.
- **Air.** A closed laptop playing video gets warm. Keep it on a hard surface with space around it. Never close it in a bag, a drawer or under cushions while it is on.
- **Sign-in.** If Windows locks itself, the remote cannot unlock it. Sign in on the laptop or with a keyboard.
- **Waking from sleep.** Whether the remote can wake a sleeping laptop is not known yet.

  TODO: record whether a remote button wakes this laptop from sleep, once the remote is built.

- **Casting with the lid closed** is expected to work, but has not been tried yet.

  TODO: record the result of connecting and disconnecting with the lid closed.

## Starting quickCast with Windows

quickCast can start by itself each time you sign in, so the remote always works.

1. Open the quickCast screen and choose **Settings**.
2. Move to **Start with Windows** and press **OK**.
3. Choose **Turn on**.

To stop it, do the same and choose **Turn off**. quickCast puts a shortcut in your Startup folder when the switch is on, and deletes it when the switch is off.

## If something goes wrong

| What you see | What to do |
| --- | --- |
| Double-clicking `quickCast.ahk` opens a text editor | AutoHotkey is not installed. Repeat step 1 |
| A message says the script requires AutoHotkey v2.0 | You have version 1.1. Install v2.0 from step 1 |
| A message names a file in `config` and says it was kept as it is | That file has a mistake. Fix it, or delete it so quickCast makes a fresh copy, then restart quickCast |
| Opening a page says Node.js was not found | Repeat step 2, then restart quickCast |
| The quickCast screen stays blank | Install the Microsoft Edge WebView2 Runtime (the part of Edge that draws the quickCast screen) from Microsoft's website. It comes with Windows 11 |
| Home does not find the TV | Turn the TV on, then press `Windows key + K` and choose it once |
| The screen turns sideways when you press `Ctrl` + `Alt` + an arrow | Your graphics program uses those keys. Turn off its hotkeys, or use the remote's buttons on the quickCast screen instead |

quickCast keeps a log at `%LOCALAPPDATA%\quickCast\quickcast.log`. To open it, press `Windows key + R`, paste that path and press `Enter`.
