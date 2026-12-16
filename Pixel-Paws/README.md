# Pixel Paws 🐈

A tiny pixel cat who hangs out on your desktop. Miso roams around while you work, chases toys, and comes over to inspect your cursor. Her little window has no dashboard or taskbar button; use her system-tray icon to give treats, throw toys, toggle roaming, play cursor tag, or quit.

Created by [Mehrab Mahmoudifar (@astheysaymehrab)](https://github.com/astheysaymehrab) · محراب محمودی فر

## Features

- Always-on-top transparent pet window, hidden from the taskbar
- Animated pixel cat that walks between desktop spots instead of teleporting
- Choose a desktop landing spot for a toy or treat, with an arc preview before the toss
- Gravity powered throws with bouncing toys and treats; Miso runs over to investigate
- Tray menu for treats, toys, scritches, roaming, cursor play, and quit
- Cursor play follows beside the pointer; it never moves the pointer itself
- A native control panel for pace, roam frequency, mischief, route, idle antics, and more
- Settings stay saved on this computer; optionally start Miso when you sign in
- Right-click Miso for a quick desktop patrol; click her for scritches
- No account, external service, or runtime network connection required

Miso visits the usual desktop icon column as a playful visual gag. Desktop icon positions differ across operating systems, so Pixel Paws does not select or rearrange actual icons.

To open Miso's controls, choose **Open control panel…** from the tray menu. Her speed, roaming interval, mischief level, favorite patrol route, idle behaviors, visibility, and startup preference are all adjustable there.

To toss something, open the tray menu or control panel and choose **Toss a toy…** or **Toss a treat…**. Move the pointer to preview the arc, then click where you want it to land. Press `Esc` or right-click to cancel aiming.

## Run it

Install [Node.js](https://nodejs.org/) 20 or newer, then:

```bash
npm install
npm start
```

Miso appears near the lower-right corner. Find the Pixel Paws icon in your system tray for her controls. Choose **Quit Pixel Paws** from the tray menu to close the app.

## Make a desktop build

```bash
npm run dist
```

Installers are written to `dist/`. Electron Builder targets Windows, macOS, and Linux; build each target on its corresponding platform.

## Tech

Electron, HTML, CSS, and vanilla JavaScript. No remote assets or services are used. Miso's little needs and reactions are intentionally low-pressure and reset when the app closes.

## License

MIT — see [LICENSE](LICENSE).
