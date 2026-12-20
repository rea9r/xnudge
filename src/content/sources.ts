export type SourceRule = {
  /** Enclosing conditional at-rules, outermost first, e.g. `@media (width >= 512px)`. */
  conditions: readonly string[];
  selector: string;
  declarations: ReadonlyArray<readonly [property: string, value: string]>;
};

export type InlineColor = {
  /** Attribute selector matching every element with this declaration. */
  selector: string;
  property: string;
  value: string;
};

const INLINE_DECLARATION_RE = /(^|;\s*)([\w-]+)(\s*:\s*)([^;]+)/g;

const sheetCache = new WeakMap<CSSStyleSheet, { size: number; rules: SourceRule[] }>();

export function isColorProperty(property: string): boolean {
  return property.endsWith("color") || property === "fill" || property === "stroke";
}

/** Reads every color-bearing declaration from the page's stylesheets, in cascade order. */
export function readStylesheets(): SourceRule[] {
  return Array.from(document.styleSheets).flatMap((sheet) => {
    const list = readableRules(sheet);
    if (!list) return [];
    const cached = sheetCache.get(sheet);
    if (cached?.size === list.length) return cached.rules;
    const rules = collectRules(list, []);
    sheetCache.set(sheet, { size: list.length, rules });
    return rules;
  });
}

/** Changes whenever `readStylesheets` would return something different. */
export function stylesheetSignature(): string {
  return Array.from(
    document.styleSheets,
    (sheet) => `${sheet.href ?? ""}#${readableRules(sheet)?.length ?? -1}`,
  ).join("|");
}

export function readInlineColors(): InlineColor[] {
  const found = new Map<string, InlineColor>();
  for (const element of document.querySelectorAll("[style*='color']")) {
    for (const color of parseInlineColors(element.getAttribute("style")!)) {
      found.set(color.selector, color);
    }
  }
  return [...found.values()];
}

export function parseInlineColors(style: string): InlineColor[] {
  return Array.from(style.matchAll(INLINE_DECLARATION_RE)).flatMap((match) => {
    const [, lead, property, colon, value] = match as unknown as string[];
    if (!isColorProperty(property!)) return [];
    // `color: x` is also the tail of `background-color: x`, so the match is
    // anchored to the start of the attribute or to the preceding separator
    const operator = lead === "" ? "^=" : "*=";
    const text = `${lead}${property}${colon}${value}`;
    return {
      selector: `[style${operator}${JSON.stringify(text)}]`,
      property: property!,
      value: value!.trim(),
    };
  });
}

function readableRules(sheet: CSSStyleSheet): CSSRuleList | null {
  try {
    return sheet.cssRules;
  } catch {
    // Cross-origin sheets without CORS headers throw on access
    return null;
  }
}

function collectRules(list: CSSRuleList, conditions: readonly string[]): SourceRule[] {
  return Array.from(list).flatMap((rule): SourceRule[] => {
    if (rule instanceof CSSStyleRule) {
      const declarations = readDeclarations(rule.style);
      return declarations.length > 0
        ? [{ conditions, selector: rule.selectorText, declarations }]
        : [];
    }
    if (rule instanceof CSSSupportsRule) {
      return CSS.supports(rule.conditionText) ? collectRules(rule.cssRules, conditions) : [];
    }
    if (rule instanceof CSSMediaRule) {
      return collectRules(rule.cssRules, [...conditions, `@media ${rule.conditionText}`]);
    }
    if (rule instanceof CSSContainerRule) {
      return collectRules(rule.cssRules, [...conditions, `@container ${rule.conditionText}`]);
    }
    return rule instanceof CSSLayerBlockRule ? collectRules(rule.cssRules, conditions) : [];
  });
}

function readDeclarations(style: CSSStyleDeclaration): Array<readonly [string, string]> {
  return Array.from(style)
    .filter((name) => name.startsWith("--") || isColorProperty(name))
    .map((name) => [name, style.getPropertyValue(name).trim()] as const)
    .filter(([, value]) => value !== "");
}
