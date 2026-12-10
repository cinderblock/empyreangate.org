import { test, expect } from "@playwright/test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Picture, type PictureProps } from "../app/components/Picture";

// What a `?picture` import gives the component (see vite.config.ts).
const data: PictureProps["src"] = {
  sources: {
    avif: "/a-640.avif 640w, /a-1280.avif 1280w",
    webp: "/a-640.webp 640w, /a-1280.webp 1280w",
    png: "/a-640.png 640w, /a-1280.png 1280w",
  },
  img: { src: "/a-1280.png", w: 1280, h: 720 },
};

test.describe("<Picture>", () => {
  const render = (props: PictureProps) =>
    `<main>${renderToStaticMarkup(createElement(Picture, props))}</main>`;

  test("offers AVIF, then WebP, then the fallback", async ({ page }) => {
    await page.setContent(render({ src: data, alt: "Example" }));
    const sources = page.locator("picture > source");
    await expect(sources).toHaveCount(3);
    expect(
      await sources.evaluateAll((s) => s.map((e) => e.getAttribute("type"))),
    ).toEqual(["image/avif", "image/webp", "image/png"]);
    await expect(sources.first()).toHaveAttribute("srcset", data.sources.avif!);
    await expect(page.locator("picture > img")).toHaveAttribute(
      "src",
      "/a-1280.png",
    );
  });

  test("defaults to lazy, async, intrinsic size", async ({ page }) => {
    await page.setContent(render({ src: data, alt: "Example" }));
    const img = page.getByRole("img", { name: "Example" });
    await expect(img).toHaveAttribute("width", "1280");
    await expect(img).toHaveAttribute("height", "720");
    await expect(img).toHaveAttribute("loading", "lazy");
    await expect(img).toHaveAttribute("decoding", "async");
    await expect(img).not.toHaveAttribute("fetchpriority");
    await expect(page.locator("picture > source").first()).toHaveAttribute(
      "sizes",
      "(min-width: 1280px) 1280px, 100vw",
    );
  });

  test("priority loads eagerly at high priority", async ({ page }) => {
    await page.setContent(
      render({ src: data, alt: "Hero", priority: true, sizes: "50vw" }),
    );
    const img = page.getByRole("img", { name: "Hero" });
    await expect(img).toHaveAttribute("loading", "eager");
    await expect(img).toHaveAttribute("decoding", "sync");
    await expect(img).toHaveAttribute("fetchpriority", "high");
    await expect(page.locator("picture > source").first()).toHaveAttribute(
      "sizes",
      "50vw",
    );
  });

  test("passes other attributes to the <img>", async ({ page }) => {
    await page.setContent(
      render({ src: data, alt: "", className: "shot", id: "x" }),
    );
    const img = page.locator("picture > img");
    await expect(img).toHaveAttribute("class", "shot");
    await expect(img).toHaveAttribute("id", "x");
    await expect(img).toHaveAttribute("alt", "");
  });
});

test.describe("<Picture> in the gallery", () => {
  test("loads AVIF or WebP in the space it reserved", async ({ page }) => {
    await page.goto("/");
    const img = page.locator(".gallery img").first();
    await img.scrollIntoViewIfNeeded();
    await expect(img).toHaveJSProperty("complete", true);
    await expect(img).toHaveAttribute("width", /^\d+$/);
    await expect(img).toHaveAttribute("height", /^\d+$/);
    await expect(img).toHaveAttribute("loading", "lazy");
    const { currentSrc, naturalWidth, modern } = await img.evaluate(
      (el: HTMLImageElement) => ({
        currentSrc: el.currentSrc,
        naturalWidth: el.naturalWidth,
        modern: [
          ...el.parentElement!.querySelectorAll<HTMLSourceElement>(
            'source[type="image/avif"], source[type="image/webp"]',
          ),
        ].flatMap((s) =>
          s.srcset
            .split(",")
            .map((c) => new URL(c.trim().split(" ")[0], location.href).href),
        ),
      }),
    );
    expect(naturalWidth).toBeGreaterThan(0);
    // AVIF where the browser decodes it (Playwright's WebKit on Windows
    // doesn't), else WebP: never the fallback.
    expect(modern).toContain(currentSrc);
  });

  test("links each photo to its largest WebP", async ({ page, request }) => {
    await page.goto("/");
    const href = await page
      .locator(".gallery .photo-link")
      .first()
      .getAttribute("href");
    expect(href).toMatch(/^\/assets\/.+\.webp$/);
    const response = await request.get(href!);
    expect(response.status()).toBe(200);
    expect(response.headers()["content-type"]).toBe("image/webp");
  });
});
