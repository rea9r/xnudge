import type { Origin, Role } from "../lib/theme/recolor";
import { onBrand, recolorBrand, recolorNeutral } from "../lib/theme/recolor";
import { toCss, toHslTriplet, type Rgba } from "../lib/theme/color";
import type { ThemeColors } from "../lib/theme/types";
import { isColorProperty, type InlineColor, type SourceRule } from "./sources";

export type Scheme = "dark" | "light";

export type Page = {
  rules: readonly SourceRule[];
  inlineColors: readonly InlineColor[];
  bodyInlineBackground: string;
  matchesRoot: (selector: string) => boolean;
  matchesBody: (selector: string) => boolean;
  /** Computes a `var()`-free CSS value as a color, or null when it isn't one. */
  resolveColor: (value: string) => Rgba | null;
};

type Kind = "neutral" | "brand" | "on-brand" | "any";

/** One place where X defines a theme color. */
export type ThemeColor = {
  conditions: readonly string[];
  selector: string;
  property: string;
  color: Rgba;
  role: Role;
  kind: Kind;
  format: "color" | "hsl-triplet";
  important: boolean;
};

export type Analysis = {
  origin: Origin;
  themeColors: ThemeColor[];
};

const BLACK: Rgba = { r: 0, g: 0, b: 0, a: 1 };
const WHITE: Rgba = { r: 1, g: 1, b: 1, a: 1 };
const DEFAULT_BRAND: Rgba = { r: 29 / 255, g: 155 / 255, b: 240 / 255, a: 1 };

const HSL_TRIPLET_RE = /^[\d.]+(?:deg)?\s+[\d.]+%\s+[\d.]+%$/;
const MAX_VAR_DEPTH = 10;

/**
 * Finds where X defines its theme colors.
 *
 * X ships two UIs: one switches a set of custom properties between
 * `dark` and `light` selectors, the other writes the colors of the current
 * theme straight into classes and inline styles. In the former, whatever
 * doesn't change between dark and light (text over photos, for example) isn't a
 * theme color, so only the declarations that do change are returned. In the
 * latter there is nothing to compare with, so every literal color counts.
 */
export function analyze(page: Page): Analysis {
  const scopes = page.rules.map(schemeOf);
  const rootSchemes = new Set(
    page.rules.flatMap((rule, i) =>
      scopes[i] && page.matchesRoot(rule.selector) ? scopes[i] : [],
    ),
  );
  const switchesByScope = rootSchemes.size > 0 && page.bodyInlineBackground === "";
  // The light selectors usually include a bare `:root`, so they match in dark too
  const scheme: Scheme | null = rootSchemes.has("dark")
    ? "dark"
    : rootSchemes.has("light")
      ? "light"
      : null;

  const active = page.rules.filter((_, i) => scopes[i] === null || scopes[i] === scheme);
  const variables = rootVariables(active, page);
  const resolve = (value: string): Rgba | null => {
    const text = substitute(value, variables);
    if (text === null) return null;
    return page.resolveColor(HSL_TRIPLET_RE.test(text) ? `hsl(${text})` : text);
  };
  const origin = readOrigin(active, page, variables, resolve, scheme);

  const opposite = new Map<string, Set<string>>();
  page.rules.forEach((rule, i) => {
    if (scopes[i] === null || scopes[i] === scheme) return;
    for (const [name, value] of rule.declarations) {
      if (!name.startsWith("--")) continue;
      opposite.set(name, (opposite.get(name) ?? new Set()).add(value));
    }
  });

  // A variant such as high contrast may happen to reuse the value, so a
  // variable only counts as constant if the other scheme never changes it
  const isConstant = (name: string, value: string): boolean => {
    const others = opposite.get(name);
    return others?.size === 1 && others.has(value);
  };

  const found = new Map<string, ThemeColor>();
  const add = (
    source: Pick<ThemeColor, "conditions" | "selector" | "important">,
    property: string,
    value: string,
    kind: Kind,
  ): void => {
    const key = [...source.conditions, source.selector, property].join("\n");
    // Re-inserted rather than overwritten so that the cascade order is kept
    found.delete(key);
    const color = resolve(value);
    if (!color || color.a === 0) return;
    if (!switchesByScope && isCssDefault(color, property)) return;
    found.set(key, {
      ...source,
      property,
      color,
      role: roleOf(property),
      kind,
      format: HSL_TRIPLET_RE.test(substitute(value, variables) ?? "") ? "hsl-triplet" : "color",
    });
  };

  for (const rule of active) {
    const scoped = schemeOf(rule) !== null;
    for (const [property, value] of rule.declarations) {
      const custom = property.startsWith("--");
      if (custom && /overlay|scrim|shadow|backdrop/.test(property)) continue;
      const kind = custom ? kindOfVariable(property) : "any";
      const themed = switchesByScope
        ? scoped && !(custom && isConstant(property, value))
        : custom || !value.includes("var(");
      if (!themed && (kind === "neutral" || kind === "any")) continue;
      add({ ...rule, important: false }, property, value, kind);
    }
  }
  if (!switchesByScope) {
    for (const { selector, property, value } of page.inlineColors) {
      add({ conditions: [], selector, important: true }, property, value, "any");
    }
  }
  return { origin, themeColors: [...found.values()] };
}

export function renderOverrides({ origin, themeColors }: Analysis, colors: ThemeColors): string {
  const blocks: Array<{ open: string; close: string; body: string[] }> = [];
  for (const source of themeColors) {
    const color = recolor(source, origin, colors);
    if (!color) continue;
    const value = source.format === "hsl-triplet" ? toHslTriplet(color) : toCss(color);
    const suffix = source.important ? " !important" : "";

    const open = [...source.conditions, source.selector].map((prelude) => `${prelude} {`).join(" ");
    let block = blocks.at(-1);
    if (block?.open !== open) {
      const close = " }".repeat(source.conditions.length + 1);
      block = { open, close, body: [] };
      blocks.push(block);
    }
    block.body.push(`${source.property}: ${value}${suffix};`);
  }
  return blocks.map(({ open, close, body }) => `${open} ${body.join(" ")}${close}`).join("\n");
}

function recolor(
  { color, role, kind }: ThemeColor,
  origin: Origin,
  colors: ThemeColors,
): Rgba | null {
  switch (kind) {
    case "neutral":
      return recolorNeutral(color, role, origin, colors);
    case "brand":
      return recolorBrand(color, origin, colors);
    case "on-brand":
      return onBrand(colors);
    case "any":
      return recolorNeutral(color, role, origin, colors) ?? recolorBrand(color, origin, colors);
  }
}

/** The color scheme a rule is limited to, judged by the first scheme it names. */
function schemeOf({ conditions, selector }: SourceRule): Scheme | null {
  const match = /(?<![a-z])(dark|light)(?![a-z])/i.exec([...conditions, selector].join(" "));
  return (match?.[1]?.toLowerCase() as Scheme | undefined) ?? null;
}

function kindOfVariable(name: string): Kind {
  if (/on-(brand|accent)/.test(name)) return "on-brand";
  return /brand|accent/.test(name) ? "brand" : "neutral";
}

function roleOf(property: string): Role {
  if (/border|divider|outline/.test(property)) return "border";
  if (property.startsWith("--")) {
    return /-(fg|text|foreground)(-|$)/.test(property) ? "text" : "surface";
  }
  return property === "background-color" ? "surface" : "text";
}

/**
 * Without dark and light selectors to compare, black and white are ambiguous:
 * they are mostly resets (`color: black`) or text over photos and buttons. Only
 * a black surface is certain to be the theme's own background.
 */
function isCssDefault(color: Rgba, property: string): boolean {
  const isWhite = color.r + color.g + color.b === 3;
  const isBlack = color.r + color.g + color.b === 0;
  return isWhite || (isBlack && isColorProperty(property) && roleOf(property) !== "surface");
}

function rootVariables(rules: readonly SourceRule[], page: Page): Map<string, string> {
  const variables = new Map<string, string>();
  for (const rule of rules) {
    if (rule.conditions.length > 0) continue;
    const custom = rule.declarations.filter(([name]) => name.startsWith("--"));
    if (custom.length === 0 || !page.matchesRoot(rule.selector)) continue;
    for (const [name, value] of custom) variables.set(name, value);
  }
  return variables;
}

/** Replaces `var()` references with their values, or returns null if one is undefined. */
export function substitute(
  value: string,
  variables: ReadonlyMap<string, string>,
  depth = 0,
): string | null {
  const start = value.indexOf("var(");
  if (start < 0) return value;
  if (depth > MAX_VAR_DEPTH) return null;

  let level = 0;
  let end = start + 3;
  do {
    if (value[end] === "(") level++;
    if (value[end] === ")") level--;
    end++;
  } while (level > 0 && end < value.length);

  const [, name, fallback] =
    /^\s*(--[^\s,]+)\s*(?:,([\s\S]*))?$/.exec(value.slice(start + 4, end - 1)) ?? [];
  const replacement = variables.get(name ?? "") ?? fallback;
  if (replacement === undefined) return null;
  const inner = substitute(replacement.trim(), variables, depth + 1);
  const rest = substitute(value.slice(end), variables, depth);
  return inner === null || rest === null ? null : value.slice(0, start) + inner + rest;
}

function readOrigin(
  rules: readonly SourceRule[],
  page: Page,
  variables: ReadonlyMap<string, string>,
  resolve: (value: string) => Rgba | null,
  scheme: Scheme | null,
): Origin {
  const backgrounds = rules
    .filter((rule) => rule.conditions.length === 0)
    .flatMap((rule) =>
      rule.declarations
        .filter(([name]) => name === "background-color")
        .filter(() => page.matchesBody(rule.selector))
        .map(([, value]) => value),
    );
  const background = [...backgrounds, page.bodyInlineBackground]
    .reverse()
    .map((value) => (value ? resolve(value) : null))
    .find((color) => color?.a === 1);

  const brand = [...variables.keys()]
    .filter((name) => /-(brand|accent)$/.test(name))
    .map((name) => resolve(`var(${name})`))
    .find((color) => color !== null);

  return {
    background: background ?? (scheme === "light" ? WHITE : BLACK),
    brand: brand ?? DEFAULT_BRAND,
  };
}
