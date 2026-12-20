# Store description

Drafts for the Chrome Web Store listing.

## Title (max 75 chars)

xnudge — Theme overrides for X (Twitter)

## Short description (max 132 chars)

Read X (Twitter) comfortably: curated themes, and auto-scroll at your own pace. Lightweight and private.

## Detailed description

xnudge nudges X (Twitter) into a more comfortable look with curated themes and hands-free scrolling.

**Features**

- One-click toggle from the toolbar popup.
- Curated presets — Dim navy (the classic), Lights Out (pure black, OLED-friendly), Sepia (warm cream), Forest (deep green).
- Custom palette — pick your own background, text, link, and button colors. Syncs across your devices.
- Dynamic detection that follows X's frequent UI changes, so the theme keeps up when X renames or restyles its components.
- Auto-scroll — move the timeline continuously or post by post, at the speed you read. It makes way when you use the page.
- No accounts, no tracking, no servers — settings stay in your browser via Chrome's storage.sync.

**How it works**

xnudge injects a stylesheet into x.com (and twitter.com) that overrides background, modal, border, text, and link colors using the active preset. It also scans the page's stylesheets on load and as the DOM evolves, applying matching overrides to dynamically-named classes.

**Privacy**

xnudge does not collect, store, or transmit any personal information. It only stores your theme and auto-scroll preferences using Chrome's storage.sync API.

Full privacy policy: https://github.com/rea9r/xnudge/blob/main/PRIVACY_POLICY.md

**Permissions**

- `storage`: to remember your theme and auto-scroll preferences.
- `scripting`: to start working in X tabs that were already open when xnudge was installed, updated, or turned back on.
- Host permissions on `x.com` and `twitter.com`: to inject the theme stylesheet and scroll the timeline.

**Source code**

xnudge is open source: https://github.com/rea9r/xnudge
