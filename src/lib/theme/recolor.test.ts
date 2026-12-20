import { describe, expect, it } from "vitest";
import { parseHex, toCss, type Rgba } from "./color";
import { forest, sepia } from "./presets";
import { onBrand, recolorBrand, recolorNeutral, type Origin, type Role } from "./recolor";

const colors = sepia.colors;
const brand = parseHex("#1D9BF0");
const dark: Origin = { background: parseHex("#000000"), brand };
const light: Origin = { background: parseHex("#FFFFFF"), brand };

const css = (color: Rgba | null): string | null => color && toCss(color);
const hex = (value: string): string => toCss(parseHex(value));
const neutral = (value: string, role: Role, { alpha = 1, origin = dark } = {}): string | null =>
  css(recolorNeutral({ ...parseHex(value), a: alpha }, role, origin, colors));

describe("recolorNeutral", () => {
  it("maps the ends of X's scale to the background and the text", () => {
    expect(neutral("#000000", "surface")).toBe(hex(colors.background));
    expect(neutral("#FFFFFF", "text")).toBe(hex(colors.text));
    expect(neutral("#E7E9EA", "text")).toBe(hex(colors.text));
  });

  it("maps the muted text of both UIs to the muted text color", () => {
    expect(neutral("#71767B", "text")).toBe(hex(colors.textMuted));
    expect(neutral("#999999", "text")).toBe(hex(colors.textMuted));
  });

  it("maps solid and translucent dividers to the border color", () => {
    expect(neutral("#2F3336", "border")).toBe(hex(colors.border));
    expect(neutral("#FFFFFF", "border", { alpha: 0.2 })).toBe(hex(colors.border));
  });

  it("gives nearby shades nearby colors", () => {
    const before = recolorNeutral(parseHex("#202327"), "surface", dark, colors)!;
    const after = recolorNeutral(parseHex("#212428"), "surface", dark, colors)!;
    expect(Math.abs(before.r - after.r)).toBeLessThan(0.02);
  });

  it("treats a light surface on a dark page as a button", () => {
    expect(neutral("#EFF3F4", "surface")).toBe(hex(colors.buttonBg));
    expect(neutral("#0F1419", "text")).toBe(hex(colors.buttonText));
  });

  it("keeps the alpha of tints and overlays", () => {
    expect(neutral("#FFFFFF", "surface", { alpha: 0.1 })).toBe("rgba(43, 37, 32, 0.1)");
    expect(neutral("#000000", "surface", { alpha: 0.65 })).toBe("rgba(245, 235, 220, 0.65)");
  });

  it("reads the same scale in reverse when X is in light mode", () => {
    const origin = light;
    expect(neutral("#FFFFFF", "surface", { origin })).toBe(hex(colors.background));
    expect(neutral("#000000", "text", { origin })).toBe(hex(colors.text));
    expect(neutral("#666666", "text", { origin })).toBe(hex(colors.textMuted));
    expect(neutral("#141414", "surface", { origin })).toBe(hex(colors.buttonBg));
  });

  it("leaves meaningful and invisible colors alone", () => {
    expect(neutral("#F91880", "text")).toBeNull();
    expect(neutral("#440004", "surface")).toBeNull();
    expect(neutral("#000000", "surface", { alpha: 0 })).toBeNull();
  });
});

describe("recolorBrand", () => {
  it("maps the brand color to the link color and keeps alpha", () => {
    expect(css(recolorBrand(brand, dark, colors))).toBe(hex(colors.link));
    expect(css(recolorBrand({ ...brand, a: 0.1 }, dark, colors))).toBe("rgba(203, 109, 79, 0.1)");
  });

  it("moves tints in the same direction as X does", () => {
    const subtle = recolorBrand(parseHex("#041621"), dark, colors)!;
    const background = parseHex(colors.background);
    expect(Math.abs(subtle.r - background.r)).toBeLessThan(0.05);
  });

  it("ignores other hues", () => {
    expect(recolorBrand(parseHex("#F4212E"), dark, colors)).toBeNull();
  });
});

describe("onBrand", () => {
  it("picks a readable color for the link color", () => {
    expect(css(onBrand(colors))).toBe("rgb(255, 255, 255)");
    expect(css(onBrand(forest.colors))).toBe("rgb(0, 0, 0)");
  });
});
