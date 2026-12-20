import { askTab } from "../lib/scroll/tab";
import { X_PAGES } from "../lib/x-pages";

// Open tabs still run the previous version, or none. Reaching them puts this one in charge.
// Turning the extension back on needs the same, but has no event other than this starting
const ready = chrome.tabs.query({ url: X_PAGES, discarded: false }).then((tabs) => {
  for (const { id } of tabs) if (id !== undefined) void askTab(id, "scroll:status");
});
chrome.runtime.onInstalled.addListener(() => ready);
