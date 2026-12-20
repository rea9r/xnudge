import { defineManifest } from "@crxjs/vite-plugin";
import { X_PAGES } from "./src/lib/x-pages";
import pkg from "./package.json" with { type: "json" };

export default defineManifest({
  manifest_version: 3,
  name: "xnudge",
  version: pkg.version,
  description: "Nudge X (Twitter) into a more comfortable look.",
  homepage_url: "https://github.com/rea9r/xnudge",
  icons: {
    16: "icons/icon-16.png",
    32: "icons/icon-32.png",
    48: "icons/icon-48.png",
    128: "icons/icon-128.png",
  },
  permissions: ["storage", "scripting"],
  background: { service_worker: "src/background/main.ts", type: "module" },
  host_permissions: X_PAGES,
  action: {
    default_popup: "src/popup/index.html",
    default_title: "xnudge",
    default_icon: {
      16: "icons/icon-16.png",
      32: "icons/icon-32.png",
      48: "icons/icon-48.png",
    },
  },
  content_scripts: [
    {
      matches: X_PAGES,
      js: ["src/content/main.ts"],
      run_at: "document_start",
    },
  ],
});
