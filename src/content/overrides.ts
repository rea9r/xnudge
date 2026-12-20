import type { ThemeColors } from "../lib/theme/types";
import { resolveColor } from "./resolve-color";
import { readInlineColors, readStylesheets, stylesheetSignature } from "./sources";
import { analyze, renderOverrides, type Analysis } from "./theme-colors";

// An adopted sheet comes after every sheet of the page, survives X re-rendering
// <head>, and doesn't show up in document.styleSheets or trigger observers
const sheet = new CSSStyleSheet();

let appliedCss = "";
let analyzed: { signature: string; analysis: Analysis } | null = null;

export function applyOverrides(colors: ThemeColors): void {
  // Text X never colors falls back to the browser's default; `:where` keeps
  // this weaker than any rule of the page
  const css = [
    `:where(body) { color: ${colors.text}; }`,
    renderOverrides(analyzePage(), colors),
  ].join("\n");
  if (css !== appliedCss) {
    sheet.replaceSync(css);
    appliedCss = css;
  }
  if (!document.adoptedStyleSheets.includes(sheet)) {
    document.adoptedStyleSheets.push(sheet);
  }
}

export function clearOverrides(): void {
  const index = document.adoptedStyleSheets.indexOf(sheet);
  if (index >= 0) document.adoptedStyleSheets.splice(index, 1);
}

function analyzePage(): Analysis {
  const root = document.documentElement;
  const { body } = document;
  const inlineColors = readInlineColors();
  const bodyInlineBackground = body?.style.backgroundColor ?? "";
  const signature = [
    stylesheetSignature(),
    root.className,
    ...Object.entries(root.dataset).flat(),
    body?.className,
    bodyInlineBackground,
    ...inlineColors.map(({ selector }) => selector),
  ].join("\n");
  if (analyzed?.signature === signature) return analyzed.analysis;

  const analysis = analyze({
    rules: readStylesheets(),
    inlineColors,
    bodyInlineBackground,
    matchesRoot: (selector) => root.matches(selector),
    matchesBody: (selector) => body?.matches(selector) ?? false,
    resolveColor,
  });
  analyzed = { signature, analysis };
  return analysis;
}
