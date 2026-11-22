import { defineConfig } from "@playwright/test";
import base from "./playwright.config";

/**
 * The tests that need WebGPU (the playground's live preview: the phone dock,
 * Touch-node patches). Headless Chromium has none, so those skip themselves
 * in the normal run; the installed Chrome, headless, has it on a machine
 * with a GPU. `bun run test:gpu`.
 *
 * It builds and serves its own preview, like the normal run. Other worktrees
 * serve their previews on the same port 4180, so reusing whatever is there
 * would silently test someone else's build. Set PW_REUSE_SERVER=1 only when
 * the server on 4180 is this checkout's own `bun run preview`.
 */
export default defineConfig({
  ...base,
  projects: [
    {
      name: "chrome-gpu",
      use: {
        channel: "chrome",
        launchOptions: {
          args: [
            "--enable-unsafe-webgpu",
            "--enable-features=Vulkan",
            "--ignore-gpu-blocklist",
          ],
        },
      },
    },
  ],
  webServer: {
    ...base.webServer!,
    reuseExistingServer: process.env.PW_REUSE_SERVER === "1",
  },
});
