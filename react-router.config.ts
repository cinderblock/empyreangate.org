import type { Config } from "@react-router/dev/config";
import { renameSync, rmdirSync } from "node:fs";
import { join } from "node:path";

export default {
  ssr: false,
  // Listed explicitly rather than `true`: the catch-all route has no concrete
  // path, so `true` prerenders everything *and* warns about `*` on every
  // build. `/404` is what the host serves on a miss.
  prerender: ["/", "/playground", "/admin", "/privacy", "/404"],
  // Workers static assets answers unknown paths with /404.html and a 404
  // status ("not_found_handling" in wrangler.jsonc). Moved rather than
  // copied, so there is no second copy at /404/ answering 200.
  async buildEnd({ reactRouterConfig }) {
    const client = join(reactRouterConfig.buildDirectory, "client");
    renameSync(join(client, "404", "index.html"), join(client, "404.html"));
    rmdirSync(join(client, "404"));
  },
} satisfies Config;
