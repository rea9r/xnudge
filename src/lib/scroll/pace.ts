export type ScrollMode = "flow" | "step";

export type ScrollSettings = {
  /** Whether it's there to use at all. Until it is, nothing of it shows on the page. */
  enabled: boolean;
  mode: ScrollMode;
  /** Kept per mode, because a comfortable speed for one says little about the other. */
  speeds: Record<ScrollMode, number>;
};

export const MIN_SPEED = 1;
export const MAX_SPEED = 10;
const DEFAULT_SPEED = 5;
export const DEFAULT_SCROLL: ScrollSettings = {
  enabled: false,
  mode: "flow",
  speeds: { flow: DEFAULT_SPEED, step: DEFAULT_SPEED },
};

const MAX_READING_SECONDS = 25;
const DEFAULT_FLOW = 34;
const RATE_STEP = 1.25;

/** Seconds to stay on a post: longer for long posts, and for images and videos. */
export function dwellSeconds(speed: number, characters: number, hasMedia: boolean): number {
  const reading = 1.5 + characters * 0.06 + (hasMedia ? 1.5 : 0);
  return Math.min(MAX_READING_SECONDS, reading) / rate(speed);
}

export function flowPixelsPerSecond(speed: number): number {
  return DEFAULT_FLOW * rate(speed);
}

export function formatSpeed(speed: number): string {
  return `${rate(speed).toFixed(1)}×`;
}

export function currentSpeed({ mode, speeds }: ScrollSettings): number {
  return speeds[mode];
}

export function withSpeed(settings: ScrollSettings, speed: number): ScrollSettings {
  const clamped = Math.min(MAX_SPEED, Math.max(MIN_SPEED, speed));
  return { ...settings, speeds: { ...settings.speeds, [settings.mode]: clamped } };
}

/** How many times faster than the default. */
function rate(speed: number): number {
  return RATE_STEP ** (speed - DEFAULT_SPEED);
}
