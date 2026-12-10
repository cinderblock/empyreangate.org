/**
 * Post-build fixups that the prerenderer doesn't do itself.
 *
 * 1. Emit `sitemap.xml` from the prerendered routes, so it can never drift
 *    out of sync with what actually shipped.
 * 2. Write `_headers`: a few safety headers on every build, plus
 *    `X-Robots-Tag: noindex` on a preview (any branch but master, on Workers
 *    Builds), which also gets a full-disallow robots.txt. See
 *    build-context.ts.
 * 3. Docs for AI agents (`/llms.txt`, `/playground/agents.md` and the JSON
 *    beside it), generated from the gate's patch core. See agent-docs.ts.
 */

import { readdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { writeAgentDocs } from "./agent-docs";
import {
  PREVIEW_ROBOTS,
  buildKind,
  headersFile,
  siteOrigin,
} from "./build-context";

const OUT = "build/client";
const SITE = "https://empyreangate.org";

/** Routes deliberately kept out of the sitemap. (The not-found page is
 * `404.html`, not a directory, so it is never listed.) */
const EXCLUDE = new Set(["/admin"]);

/** Every prerendered `index.html` is one real URL. */
async function routes(dir: string, prefix = ""): Promise<string[]> {
  const found: string[] = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      // Hashed build output, not routes.
      if (entry.name === "assets") continue;
      found.push(
        ...(await routes(join(dir, entry.name), `${prefix}/${entry.name}`)),
      );
    } else if (entry.name === "index.html") {
      found.push(prefix === "" ? "/" : prefix);
    }
  }
  return found;
}

const urls = (await routes(OUT))
  .filter((r) => !EXCLUDE.has(r))
  .sort((a, b) => a.localeCompare(b));

const sitemap = [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  ...urls.map((u) => `  <url><loc>${SITE}${u === "/" ? "/" : u}</loc></url>`),
  "</urlset>",
  "",
].join("\n");

await writeFile(join(OUT, "sitemap.xml"), sitemap, "utf8");
console.log(`Emitted ${join(OUT, "sitemap.xml")} with ${urls.length} URL(s)`);

const kind = buildKind(process.env);
await writeFile(join(OUT, "_headers"), headersFile(kind), "utf8");
console.log(`Emitted ${join(OUT, "_headers")} (${kind})`);

if (kind === "preview") {
  await writeFile(join(OUT, "robots.txt"), PREVIEW_ROBOTS, "utf8");
  console.log(
    `Preview build of ${process.env.WORKERS_CI_BRANCH}: noindex _headers and a disallow-all robots.txt`,
  );
}

for (const path of await writeAgentDocs(OUT, siteOrigin(process.env))) {
  console.log(`Emitted ${path}`);
}
