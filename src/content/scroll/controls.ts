import type { ScrollState } from "../../lib/scroll/messages";
import { currentSpeed, formatSpeed, type ScrollSettings } from "../../lib/scroll/pace";
import type { ThemeColors } from "../../lib/theme/types";
import { createObstacleFinder, isDialogOpen } from "./layers";
import { findSpot } from "./placement";
import { findPosts } from "./timeline";

// At rest only the round button shows. Pointing at it or focusing it opens the pill to
// both sides, with the button staying in place under the pointer.
const STYLE = `
  .root {
    position: fixed; z-index: 2147483647;
    width: 44px; height: 44px; margin-left: -22px;
    color: var(--text); font: 500 12px/1 system-ui, sans-serif;
    transition: bottom 0.2s ease, opacity 0.15s ease, scale 0.15s ease;
  }
  .pill {
    position: absolute; inset: 0; border-radius: 22px;
    background: var(--surface); border: 1px solid var(--line);
    box-shadow: 0 4px 16px rgba(0, 0, 0, 0.24);
    transition: inset 0.18s ease;
  }
  .side {
    position: absolute; top: 4px; opacity: 0; visibility: hidden; transition: opacity 0.12s ease, visibility 0.12s;
  }
  .slower { right: 100%; }
  .faster { left: 100%; }
  output {
    position: absolute; inset: 0; display: grid; place-items: center; pointer-events: none;
    font-variant-numeric: tabular-nums; opacity: 0;
  }
  output, .main .icon { transition: opacity 0.12s ease; }
  .adjusted output { opacity: 1; }
  .adjusted .main .icon { opacity: 0; }
  button {
    display: grid; place-items: center; width: 36px; height: 36px; margin: 0 2px; padding: 0;
    border: 0; border-radius: 50%; background: none; color: inherit; cursor: pointer;
  }
  .side:hover { background: var(--hover); }
  button:focus-visible { outline: 2px solid var(--accent); outline-offset: -2px; }
  .main { position: absolute; inset: 0; width: 44px; height: 44px; margin: 0; }
  svg { pointer-events: none; grid-area: 1 / 1; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
  .main .icon { width: 20px; height: 20px; }
  .play { fill: currentColor; }

  .ring { width: 44px; height: 44px; stroke-linecap: butt; transition: opacity 0.12s ease; }
  .track { stroke: var(--line); }
  .arc { stroke: var(--accent); }
  .root:not([data-state=playing]) .arc, .root:is([data-state=off], [data-state=paused]) .ring { opacity: 0; }

  .root:is([data-state=off], [data-state=paused]):not(:hover, .noticed, :has(:focus-visible)) { opacity: 0.85; scale: 0.85; }
  .root:is(:hover, :has(:focus-visible)) {
    .pill { inset: 0 -40px; }
    .side { opacity: 1; visibility: visible; transition-delay: 0.06s; }
    .ring { opacity: 0; }
  }

  .noticed .pill { border-color: var(--accent); animation: notice 1s ease-out 2; }
  @keyframes notice {
    from { box-shadow: 0 0 0 0 var(--accent); }
    to { box-shadow: 0 0 0 16px transparent; }
  }
  @media (prefers-reduced-motion: reduce) { * { transition: none !important; animation: none !important; } }
`;

const ICONS = {
  pause: "M6 4v8M10 4v8",
  play: "M5.5 3.5v9l7-4.5z",
  slower: "M4 8h8",
  faster: "M4 8h8M8 4v8",
};

const STATE_LABELS: Record<ScrollState, string> = {
  off: "",
  playing: "Auto-scroll is on",
  waiting: "Auto-scroll is waiting for you",
  paused: "Auto-scroll is paused",
};

const RING_LENGTH = 100;
// What these do on a focused button, rather than to the page
const BUTTON_KEYS = ["Enter", " ", "Tab"];
const REFRESH_INTERVAL_MS = 500;
const NOTICE_MS = 2000;
const ADJUSTED_MS = 1000;

export type ControlActions = {
  onToggle: () => void;
  onSpeed: (speed: number) => void;
};

export type Controls = {
  setState: (state: ScrollState) => void;
  setProgress: (progress: number) => void;
  setSettings: (settings: ScrollSettings) => void;
  setColors: (colors: ThemeColors) => void;
  owns: (event: Event) => boolean;
  destroy: () => void;
};

/** The floating button on the page, there as long as auto-scroll is enabled. */
export function createControls({ onToggle, onSpeed }: ControlActions): Controls {
  let speed = 0;
  let shown: boolean | null = null;
  let noticeTimer: number | undefined;
  let adjustedTimer: number | undefined;
  let state: ScrollState = "off";
  let timer: number | undefined;
  let idle = 0;

  const host = document.createElement("div");
  // A shadow root keeps X's styles out, and these out of X
  const shadow = host.attachShadow({ mode: "closed" });
  const style = document.createElement("style");
  style.textContent = STYLE;

  const main = button("main", onToggle);
  const circle = "M22 2a20 20 0 1 1 0 40a20 20 0 1 1 0-40";
  const ring = svg("ring", "0 0 44 44", circle, circle);
  const [track, arc] = ring.children as unknown as [Element, Element];
  track.setAttribute("class", "track");
  arc.setAttribute("class", "arc");
  arc.setAttribute("pathLength", String(RING_LENGTH));

  const adjust = (change: number): void => {
    onSpeed(speed + change);
    // The speed takes the place of the icon for a moment, so both sides stay even
    window.clearTimeout(adjustedTimer);
    root.classList.add("adjusted");
    adjustedTimer = window.setTimeout(() => root.classList.remove("adjusted"), ADJUSTED_MS);
  };
  const slower = button("side slower", () => adjust(-1));
  const faster = button("side faster", () => adjust(1));
  setIcon(slower, "slower", "Slower");
  setIcon(faster, "faster", "Faster");
  const pace = document.createElement("output");

  const status = element("span", "");
  status.setAttribute("role", "status");
  status.style.cssText =
    "position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)";

  const root = element("div", "root");
  root.append(element("div", "pill"), slower, main, faster, pace, status);
  shadow.append(style, root);

  const refresh = (): void => {
    const noticed = root.classList.contains("noticed");
    const useful = state !== "off" || noticed || findPosts().length > 0;
    if (!shown || !useful || isDialogOpen()) {
      host.remove();
      return;
    }
    if (!host.isConnected) document.documentElement.append(host);
    // Moving it away from under the pointer would cause a wrong click
    if (root.matches(":hover")) return;
    const { clientWidth: width, clientHeight: height } = document.documentElement;
    const spot = findSpot({ width, height }, createObstacleFinder(host));
    root.style.left = `${spot.x}px`;
    root.style.bottom = `${spot.bottom}px`;
  };

  const unwatch = (): void => {
    window.clearInterval(timer);
    window.cancelIdleCallback(idle);
  };

  // X moves things around without telling, so the place is checked again now and then.
  // Measuring the page takes a while, so it's left for when no frame is due
  const watch = (): void => {
    unwatch();
    refresh();
    if (!shown) return;
    timer = window.setInterval(() => {
      window.cancelIdleCallback(idle);
      idle = window.requestIdleCallback(refresh, { timeout: REFRESH_INTERVAL_MS / 2 });
    }, REFRESH_INTERVAL_MS);
  };

  /** Draws the eye to the button, as what was just pressed is elsewhere on the screen. */
  const notice = (): void => {
    window.clearTimeout(noticeTimer);
    root.classList.add("noticed");
    noticeTimer = window.setTimeout(() => root.classList.remove("noticed"), NOTICE_MS);
  };

  const showState = (): void => {
    if (state === "off") setIcon(main, "play", "Start auto-scroll");
    else if (state === "paused") setIcon(main, "play", "Resume");
    else setIcon(main, "pause", "Pause");
    main.prepend(ring);
    root.dataset.state = state;
    status.textContent = STATE_LABELS[state];
  };
  showState();

  return {
    setState(next) {
      if (state === "off" && next !== "off") notice();
      state = next;
      showState();
      watch();
    },
    setProgress(progress) {
      arc.setAttribute("stroke-dasharray", `${progress * RING_LENGTH} ${RING_LENGTH}`);
    },
    setSettings(settings) {
      speed = currentSpeed(settings);
      pace.value = formatSpeed(speed);
      if (shown === settings.enabled) return;
      if (shown === false) notice();
      shown = settings.enabled;
      watch();
    },
    setColors(colors) {
      const variables = {
        "--surface": colors.modal,
        "--line": `color-mix(in srgb, ${colors.text} 30%, ${colors.modal})`,
        "--text": colors.text,
        "--accent": colors.link,
        "--hover": `color-mix(in srgb, ${colors.text} 12%, transparent)`,
      };
      for (const [name, value] of Object.entries(variables)) root.style.setProperty(name, value);
    },
    owns: (event) =>
      event.target === host &&
      (event instanceof PointerEvent ||
        (event instanceof KeyboardEvent && BUTTON_KEYS.includes(event.key))),
    destroy() {
      unwatch();
      window.clearTimeout(noticeTimer);
      window.clearTimeout(adjustedTimer);
      host.remove();
    },
  };
}

function element(tag: string, className: string): HTMLElement {
  const created = document.createElement(tag);
  created.className = className;
  return created;
}

function button(className: string, onClick: () => void): HTMLButtonElement {
  const created = document.createElement("button");
  created.type = "button";
  created.className = className;
  created.addEventListener("click", onClick);
  return created;
}

function setIcon(target: HTMLButtonElement, name: keyof typeof ICONS, label: string): void {
  const icon = svg(`icon ${name}`, "0 0 16 16", ICONS[name]);
  icon.setAttribute("width", "16");
  icon.setAttribute("height", "16");
  target.replaceChildren(icon);
  target.ariaLabel = target.title = label;
}

function svg(className: string, viewBox: string, ...paths: string[]): SVGSVGElement {
  const created = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  created.setAttribute("class", className);
  created.setAttribute("viewBox", viewBox);
  created.setAttribute("aria-hidden", "true");
  for (const d of paths) {
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("d", d);
    created.append(path);
  }
  return created;
}
