// Types for image imports built by vite-imagetools (see vite.config.ts).
// `picture` must come last in the query: `./shot.png?picture` or
// `./shot.png?w=400;800&picture`.

declare module "*?picture" {
  const picture: import("vite-imagetools").Picture;
  export default picture;
}

declare module "*&picture" {
  const picture: import("vite-imagetools").Picture;
  export default picture;
}
