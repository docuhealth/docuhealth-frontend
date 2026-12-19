import { describe, expect, it } from "vitest";
import { cropAt, photoPlacement } from "@/features/hospital-admin/lib/banner-crop";

const photo = { width: 4000, height: 2000 };

describe("banner crop", () => {
  it("shows the widest banner-shaped part of the photo at no zoom, centred", () => {
    expect(cropAt(photo, 1, 2000, 1000)).toEqual({ x: 0, y: 500, width: 4000, height: 1000 });
  });

  it("zooms in around the centre and never shows past the photo's edges", () => {
    expect(cropAt(photo, 2, 2000, 1000)).toEqual({ x: 1000, y: 750, width: 2000, height: 500 });
    // Dragged far past the top-left corner: it stops at the corner.
    expect(cropAt(photo, 2, -500, -500)).toEqual({ x: 0, y: 0, width: 2000, height: 500 });
    // A tall photo: the banner is as wide as the photo.
    expect(cropAt({ width: 1000, height: 3000 }, 1, 500, 0)).toMatchObject({ width: 1000, y: 0 });
  });

  it("places the photo in the frame so the crop fills it", () => {
    expect(photoPlacement(photo, { x: 1000, y: 750, width: 2000, height: 500 })).toEqual({
      width: "200%",
      left: "-50%",
      top: "-150%",
    });
  });
});
