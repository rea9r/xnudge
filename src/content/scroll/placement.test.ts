import { describe, expect, it } from "vitest";
import type { Box } from "./layers";
import { findSpot, REACH } from "./placement";

const viewport = { width: 1400, height: 850 };

const among =
  (...obstacles: Box[]) =>
  (area: Box): Box | null =>
    obstacles.find(
      (box) =>
        box.left < area.right &&
        box.right > area.left &&
        box.top < area.bottom &&
        box.bottom > area.top,
    ) ?? null;

const bar = { left: 317, right: 915, top: 716, bottom: 850 };

describe("findSpot", () => {
  it("is the bottom center when nothing is there", () => {
    expect(findSpot(viewport, among())).toEqual({ x: 700, bottom: 20 });
  });

  it("moves up above a bar at the bottom", () => {
    const { x, bottom } = findSpot(viewport, among(bar));
    expect(x).toBe(700);
    expect(viewport.height - bottom).toBeLessThan(bar.top);
    expect(viewport.height - bottom).toBeGreaterThan(bar.top - 20);
  });

  it("moves above things stacked on each other", () => {
    const toast = { left: 600, right: 800, top: 640, bottom: 700 };
    const { bottom } = findSpot(viewport, among(bar, toast));
    expect(viewport.height - bottom).toBeLessThan(toast.top);
  });

  it("goes to the side when the center is taken all the way up", () => {
    const panel = { left: 400, right: 1000, top: 0, bottom: 850 };
    const { x } = findSpot(viewport, among(panel));
    expect(x - REACH.x).toBeGreaterThan(panel.right);
  });

  it("stays at the bottom center when there is no free place", () => {
    const everything = { left: 0, right: 1400, top: 0, bottom: 850 };
    expect(findSpot(viewport, among(everything))).toEqual({ x: 700, bottom: 20 });
  });
});
