import { describe, expect, it } from "vitest";
import { parseHex, type Rgba } from "../lib/theme/color";
import { sepia } from "../lib/theme/presets";
import { parseInlineColors, type SourceRule } from "./sources";
import { analyze, renderOverrides, substitute, type Page } from "./theme-colors";

const LIGHT = ":root, [data-theme=light]";
const DARK = ":root[data-theme=dark], [data-theme=dark]";

/** Stands in for the browser's color parser with the notations used below. */
function resolveColor(value: string): Rgba | null {
  if (value === "hsl(0 0% 0%)") return parseHex("#000000");
  const rgb = /^rgb\((\d+), (\d+), (\d+)\)$/.exec(value);
  if (rgb) {
    const [r, g, b] = rgb.slice(1).map((v) => Number(v) / 255);
    return { r: r!, g: g!, b: b!, a: 1 };
  }
  return /^#[0-9a-f]{6}$/i.test(value) ? parseHex(value) : null;
}

function rule(
  selector: string,
  declarations: Record<string, string>,
  conditions: string[] = [],
): SourceRule {
  return { selector, conditions, declarations: Object.entries(declarations) };
}

function render(rules: SourceRule[], page: Partial<Page> = {}): string {
  const analysis = analyze({
    rules,
    inlineColors: [],
    bodyInlineBackground: "",
    matchesRoot: (selector) => selector.includes(":root"),
    matchesBody: (selector) => selector === "body",
    resolveColor,
    ...page,
  });
  return renderOverrides(analysis, sepia.colors);
}

const onLightPage: Partial<Page> = {
  matchesRoot: (selector) => selector.includes(":root") && !selector.startsWith(DARK),
};

describe("pages that switch custom properties by theme", () => {
  const primitives = rule(":root", { "--black": "#000000", "--white": "#ffffff" });
  const lightTokens = rule(LIGHT, {
    "--any-bg": "var(--white)",
    "--any-fg": "var(--black)",
    "--on-photo-fg": "var(--white)",
    "--any-brand": "#1d9bf0",
  });
  const darkTokens = rule(DARK, {
    "--any-bg": "var(--black)",
    "--any-fg": "var(--white)",
    "--on-photo-fg": "var(--white)",
    "--any-brand": "#1d9bf0",
  });
  const body = rule("body", { "background-color": "var(--any-bg)" });
  const rules = [primitives, lightTokens, darkTokens, body];

  it("overrides whatever the active theme redefines, under any name", () => {
    expect(render(rules)).toBe(
      `${DARK} { --any-bg: rgb(245, 235, 220); --any-fg: rgb(43, 37, 32); --any-brand: rgb(203, 109, 79); }`,
    );
  });

  it("works the same when X is in light mode", () => {
    expect(render(rules, onLightPage)).toBe(
      `${LIGHT} { --any-bg: rgb(245, 235, 220); --any-fg: rgb(43, 37, 32); --any-brand: rgb(203, 109, 79); }`,
    );
  });

  it("isn't misled by a variant of the other theme reusing a value", () => {
    const css = render(
      [...rules, rule(`${DARK}[data-high-contrast=true]`, { "--any-fg": "var(--black)" })],
      onLightPage,
    );
    expect(css).toBe(render(rules, onLightPage));
  });

  it("doesn't depend on the order of the light and dark rules", () => {
    expect(render([primitives, darkTokens, lightTokens, body])).toBe(render(rules));
  });

  it("leaves colors outside the theme selectors alone", () => {
    const css = render([
      ...rules,
      rule(".bg-black", { "background-color": "var(--black)" }),
      rule(".scrim", { "background-color": "#111111" }),
    ]);
    expect(css).toBe(render(rules));
  });

  it("overrides utilities limited to the active theme, with their conditions", () => {
    const css = render([
      ...rules,
      rule(".x:where([data-theme=dark] *)", { "background-color": "#000000" }, [
        "@media (hover: hover)",
      ]),
      rule(".x:where([data-theme=light] *)", { "background-color": "#ffffff" }),
    ]);
    expect(css.split("\n").slice(1)).toEqual([
      "@media (hover: hover) { .x:where([data-theme=dark] *) { background-color: rgb(245, 235, 220); } }",
    ]);
  });

  it("uses the last definition when a selector is repeated", () => {
    const css = render([...rules, rule(DARK, { "--any-bg": "#f4212e" })]);
    expect(css).not.toContain("--any-bg");
  });

  it("leaves overlays and shadows dark", () => {
    const css = render([
      ...rules,
      rule(DARK, { "--overlay": "#000000", "--shadow-color": "#000000" }),
    ]);
    expect(css).toBe(render(rules));
  });
});

describe("pages that write the theme's colors into classes", () => {
  it("overrides literal colors, under any class name", () => {
    const css = render([
      rule(".a", { "background-color": "rgb(0, 0, 0)" }),
      rule(".b", { color: "rgb(231, 233, 234)" }),
      rule(".c", { "border-bottom-color": "rgb(47, 51, 54)" }),
      rule(".d", { "background-color": "rgb(29, 155, 240)" }),
    ]);
    expect(css.split("\n")).toEqual([
      ".a { background-color: rgb(245, 235, 220); }",
      ".b { color: rgb(43, 37, 32); }",
      ".c { border-bottom-color: rgb(212, 196, 168); }",
      ".d { background-color: rgb(203, 109, 79); }",
    ]);
  });

  it("leaves resets and white text on photos alone", () => {
    const css = render([
      rule(".reset", { color: "rgb(0, 0, 0)", "border-top-color": "#000000" }),
      rule(".on-photo", { color: "rgb(255, 255, 255)" }),
    ]);
    expect(css).toBe("");
  });

  it("overrides inline colors with !important", () => {
    const inlineColors = parseInlineColors("color: rgb(231, 233, 234);");
    expect(render([], { inlineColors })).toBe(
      `[style^="color: rgb(231, 233, 234)"] { color: rgb(43, 37, 32) !important; }`,
    );
  });

  it("keeps custom properties holding HSL triplets in that format", () => {
    expect(render([rule(":root", { "--background": "0 0% 0%" })])).toBe(
      ":root { --background: 36 56% 91%; }",
    );
  });

  it("reads them as such even if theme selectors exist for embedded parts", () => {
    const css = render(
      [rule(DARK, { "--bg": "#000000" }), rule(".a", { "background-color": "#000000" })],
      { bodyInlineBackground: "#000000" },
    );
    expect(css).toContain("--bg: rgb(245, 235, 220)");
    expect(css).toContain(".a { background-color: rgb(245, 235, 220); }");
  });
});

describe("parseInlineColors", () => {
  it("doesn't confuse color with background-color", () => {
    const selectors = parseInlineColors("background-color: #000; width: 1px; color: #fff").map(
      ({ selector }) => selector,
    );
    expect(selectors).toEqual(['[style^="background-color: #000"]', '[style*="; color: #fff"]']);
  });
});

describe("substitute", () => {
  const variables = new Map([
    ["--a", "var(--b)"],
    ["--b", "red"],
    ["--loop", "var(--loop)"],
  ]);

  it("follows references and fallbacks", () => {
    expect(substitute("mix(var(--a), var(--none, var(--b)))", variables)).toBe("mix(red, red)");
  });

  it("returns null for undefined and circular references", () => {
    expect(substitute("var(--none)", variables)).toBeNull();
    expect(substitute("var(--loop)", variables)).toBeNull();
  });
});
