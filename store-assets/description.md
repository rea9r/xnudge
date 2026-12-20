# Store description

Drafts for the Chrome Web Store listing.

## Title (max 75 chars)

xnudge — Theme overrides for X (Twitter)

## Short description (max 132 chars)

Read X (Twitter) comfortably: curated themes, and auto-scroll at your own pace. Lightweight and private.

## Detailed description

xnudge makes X (Twitter) more comfortable to read, with curated themes and hands-free scrolling.

**Features**

- Curated presets — Dim navy (the classic), Lights Out (pure black, OLED-friendly), Sepia (warm cream), Forest (deep green), Lavender (soft purple on white), Frost (cool blue on white).
- Custom palette — pick your own background, text, link, and button colors. Syncs across your devices.
- Auto-scroll — keeps the timeline moving while your hands are busy, either continuously or post by post, at the speed you choose. It makes way when you use the page. Off by default.
- Themes and auto-scroll each have their own switch in the toolbar popup.
- Follows X's frequent UI changes, so the theme keeps up when X renames or restyles its components.
- No accounts, no tracking, no servers — settings stay in your browser via Chrome's storage.sync.

**How it works**

xnudge finds the colors X uses for its own theme, translates them to the palette you picked, and overrides them with a single stylesheet. It checks again as the page changes. Auto-scroll finds the posts on the page and scrolls the window for you, only after you press play.

**Privacy**

xnudge does not collect, store, or transmit any personal information. It only stores your theme and auto-scroll preferences using Chrome's storage.sync API.

Full privacy policy: https://github.com/rea9r/xnudge/blob/main/PRIVACY_POLICY.md

**Permissions**

- `storage`: to remember your theme and auto-scroll preferences.
- `scripting`: to start working in X tabs that were already open when xnudge was installed, updated, or turned back on.
- Host permissions on `x.com` and `twitter.com`: to apply the theme and scroll the timeline on those sites.

**Source code**

xnudge is open source: https://github.com/rea9r/xnudge
