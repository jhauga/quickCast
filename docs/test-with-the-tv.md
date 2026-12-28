<!-- explain-like-i-am-5 -->

# Test quickCast with your TV

This guide tries quickCast on your TV with the laptop and the on-screen remote, before the real remote exists. Part 1 needs no TV and shows what each button does. Part 2 connects to the TV, plays an episode and disconnects. Part 3 tries the laptop with its lid closed. Allow about 30 minutes, most of it for Part 2.

At the end, a short table collects what you found.

## Before you start

You need:

- quickCast set up and running, as in [Set up the laptop](set-up-the-laptop.md), steps 1 to 4.
- The on-screen remote, installed as in [Try without the remote](try-without-the-remote.md), from [Before you start](try-without-the-remote.md#before-you-start) to [2. Open the on-screen remote](try-without-the-remote.md#2-open-the-on-screen-remote). That guide also explains [how to click and hold its buttons](try-without-the-remote.md#3-use-it).
- For Part 2: the TV, and an account with a streaming service you use. An HDMI cable too, if you have one.
- For Part 3: a Bluetooth mouse, or a second computer on the same home Wi-Fi.

In this guide, the TV is called `Living Room TV`. Yours shows its own name.

## Restart quickCast after an update

quickCast reads its files only when it starts. After you download a newer version, restart it before you test:

1. Right-click the blue TV icon near the clock and choose **Exit**. The icon goes away.
2. In the `quickCast` folder, open the `laptop` folder and double-click `quickCast.ahk`. The icon comes back.

## Part 1: Without the TV

This part shows what each button does, with no TV involved. Turn the TV off first, so quickCast cannot find it.

1. Start quickCast if the blue TV icon is not near the clock: double-click `quickCast.ahk` in the `laptop` folder.
2. Open the on-screen remote: in a Command Prompt in the `quickCast` folder, type `npm run emulator` and press `Enter`. The **quickCast remote** window opens at the top right of the screen. After about two seconds, its status reads **On, connected to the laptop**.
3. Click **Home**. The quickCast screen fills the laptop's screen, with a box in front of it. What the box says depends on whether this laptop has cast to a TV before:
   - **It has.** The box says **Connecting** and `Connecting to Living Room TV...`, and the Cast panel opens at the side while quickCast looks for the TV. After about 15 seconds the Cast panel closes, and the box changes to **No TV connected**, with `"Living Room TV" did not appear in the Cast panel`.
   - **It has not.** The box says **Choose your TV** and `The Cast panel is open. Choose your TV with the arrows and OK.` Do not choose anything in the Cast panel. Click **Back** to close it, then click **Back** again. The box changes to **No TV connected**, with `Connecting was stopped`.

   Either way, the box now offers **Try again**, **Pick another TV** and **Continue on laptop**, with **Try again** highlighted.
4. Click **Down** twice, so **Continue on laptop** is highlighted, then click **OK**. The box closes and the **Home** screen shows four rows: **Watch**, **Recent bookmarks**, **Presets** and **More**. The top right corner says **No TV**.
5. Click **Right**, then **Down**. The highlight, a brighter tile with a white edge, moves one tile each time. Click **Up** and **Left** to bring it back to the first tile.
6. Click **Down** three times and **Right** once, so **Settings** is highlighted, then click **OK**. The **Settings** screen opens, with `Left and right change a setting.` under its title. Click **Back** without changing anything. The **Home** screen comes back.
7. Click **Up** until the **Watch** row is highlighted, highlight a streaming service, such as **Netflix**, and click **OK**. Your web browser opens the service's page in front of quickCast. Sign in if it asks.
8. Click **Bookmark**. A note at the bottom of the screen says **Bookmark saved:** and the page's title. The bookmark is saved on this laptop.
9. Click **Home**. The quickCast screen comes back in front and tries the TV again, as in step 3. Answer the box the same way, as in steps 3 and 4. The page you saved is now first in the **Recent bookmarks** row.
10. Click **Mouse**. A blue bar at the top of the screen says **Mouse mode: arrows move, OK clicks, Back leaves**, and the quickCast screen shows **Mouse mode** in its top right corner. Hold **Down** for a second, by keeping the mouse button pressed on it. The pointer moves down the screen while you hold it, faster after a moment. Move the pointer back to the on-screen remote and click **Back**. The blue bar goes away.

    In mouse mode, **OK** clicks wherever the pointer is. With the on-screen remote, the pointer is on the remote's own **OK** button, so try that with the real remote.
11. Click **Preset 3**. With the presets quickCast started with, Preset 3 is **Full screen on or off**, for the page or program in front. Here the quickCast screen is in front, so a note says **Full screen on or off stopped at step 1, full screen on or off: quickCast's own screen is in front. Open a page or a program first**. That note shows the button arrived. If you changed your presets, Preset 3 does what you set instead.
12. To finish, highlight **Show desktop** in the **More** row and click **OK**. The quickCast screen closes, and quickCast keeps waiting in the background.

## Part 2: With the TV

This part tries the real thing. It also answers the question that matters most: whether your streaming service shows its picture on the TV while the laptop casts to it.

1. Turn on the TV.
2. Connect once by hand: press `Windows key + K` on the laptop and choose your TV. After a few seconds the laptop's picture appears on the TV. quickCast notes the TV's name, `Living Room TV` in this guide.
3. Disconnect by hand: press `Windows key + K` again and choose **Disconnect**. The laptop's picture leaves the TV.
4. Click **Home** on the on-screen remote. The quickCast screen opens with `Connecting to Living Room TV...`, and quickCast chooses the TV in the Cast panel by itself. After a few seconds the TV shows the quickCast **Home** screen, and its top right corner says **TV: casting**. You did not have to click anything in the Cast panel: that is what this step checks.

   If **After connecting, show** is set to **The plain desktop** in **Settings**, quickCast closes its screen instead and a note says **Connected to the TV**.
5. Highlight your streaming service in the **Watch** row and click **OK**. With the laptop's touchpad or mouse, choose an episode, such as **Example Show**, season 1, episode 1, and start it. Make it full screen with the player's own full-screen button.

   The on-screen remote stays on top of every window, so the TV shows it too. Drag it to a corner by its title bar if it is in the way.
6. Watch for 5 minutes. Check the picture and the sound separately:
   - Does the picture show on the TV, or is it black?
   - Does the sound come from the TV or from the laptop?
   - Do people's lips move in step with their words?
7. Hold **Home** to disconnect: right-click **Home** on the on-screen remote, wait 2 seconds, then click it. The Cast panel may open for a moment. The picture leaves the TV, and a note says **Disconnected from the TV**.

### If the picture is black

Some streaming services keep their picture off a TV that the laptop casts to. That is the service's copy protection, and quickCast leaves it alone. An HDMI cable works instead:

1. Hold **Home** to disconnect, as in step 7, if you have not already.
2. Plug an HDMI cable into the laptop and the TV. With the TV's own remote, choose the input the cable is plugged into.
3. Repeat steps 5 and 6. The quickCast screen's top right corner says **TV: HDMI**.
4. To stop, hold **Home**, or unplug the cable.

## Part 3: With the lid closed

With the lid closed, you cannot see or click the on-screen remote on the laptop. There are two ways to try this part now. Without either, it waits for the real remote.

- **With a second computer.** Run the on-screen remote on another computer on your home Wi-Fi, and the receiver on the laptop, as [Use it from a second computer](try-without-the-remote.md#use-it-from-a-second-computer) explains. Then nothing touches the laptop at all, which is the closest to the real remote you can get today.
- **With a Bluetooth mouse.** The on-screen remote shows on the TV, and you click it there.

1. Make sure the laptop keeps running with its lid closed: see [Using the laptop closed](set-up-the-laptop.md#using-the-laptop-closed). Plug the laptop in.
2. Connect with **Home**, as in Part 2, step 4.
3. Close the lid. The TV should now be the laptop's only screen. With a Bluetooth mouse, the on-screen remote should show on the TV. From a second computer, the on-screen remote stays where you are.
4. Press the on-screen remote's buttons: **Home**, the arrows, **OK** and **Back**.
5. Hold **Home** to disconnect. The TV then has nothing to show, so open the lid to carry on.

Note what happened at each step in the table below.

## Your results

Fill in a printed copy, or a copy saved outside the `quickCast` folder. It may name your TV and what you watched, so keep the filled-in copy off GitHub and other public websites.

| Check | Result |
| --- | --- |
| Part 2, step 4: **Home** connected to the TV without a click in the Cast panel | |
| Part 2, step 6: the streaming picture showed on the TV while casting | |
| Part 2, step 6: the sound came from the TV while casting | |
| Part 2, step 6: picture and sound stayed in step for 5 minutes | |
| An HDMI cable was needed. If so, picture and sound over the cable | |
| Part 2, step 7: holding **Home** disconnected the TV | |
| Part 3: the buttons worked with the lid closed | |
| Part 3: holding **Home** disconnected the TV with the lid closed | |
| Subtitles: whether you could turn them on in the player, and how | |
| With quickCast running, the laptop's Copilot key, if it has one, opened Copilot and did not run Preset 2 | |
| The test keys from [Set up the laptop, step 7](set-up-the-laptop.md#7-try-it-with-test-mode) worked | |

## If something goes wrong

| What happens | What to do |
| --- | --- |
| The quickCast screen is an empty dark blue page | Restart quickCast, as in [Restart quickCast after an update](#restart-quickcast-after-an-update). Versions before 1.0.0-alpha.0.6.5 had this fault |
| **Home** says `"Living Room TV" did not appear in the Cast panel` while the TV is on | Wait until the TV has finished starting, then choose **Try again**. Press `Windows key + K` to check that the TV is in the list |
| **Home** always shows **Choose your TV** | quickCast has not seen this laptop cast to a TV yet. Connect once by hand, as in Part 2, step 2 |
| The on-screen remote's buttons do nothing | See [If something goes wrong](try-without-the-remote.md#if-something-goes-wrong) in Try without the remote |
| The sound comes from the laptop, not the TV | In Windows **Settings**, **System**, **Sound**, choose the TV as the output |
| The picture on the TV is black | See [If the picture is black](#if-the-picture-is-black) |

To watch with a profanity filter, with Preset 1 opening the episode you are up to and Preset 3 turning full screen on or off, see [Play with a filter](play-with-a-filter.md).

Developers: how quickCast finds and connects to the TV is in [Spike results](developers.md#spike-results) in the developer notes.
