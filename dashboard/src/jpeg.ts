// Thumbnails are always stored as JPG (some image tools save WEBP, which YouTube and many
// apps don't take), and saved files get a readable name such as
// "hari-06-come-to-me-when-you-are-weary.jpg". (The worker has the same rules in names.ts.)

const slug = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);

export const fileBase = (ep: { day: number; title: string }) =>
  `hari-${String(ep.day).padStart(2, "0")}-${slug(ep.title) || "episode"}`;

// Upload settings for a finished thumbnail: JPG, saved as "hari-XX-judul.jpg".
export const thumbMeta = (ep: { day: number; title: string }) => ({
  contentType: "image/jpeg",
  contentDisposition: `attachment; filename="${fileBase(ep)}.jpg"`,
});

// Is the stored file a JPG? (By the name in its link; the worker checks the real content.)
export const isJpgUrl = (url: string | null | undefined) => {
  if (!url) return false;
  try {
    return /\.jpe?g$/i.test(decodeURIComponent(new URL(url).pathname));
  } catch {
    return false;
  }
};

// Any picture the browser can show (WEBP, PNG, …) → JPG, same size. JPGs are kept as they are.
export const toJpeg = async (file: File): Promise<Blob> => {
  if (file.type === "image/jpeg") return file;
  const img = await createImageBitmap(file);
  const canvas = document.createElement("canvas");
  canvas.width = img.width;
  canvas.height = img.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Browser tidak bisa mengubah gambar ke JPG");
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0);
  img.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Gagal mengubah gambar ke JPG"))), "image/jpeg", 0.92),
  );
};
