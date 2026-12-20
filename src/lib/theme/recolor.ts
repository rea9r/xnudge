import { contrast, luma, mix, parseHex, toHsl, type Rgba } from "./color";
import type { ThemeColors } from "./types";

export type Role = "surface" | "text" | "border";

/** The colors X itself is currently showing, which every other color is read against. */
export type Origin = {
  background: Rgba;
  brand: Rgba;
};

const WHITE: Rgba = { r: 1, g: 1, b: 1, a: 1 };
const BLACK: Rgba = { r: 0, g: 0, b: 0, a: 1 };

const MAX_NEUTRAL_SATURATION = 0.4;
const MAX_NEUTRAL_CHROMA = 0.025;
const MAX_BRAND_HUE_DISTANCE = 12;
const MIN_ON_BRAND_CONTRAST = 2.7;

/** Where each palette color sits between X's background (0) and its text (1). */
const RAMP: ReadonlyArray<readonly [number, keyof ThemeColors]> = [
  [0, "background"],
  [0.08, "modal"],
  [0.15, "border"],
  [0.2, "border"],
  [0.45, "textMuted"],
  [0.6, "textMuted"],
  [0.9, "text"],
  [1, "text"],
];

/**
 * Translates one of X's neutral colors into the palette. Colors are placed by
 * their position between X's background and text rather than by exact value, so
 * new shades land next to the ones they resemble. Returns null for colors that
 * carry their own meaning (red, green, ...).
 */
export function recolorNeutral(
  color: Rgba,
  role: Role,
  origin: Origin,
  colors: ThemeColors,
): Rgba | null {
  if (color.a === 0 || !isNeutral(color)) return null;
  const position = positionOf(color, origin);
  const solid = color.a >= 0.6;

  if (role === "border") return ramp(position * color.a, colors);

  // A surface near the text end is an inverted one, such as a primary button
  if (role === "surface" && solid && position >= 0.6) {
    const button = mix(
      parseHex(colors.background),
      parseHex(colors.buttonBg),
      Math.min(1, position / 0.9),
    );
    return { ...button, a: color.a };
  }
  if (role === "text" && solid && position < 0.25) {
    return { ...parseHex(colors.buttonText), a: color.a };
  }

  if (color.a < 1) {
    const end = position >= 0.5 ? colors.text : colors.background;
    return { ...parseHex(end), a: color.a };
  }
  return ramp(position, colors);
}

/**
 * Translates a tint of X's brand color. A tint is the brand moved toward the
 * background or the text, so the same move is applied to the link color.
 */
export function recolorBrand(color: Rgba, origin: Origin, colors: ThemeColors): Rgba | null {
  if (color.a === 0 || !isBrandTint(color, origin)) return null;
  const position = positionOf(color, origin);
  const brand = positionOf(origin.brand, origin);
  const link = { ...parseHex(colors.link), a: color.a };
  return position < brand
    ? mix(link, parseHex(colors.background), (brand - position) / brand)
    : mix(link, parseHex(colors.text), (position - brand) / (1 - brand));
}

/** Text color that stays readable on a surface painted with the link color. */
export function onBrand(colors: ThemeColors): Rgba {
  const link = parseHex(colors.link);
  return contrast(WHITE, link) >= MIN_ON_BRAND_CONTRAST ? WHITE : BLACK;
}

function ramp(position: number, colors: ThemeColors): Rgba {
  const next = Math.max(
    1,
    RAMP.findIndex(([stop]) => stop >= position),
  );
  const [fromStop, from] = RAMP[next - 1]!;
  const [toStop, to] = RAMP[next]!;
  return mix(
    parseHex(colors[from]),
    parseHex(colors[to]),
    (position - fromStop) / (toStop - fromStop),
  );
}

function positionOf(color: Rgba, { background }: Origin): number {
  const from = luma(background);
  const to = from < 0.5 ? 1 : 0;
  return Math.min(1, Math.max(0, (luma(color) - from) / (to - from)));
}

function isNeutral(color: Rgba): boolean {
  const { r, g, b } = color;
  return (
    Math.max(r, g, b) - Math.min(r, g, b) <= MAX_NEUTRAL_CHROMA ||
    toHsl(color).s <= MAX_NEUTRAL_SATURATION
  );
}

function isBrandTint(color: Rgba, { brand }: Origin): boolean {
  if (isNeutral(color)) return false;
  const distance = Math.abs(toHsl(color).h - toHsl(brand).h);
  return Math.min(distance, 360 - distance) <= MAX_BRAND_HUE_DISTANCE;
}
