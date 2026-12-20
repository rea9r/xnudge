import { describe, expect, it } from "vitest";
import { getPresetById, presets } from "./presets";

describe("presets", () => {
  it("includes the default preset", () => {
    expect(getPresetById("dim-navy")).toBeDefined();
  });

  it("returns undefined for unknown ids", () => {
    expect(getPresetById("not-a-preset")).toBeUndefined();
  });

  it("has unique ids", () => {
    const ids = presets.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("uses valid hex colors in every preset", () => {
    for (const color of presets.flatMap((p) => Object.values(p.colors))) {
      expect(color).toMatch(/^#[0-9A-F]{6}$/);
    }
  });
});
