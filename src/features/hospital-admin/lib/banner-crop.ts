// The banner photo editor's sums: which part of the photo the banner shows, as the admin drags
// and zooms it. Everything is in the photo's own pixels.

/** The banner's shape (width over height), as saved: wide, like the dashboard's banner. */
const BANNER_RATIO = 4;
/** The saved photo's size: sharp on a wide screen, well under the 5 MB limit as a JPEG. */
export const BANNER_OUTPUT = { width: 2400, height: 2400 / BANNER_RATIO };
export const MIN_ZOOM = 1;
export const MAX_ZOOM = 3;

/** The part of the photo the banner shows: its top-left corner and size. */
export type Crop = { x: number; y: number; width: number; height: number };

/**
 * The crop at `zoom` (1 shows as much of the photo as the banner's shape allows), centred on
 * (`centreX`, `centreY`) as far as the photo's edges let it.
 */
export function cropAt(
  photo: { width: number; height: number },
  zoom: number,
  centreX: number,
  centreY: number,
): Crop {
  const fullWidth = Math.min(photo.width, photo.height * BANNER_RATIO);
  const width = fullWidth / zoom;
  const height = width / BANNER_RATIO;
  const clamp = (value: number, max: number) => Math.min(Math.max(value, 0), max);
  return {
    x: clamp(centreX - width / 2, photo.width - width),
    y: clamp(centreY - height / 2, photo.height - height),
    width,
    height,
  };
}

/** The crop's centre, to zoom or move around. */
export const centreOf = (crop: Crop) => ({
  x: crop.x + crop.width / 2,
  y: crop.y + crop.height / 2,
});

/**
 * Where the photo sits in the banner frame, as CSS percentages of the frame: its width, and how
 * far its top-left corner sits above and left of the frame's.
 */
export function photoPlacement(photo: { width: number; height: number }, crop: Crop) {
  return {
    width: `${(photo.width / crop.width) * 100}%`,
    left: `${(-crop.x / crop.width) * 100}%`,
    top: `${(-crop.y / crop.height) * 100}%`,
  };
}
