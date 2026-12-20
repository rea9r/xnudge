import { getState, onStateChanged, type State } from "../lib/storage";
import { resolveTheme } from "../lib/theme/resolve";
import { applyOverrides, clearOverrides } from "./overrides";

const MUTATION_DEBOUNCE_MS = 100;

let currentState: State | null = null;
let mutationTimer: number | null = null;

function apply(): void {
  if (!currentState) return;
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

void getState().then(update);
onStateChanged(update);

new MutationObserver(() => {
  if (mutationTimer !== null) return;
  mutationTimer = window.setTimeout(() => {
    mutationTimer = null;
    apply();
  }, MUTATION_DEBOUNCE_MS);
}).observe(document, {
  subtree: true,
  childList: true,
});

// X switches its theme by changing attributes on the root element
new MutationObserver(apply).observe(document.documentElement, {
  attributes: true,
});

// Stylesheets finish loading without a DOM mutation. Applying right away
// avoids painting a frame in X's own colors
document.addEventListener(
  "load",
  (event) => {
    if (event.target instanceof HTMLLinkElement) apply();
  },
  true,
);
