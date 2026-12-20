import { dimNavy } from "../theme/presets";
import type { ThemeColors } from "../theme/types";
import { DEFAULT_SCROLL, type ScrollSettings } from "../scroll/pace";

export type State = {
  enabled: boolean;
  presetId: string;
  customColors: ThemeColors;
  scroll: ScrollSettings;
};

export const DEFAULT_STATE: State = {
  enabled: true,
  presetId: "dim-navy",
  customColors: { ...dimNavy.colors },
  scroll: DEFAULT_SCROLL,
};

const KEY = "state";

// storage.sync rejects more than 120 writes per minute
export const SAVE_INTERVAL_MS = 600;

export type StateConnection = {
  edit: (patch: Partial<State>) => void;
  /** Saves what hasn't been saved yet without waiting, for when the page is about to close. */
  flush: () => void;
  close: () => void;
};

/**
 * Calls `listener` with the stored state, and again on every change. Edits reach
 * the listener at once and are saved together at a pace storage.sync accepts.
 */
export function connectState(listener: (state: State) => void): StateConnection {
  let stored: State | null = null;
  let saving: Partial<State> = {};
  let unsaved: Partial<State> = {};
  let timer: ReturnType<typeof setTimeout> | null = null;
  let revision = 0;

  // Edits stay on top of `stored`, so news of an earlier save can't undo a later edit
  const notify = (): void => {
    if (stored) listener({ ...stored, ...saving, ...unsaved });
  };

  const save = (): void => {
    if (!stored || Object.keys(unsaved).length === 0) return;
    const inFlight = { ...saving, ...unsaved };
    const revisionBefore = revision;
    saving = inFlight;
    unsaved = {};
    chrome.storage.sync.set({ [KEY]: { ...stored, ...inFlight } }).then(
      () => {
        // News since then is either of this save or of a newer one
        if (stored && revision === revisionBefore) stored = { ...stored, ...inFlight };
        if (saving !== inFlight) return;
        saving = {};
        notify();
      },
      () => {
        // A save started since then includes everything in this one
        if (saving !== inFlight) return;
        saving = {};
        unsaved = { ...inFlight, ...unsaved };
        schedule();
      },
    );
  };

  const schedule = (): void => {
    timer ??= setTimeout(() => {
      timer = null;
      if (Object.keys(unsaved).length === 0) return;
      save();
      schedule();
    }, SAVE_INTERVAL_MS);
  };

  const onStored = (
    changes: { [key: string]: chrome.storage.StorageChange },
    area: string,
  ): void => {
    const change = changes[KEY];
    if (area !== "sync" || !change) return;
    revision++;
    stored = merge(change.newValue as Partial<State> | undefined);
    notify();
  };

  chrome.storage.onChanged.addListener(onStored);
  void chrome.storage.sync.get(KEY).then((result) => {
    stored ??= merge(result[KEY] as Partial<State> | undefined);
    notify();
  });

  return {
    edit(patch) {
      unsaved = { ...unsaved, ...patch };
      notify();
      if (timer === null) save();
      schedule();
    },
    flush: save,
    close() {
      if (timer !== null) clearTimeout(timer);
      save();
      chrome.storage.onChanged.removeListener(onStored);
    },
  };
}

function merge(stored: Partial<State> | undefined): State {
  return {
    ...DEFAULT_STATE,
    ...stored,
    customColors: {
      ...DEFAULT_STATE.customColors,
      ...(stored?.customColors ?? {}),
    },
    scroll: {
      ...DEFAULT_SCROLL,
      ...stored?.scroll,
      speeds: { ...DEFAULT_SCROLL.speeds, ...stored?.scroll?.speeds },
    },
  };
}
