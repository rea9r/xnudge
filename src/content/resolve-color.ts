import { parseSrgb, type Rgba } from "../lib/theme/color";

const context = new OffscreenCanvas(1, 1).getContext("2d")!;
const cache = new Map<string, Rgba | null>();

/** Lets the browser evaluate CSS color syntax, so any notation X uses is understood. */
export function resolveColor(value: string): Rgba | null {
  const cached = cache.get(value);
  if (cached !== undefined) return cached;

  // `currentcolor` needs an element to mean anything, and a canvas reads it as black
  const color = /currentcolor/i.test(value) ? null : evaluate(value);
  cache.set(value, color);
  return color;
}

function evaluate(value: string): Rgba | null {
  // An invalid assignment is ignored, which leaves a hex value that parseSrgb rejects
  context.fillStyle = "#000000";
  // Mixing with nothing makes every notation serialize as `color(srgb ...)`
  context.fillStyle = `color-mix(in srgb, ${value} 100%, transparent 0%)`;
  return parseSrgb(context.fillStyle);
}
