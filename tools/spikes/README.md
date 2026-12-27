# Spike tools

Small scripts used to find out how Windows behaves before the laptop program relied on it. Results are recorded in `docs/developers.md`, under **Spike results**.

| Script | What it does | Changes anything |
| --- | --- | --- |
| `cast-panel.ahk` | Opens the Cast panel, lists what UI Automation sees in it, then closes it | No, unless asked to connect or disconnect |
| `display-state.ps1` | Lists each screen's connection type and the device above it, the TVs this laptop has cast to, and display-related devices | No |
| `read-browser.ps1` | Opens a throwaway browser window, reads its address and title normally and in full screen, then closes it | No. It uses its own temporary profile |

## Checks that need the TV

Run these with the TV on and record the results in `docs/developers.md`.

1. **List the Cast panel.** With the TV switched on:

   ```text
   "%LOCALAPPDATA%\Programs\AutoHotkey\v2\AutoHotkey64.exe" /ErrorStdOut tools\spikes\cast-panel.ahk
   ```

   The TV should appear as a `list item` line. Note its exact name and any text lines under it.

2. **Connect by name.** Put the TV's name in an environment variable, so a quote mark in it needs no escaping, then run the same script. In Command Prompt, the quotes around the whole `set` line keep the name exactly as written:

   ```text
   set "QUICKCAST_TV=Example 55" TV"
   "%LOCALAPPDATA%\Programs\AutoHotkey\v2\AutoHotkey64.exe" /ErrorStdOut tools\spikes\cast-panel.ahk
   ```

   The laptop should start showing on the TV.

3. **Read the connection.** While casting, and again with an HDMI cable:

   ```text
   powershell -NoProfile -ExecutionPolicy Bypass -File tools\spikes\display-state.ps1
   ```

   HDMI is expected to show value 5. While casting, the TV's screen has a parent ending in `#Miracast`, which is what quickCast goes by. Note the value it shows, because it may not be 15.

4. **Disconnect without a mouse.** While casting:

   ```text
   set QUICKCAST_TV=
   set QUICKCAST_DISCONNECT=1
   "%LOCALAPPDATA%\Programs\AutoHotkey\v2\AutoHotkey64.exe" /ErrorStdOut tools\spikes\cast-panel.ahk
   ```

   The TV should stop showing the laptop.

Repeat step 3 after connecting by hand with `Windows key + K`, and note whether the Cast panel item shows the word `Connected`.

The output names the TV and shows its network address, so keep it off GitHub. Record only the values and what worked.
