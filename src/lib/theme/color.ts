const HEX_RE = /^#?([0-9a-fA-F]{6})$/;
const SRGB_RE = /^color\(srgb ([\d.e+-]+) ([\d.e+-]+) ([\d.e+-]+)(?: \/ ([\d.e+-]+))?\)$/;

/** sRGB color with every channel, alpha included, in the 0..1 range. */
export type Rgba = { r: number; g: number; b: number; a: number };

export function parseHex(hex: string): Rgba {
  const match = HEX_RE.exec(hex.trim());
  if (!match) {
    throw new Error(`Invalid hex color: ${hex}`);
  }
  const n = parseInt(match[1]!, 16);
  return {
    r: (n >> 16) / 255,
    g: ((n >> 8) & 255) / 255,
    b: (n & 255) / 255,
    a: 1,
  };
}

/** Parses the `color(srgb r g b / a)` form browsers compute for `color-mix(in srgb, ...)`. */
export function parseSrgb(input: string): Rgba | null {
  const match = SRGB_RE.exec(input.trim());
  if (!match) return null;
  const clamp = (v: string): number => Math.min(1, Math.max(0, parseFloat(v)));
  return {
    r: clamp(match[1]!),
    g: clamp(match[2]!),
    b: clamp(match[3]!),
    a: match[4] === undefined ? 1 : clamp(match[4]),
  };
}

/** Moves `from` toward `to` by `amount` (0..1), keeping the alpha of `from`. */
export function mix(from: Rgba, to: Rgba, amount: number): Rgba {
  const channel = (a: number, b: number): number => a + (b - a) * amount;
  return {
    r: channel(from.r, to.r),
    g: channel(from.g, to.g),
    b: channel(from.b, to.b),
    a: from.a,
  };
}

export function toCss({ r, g, b, a }: Rgba): string {
  const rgb = [r, g, b].map((v) => Math.round(v * 255)).join(", ");
  return a === 1 ? `rgb(${rgb})` : `rgba(${rgb}, ${+a.toFixed(3)})`;
}

/** Formats as the bare `H S% L%` triplet used by `hsl(var(--token))` palettes. */
export function toHslTriplet(color: Rgba): string {
  const { h, s, l } = toHsl(color);
  return `${Math.round(h)} ${Math.round(s * 100)}% ${Math.round(l * 100)}%`;
}

export function toHsl({ r, g, b }: Rgba): { h: number; s: number; l: number } {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const delta = max - min;
  const l = (max + min) / 2;
  if (delta === 0) return { h: 0, s: 0, l };

  const s = delta / (1 - Math.abs(2 * l - 1));
  let h: number;
  if (max === r) h = ((g - b) / delta) % 6;
  else if (max === g) h = (b - r) / delta + 2;
  else h = (r - g) / delta + 4;
  h *= 60;
  return { h: h < 0 ? h + 360 : h, s, l };
}

/** Perceived brightness (0..1) on gamma-encoded channels. */
export function luma({ r, g, b }: Rgba): number {
  return 0.299 * r + 0.587 * g + 0.114 * b;
}

/** WCAG contrast ratio between two opaque colors. */
export function contrast(a: Rgba, b: Rgba): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

function luminance({ r, g, b }: Rgba): number {
  const linear = (v: number): number => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
}
