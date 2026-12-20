import { describe, expect, it } from "vitest";
import { dimNavy, frost, lightsOut, sepia } from "./presets";
import { CUSTOM_PRESET_ID, resolveTheme, resolveUiColors } from "./resolve";
import type { ThemeColors } from "./types";

const customColors: ThemeColors = {
  background: "#101010",
  modal: "#202020",
  border: "#303030",
  text: "#FAFAFA",
  textMuted: "#999999",
  link: "#FF0080",
  buttonBg: "#FAFAFA",
  buttonText: "#101010",
};

describe("resolveTheme", () => {
  it("returns the matching built-in preset's colors", () => {
    expect(resolveTheme("dim-navy", customColors)?.colors).toEqual(dimNavy.colors);
    expect(resolveTheme("sepia", customColors)?.colors).toEqual(sepia.colors);
  });

  it("returns customColors when presetId is custom", () => {
    expect(resolveTheme(CUSTOM_PRESET_ID, customColors)?.colors).toEqual(customColors);
  });

  it("returns undefined for unknown preset ids", () => {
    expect(resolveTheme("nope", customColors)).toBeUndefined();
  });
});

describe("resolveUiColors", () => {
  it("follows the active theme", () => {
    expect(resolveUiColors(true, sepia.id, dimNavy.colors)).toBe(sepia.colors);
  });

  it("uses neutral colors while the theme is off", () => {
    expect(resolveUiColors(false, sepia.id, dimNavy.colors)).toBe(lightsOut.colors);
  });

  it("uses a solid button when the theme's own is too pale", () => {
    const { buttonBg, buttonText } = resolveUiColors(true, frost.id, dimNavy.colors);
    expect([buttonBg, buttonText]).toEqual([frost.colors.text, frost.colors.background]);
  });

  it("stays readable when custom colors aren't", () => {
    const unreadable = { ...dimNavy.colors, text: dimNavy.colors.background };
    expect(resolveUiColors(true, CUSTOM_PRESET_ID, unreadable)).toBe(lightsOut.colors);
  });
});
