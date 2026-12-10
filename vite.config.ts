import { reactRouter } from "@react-router/dev/vite";
import { defineConfig, searchForWorkspaceRoot } from "vite";
import { imagetools } from "vite-imagetools";
import { buildId, siteOrigin } from "./scripts/build-context.ts";

// Developing the playground against a local gate checkout: `PATCH_WEB_DIR`
// names its packages/patch-web (with the wasm built), and these aliases take
// the package's entry points from there instead of the installed web-dist, so
// neither package.json nor bun.lock changes. Its React and React Flow are
// deduped onto this project's copies, or hooks would see two Reacts.
const patchWebDir = process.env.PATCH_WEB_DIR?.replace(/\\/g, "/");
const patchWebAlias = patchWebDir
  ? [
      {
        find: "@empyrean-gate/patch-web/editor.css",
        replacement: `${patchWebDir}/src/editor/editor.css`,
      },
      {
        find: "@empyrean-gate/patch-web/editor",
        replacement: `${patchWebDir}/src/editor/index.ts`,
      },
      {
        find: "@empyrean-gate/patch-web/files",
        replacement: `${patchWebDir}/src/editor/files.ts`,
      },
      {
        find: "@empyrean-gate/patch-web/runtime",
        replacement: `${patchWebDir}/src/runtime/index.ts`,
      },
      {
        find: "@empyrean-gate/patch-web/types",
        replacement: `${patchWebDir}/src/types.ts`,
      },
      {
        find: "@empyrean-gate/patch-web/agent",
        replacement: `${patchWebDir}/src/agent/index.ts`,
      },
    ]
  : [];

// Widths built for an image imported with `?picture` (ssg-base's preset).
// Widths larger than the source are clamped to it, so a small image yields
// fewer files.
const PICTURE_WIDTHS = [640, 960, 1280, 1920, 2560];

export default defineConfig({
  plugins: [
    // `import shot from "./shot.jpg?picture"` builds AVIF, WebP, and a
    // fallback (PNG for PNG sources, JPEG otherwise) at each width, with
    // hashed file names, auto-oriented and without EXIF, for the <Picture>
    // component. Directives in the import override these (e.g.
    // `?w=400;800&picture`). Other image imports are untouched. The
    // extensions match in any case, as photos/ takes `IMG_1234.JPG`.
    imagetools({
      include: /^[^?]+\.(avif|gif|heif|jpe?g|png|tiff?|webp)(\?.*)?$/i,
      defaultDirectives: async (url, metadata) => {
        if (!url.searchParams.has("picture")) return new URLSearchParams();
        const fallback = (await metadata()).format === "png" ? "png" : "jpg";
        return new URLSearchParams({
          w: PICTURE_WIDTHS.join(";"),
          format: `avif;webp;${fallback}`,
          as: "picture",
        });
      },
    }),
    reactRouter(),
  ],
  resolve: {
    alias: patchWebAlias,
    dedupe: ["react", "react-dom", "@xyflow/react"],
  },
  // Where this build is served: production, or a Preview's own subdomain;
  // and which build it is, for failure counts and reports. See
  // scripts/build-context.ts.
  define: {
    __SITE_ORIGIN__: JSON.stringify(siteOrigin(process.env)),
    __BUILD_ID__: JSON.stringify(buildId(process.env)),
  },
  server: {
    host: "0.0.0.0",
    allowedHosts: ["noook", "noook.tsl"],
    // Developing the playground against a local gate checkout (a `file:` or
    // `link:` dependency on its packages/patch-web): let the dev server read
    // that directory too, or the wasm fetch is refused. See README.
    fs: process.env.PATCH_WEB_DIR
      ? {
          allow: [
            searchForWorkspaceRoot(process.cwd()),
            process.env.PATCH_WEB_DIR,
          ],
        }
      : undefined,
  },
  // The patch core's wasm is located with `new URL(..., import.meta.url)`,
  // which pre-bundling would break by moving the JS away from the .wasm.
  // Excluding it also hides its imports from the dependency scan, so its
  // React Flow (whose zustand needs a CommonJS shim converted) is pre-bundled
  // by name.
  optimizeDeps: {
    exclude: ["@empyrean-gate/patch-web"],
    include: ["@xyflow/react"],
  },
});
