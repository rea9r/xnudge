import type { Box } from "./layers";

/** Space needed around the center of the button, including the pill it opens into. */
export const REACH = { x: 62, y: 22 };

const EDGE = 20;
const GAP = 8;

export type Spot = { x: number; bottom: number };

/**
 * Picks where the button goes: the bottom center, moved up above whatever is in
 * the way, or failing that the same along the right and left edges.
 */
export function findSpot(
  viewport: { width: number; height: number },
  obstacleIn: (area: Box) => Box | null,
): Spot {
  const preferred = { x: viewport.width / 2, bottom: EDGE };
  for (const x of [preferred.x, viewport.width - EDGE - REACH.x, EDGE + REACH.x]) {
    let bottom = EDGE;
    while (bottom < viewport.height / 2) {
      const area = {
        left: x - REACH.x - GAP,
        right: x + REACH.x + GAP,
        top: viewport.height - bottom - 2 * REACH.y - GAP,
        bottom: viewport.height - bottom + GAP,
      };
      const obstacle = obstacleIn(area);
      if (!obstacle) return { x, bottom };
      bottom = Math.max(bottom + GAP, viewport.height - obstacle.top + GAP + 1);
    }
  }
  return preferred;
}
