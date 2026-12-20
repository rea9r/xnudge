import { useEffect, useRef, useState, type CSSProperties } from "react";
import { connectState, DEFAULT_STATE, type State, type StateConnection } from "../lib/storage";
import { resolveUiColors } from "../lib/theme/resolve";
import { ScrollSection } from "./ScrollSection";
import { ThemeSection } from "./ThemeSection";

export function App() {
  const [state, setState] = useState<State>(DEFAULT_STATE);
  const connection = useRef<StateConnection>();

  useEffect(() => {
    const opened = connectState(setState);
    connection.current = opened;
    window.addEventListener("pagehide", opened.flush);
    return () => {
      window.removeEventListener("pagehide", opened.flush);
      opened.close();
    };
  }, []);

  const update = (patch: Partial<State>): void => connection.current?.edit(patch);

  // The popup wears the selected theme, which doubles as its preview
  const colors = resolveUiColors(state.enabled, state.presetId, state.customColors);
  const style = Object.fromEntries(
    Object.entries(colors).map(([name, value]) => [`--${name}`, value]),
  ) as CSSProperties;

  return (
    <main className="popup" style={style}>
      <ThemeSection state={state} onChange={update} />
      <ScrollSection settings={state.scroll} onChange={(scroll) => update({ scroll })} />
    </main>
  );
}
