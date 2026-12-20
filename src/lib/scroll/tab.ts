import type { ScrollRequest, ScrollStatus } from "./messages";

const CONNECT_ATTEMPTS = 20;
const CONNECT_INTERVAL_MS = 50;

/** Asks the page in a tab. Resolves to null when the tab can't be reached. */
export async function askTab(tabId: number, request: ScrollRequest): Promise<ScrollStatus | null> {
  const reachable = (await send(tabId, "scroll:status")) ?? (await connect(tabId));
  return reachable && request !== "scroll:status" ? send(tabId, request) : reachable;
}

function send(tabId: number, request: ScrollRequest): Promise<ScrollStatus | null> {
  return chrome.tabs.sendMessage<ScrollRequest, ScrollStatus>(tabId, request).catch(() => null);
}

/** Tabs opened before the extension was installed or updated don't have its content script yet. */
async function connect(tabId: number): Promise<ScrollStatus | null> {
  const files = chrome.runtime.getManifest().content_scripts?.[0]?.js ?? [];
  try {
    await chrome.scripting.executeScript({ target: { tabId }, files });
  } catch {
    return null;
  }
  for (let attempt = 0; attempt < CONNECT_ATTEMPTS; attempt++) {
    const status = await send(tabId, "scroll:status");
    if (status) return status;
    await new Promise((resolve) => setTimeout(resolve, CONNECT_INTERVAL_MS));
  }
  return null;
}
