import { contrast, parseHex } from "./color";
import { getPresetById, lightsOut } from "./presets";
import type { Theme, ThemeColors } from "./types";

export const CUSTOM_PRESET_ID = "custom";

export function resolveTheme(presetId: string, customColors: ThemeColors): Theme | undefined {
  if (presetId === CUSTOM_PRESET_ID) {
    return { colors: customColors };
  }
  return getPresetById(presetId);
}

const MIN_UI_CONTRAST = 3;

/** Colors for xnudge's own controls: the active theme, unless it is off or would be unreadable. */
export function resolveUiColors(
  enabled: boolean,
  presetId: string,
  customColors: ThemeColors,
): ThemeColors {
  const colors = enabled ? resolveTheme(presetId, customColors)?.colors : undefined;
  if (!colors || !readable(colors.text, colors.background) || !readable(colors.text, colors.modal))
    return lightsOut.colors;
  // A pale button looks switched off
  return readable(colors.buttonBg, colors.background) &&
    readable(colors.buttonText, colors.buttonBg)
    ? colors
    : { ...colors, buttonBg: colors.text, buttonText: colors.background };
}

function readable(a: string, b: string): boolean {
  return contrast(parseHex(a), parseHex(b)) >= MIN_UI_CONTRAST;
}
