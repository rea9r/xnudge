import type { ScrollState } from "../../lib/scroll/messages";
import {
  currentSpeed,
  dwellSeconds,
  flowPixelsPerSecond,
  type ScrollSettings,
} from "../../lib/scroll/pace";
import { isDialogOpen } from "./layers";
import {
  currentIndex,
  findPosts,
  isLinedUp,
  nextMove,
  readSpans,
  readView,
  unreadShare,
} from "./timeline";

export type Reader = {
  readonly state: ScrollState;
  /** Starts, pauses, or resumes. */
  toggle: () => void;
  stop: () => void;
  configure: (settings: ScrollSettings) => void;
  /** Continues right away instead of waiting for the user to settle. */
  release: () => void;
};

export type ReaderEvents = {
  onState: (state: ScrollState) => void;
  /** How much of the stay on the current post has passed, from 0 to 1. */
  onProgress: (progress: number) => void;
  /** Whether an interaction belongs to the extension's own controls. */
  ignores: (event: Event) => boolean;
};

const RESUME_AFTER_MS = { step: 3000, flow: 1000 };
// Long enough to move the pointer away after pressing play
const POINTER_GRACE_MS = 2000;
const SCROLL_EASING = 8;
const MAX_FRAME_SECONDS = 0.1;
const BUSY_CHECK_MS = 250;
const AWAY_CHECK_MS = 250;

const TOUCH_EVENTS = [
  "pointermove",
  "pointerdown",
  "pointerup",
  "pointercancel",
  "wheel",
  "keydown",
  "touchmove",
] as const;
const MODIFIER_KEYS = ["Meta", "Control", "Alt", "Shift"];

export function createReader(settings: ScrollSettings, events: ReaderEvents): Reader {
  let state: ScrollState = "off";
  let frame = 0;
  let lastFrame = 0;
  let playedAt = -Infinity;
  let touchedAt = -Infinity;
  let pointer: string | null = null;
  let pressed = false;
  let busy = false;
  let busyCheckedAt = -Infinity;

  /** The page being read. Elsewhere, reading is paused until the user comes back or resumes. */
  let page = "";
  let pausedByLeaving = false;
  let awayTimer: number | undefined;

  let waited = 0;
  let dwell: number | null = null;
  let remaining = 0;
  /** The post being brought to the top, if any. */
  let target: HTMLElement | null = null;
  /** How far the last move went, or Infinity when the user may have scrolled since. */
  let moved = Infinity;
  /** Whether to bring a post to the top first, instead of staying wherever the page is. */
  let liningUp = false;

  const setState = (next: ScrollState): void => {
    if (next === state) return;
    state = next;
    events.onState(next);
  };

  const resetStep = (): void => {
    waited = 0;
    dwell = null;
    remaining = 0;
    target = null;
    moved = Infinity;
    events.onProgress(0);
  };

  const halt = (): void => {
    cancelAnimationFrame(frame);
    window.clearTimeout(awayTimer);
  };

  const tick = (now: number): void => {
    if (currentPage() !== page) {
      if (!pausedByLeaving) {
        pausedByLeaving = true;
        resetStep();
        setState("paused");
      }
      awayTimer = window.setTimeout(() => tick(performance.now()), AWAY_CHECK_MS);
      return;
    }
    if (pausedByLeaving) {
      pausedByLeaving = false;
      touchedAt = now;
    }
    frame = requestAnimationFrame(tick);
    const seconds = Math.min(MAX_FRAME_SECONDS, (now - lastFrame) / 1000);
    lastFrame = now;

    if (now - busyCheckedAt > BUSY_CHECK_MS) {
      busy = isUserBusy() || (settings.mode === "step" && findPosts().length === 0);
      busyCheckedAt = now;
    }
    const waiting = busy || pressed || now - touchedAt < RESUME_AFTER_MS[settings.mode];
    setState(waiting ? "waiting" : "playing");

    const midMove = settings.mode === "step" && Math.abs(remaining) >= devicePixel();
    // Stopping halfway would leave a post cut off
    if (waiting && (busy || pressed || !midMove)) return;
    if (settings.mode === "flow") flow(seconds);
    else step(seconds);
  };

  const flow = (seconds: number): void => {
    remaining += flowPixelsPerSecond(currentSpeed(settings)) * seconds;
    remaining -= scrollByDevicePixels(remaining);
  };

  const step = (seconds: number): void => {
    if (target) remaining = distanceToTop(target) ?? remaining;
    if (Math.abs(remaining) >= devicePixel()) {
      const before = scrollY;
      const eased = remaining * Math.min(1, seconds * SCROLL_EASING);
      const distance = Math.max(devicePixel(), Math.abs(eased));
      remaining -= scrollByDevicePixels(Math.sign(remaining) * distance);
      if (scrollY === before) {
        // The end of the page, which may come before the post gets to the top
        target = null;
        remaining = 0;
      }
      return;
    }
    target = null;
    if (!liningUp) {
      dwell ??= measureDwell(currentSpeed(settings), moved);
      waited += seconds;
      events.onProgress(Math.min(1, waited / dwell));
      if (waited < dwell) return;
    }

    const posts = findPosts();
    const spans = readSpans(posts);
    const view = readView(posts);
    const alreadyThere = liningUp && isLinedUp(spans, view);
    liningUp = false;
    resetStep();
    if (alreadyThere) return;
    const move = nextMove(spans, view);
    if (!move) return;
    remaining = move.distance;
    moved = Math.abs(remaining);
    if (move.post !== null) target = posts[move.post] ?? null;
  };

  const onTouch = (event: Event): void => {
    if (!event.isTrusted) return;
    const ignored = events.ignores(event);
    if (event instanceof PointerEvent) pressed = !ignored && event.buttons !== 0;
    if (ignored) return;
    const now = performance.now();
    if (event instanceof KeyboardEvent && MODIFIER_KEYS.includes(event.key)) return;
    if (event instanceof PointerEvent && event.type === "pointermove") {
      // Scrolling under a resting pointer also reports a move, at the same position
      const position = `${event.screenX},${event.screenY}`;
      const displaced = pointer !== null && pointer !== position;
      pointer = position;
      if (!displaced || now - playedAt < POINTER_GRACE_MS) return;
      // A steady flow has no stop to hold on to, so only dragging holds it
      if (settings.mode === "flow" && event.buttons === 0) return;
    } else if (!(event instanceof PointerEvent)) {
      // The user may have scrolled, so what is at the top gets a full stay
      liningUp = false;
      resetStep();
    }
    touchedAt = now;
  };

  const play = (): void => {
    if (state === "off") {
      for (const type of TOUCH_EVENTS) {
        window.addEventListener(type, onTouch, { capture: true, passive: true });
      }
    }
    page = currentPage();
    pausedByLeaving = false;
    pressed = false;
    playedAt = performance.now();
    touchedAt = -Infinity;
    busyCheckedAt = -Infinity;
    resetStep();
    liningUp = true;
    // A field that merely kept the focus shouldn't hold up what was just asked for
    focusedField()?.blur();
    setState("playing");
    halt();
    lastFrame = performance.now();
    frame = requestAnimationFrame(tick);
  };

  const pause = (): void => {
    halt();
    setState("paused");
  };

  return {
    get state() {
      return state;
    },
    toggle() {
      if (state === "playing" || state === "waiting") pause();
      else play();
    },
    stop() {
      halt();
      for (const type of TOUCH_EVENTS) window.removeEventListener(type, onTouch, true);
      resetStep();
      setState("off");
    },
    configure(next) {
      if (next.mode !== settings.mode) {
        resetStep();
        liningUp = true;
      }
      dwell = null;
      settings = next;
    },
    release() {
      touchedAt = -Infinity;
    },
  };
}

/** The same page can show different posts depending on what was searched for. */
function currentPage(): string {
  return `${location.pathname} ${new URLSearchParams(location.search).get("q") ?? ""}`;
}

/** The smallest distance Chrome scrolls by, which is not 1 when the page is zoomed. */
function devicePixel(): number {
  return 1 / devicePixelRatio;
}

/** Scrolls by as many device pixels as fit in `distance`, and returns how far the page went. */
function scrollByDevicePixels(distance: number): number {
  // Rounding errors would otherwise turn exactly one pixel into none
  const top = Math.trunc(distance * devicePixelRatio + Math.sign(distance) * 0.001) * devicePixel();
  if (top === 0) return 0;
  const before = scrollY;
  window.scrollBy({ top, behavior: "instant" });
  // At the end of the page the distance is dropped, or it would add up to a jump later
  return scrollY - before || top;
}

/** Measured anew while moving, as headers can appear and images can load on the way. */
function distanceToTop(post: HTMLElement): number | null {
  const posts = findPosts();
  const span = readSpans(posts)[posts.indexOf(post)];
  return span ? span.top - readView(posts).top : null;
}

function measureDwell(speed: number, moved: number): number {
  const posts = findPosts();
  const spans = readSpans(posts);
  const view = readView(posts);
  const index = Math.max(0, currentIndex(spans, view));
  const post = posts[index];
  const characters = (post?.innerText.length ?? 0) * unreadShare(spans[index], view, moved);
  const hasMedia = post?.querySelector("video, img[src*='/media/']") != null;
  return dwellSeconds(speed, characters, hasMedia);
}

function isUserBusy(): boolean {
  return (
    focusedField() !== null ||
    isDialogOpen() ||
    document.fullscreenElement !== null ||
    // X autoplays muted videos all the time, so only audible ones count
    Array.from(document.querySelectorAll("video")).some(isAudible)
  );
}

function isAudible(video: HTMLVideoElement & { webkitAudioDecodedByteCount?: number }): boolean {
  // Animated images are videos that have no sound even when they aren't muted
  const hasSound = video.webkitAudioDecodedByteCount !== 0;
  return !video.paused && !video.muted && video.volume > 0 && hasSound;
}

function focusedField(): HTMLElement | null {
  const focused = document.activeElement;
  return focused instanceof HTMLElement &&
    (focused.isContentEditable || focused.matches("input, textarea"))
    ? focused
    : null;
}
