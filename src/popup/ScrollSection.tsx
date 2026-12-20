import { useEffect, useState, type CSSProperties } from "react";
import {
  currentSpeed,
  formatSpeed,
  MAX_SPEED,
  MIN_SPEED,
  type ScrollMode,
  type ScrollSettings,
  withSpeed,
} from "../lib/scroll/pace";
import { findXTab, showXTab, togglePlaying, type XTab } from "./x-tab";

const STATUS_INTERVAL_MS = 500;

const LINK_LABELS = { elsewhere: "Go to X", nowhere: "Open X", stuck: "Reload X" };

const MODES: ReadonlyArray<{ mode: ScrollMode; label: string }> = [
  { mode: "flow", label: "Continuous" },
  { mode: "step", label: "Post by post" },
];

type Props = {
  settings: ScrollSettings;
  onChange: (settings: ScrollSettings) => void;
};

export function ScrollSection({ settings, onChange }: Props) {
  const { enabled, mode: current } = settings;

  return (
    <section aria-label="Auto-scroll">
      <div className="heading-row">
        <h2 className="heading">Auto-scroll</h2>
        {enabled ? (
          <div className="modes" role="radiogroup" aria-label="How to scroll">
            {MODES.map(({ mode, label }) => (
              <label key={mode}>
                <input
                  type="radio"
                  name="mode"
                  checked={current === mode}
                  onChange={() => onChange({ ...settings, mode })}
                />
                {label}
              </label>
            ))}
          </div>
        ) : (
          <span className="note">Hands-free reading</span>
        )}
        <input
          type="checkbox"
          role="switch"
          className="switch"
          checked={enabled}
          aria-label="Auto-scroll"
          onChange={() => onChange({ ...settings, enabled: !enabled })}
        />
      </div>
      {enabled && <Player settings={settings} onChange={onChange} />}
    </section>
  );
}

function Player({ settings, onChange }: Props) {
  const [xTab, setXTab] = useState<XTab>();

  // The page also changes state by itself, for example when it finishes loading or
  // while the user is busy there
  useEffect(() => {
    let timer: number | undefined;
    let closed = false;
    const follow = async (): Promise<void> => {
      const found = await findXTab();
      if (closed) return;
      setXTab(found);
      timer = window.setTimeout(() => void follow(), STATUS_INTERVAL_MS);
    };
    void follow();
    return () => {
      closed = true;
      window.clearTimeout(timer);
    };
  }, []);

  const state = xTab?.place === "here" ? xTab.state : "off";
  const playing = state === "playing" || state === "waiting";
  const speed = currentSpeed(settings);
  const fill = (speed - MIN_SPEED) / (MAX_SPEED - MIN_SPEED);

  return (
    <div className="player">
      {xTab && xTab.place !== "here" ? (
        <button type="button" className="open" onClick={() => void showXTab(xTab)}>
          {LINK_LABELS[xTab.place]}
        </button>
      ) : (
        <button
          type="button"
          className="play"
          aria-label={playing ? "Pause" : "Play"}
          disabled={!xTab}
          onClick={() => xTab && void togglePlaying(xTab.tabId).then(setXTab)}
        >
          <svg viewBox="0 0 16 16" aria-hidden="true" data-filled={!playing}>
            <path d={playing ? "M5 3.5v9M11 3.5v9" : "M5.5 3.5v9l7-4.5z"} />
          </svg>
        </button>
      )}
      <input
        type="range"
        className="slider"
        min={MIN_SPEED}
        max={MAX_SPEED}
        value={speed}
        style={{ "--fill": fill } as CSSProperties}
        aria-label="Speed"
        aria-valuetext={formatSpeed(speed)}
        onChange={(e) => onChange(withSpeed(settings, e.target.valueAsNumber))}
      />
      <output className="pace">{state === "waiting" ? "Waiting" : formatSpeed(speed)}</output>
    </div>
  );
}
