import { describe, expect, it } from "vitest";
import { parseHex, parseSrgb, toCss, toHslTriplet } from "./color";

describe("parseHex", () => {
  it("accepts either case, with or without the leading hash", () => {
    expect(parseHex("#15202b")).toEqual(parseHex("15202B"));
  });

  it("throws on invalid input", () => {
    expect(() => parseHex("not-a-color")).toThrow();
    expect(() => parseHex("#FFF")).toThrow();
  });
});

describe("parseSrgb", () => {
  it("reads channels and alpha", () => {
    expect(parseSrgb("color(srgb 1 0.5 0 / 0.2)")).toEqual({
      r: 1,
      g: 0.5,
      b: 0,
      a: 0.2,
    });
  });

  it("defaults alpha to opaque", () => {
    expect(parseSrgb("color(srgb 0 0 0)")?.a).toBe(1);
  });

  it("returns null for other notations", () => {
    expect(parseSrgb("#000000")).toBeNull();
  });
});

describe("formatting", () => {
  it("writes rgb() or rgba() depending on alpha", () => {
    expect(toCss(parseHex("#15202B"))).toBe("rgb(21, 32, 43)");
    expect(toCss({ ...parseHex("#15202B"), a: 0.7 })).toBe("rgba(21, 32, 43, 0.7)");
  });

  it("writes bare HSL triplets", () => {
    expect(toHslTriplet(parseHex("#15202B"))).toBe("210 34% 13%");
    expect(toHslTriplet(parseHex("#FFFFFF"))).toBe("0 0% 100%");
  });
});
