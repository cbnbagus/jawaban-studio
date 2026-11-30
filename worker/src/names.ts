// Readable names for saved files, e.g. "hari-06-come-to-me-when-you-are-weary.jpg".
// (The dashboard has the same rules in dashboard/src/jpeg.ts.)

export const slug = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);

export const fileBase = (ep: { day: number; title: string }) =>
  `hari-${String(ep.day).padStart(2, "0")}-${slug(ep.title) || "episode"}`;

// Tells the browser which name to use when the file is downloaded or saved.
export const downloadAs = (name: string) => `attachment; filename="${name}"`;
