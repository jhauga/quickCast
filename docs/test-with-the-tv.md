<!-- explain-like-i-am-5 -->

# Test quickCast with your TV

This guide tries quickCast on your TV with the laptop and the on-screen remote, before the real remote exists. Part 1 needs no TV and shows what each button does. Part 2 connects to the TV, plays an episode and disconnects. Part 3 tries the laptop with its lid closed. A short table at the end collects what you found. Allow about 30 minutes, most of it for Part 2.

## Before you start

You need:

- quickCast running and the on-screen remote open. [Try without the remote](try-without-the-remote.md#before-you-start) gets you there, from its **Before you start** to the end of its step 2.
- For Part 2: the TV, and an account with a streaming service you use. An HDMI cable too, if you have one.
- For Part 3: a Bluetooth mouse, or a second computer on the same home Wi-Fi, set up with **Use it from a second computer** in the same guide.

On the on-screen remote, click a button to press it. To hold a button, keep the mouse button pressed on it, or right-click it, wait, then click it to let go. Holding **Home** takes 2 seconds.

quickCast reads its files only when it starts. After you download a newer version, restart it: right-click the blue TV icon near the clock and choose **Exit**. When the icon has gone, double-click `quickCast.ahk` in the `laptop` folder inside the `quickCast` folder. The icon comes back.

In this guide, the TV is called `Living Room TV`. Yours shows its own name.

## Part 1: Without the TV

This part shows what each button does, with no TV involved.

1. Turn the TV off, so quickCast cannot find it.
2. Click **Home**. The quickCast screen fills the laptop's screen, with a box in front of it. What the box says depends on whether this laptop has cast to a TV before:
   - **It has.** The box says **Connecting** and `Connecting to Living Room TV...`, and the Cast panel opens at the side while quickCast looks for the TV. After about 15 seconds the Cast panel closes, and the box changes to **No TV connected**, with `"Living Room TV" did not appear in the Cast panel`.
   - **It has not.** The box says **Choose your TV** and `The Cast panel is open. Choose your TV with the arrows and OK.` Do not choose anything in the Cast panel. Click **Back** to close it, then click **Back** again. The box changes to **No TV connected**, with `Connecting was stopped`.

   Either way, the box then offers **Try again**, **Pick another TV** and **Continue on laptop**, with **Try again** highlighted.
3. Click **Down** twice to highlight **Continue on laptop**, then click **OK**. The box closes and the **Home** screen shows four rows: **Watch**, **Recent bookmarks**, **Presets** and **More**. The top right corner says **No TV**.
4. Click **Right**, then **Down**. The highlight, a brighter tile with a white edge, moves one tile each time.
5. Click **Up**, then **Left**, to bring the highlight back to the first tile.
6. Click **Down** three times and **Right** once to highlight **Settings**, then click **OK**. The **Settings** screen opens, with `Left and right change a setting.` under its title.
7. Click **Back** without changing anything. The **Home** screen comes back.
8. Click **Up** until the **Watch** row is highlighted, highlight a streaming service, such as **Netflix**, and click **OK**. Your web browser opens the service's page in front of quickCast. Sign in if it asks.
9. Click **Bookmark**. A note at the bottom of the screen says **Bookmark saved:** and the page's title. The bookmark is saved on this laptop.
10. Click **Home**. The quickCast screen comes back in front and tries the TV again. Answer the box the same way as in steps 2 and 3. The page you saved is first in the **Recent bookmarks** row.
11. Click **Mouse**. A blue bar at the top of the screen says **Mouse mode: arrows move, OK clicks, Back leaves**, and the quickCast screen shows **Mouse mode** in its top right corner.
12. Hold **Down** for a second, keeping the mouse button pressed on it. The pointer moves down the screen while you hold it, faster after a moment.
13. Move the pointer back to the on-screen remote and click **Back**. The blue bar goes away.

    In mouse mode, **OK** clicks wherever the pointer is. With the on-screen remote, the pointer is on the remote's own **OK** button, so try that with the real remote.
14. Click **Preset 3**. With the presets quickCast started with, Preset 3 is **Full screen on or off**, for the page or program in front. Here the quickCast screen is in front, so a note says **Full screen on or off stopped at step 1, full screen on or off: quickCast's own screen is in front. Open a page or a program first**. That note shows the button arrived. If you changed your presets, Preset 3 does what you set instead.
15. Highlight **Show desktop** in the **More** row and click **OK**. The quickCast screen closes, and quickCast keeps waiting in the background.

## Part 2: With the TV

This part tries the real thing. It also answers the question that matters most: whether your streaming service shows its picture on the TV while the laptop casts to it.

1. Turn on the TV.
2. Connect once by hand: press `Windows key + K` on the laptop and choose your TV. After a few seconds the laptop's picture appears on the TV, and quickCast notes the TV's name, `Living Room TV` in this guide.
3. Press `Windows key + K` again and choose **Disconnect**. The laptop's picture leaves the TV.
4. Click **Home**. The quickCast screen opens with `Connecting to Living Room TV...`, and quickCast chooses the TV in the Cast panel by itself. After a few seconds the TV shows the quickCast **Home** screen, and its top right corner says **TV: casting**. You did not have to click anything in the Cast panel: that is what this step checks.

   If **After connecting, show** is set to **The plain desktop** in **Settings**, quickCast closes its screen instead and a note says **Connected to the TV**.
5. Highlight your streaming service in the **Watch** row and click **OK**.
6. With the laptop's touchpad or mouse, choose an episode, such as **Example Show**, season 1, episode 1, and start it.
7. Make it full screen with the player's own full-screen button.

   The on-screen remote stays on top of every window, so the TV shows it too. Drag it to a corner by its title bar if it is in the way.
8. Watch for 5 minutes. Check the picture and the sound separately:
   - Does the picture show on the TV, or is it black?
   - Does the sound come from the TV or from the laptop?
   - Do people's lips move in step with their words?
9. Hold **Home** to end the session. The video pauses, every window of your web browser closes, and the Cast panel may open for a moment. The picture leaves the TV, and a note says **Closed the web browser. Disconnected from the TV**.

### If the picture is black

Some streaming services keep their picture off a TV that the laptop casts to. That is the service's copy protection, and quickCast leaves it alone. An HDMI cable works instead:

1. Hold **Home**, if you have not already.
2. Plug an HDMI cable into the laptop and the TV.
3. With the TV's own remote, choose the input the cable is plugged into.
4. Repeat steps 5 to 8. The quickCast screen's top right corner says **TV: HDMI**.
5. To stop, hold **Home**, or unplug the cable.

## Part 3: With the lid closed

With the lid closed, you cannot see or click the on-screen remote on the laptop. With a Bluetooth mouse, the on-screen remote shows on the TV, and you click it there. With a second computer, it runs the on-screen remote and the laptop runs the receiver, so nothing touches the laptop at all: the closest to the real remote you can get without it. Without either, this part waits for the real remote.

1. Plug the laptop in.
2. Set the laptop to keep running with its lid closed, following [Using the laptop closed](set-up-the-laptop.md#using-the-laptop-closed).
3. Click **Home** to connect, as in Part 2, step 4.
4. Close the lid. The TV should be the laptop's only screen. With a Bluetooth mouse, the on-screen remote should show on the TV. From a second computer, the on-screen remote stays where you are.
5. Press the on-screen remote's buttons: **Home**, the arrows, **OK** and **Back**.
6. Hold **Home**. The web browser closes, the TV disconnects and then has nothing to show, so open the lid to carry on.

## Your results

Fill in a printed copy, or a copy saved outside the `quickCast` folder. It may name your TV and what you watched, so keep the filled-in copy off GitHub and other public websites.

| Check | Result |
| --- | --- |
| Part 2, step 4: **Home** connected to the TV without a click in the Cast panel | |
| Part 2, step 8: the streaming picture showed on the TV while casting | |
| Part 2, step 8: the sound came from the TV while casting | |
| Part 2, step 8: picture and sound stayed in step for 5 minutes | |
| An HDMI cable was needed. If so, picture and sound over the cable | |
| Part 2, step 9: holding **Home** closed the web browser and disconnected the TV | |
| Part 3: the buttons worked with the lid closed | |
| Part 3: holding **Home** closed the web browser and disconnected the TV with the lid closed | |
| Subtitles: whether you could turn them on in the player, and how | |
| With quickCast running, the laptop's Copilot key, if it has one, opened Copilot and did not run Preset 2 | |
| The test keys from [Set up the laptop, step 7](set-up-the-laptop.md#7-try-it-with-test-mode) worked | |

## If something goes wrong

| What happens | What to do |
| --- | --- |
| The quickCast screen is an empty dark blue page | Restart quickCast |
| **Home** says `"Living Room TV" did not appear in the Cast panel` while the TV is on | Wait until the TV has finished starting, then choose **Try again**. Press `Windows key + K` to check that the TV is in the list |
| **Home** always shows **Choose your TV** | quickCast has not seen this laptop cast to a TV yet. Connect once by hand, as in Part 2, step 2 |
| The on-screen remote's buttons do nothing | Check [If something goes wrong](try-without-the-remote.md#if-something-goes-wrong) in Try without the remote |
| The sound comes from the laptop, not the TV | In Windows **Settings**, **System**, **Sound**, choose the TV as the output |

[Play with a filter](play-with-a-filter.md) sets up watching with a profanity filter, with Preset 1 opening the episode you are up to and Preset 3 turning full screen on or off.

Developers: how quickCast finds and connects to the TV is in [Spike results](developers.md#spike-results) in the developer notes.
