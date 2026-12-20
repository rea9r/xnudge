import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { connectState, DEFAULT_STATE, SAVE_INTERVAL_MS, type State } from "./index";

type Listener = (changes: Record<string, { newValue?: unknown }>, area: string) => void;

const listeners = new Set<Listener>();
const set = vi.fn<(items: { state: State }) => Promise<void>>();
const announce = (state: Partial<State>): void =>
  listeners.forEach((listener) => listener({ state: { newValue: state } }, "sync"));

let stored: Partial<State> | undefined;

async function connect() {
  const seen: State[] = [];
  const connection = connectState((state) => seen.push(state));
  await vi.advanceTimersByTimeAsync(0);
  return { ...connection, latest: () => seen.at(-1) };
}

beforeEach(() => {
  vi.useFakeTimers();
  stored = undefined;
  listeners.clear();
  set.mockReset().mockResolvedValue();
  vi.stubGlobal("chrome", {
    storage: {
      sync: { get: async () => ({ state: stored }), set },
      onChanged: {
        addListener: (listener: Listener) => listeners.add(listener),
        removeListener: (listener: Listener) => listeners.delete(listener),
      },
    },
  });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("connectState", () => {
  it("fills in what the stored state lacks", async () => {
    stored = { presetId: "sepia" };
    expect((await connect()).latest()).toEqual({ ...DEFAULT_STATE, presetId: "sepia" });
  });

  it("shows every edit at once but limits how often it saves", async () => {
    const { edit, latest } = await connect();
    for (let i = 0; i < 100; i++) {
      edit({ presetId: `p${i}` });
      expect(latest()?.presetId).toBe(`p${i}`);
      await vi.advanceTimersByTimeAsync(SAVE_INTERVAL_MS / 10);
    }
    await vi.advanceTimersByTimeAsync(SAVE_INTERVAL_MS);
    expect(set.mock.calls.length).toBeLessThanOrEqual(12);
    expect(set.mock.lastCall?.[0].state.presetId).toBe("p99");
  });

  it("isn't undone by news of an earlier save", async () => {
    const { edit, latest } = await connect();
    edit({ presetId: "first" });
    edit({ presetId: "second" });
    announce({ presetId: "first" });
    expect(latest()?.presetId).toBe("second");
  });

  it("saves again after a rejected save, keeping later edits", async () => {
    const { edit } = await connect();
    set.mockRejectedValueOnce(new Error("quota"));
    edit({ presetId: "sepia", enabled: false });
    edit({ enabled: true });
    await vi.advanceTimersByTimeAsync(SAVE_INTERVAL_MS * 2);
    expect(set.mock.lastCall?.[0].state).toMatchObject({ presetId: "sepia", enabled: true });
  });

  it("gives way to a change made elsewhere while saving", async () => {
    const { edit, latest } = await connect();
    let finish = (): void => {};
    set.mockReturnValueOnce(new Promise((resolve) => (finish = resolve)));
    edit({ presetId: "sepia" });
    announce({ presetId: "sepia" });
    announce({ presetId: "forest" });
    finish();
    await vi.advanceTimersByTimeAsync(0);
    expect(latest()?.presetId).toBe("forest");
  });

  it("keeps edits made before the stored state arrives", async () => {
    const connection = connectState(() => {});
    connection.edit({ presetId: "sepia" });
    await vi.advanceTimersByTimeAsync(SAVE_INTERVAL_MS);
    expect(set.mock.lastCall?.[0].state.presetId).toBe("sepia");
  });

  it("saves the last edit right away on flush", async () => {
    const { edit, flush } = await connect();
    edit({ presetId: "first" });
    edit({ presetId: "second" });
    flush();
    expect(set.mock.lastCall?.[0].state.presetId).toBe("second");
  });

  it("follows changes made elsewhere", async () => {
    const { latest } = await connect();
    announce({ presetId: "forest" });
    expect(latest()?.presetId).toBe("forest");
  });
});
