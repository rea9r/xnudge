import { anchoredAt } from "./layers";

export type Span = { top: number; bottom: number };

/** The part of the viewport where posts are readable, below what X keeps at the top. */
export type View = Span;

const TOLERANCE = 4;
const PAGE_RATIO = 0.8;

/** Posts in reading order. Quoted posts belong to the post around them. */
export function findPosts(): HTMLElement[] {
  return Array.from(document.querySelectorAll<HTMLElement>("article")).filter(
    (post) => !post.parentElement?.closest("article") && post.getBoundingClientRect().height > 0,
  );
}

/** Where each post is, including the space around it that X may put outside the post itself. */
export function readSpans(posts: readonly HTMLElement[]): Span[] {
  return posts.map((post, index) => {
    const neighbors = [posts[index - 1], posts[index + 1]].filter((other) => other !== undefined);
    let cell: HTMLElement = post;
    while (neighbors.length > 0 && cell.parentElement) {
      const parent = cell.parentElement;
      if (neighbors.some((other) => parent.contains(other))) break;
      cell = parent;
    }
    return cell.getBoundingClientRect();
  });
}

export function readView(posts: readonly HTMLElement[]): View {
  const column = posts[0]?.getBoundingClientRect();
  const x = column ? column.left + column.width / 2 : innerWidth / 2;
  return { top: stickyBottom(x), bottom: innerHeight };
}

/** Index of the post being read: the last one that starts at or above the top of the view. */
export function currentIndex(spans: readonly Span[], view: View): number {
  return spans.findLastIndex(({ top }) => top <= view.top + TOLERANCE);
}

/** Whether a post starts right at the top of the view. */
export function isLinedUp(spans: readonly Span[], view: View): boolean {
  return spans.some(({ top }) => Math.abs(top - view.top) <= TOLERANCE);
}

export type Move = {
  distance: number;
  /** Index of the post to bring to the top, or null when paging through a tall one. */
  post: number | null;
};

/**
 * The way to the next stop. A post taller than the view is paged through before
 * moving on. Returns null when there is nothing further yet.
 */
export function nextMove(spans: readonly Span[], view: View): Move | null {
  const index = currentIndex(spans, view);
  const hidden = (spans[index]?.bottom ?? 0) - view.bottom;
  if (hidden > TOLERANCE) {
    return { distance: Math.min(hidden, (view.bottom - view.top) * PAGE_RATIO), post: null };
  }
  const next = spans[index + 1];
  return next ? { distance: next.top - view.top, post: index + 1 } : null;
}

/** How much of a post came into view with the last move, from 0 to 1. */
export function unreadShare(post: Span | undefined, view: View, moved: number): number {
  if (!post) return 1;
  const visible = Math.min(post.bottom, view.bottom) - Math.max(post.top, view.top);
  const continued = post.top < view.top - TOLERANCE;
  const unread = continued ? Math.min(visible, moved) : visible;
  return Math.min(1, Math.max(0, unread / (post.bottom - post.top)));
}

function stickyBottom(x: number): number {
  let bottom = 0;
  // A header can have more below it, like the tabs of a profile
  for (;;) {
    const edge = bottom + 1;
    for (const box of anchoredAt(x, edge)) {
      // Taller ones are sidebars or overlays, not headers
      if (box.top <= edge && box.bottom < innerHeight / 2) bottom = Math.max(bottom, box.bottom);
    }
    if (bottom < edge) return bottom;
  }
}
