import { describe, expect, it } from "vitest";
import {
  currentSpeed,
  DEFAULT_SCROLL,
  dwellSeconds,
  flowPixelsPerSecond,
  formatSpeed,
  MAX_SPEED,
  withSpeed,
} from "./pace";

describe("dwellSeconds", () => {
  it("stays longer on long posts and on media", () => {
    expect(dwellSeconds(5, 200, false)).toBeGreaterThan(dwellSeconds(5, 50, false));
    expect(dwellSeconds(5, 50, true)).toBeGreaterThan(dwellSeconds(5, 50, false));
  });

  it("gets shorter as the speed goes up", () => {
    const speeds = Array.from({ length: 10 }, (_, i) => dwellSeconds(i + 1, 80, false));
    expect(speeds).toEqual([...speeds].sort((a, b) => b - a));
  });

  it("doesn't stay forever on very long posts", () => {
    expect(dwellSeconds(5, 25_000, true)).toBe(dwellSeconds(5, 5_000, true));
  });
});

describe("flowPixelsPerSecond", () => {
  it("goes up with the speed", () => {
    expect(flowPixelsPerSecond(10)).toBeGreaterThan(flowPixelsPerSecond(1));
  });
});

describe("formatSpeed", () => {
  it("is relative to the default and goes up with the speed", () => {
    expect([1, 5, 6, 10].map(formatSpeed)).toEqual(["0.4×", "1.0×", "1.3×", "3.1×"]);
  });
});

describe("withSpeed", () => {
  it("changes only the current mode's speed", () => {
    const settings = withSpeed(
      { ...DEFAULT_SCROLL, mode: "flow", speeds: { step: 3, flow: 5 } },
      8,
    );
    expect(settings.speeds).toEqual({ step: 3, flow: 8 });
    expect(currentSpeed({ ...settings, mode: "step" })).toBe(3);
  });

  it("stays within the range", () => {
    const settings = withSpeed(DEFAULT_SCROLL, 99);
    expect(currentSpeed(settings)).toBe(MAX_SPEED);
  });
});
