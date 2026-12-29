<!-- explain-like-i-am-5 -->

# Set up the laptop

This guide installs quickCast on a Windows laptop, connects it to your TV once, and sets it up so the laptop can stay closed. It takes about 20 minutes, and you do not need the remote yet: test mode lets ordinary keys stand in for it.

## What you need

- A laptop with Windows 11 or Windows 10.
- A TV the laptop can cast to, or an HDMI cable. Casting sends the laptop's picture to the TV over Wi-Fi, with no cable. An HDMI cable is the usual video cable between a computer and a TV. To check casting, press `Windows key + K`: if your TV appears in the list, the laptop can cast to it.
- An internet connection for the downloads.

Steps 1 and 2 install two free programs. For each, open the downloaded file and accept the suggested choices, such as **Install**.

## 1. Install AutoHotkey

AutoHotkey runs quickCast in the background. Install **v2.0** from `https://www.autohotkey.com`. Version 1.1 does not work with quickCast.

## 2. Install Node.js

Node.js lets quickCast open web pages and programs. Install the version marked **LTS** (long-term support, the steady version most people use) from `https://nodejs.org`. Any version from 18.17 onwards works.

## 3. Download quickCast

1. On the quickCast project page, <https://github.com/jhauga/quickCast>, choose **Code**, then **Download ZIP**.
2. Right-click the downloaded file, choose **Extract All**, and put the folder somewhere you keep programs, such as your Documents folder.
3. In the extracted `quickCast` folder, click the address bar at the top of the window, type `cmd` and press `Enter`. A black Command Prompt window opens in that folder.
4. Type this line and press `Enter`:

   ```text
   npm install --omit=dev
   ```

   It downloads `to-explorer`, the helper that opens pages and programs, and is done when a new line ending in `>` shows.

5. Close the window.

## 4. Start quickCast

In the `quickCast` folder, open the `laptop` folder and double-click `quickCast.ahk`.

No window opens: quickCast waits quietly in the background, and a blue TV icon appears in the corner of the taskbar, near the clock. If you do not see it, click the small arrow there. Right-click the icon for quickCast's menu. To restart quickCast, choose **Exit** on that menu, then double-click `quickCast.ahk` again.

The first time it starts, quickCast makes your personal files in the `config` folder: `settings.json`, `apps.json`, `bookmarks.json`, `presets.json` and `buttons.json`. They start as copies of the examples and stay on this laptop.

## 5. Run the setup check

On the blue TV icon's menu, choose **Setup check**. The quickCast screen lists what quick connecting depends on, with a green dot for each line that is fine and an orange dot for each line that needs attention.

| Line | If it needs attention |
| --- | --- |
| Wireless display | The laptop cannot cast. Use an HDMI cable instead |
| Bluetooth | Turn it on in **Settings**, **Bluetooth & devices**. The remote needs it |
| Node.js | Repeat step 2, then restart quickCast |
| to-explorer | Repeat step 3, then restart quickCast. The check also has to-explorer plan opening a page, and nothing opens. If that fails, the line ends with `a test run failed:` and the reason |
| Default browser | Choose one in **Settings**, **Apps**, **Default apps** |
| Closing the lid | The laptop sleeps when its lid closes while plugged in. Choose the line, then **Change**: quickCast sets it to **Do nothing** and remembers the old setting. To put it back, run the setup check again, choose the line, then **Undo** |
| Last TV | Do step 6 |

## 6. Connect to your TV once

1. Turn on the TV.
2. Press `Windows key + K`. A list of displays opens.
3. Choose your TV. After a few seconds the laptop's screen appears on the TV.

quickCast notes the name of the TV, and from then on pressing **Home** connects to it by itself. If you get a new TV, connect to it once the same way and quickCast follows. If this laptop cast to a TV before quickCast noted one, **Home** connects to the TV it cast to last.

With an HDMI cable, plug it in and choose that input on the TV. quickCast sees the cable and uses it.

## 7. Try it with test mode

On the blue TV icon's menu, choose **Test mode**, or turn it on in **Settings** on the quickCast screen. Then hold `Ctrl` and `Alt` together and press:

| Key | Remote button | Key | Remote button |
| --- | --- | --- | --- |
| `H` | Home | `Backspace` | Back |
| Arrow keys | Up, Down, Left, Right | `B` | Bookmark |
| `Enter` | OK | `P` | Play/Pause |
| `M` | Mouse | `Page Down`, `Page Up` | Minimize and Close |
| `1`, `2`, `3` | Preset 1, 2, 3 | | |

Hold `Ctrl` + `Alt` + `H` for two seconds to end the session: quickCast pauses a video that is playing, closes every window of your web browser, then disconnects from the TV.

While test mode is on, the quickCast screen also shows a small picture of the remote on the right, with buttons you can click with the mouse.

## The quickCast screen

To open it, choose **Open quickCast** on the blue TV icon's menu. **Back** always returns to the previous screen.

| Screen | What you can do |
| --- | --- |
| Home | Open a streaming service, a recent bookmark or a preset. Bring back a streaming window from the **Quick Streaming** row. Connect or disconnect the TV, open Settings, or show the plain desktop |
| Bookmarks | Open, rename or delete saved pages. Renaming uses an on-screen keyboard you work with the arrows and OK |
| Presets | See and run each preset, rename it, and add, move or delete its steps |
| Settings | Display mode, what shows after connecting, how long to hold Home, mouse speed, test mode, starting with Windows, the setup check, and what each button does |

### Display mode

| Mode | What Home does |
| --- | --- |
| Automatic | Uses a TV that is already connected, by cable or casting. Otherwise casts to the TV used last |
| Cast only | Only casts, even if a cable is plugged in |
| HDMI only | Only uses the cable, and says so if none is plugged in |

If no TV connects in time, quickCast offers **Try again**, **Pick another TV** and **Continue on laptop**.

### Watching a video

On a streaming service's video page, or with the web browser full screen, the remote works the video player:

| Button | What it does |
| --- | --- |
| **OK** | Play or pause |
| **Left**, **Right** | Jump back or forward when let go. Hold for 2 seconds for the previous or the next episode |
| **Up** | Full screen |
| **Down** | Back to the normal window, out of full screen |
| **Back** | Leave full screen, then open the service's home page |

Each button presses the key that the service in front lists in its own help. The [cheat sheet](key-map-cheat-sheet.md) shows the keys for each service.

The remote has no volume buttons by default. Use your TV's own remote for the volume, or give a button the player's volume on the **Buttons** screen.

To change the episode, quickCast first asks the web browser through Windows, then uses a key the service lists, and for the previous episode it can go back to the one it saw before in that window. Where none of these works, a note says `quickCast has no way to change the episode on` and the service's name, and nothing else happens.

### Minimize and Close

**Minimize** and **Close** do what the buttons at the top right of a window do, for the window in front, then quickCast's Home shows. **Minimize** pauses a video that is playing before it puts the window down on the taskbar.

Every streaming window open in your web browser has a tile in the **Quick Streaming** row, at the bottom of Home. After **Minimize**, that window's tile is highlighted, with a picture of the paused video. Some services show their video as black in a picture; their tile shows the service's name instead.

![Home with the Quick Streaming row at the bottom, and the tile of a paused video highlighted](assets/screen/home-quick-streaming.png)

| On a Quick Streaming tile | What happens |
| --- | --- |
| **OK** | The window comes back, full screen. The video stays paused until you press **OK** or **Play/Pause** |
| **Close** | That window closes |

On the rest of quickCast's screen, **Minimize** and **Close** only show a note.

### Change what a button does

In **Settings**, choose **Buttons**. Choose a place at the top: **Everywhere**, **Streaming video** or **Web browser**. Highlight a button on the drawing of the remote to see what its press and its hold do there, then press **OK** to change either one.

![The Buttons screen: the places at the top, the remote with Bookmark highlighted, and what Bookmark does](assets/screen/buttons.png)

| To | Choose |
| --- | --- |
| Change a press or a hold | The button, then **Press** or **Hold**, then an action. The likely ones come first |
| Take a hold away | **Hold**, then **No hold, acts at once** |
| Undo one button | The button, then **Restore this button** |
| Undo everything | **Restore every button** |

A change for **Streaming video** or **Web browser** comes before one for **Everywhere**. **Home** always opens quickCast, and on quickCast's own screen the arrows, **OK** and **Back** always move around it. Your changes are kept in `config/buttons.json`.

### Bookmarks

While a page is open in your web browser, press **Bookmark** on the remote. quickCast saves the page's address and title. A Netflix episode saved this way opens straight back into that episode.

If quickCast says `Leave full screen, then press Bookmark again`, leave full screen with **Preset 3**, which turns full screen on or off in the presets quickCast starts with.

### Your apps

The **Watch** row on Home comes from `config/apps.json`. Each line is a web page or a program:

```json
{ "id": "exampleVideo", "name": "Example Video", "type": "web", "url": "https://video.example.com/" }
```

Only `http` and `https` pages open, and only programs listed in this file start. Restart quickCast after editing it.

## The profanity filter

Streaming plays in your default web browser, the one the setup check lists. To have strong language muted or hidden, open the free **Advanced Profanity Filter** extension's page in that browser and choose **Add to Chrome** or **Get**:

- Google Chrome: [Advanced Profanity Filter in the Chrome Web Store](https://chromewebstore.google.com/detail/advanced-profanity-filter/piajkpdbaniagacofgklljacgjhefjeh)
- Microsoft Edge: [Advanced Profanity Filter in Edge Add-ons](https://microsoftedge.microsoft.com/addons/detail/lhnbdlbhcokmgpjenkjolnhdnkphnkam)

Then switch on two things, or it will not mute a video:

1. **Its audio muting.** The extension filters the words on web pages. Muting a video's sound is a separate feature in the extension's options, and its own guide, [Audio](https://github.com/FrostCo/AdvancedProfanityFilter/wiki/Audio), shows where.
2. **The subtitles in the player.** The filter mutes when a word on its list comes up in a video's subtitles.

Because it works from subtitles, it can miss words the subtitles leave out or spell another way. It is a help, not a guarantee. The extension is made by others, not by quickCast: its home is [Advanced Profanity Filter on GitHub](https://github.com/FrostCo/AdvancedProfanityFilter).

[Play with a filter](play-with-a-filter.md) puts this together with the presets: one button opens the episode you are up to, full screen, with the filter on.

## Using the laptop closed

The remote can only reach a laptop that is awake and signed in.

- **Lid setting.** Many laptops go to sleep when the lid closes while plugged in. The setup check's **Closing the lid** line, in step 5, shows what yours does and can change it.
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
| Double-clicking `quickCast.ahk` opens a text editor, or a message says the script requires AutoHotkey v2.0 | AutoHotkey v2.0 is missing, or you have version 1.1. Repeat step 1 |
| A message names a file in `config` and says it was kept as it is | That file has a mistake. Fix it, or delete it so quickCast makes a fresh copy, then restart quickCast |
| The quickCast screen stays blank | Install the Microsoft Edge WebView2 Runtime (the part of Edge that draws the quickCast screen) from Microsoft's website. It comes with Windows 11 |
| Home does not find the TV | Turn the TV on, then repeat step 6 |
| The screen turns sideways when you press `Ctrl` + `Alt` + an arrow | Your graphics program uses those keys. Turn off its hotkeys, or use the remote's buttons on the quickCast screen instead |

quickCast keeps a log at `%LOCALAPPDATA%\quickCast\quickcast.log`. To open it, press `Windows key + R`, paste that path and press `Enter`.
