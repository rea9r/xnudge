export type Box = { left: number; top: number; right: number; bottom: number };

/** `reach` is how far up its content goes, which can be beyond the box itself. */
type Anchored = { box: Box; reach: number };

type Facts = { box: DOMRect; anchored: boolean; coversPage: boolean };

const SAMPLE_STEP = 20;

/** What the page keeps in place at a point while it scrolls: headers, sidebars, docks. */
export function* anchoredAt(x: number, y: number): Generator<Box> {
  for (const { box } of findAnchored(x, y, createInspector())) yield box;
}

/**
 * Returns a function that finds something kept in place that overlaps an area, if any.
 * What it learns about the page is reused between calls, so make a new one each time
 * the page may have changed.
 */
export function createObstacleFinder(ignored: Element): (area: Box) => Box | null {
  const inspect = createInspector();
  return (area) => {
    for (const y of samples(area.top, area.bottom)) {
      for (const x of samples(area.left, area.right)) {
        for (const { box, reach } of findAnchored(x, y, inspect, ignored)) {
          return { left: box.left, right: box.right, bottom: box.bottom, top: reach };
        }
      }
    }
    return null;
  };
}

export function isDialogOpen(): boolean {
  return Array.from(document.querySelectorAll("[aria-modal='true'], dialog:modal")).some((dialog) =>
    dialog.checkVisibility({ visibilityProperty: true, opacityProperty: true }),
  );
}

function* findAnchored(
  x: number,
  y: number,
  inspect: (element: Element) => Facts,
  ignored?: Element,
): Generator<Anchored> {
  for (const element of document.elementsFromPoint(x, y)) {
    if (element === ignored) continue;
    let inner: Box | null = null;
    let reach = Infinity;
    for (
      let node: Element | null = element;
      node && node !== document.documentElement;
      node = node.parentElement
    ) {
      const { box, anchored, coversPage } = inspect(node);
      // A layer over the whole page is only a container; what it holds is what shows
      const shown: Box | null = coversPage ? inner : box;
      if (!coversPage) reach = Math.min(reach, box.top);
      if (anchored && shown) yield { box: shown, reach };
      inner = shown;
    }
  }
}

/** Points share most of their ancestors, and X nests deeply, so each element is measured once. */
function createInspector(): (element: Element) => Facts {
  const { clientWidth, clientHeight } = document.documentElement;
  const known = new Map<Element, Facts>();
  return (element) => {
    let facts = known.get(element);
    if (!facts) {
      const box = element.getBoundingClientRect();
      const { position } = getComputedStyle(element);
      facts = {
        box,
        anchored: position === "sticky" || position === "fixed",
        coversPage: box.width >= clientWidth && box.height >= clientHeight,
      };
      known.set(element, facts);
    }
    return facts;
  };
}

function* samples(from: number, to: number): Generator<number> {
  const count = Math.ceil((to - from) / SAMPLE_STEP);
  for (let i = 0; i <= count; i++) yield from + ((to - from) * i) / count;
}
