import type { ScrollState } from "../lib/scroll/messages";
import { askTab } from "../lib/scroll/tab";
import { X_PAGES } from "../lib/x-pages";

// Subdomains include places like the help center, which is not what "Go to X" means
const MAIN_PAGES = ["*://x.com/*", "*://twitter.com/*"];

export type XTab =
  /** The current tab shows X and can be controlled. */
  | { place: "here"; tabId: number; state: ScrollState }
  /** The current tab shows X but has to be reloaded first. */
  | { place: "stuck"; tabId: number }
  /** X is open, but in another tab. */
  | { place: "elsewhere"; tabId: number }
  | { place: "nowhere" };

export async function findXTab(): Promise<XTab> {
  const [current] = await chrome.tabs.query({ active: true, currentWindow: true, url: X_PAGES });
  if (current?.id !== undefined) {
    const status = await askTab(current.id, "scroll:status");
    return status
      ? { place: "here", tabId: current.id, ...status }
      : { place: "stuck", tabId: current.id };
  }
  const [latest] = (await chrome.tabs.query({ url: MAIN_PAGES })).sort(
    (a, b) => (b.lastAccessed ?? 0) - (a.lastAccessed ?? 0),
  );
  return latest?.id === undefined ? { place: "nowhere" } : { place: "elsewhere", tabId: latest.id };
}

export async function togglePlaying(tabId: number): Promise<XTab> {
  const status = await askTab(tabId, "scroll:toggle");
  return status ? { place: "here", tabId, ...status } : findXTab();
}

export async function showXTab(tab: XTab): Promise<void> {
  if (tab.place === "stuck") {
    await chrome.tabs.reload(tab.tabId);
  } else if (tab.place === "nowhere") {
    await chrome.tabs.create({ url: "https://x.com/home" });
  } else {
    const { windowId } = (await chrome.tabs.update(tab.tabId, { active: true })) ?? {};
    if (windowId !== undefined) await chrome.windows.update(windowId, { focused: true });
  }
  window.close();
}
