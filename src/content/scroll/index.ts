import type { ScrollRequest, ScrollStatus } from "../../lib/scroll/messages";
import { currentSpeed, withSpeed, type ScrollSettings } from "../../lib/scroll/pace";
import type { State } from "../../lib/storage";
import { resolveUiColors } from "../../lib/theme/resolve";
import { createControls } from "./controls";
import { createReader } from "./reader";

/** Sets up auto-scroll, idle until asked to play. Returns a function that applies new settings. */
export function createAutoScroll(
  initial: State,
  onChange: (scroll: ScrollSettings) => void,
  signal: AbortSignal,
): (state: State) => void {
  let settings = initial.scroll;

  const controls = createControls({
    onToggle: () => reader.toggle(),
    onSpeed: (speed) => {
      reader.release();
      onChange(withSpeed(settings, speed));
    },
  });
  const reader = createReader(settings, {
    onState: controls.setState,
    onProgress: controls.setProgress,
    ignores: controls.owns,
  });

  chrome.runtime.onMessage.addListener((request: ScrollRequest, _sender, respond) => {
    if (signal.aborted) return;
    if (request === "scroll:toggle") reader.toggle();
    respond({ state: reader.state } satisfies ScrollStatus);
  });

  signal.addEventListener("abort", () => {
    reader.stop();
    controls.destroy();
  });

  const configure = (next: ScrollSettings): void => {
    // Changing the theme, for example, shouldn't restart the stay on the current post
    if (next.mode !== settings.mode || currentSpeed(next) !== currentSpeed(settings))
      reader.configure(next);
    settings = next;
    if (!next.enabled) reader.stop();
    controls.setSettings(next);
  };

  const apply = (state: State): void => {
    configure(state.scroll);
    controls.setColors(resolveUiColors(state.enabled, state.presetId, state.customColors));
  };
  apply(initial);
  return apply;
}
