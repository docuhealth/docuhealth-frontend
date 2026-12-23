import { queryOptions } from "@tanstack/react-query";

/**
 * An image as a `data:` URL, so it can be drawn into a PDF; null when it can't be read (gone, or
 * its server doesn't allow it), for the page to show something else.
 */
export const imageDataUrlQuery = (url: string | null) =>
  queryOptions({
    queryKey: ["image-data-url", url],
    staleTime: Number.POSITIVE_INFINITY,
    queryFn: async () => {
      if (!url) return null;
      try {
        const response = await fetch(url);
        const image = await response.blob();
        if (!response.ok || !image.type.startsWith("image/")) return null;
        return await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.addEventListener("load", () => resolve(reader.result as string));
          reader.addEventListener("error", () => reject(reader.error ?? new Error("Unreadable")));
          reader.readAsDataURL(image);
        });
      } catch (error) {
        console.warn("Couldn’t read the image", error);
        return null;
      }
    },
  });
