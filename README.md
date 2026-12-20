<img src="icons/icon-128.png" alt="xnudge" width="64" align="right" />

# xnudge

Chrome extension to nudge X (Twitter) into a more comfortable look.

[Install from the Chrome Web Store](https://chromewebstore.google.com/detail/xnudge/hjbnpdlgmndnlpnobpdpkaalblehbemg)

![xnudge popup with auto-scroll and theme presets](store-assets/screenshots/screenshot-options.png)

## What it does

- **Theme overrides** — repaint background, modals, borders, text, and links from a single curated palette.
- **Presets** — built-in palettes selectable from the popup, so you don't re-pick colors every time.
- **Custom palette** — pick your own colors when none of the presets fit.
- **Resilient to UI changes** — keeps working when X tweaks its layout, instead of breaking on every release.
- **Auto-scroll** — moves the timeline along at your reading pace while your hands are busy elsewhere.

### Auto-scroll

Auto-scroll is off at first, and nothing of it shows on X. Turn it on in the popup, then press play there or on the small button that appears at the bottom of the page. **Continuous** keeps scrolling at a steady speed. **Post by post** stops at each post, longer for long posts and for images and videos.

Click the button again to pause, and point at it to change the speed. Turning auto-scroll off in the popup stops it and takes the button away. The button finds a place clear of whatever X keeps fixed on the screen.

**Continuous** keeps going while you move the mouse, and waits only a second after you scroll, click, or type. **Post by post** waits while you do any of these, and continues 3 seconds after you stop. Both also wait while you write, have a dialog open, or play a video with sound. Opening a post or another page pauses auto-scroll; it continues when you come back. Chrome may stop drawing a window that is fully covered, so keep part of X visible.

X's [automation rules](https://help.x.com/en/rules-and-policies/x-automation) restrict scripting the site, so use auto-scroll at your own discretion.

## How it works

xnudge doesn't keep a list of X's class names, variable names, or color values. On each page it:

1. **Finds where X defines its theme colors.** If the page's stylesheets switch values between dark and light, those are the theme colors, and anything that stays the same in both (such as text over photos) is left alone. If they don't, the colors written directly into classes and inline styles are used instead.
2. **Translates each color.** Neutral colors are placed by where they sit between X's background and its text, then read off the same position in the palette. Tints of X's brand color become tints of the link color. Other hues keep their meaning and stay as they are.
3. **Overrides those definitions** in a single stylesheet, so every element using them follows.

The code is in `src/content/sources.ts` (reading the page), `src/content/theme-colors.ts` (step 1), and `src/lib/theme/recolor.ts` (step 2).

Auto-scroll finds posts by their `article` elements and the visible area by whatever sticks to the top of the page, so it doesn't depend on class names either. The code is in `src/content/scroll/`.

## Development

```bash
npm install
npm run dev       # Vite dev server with HMR via @crxjs/vite-plugin
npm run build     # production build to dist/ (also writes xnudge.zip for the Web Store)
npm run typecheck
npm run lint
npm run format
```

### Loading the unpacked extension

1. Run `npm run build` (or `npm run dev`).
2. Open `chrome://extensions` and turn on **Developer mode**.
3. Click **Load unpacked** and select the `dist/` folder.

## License

TBD.
