/** The longest side a shrunk photo keeps: plenty for a profile picture. */
const LONGEST_SIDE = 1600;

/**
 * A copy of the picture `file` as a JPEG of at most `maxBytes`, scaled down so its longest side is
 * 1600px or less, or `null` when the browser can't read it or it still doesn't fit.
 */
export async function fitImage(file: Blob, maxBytes: number): Promise<Blob | null> {
  if (typeof createImageBitmap !== "function") return null;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, LONGEST_SIDE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const shrunk = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", 0.85),
    );
    return shrunk && shrunk.size <= maxBytes ? shrunk : null;
  } catch {
    return null;
  }
}
