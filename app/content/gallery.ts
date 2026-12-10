/**
 * The photo gallery.
 *
 * Originals go in `photos/` (committed; see its README). Each slot names one
 * by its slug: `photos/Gate Night Wide.jpg` becomes `gate-night-wide`. On a
 * Preview, a slot whose photo isn't there yet renders as a labelled
 * placeholder, so it stays obvious during review which shots are still
 * needed; production leaves it out.
 */

import type { Picture } from "vite-imagetools";
import type { Person } from "./credits";

/** Took the unSCruz 2024 night shots. Credited by the name given, no link. */
const TEDX: Person = { name: "TedX" };

/**
 * Every original in `photos/`, built by vite-imagetools (`?picture`, see
 * vite.config.ts) into AVIF, WebP and JPEG at several widths, with EXIF
 * (GPS included) left out. Keyed by path.
 */
const ORIGINALS = import.meta.glob<Picture>(
  ["../../photos/*", "!../../photos/README.md"],
  { query: "?picture", import: "default", eager: true },
);

/** "IMG 1234 (final).JPG" -> "img-1234-final" */
export function photoSlug(file: string): string {
  return file
    .replace(/^.*\//, "")
    .replace(/\.[^.]*$/, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** The built photos, by slug. */
export const PHOTO_ASSETS: Record<string, Picture> = {};
for (const [path, picture] of Object.entries(ORIGINALS)) {
  const slug = photoSlug(path);
  if (PHOTO_ASSETS[slug]) {
    throw new Error(`Two files in photos/ become "${slug}"; rename one`);
  }
  PHOTO_ASSETS[slug] = picture;
}

export interface Photo {
  slot: string;
  caption: string;
  /** Portrait slots get a taller frame in the grid. */
  orientation: "landscape" | "portrait";
  /** Slug of the original in `photos/`. */
  asset?: string;
  /** Who took it, credited under the caption. */
  by?: Person;
}

export const PHOTOS: Photo[] = [
  {
    slot: "night-wide",
    caption: "The ring at night from the dance floor.",
    orientation: "landscape",
    asset: "unscruz-2024-night-warm",
    by: TEDX,
  },
  {
    slot: "unscruz-2024",
    caption: "unSCruz 2024.",
    orientation: "landscape",
    asset: "unscruz-2024-night-cool",
    by: TEDX,
  },
  {
    slot: "gateway-fire",
    caption: "The gateway, and the fire beneath it.",
    orientation: "portrait",
  },
  {
    slot: "day-canopy",
    caption: "The canopy by day, shading the plaza.",
    orientation: "landscape",
  },
  {
    slot: "crowd-under",
    caption: "Looking straight up from under the centre.",
    orientation: "portrait",
  },
  {
    slot: "build",
    caption: "Raising it.",
    orientation: "landscape",
  },
  {
    slot: "regional",
    caption: "On the road.",
    orientation: "landscape",
  },
];
