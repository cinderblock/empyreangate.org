/// <reference types="bun" />
// Checks the static build before it deploys, as ssg-base's does. Runs last
// in `bun run build` (after postbuild.ts, so it sees what ships) and fails
// the build if:
//
// - build/client/404.html is missing or isn't the not-found page. Workers
//   static assets serves it with a 404 status for unknown paths
//   ("not_found_handling" in wrangler.jsonc); without it, every unknown
//   path is a soft 404.

import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const client = fileURLToPath(new URL("../build/client", import.meta.url));

// The id of the `/404` route in app/routes.ts. A prerendered page lists the
// modules of the routes it matched, so this is in the not-found page only.
const notFoundRoute = '"routes/404":';

const problems: string[] = [];

function page(path: string): string | undefined {
  const file = join(client, path);
  if (existsSync(file)) return readFileSync(file, "utf8");
  problems.push(`missing build/client/${path}`);
}

const notFound = page("404.html");
if (notFound !== undefined && !notFound.includes(notFoundRoute)) {
  problems.push("build/client/404.html is not the not-found page");
}
if (existsSync(join(client, "404"))) {
  problems.push("build/client/404/ is left over (serve it as /404.html only)");
}
if (page("index.html")?.includes(notFoundRoute)) {
  problems.push("build/client/index.html is the not-found page");
}

if (problems.length) {
  console.error(
    `Build check failed:\n${problems.map((p) => `  - ${p}`).join("\n")}`,
  );
  process.exit(1);
}
console.log("Build check passed: 404.html is the not-found page.");
