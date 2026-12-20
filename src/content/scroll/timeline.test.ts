import { describe, expect, it } from "vitest";
import { currentIndex, isLinedUp, nextMove, type Span, unreadShare } from "./timeline";

const view = { top: 50, bottom: 850 };

function stack(first: number, ...heights: number[]): Span[] {
  let top = first;
  return heights.map((height) => {
    const span = { top, bottom: top + height };
    top += height;
    return span;
  });
}

describe("currentIndex", () => {
  it("is the post that starts at or above the top of the view", () => {
    expect(currentIndex(stack(-150, 100, 100, 100, 100), view)).toBe(2);
  });

  it("is -1 while no post has reached the top", () => {
    expect(currentIndex(stack(400, 100), view)).toBe(-1);
  });
});

describe("isLinedUp", () => {
  it("is whether a post starts at the top of the view", () => {
    expect(isLinedUp(stack(-70, 120, 100), view)).toBe(true);
    expect(isLinedUp(stack(-60, 120, 100), view)).toBe(false);
  });
});

describe("nextMove", () => {
  it("brings the next post to the top of the view", () => {
    expect(nextMove(stack(50, 120, 300), view)).toEqual({ distance: 120, post: 1 });
  });

  it("brings the first post up when the page starts with something else", () => {
    expect(nextMove(stack(400, 120), view)).toEqual({ distance: 350, post: 0 });
  });

  it("pages through a post taller than the view", () => {
    expect(nextMove(stack(50, 2000, 100), view)).toEqual({ distance: 640, post: null });
  });

  it("stops at the end of a tall post before moving on", () => {
    expect(nextMove(stack(-200, 1150, 100), view)).toEqual({ distance: 100, post: null });
    expect(nextMove(stack(-300, 1150, 100), view)).toEqual({ distance: 800, post: 1 });
  });

  it("waits when there is no next post yet", () => {
    expect(nextMove(stack(50, 120), view)).toBeNull();
    expect(nextMove([], view)).toBeNull();
  });
});

describe("unreadShare", () => {
  const view = { top: 50, bottom: 850 };

  it("is all of a post that fits", () => {
    expect(unreadShare({ top: 50, bottom: 350 }, view, 300)).toBe(1);
  });

  it("adds up to one whole post while paging through it", () => {
    const first = unreadShare({ top: 50, bottom: 1050 }, view, 120);
    const second = unreadShare({ top: -150, bottom: 850 }, view, 200);
    expect(first + second).toBe(1);
  });

  it("is all that shows after the user scrolled into a post", () => {
    expect(unreadShare({ top: -750, bottom: 850 }, view, Infinity)).toBe(0.5);
  });
});
