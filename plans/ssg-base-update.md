# Bring empyreangate.org up to date with ssg-base

## Goal

Adopt what fits from [cinderblock/ssg-base](https://github.com/cinderblock/ssg-base)
master `c1faa1f` (template modernisation, image optimisation, Workers static
assets), adapting or skipping what clashes with this site's own setup.
Cameron asked for this on 2026-12-10 (via an orchestrating T3 thread).

## Environment

- Worktree `C:\Users\camer\.t3\worktrees\empyreangate.org\ssg-base-update-b4931d5b56ed3932`,
  branch `ssg-base-update`, from local `dev` at `f5a3845` (3 commits ahead of
  `origin/dev`, which is itself 14 commits ahead: Web dist bumps and
  playground work). Bun 1.4.4 locally.
- Template checkout (read only): `C:\Users\camer\git\Personal Projects\ssg-base`.
- Ops repo (read only): `cloudflare/config/projects/empyreangate.yaml`.
- Repo is public (`gh repo view`): nothing business-related goes in here.

## Is this site built from ssg-base?

Yes. Its history starts with the template's own commits, `aa8f87a` "Initial
SSG boilerplate" through `c4a7a08` "Update all dependencies to latest
stable" (same SHAs as ssg-base), and the site's own work starts at `eaac7d6`.
So the template changes to consider are `c4a7a08..c1faa1f`.

## Hosting today

Already on **Workers static assets**, deployed by **Workers Builds**, since
`eaac7d6` (2026-10-11): `wrangler.jsonc` with a Worker script for `/api/*`
(`main: worker/index.ts`, `run_worker_first: ["/api/*"]`), assets from
`build/client`, `not_found_handling: "404-page"`, Previews at
`<branch>.empyreangate.org`. Ops provisions worker `empyreangate-org`
(`worker: { external: true, provision: true }`), the custom domain, the R2
bucket, Turnstile and the Access app on `dev.empyreangate.org`. GitHub
Actions only checks.

**So there is no Pages-to-Workers cutover:** no ops diff and no dashboard
steps are needed. The template's Workers work is adopted only where it
improves what the site already has (below).

## Decisions: adopt, adapt, skip

### Template modernisation (`plans/template-modernization.md`)

- **Real `404.html` with a 404 status: adapt.** The site already serves a
  real 404: `scripts/postbuild.ts` _copies_ `404/index.html` to `404.html`.
  Adopt the template's `buildEnd` hook in `react-router.config.ts`, which
  _moves_ it, so `/404/` no longer exists as a second 200 page, and drop the
  copy from postbuild. Keep the site's explicit prerender list (the
  `playground/*` splat has no static path, and the site has a concrete
  `route("404")` as well as the catch-all).
- **`scripts/check-build.ts`: adopt**, run at the end of `bun run build`
  (after postbuild, so it checks what actually ships). Same 404 and image
  checks as the template; the comment names this site's hosting.
- **CI checks only, deploys nothing: already so.** Adopt the template's
  `actions/checkout@v7`, `actions/upload-artifact@v7` and the Playwright
  report uploaded on failure. Keep the site's extra steps (unit tests, the
  build artifact) and its `web-dist-bump.yml`.
- **oxfmt: already adopted**; version bumped with the rest.
- **Current dependency versions: adopt**, every dependency to its latest
  (TypeScript 7, oxfmt, Vite, React Router, wrangler, Playwright, ...), except
  `@empyrean-gate/patch-web`, which the Web dist bump workflow owns.
- **`.gitattributes` `* text=auto eol=lf`: already present** (the site added
  it itself, with a longer comment). Nothing to do.
- **`resolve.tsconfigPaths`: skip.** The site has the `~/*` path in
  tsconfig but imports nothing through it (relative imports throughout).
- **Icons and social meta (`app/site.ts` `pageMeta()`, `scripts/icons.ts`,
  `assets/og.svg`, favicon PNGs): skip.** The site has its own: per-page
  meta with Preview-aware `og:image` (`scripts/build-context.ts`), PWA icons
  from `scripts/icons.ts` (sharp), and `bun run og` capturing the live hero.
- **Scripts resolving paths from `import.meta.url`: skip.** Every site
  script is run from the repo root by `bun run`; not worth the churn.

### Image optimisation (`plans/image-optimisation.md`)

- **vite-imagetools `?picture`, `<Picture>`, `app/images.d.ts`: adopt.**
  The extension filter is made case-insensitive (`photos/README.md` allows
  `.JPG`; the plugin's default `include` is lower-case only).
- **Global `img` CSS: skip.** The gallery has its own `.photo img` rule, and
  a global `display: block` could change images in the playground's editor.
- **Build checks: adopt.** They fail the current build: the gallery's two
  photos are `<picture>` with a WebP source only (no AVIF) from
  `public/photos/`, written by the site's own `scripts/photos.ts`.
- **Gallery: switch to `<Picture>`** (the check needs it, and it gains AVIF).
  `photos/` keeps the committed originals; `app/content/gallery.ts` imports
  them all with `import.meta.glob(..., { query: "?picture" })` and finds a
  slot's by the same slug as before. That makes `scripts/photos.ts`,
  `app/content/photo-manifest.ts`, `public/photos/` and `bun run photos`
  obsolete; they go. Widths become the template's preset (640-2560, clamped
  to the original) instead of 800/1600/2400.
- **`tests/picture.spec.ts`: adapt.** The component tests as they are; the
  page test checks a gallery photo instead of the template's social card.

### Workers static assets (`plans/workers-static-assets.md`)

The site was already on Workers static assets, with more than the template
(a Worker script for `/api/*`, bindings, Previews on its own subdomain).

- **`wrangler.jsonc`: keep the site's.** Adopt only the `dev` block (port
  and `0.0.0.0`) and a current `compatibility_date`.
- **`html_handling: "drop-trailing-slash"`: skip.** The site's directory
  pages are served at `/playground/` (the default `auto-trailing-slash`),
  and its `_redirects` rewrites and launch check assume that.
- **`public/_headers`: adapt.** The site writes `_headers` from
  `scripts/build-context.ts` (a Preview adds `X-Robots-Tag: noindex`), so
  the template's headers go there: HSTS (no `includeSubDomains`, as in the
  template), `Cross-Origin-Opener-Policy: same-origin`, and `base-uri` /
  `object-src 'none'` in the CSP. Still no `Permissions-Policy`: the
  playground uses the camera, microphone and motion sensors. **Not** the
  template's `immutable` caching for `/assets/*`: under `wrangler dev` the
  header also lands on the 404 for a missing asset, and ISSUES.md records
  pages asking for a not-yet-served `/assets/manifest-*.js` right after a
  deploy, which a browser would then keep for a year. ssg-base reproduced
  it and dropped the rule too (`18c40d7`, 2026-12-10), so this now matches
  the template.
- **`bun run preview` = `wrangler dev`: adopt.** Playwright then tests the
  build as Cloudflare serves it, Worker and `_redirects` included, so the
  two `vite preview` plugins that imitated the deploy
  (`rewritesLikeTheDeploy`, `trailingSlashLikeTheDeploy`) go. Port stays
  4180 (set in `wrangler.jsonc`), as the GPU tests, `bun run og` and other
  worktrees expect.
- **`hosting` Playwright test: adopt, adapted** to this site's headers,
  trailing slashes, `_redirects` rewrites and Worker. Its own `hosting`
  project (API requests only), as in the template; CI runs it with
  Chromium. The test server runs with `--var LIVE_URL:` so `/api/live`
  never asks the real gate.
- **README Deployment section: keep the site's** (it already documents
  Workers Builds in more detail); update the header list and the preview
  server.

## Progress

- [x] Confirm the site is from ssg-base; find how it deploys.
- [x] Dependencies to current (`6f9ff16`).
- [x] CI (`b43fb50`).
- [x] Real 404 and build check (`c44b280`).
- [x] Images (`65e4d71`).
- [x] Worker starts under `wrangler dev` (`ddd8126`, pre-existing bug).
- [x] Hosting: `wrangler dev` preview, `_headers`, hosting test, README
      (`b42c262`); CI runs the hosting project.
- [x] Checks: fmt:check, typecheck, unit tests (82 pass), build (with the
      new check), Playwright 350 passed / 5 failed / 36 skipped under load;
      re-run alone, 4 of the 5 pass. The fifth (WebKit, "a patch that cannot
      run says so") fails 1 in 3 even alone: the flake already in
      ISSUES.md, with today's data added.
- [x] Rebased onto `origin/dev` (`db9686f`, 2026-12-10); `bun.lock`
      re-resolved with `bun install` (patch-web `f0ba4df` seeded in Bun's
      cache as below). fmt:check, typecheck, 84 unit tests, build, and
      Playwright chromium + hosting (124 passed, 12 skipped) all pass.
- [x] Pushed to `dev` (`f99ffbe`) on Cameron's yes; local `dev` synced.
- [x] Workers Builds run for `f99ffbe` succeeded (2026-12-10 1:55 PM PST
      (21:55Z)). https://dev.empyreangate.org serves the new build: gallery
      `<picture>` with AVIF/WebP/JPEG sources, HSTS and COOP headers, an
      unknown path answers 404 "Nothing here.", and `/404/` redirects to
      `/404` (the `404.html` file, 200, as in ssg-base).

## Merging this branch

- **Live deploy:** nothing to cut over (already Workers). Merging changes
  what Workers Builds builds: newer wrangler (4.172) and
  `compatibility_date` 2026-12-09, vite-imagetools (sharp, which the build
  already used for photos and icons), and new response headers, HSTS
  included (2 years on each hostname that serves the build: the apex and
  the Preview hostnames). `bun.lock` keeps `lockfileVersion: 1` and
  `configVersion: 0`, so the Bun pinned in Workers Builds' `BUN_VERSION`
  (1.4.2 when the site plan was written) still reads it with
  `--frozen-lockfile`. Production stays dark on master either way
  (`wrangler versions upload`), and `dev` is the branch to try it on.
- **Divergence (resolved):** the branch was on local `dev` (`f5a3845`, 3
  unpushed commits) while `origin/dev` had 14 newer commits, mostly Web
  dist bumps. Rebased onto `origin/dev`, resolving `bun.lock` by keeping
  upstream's and re-running `bun install` (with the Bun/GitHub workaround
  below).

## Findings / gotchas

- **The Worker didn't start under `wrangler dev`** (any wrangler, any
  compatibility date): `Uncaught TypeError: Incorrect type for map entry
  'LIVE_TTL_MS': the provided value is not of type 'function or
  ExportedHandler'`. workerd treats every named export of the entry module
  as an entrypoint; a number export breaks it. Since `7a3c37a`
  (2026-10-17). Fixed in `ddd8126` by not exporting it (nothing imported it).
  Not Windows Security: the error is workerd's own config check, Defender's
  Operational log and `Get-MpThreatDetection` show nothing for workerd or
  wrangler, and removing the export alone makes it start.
- **Bun on noook can't complete TLS with github.com hosts** (2026-12-10):
  `bun install` fails with `TLSHandshakeFailed downloading tarball
  @empyrean-gate/patch-web@github:...`; Bun 1.4.4 and 1.4.5 alike, while
  Node, PowerShell and openssl reach the same hosts. Worked around by
  fetching `https://api.github.com/repos/TomSawyerLabs/empyrean-gate/tarball/<sha>`
  with Node (its sha512 matches `bun.lock`), extracting it to
  `~/.bun/install/cache/@GH@TomSawyerLabs-empyrean-gate-<sha>@@@1` with a
  `.bun-tag` file holding the directory name. `bun update` of named
  packages leaves the GitHub dependency alone.
- `@xyflow/react` 13 is out, but patch-web's peer range is `^12.11.3`: held
  at 12.12.1.
- Vite 8.4 warns about extensionless imports in `vite.config.ts` (planned
  `configLoader: 'native'` default); fixed by importing
  `./scripts/build-context.ts` with `allowImportingTsExtensions`.
- vite-imagetools keeps the original file name in the asset name
  (`UnSCruz 2024 Night Warm-<hash>.avif`); Vite URL-encodes it in
  `srcset`, so spaces are safe.
- `home.spec.ts:74` ("Play it live") fails under load on Chromium too: the
  button appears after ~4 s on a busy machine, past the 5 s assertion
  window once page load is counted. Already in ISSUES.md.

## Open questions

1. ~~Push to `dev`?~~ Answered yes (2026-12-10); pushed. Never `master`.
2. ~~Raise the `immutable`-on-404 problem with ssg-base?~~ Answered yes
   (2026-12-10); sent to ssg-base's thread "ssg-base: build-time image
   optimisation" (`mcp:aed7ca67-1fed-4106-9af0-f08cd59e77b1`).

## Things not to do

- Don't change Cloudflare, ops, ssg-base, or any live site.
- Don't push without asking (`master` must never be pushed; see CLAUDE.md).
