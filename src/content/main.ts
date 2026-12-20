import { connectState, type State } from "../lib/storage";
import { resolveTheme } from "../lib/theme/resolve";
import { applyOverrides, clearOverrides, disableLeftovers } from "./overrides";
import { createAutoScroll } from "./scroll";

const MUTATION_DEBOUNCE_MS = 100;
const TAKEOVER_EVENT = "xnudge:takeover";
const ALIVE_CHECK_MS = 1000;

// After an update, the previous version's script is still running in open tabs
document.dispatchEvent(new Event(TAKEOVER_EVENT));
disableLeftovers();
const retirement = new AbortController();
const { signal } = retirement;
document.addEventListener(TAKEOVER_EVENT, () => retirement.abort(), { signal });

// Turning the extension off or removing it leaves this script running without its settings
const aliveTimer = window.setInterval(() => {
  if (!chrome.runtime?.id) retirement.abort();
}, ALIVE_CHECK_MS);

let currentState: State | null = null;
let mutationTimer: number | null = null;

function apply(): void {
  if (!currentState || signal.aborted) return;
  const theme = currentState.enabled
    ? resolveTheme(currentState.presetId, currentState.customColors)
    : undefined;
  if (theme) applyOverrides(theme.colors);
  else clearOverrides();
}

function update(state: State): void {
  currentState = state;
  apply();
}

let updateAutoScroll: ((state: State) => void) | undefined;
const { edit, flush } = connectState((state) => {
  update(state);
  updateAutoScroll ??= createAutoScroll(state, (scroll) => edit({ scroll }), signal);
  updateAutoScroll(state);
});
window.addEventListener("pagehide", flush, { signal });

const pageObserver = new MutationObserver(() => {
  if (mutationTimer !== null) return;
  mutationTimer = window.setTimeout(() => {
    mutationTimer = null;
    apply();
  }, MUTATION_DEBOUNCE_MS);
});
pageObserver.observe(document, {
  subtree: true,
  childList: true,
});

// X switches its theme by changing attributes on the root element
const themeObserver = new MutationObserver(apply);
themeObserver.observe(document.documentElement, {
  attributes: true,
});

// Stylesheets finish loading without a DOM mutation. Applying right away
// avoids painting a frame in X's own colors
document.addEventListener(
  "load",
  (event) => {
    if (event.target instanceof HTMLLinkElement) apply();
  },
  { capture: true, signal },
);

signal.addEventListener("abort", () => {
  window.clearInterval(aliveTimer);
  pageObserver.disconnect();
  themeObserver.disconnect();
  clearOverrides();
});
