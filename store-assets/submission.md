# Store submission

Answers to Chrome Web Store policy questions: single purpose, permission justifications, category, and privacy practices. Pair with `description.md` for the public listing copy.

## Single purpose

xnudge has one purpose: to make x.com (Twitter) more comfortable to read. It overrides the colors, and scrolls the timeline at the user's reading pace when asked to. Every feature serves that single function.

## Permission justifications

### `storage`

Used to persist the user's theme preference — whether the override is enabled, the active preset, and the custom palette colors — and whether auto-scroll is on, its mode, and its speeds. The values stay in Chrome's `storage.sync` and are never sent anywhere.

### `scripting`

Used to add the extension's own bundled content script to an X tab that was already open when the extension was installed, updated, or turned back on, so the user doesn't have to reload it.

### Host permission: `*://*.x.com/*`, `*://*.twitter.com/*`

Required to inject the theme stylesheet into x.com and twitter.com pages. It is also used to scroll the timeline when the user starts auto-scroll. Without this permission the extension cannot do either.

## Category

Functionality & UI. (Modifies how a website looks. The "Themes" category is for browser-wide themes, not page recolor extensions.)

## Privacy practices

- **Data collected**: none.
- **Data sold or shared with third parties**: no.
- **Data used or transferred for purposes unrelated to the item's core functionality**: no.
- **Use of remote code**: no — all code is bundled in the package.

The user's theme preferences (toggle state, active preset, custom palette colors) and auto-scroll preferences (on or off, mode, speeds) are stored locally via Chrome's `storage.sync` and never leave the browser except as part of Chrome's own sync.
