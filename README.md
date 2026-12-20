<img src="icons/icon-128.png" alt="xnudge" width="64" align="right" />

# xnudge

Chrome extension to nudge X (Twitter) into a more comfortable look.

[Install from the Chrome Web Store](https://chromewebstore.google.com/detail/xnudge/hjbnpdlgmndnlpnobpdpkaalblehbemg)

![xnudge popup with theme presets](store-assets/screenshots/screenshot-options.png)

## What it does

- **Theme overrides** — repaint background, modals, borders, text, and links from a single curated palette.
- **Presets** — built-in palettes selectable from the popup, so you don't re-pick colors every time.
- **Custom palette** — pick your own colors when none of the presets fit.
- **Resilient to UI changes** — keeps working when X tweaks its layout, instead of breaking on every release.

## How it works

xnudge doesn't keep a list of X's class names, variable names, or color values. On each page it:

1. **Finds where X defines its theme colors.** If the page's stylesheets switch values between dark and light, those are the theme colors, and anything that stays the same in both (such as text over photos) is left alone. If they don't, the colors written directly into classes and inline styles are used instead.
2. **Translates each color.** Neutral colors are placed by where they sit between X's background and its text, then read off the same position in the palette. Tints of X's brand color become tints of the link color. Other hues keep their meaning and stay as they are.
3. **Overrides those definitions** in a single stylesheet, so every element using them follows.

The code is in `src/content/sources.ts` (reading the page), `src/content/theme-colors.ts` (step 1), and `src/lib/theme/recolor.ts` (step 2).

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
