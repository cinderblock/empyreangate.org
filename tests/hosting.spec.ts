import { expect, test } from "@playwright/test";

// The built site as Workers static assets serves it (`bun run preview`,
// which is `wrangler dev` with wrangler.jsonc, `_headers` from
// scripts/postbuild.ts, and public/_redirects). From ssg-base's test of the
// same name, for this site's Worker, rewrites and trailing slashes.

test("serves the home page with the safety headers", async ({ request }) => {
  const response = await request.get("/");
  expect(response.status()).toBe(200);
  const headers = response.headers();
  expect(headers["content-security-policy"]).toBe(
    "frame-ancestors 'none'; base-uri 'none'; object-src 'none'",
  );
  expect(headers["x-content-type-options"]).toBe("nosniff");
  expect(headers["strict-transport-security"]).toMatch(/^max-age=\d+$/);
  expect(headers["referrer-policy"]).toBe("strict-origin-when-cross-origin");
  expect(headers["cross-origin-opener-policy"]).toBe("same-origin");
  // The playground uses the camera, microphone and motion sensors.
  expect(headers["permissions-policy"]).toBeUndefined();
  // A local build is a production build.
  expect(headers["x-robots-tag"]).toBeUndefined();
});

test("answers an unknown path with the not-found page and a 404", async ({
  request,
}) => {
  for (const path of ["/nonexistent-page", "/deep/nonexistent-page"]) {
    const response = await request.get(path);
    expect(response.status(), path).toBe(404);
    expect(await response.text(), path).toContain("Nothing here.");
  }
});

test("doesn't cache a missing asset's 404 for good", async ({ request }) => {
  const response = await request.get("/assets/missing-0000000.js");
  expect(response.status()).toBe(404);
  expect(response.headers()["cache-control"]).not.toContain("immutable");
});

test("redirects to directory URLs, and away from index.html", async ({
  request,
}) => {
  for (const [from, to] of [
    ["/playground", "/playground/"],
    ["/index.html", "/"],
    ["/404.html", "/404"],
  ]) {
    const response = await request.get(from, { maxRedirects: 0 });
    expect(response.status(), from).toBe(307);
    expect(
      new URL(response.headers()["location"]!, "http://x").pathname,
      from,
    ).toBe(to);
  }
});

test("serves the playground for its patch URLs, and its files as themselves", async ({
  request,
}) => {
  for (const path of ["/playground/p/abc", "/playground/builtin/x/y"]) {
    const response = await request.get(path);
    expect(response.status(), path).toBe(200);
    expect(await response.text(), path).toContain('"routes/playground"');
  }
  const docs = await request.get("/playground/agents.md");
  expect(docs.status()).toBe(200);
  expect(await docs.text()).toMatch(/^# /);
});

test("runs the Worker for /api/*", async ({ request }) => {
  // No LIVE_URL in the test server (playwright.config.ts): the gate is dark.
  const response = await request.get("/api/live");
  expect(response.status()).toBe(200);
  expect(await response.json()).toEqual({ live: false });
});

test("doesn't serve _headers or _redirects themselves", async ({ request }) => {
  expect((await request.get("/_headers")).status()).toBe(404);
  expect((await request.get("/_redirects")).status()).toBe(404);
});
