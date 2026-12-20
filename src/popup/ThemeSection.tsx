import { useState, type CSSProperties } from "react";
import type { State } from "../lib/storage";
import { presets } from "../lib/theme/presets";
import { CUSTOM_PRESET_ID } from "../lib/theme/resolve";
import type { ThemeColors } from "../lib/theme/types";

const COLOR_FIELDS: ReadonlyArray<{ key: keyof ThemeColors; label: string }> = [
  { key: "background", label: "Background" },
  { key: "text", label: "Text" },
  { key: "modal", label: "Modal" },
  { key: "textMuted", label: "Muted text" },
  { key: "border", label: "Border" },
  { key: "link", label: "Link" },
  { key: "buttonBg", label: "Button" },
  { key: "buttonText", label: "Button text" },
];

type Props = {
  state: State;
  onChange: (patch: Partial<State>) => void;
};

export function ThemeSection({ state, onChange }: Props) {
  const { enabled, presetId, customColors } = state;
  const [pointed, setPointed] = useState<string | null>(null);

  const themes = [...presets, { id: CUSTOM_PRESET_ID, label: "Custom", colors: customColors }];
  const named = themes.find(({ id }) => id === (pointed ?? presetId));
  const isCustom = presetId === CUSTOM_PRESET_ID;

  return (
    <section aria-label="Theme">
      <div className="heading-row">
        <h2 className="heading">Theme</h2>
        <span className="note" aria-hidden="true">
          {enabled || pointed ? named?.label : "Off"}
        </span>
        <input
          type="checkbox"
          role="switch"
          className="switch"
          checked={enabled}
          aria-label="Theme"
          onChange={() => onChange({ enabled: !enabled })}
        />
      </div>
      <div
        className="themes"
        role="radiogroup"
        aria-label="Theme preset"
        data-off={!enabled}
        onPointerLeave={() => setPointed(null)}
      >
        {themes.map(({ id, label, colors }) => (
          <label
            key={id}
            title={label}
            style={
              {
                "--tile": colors.background,
                "--tileText": colors.text,
                "--tileLink": colors.link,
              } as CSSProperties
            }
            onPointerEnter={() => setPointed(id)}
          >
            <input
              type="radio"
              name="theme"
              aria-label={label}
              checked={enabled && id === presetId}
              // Picking a theme is a clear enough sign of wanting it on
              onChange={() => onChange({ presetId: id, enabled: true })}
            />
            {id === CUSTOM_PRESET_ID ? (
              <svg viewBox="0 0 16 16" aria-hidden="true">
                <path d="M8 2a6 6 0 1 0 0 12c1.3 0 1.6-.9 1.2-1.7-.5-1.1.2-2 1.4-2H12a2 2 0 0 0 2-2C14 4.6 11.3 2 8 2z" />
                <path d="M5 8.5v0M6.2 5.4v0M9.8 5.4v0" />
              </svg>
            ) : (
              <span aria-hidden="true">Aa</span>
            )}
          </label>
        ))}
      </div>
      {enabled && isCustom && (
        <div className="editor" role="group" aria-label="Custom colors">
          {COLOR_FIELDS.map(({ key, label }) => (
            <label key={key}>
              <input
                type="color"
                value={customColors[key]}
                onChange={(e) =>
                  onChange({
                    customColors: { ...customColors, [key]: e.target.value.toUpperCase() },
                  })
                }
              />
              {label}
            </label>
          ))}
        </div>
      )}
    </section>
  );
}
