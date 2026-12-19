import { MagnifyingGlassMinusIcon, MagnifyingGlassPlusIcon } from "@phosphor-icons/react";
import { useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { toast } from "sonner";
import {
  FormDialog,
  FormDialogBody,
  FormDialogFooter,
  FormDialogHeader,
} from "@/components/dashboard/form-dialog";
import { Button } from "@/components/ui/button";
import {
  BANNER_OUTPUT,
  centreOf,
  type Crop,
  cropAt,
  MAX_ZOOM,
  MIN_ZOOM,
  photoPlacement,
} from "@/features/hospital-admin/lib/banner-crop";

const ZOOM_STEP = 0.25;

/**
 * Edit Photo: the banner photo in a wide frame, to drag into place and zoom (buttons, or the
 * arrow keys and + / − on the frame). Save draws what the frame shows into a new photo for
 * `onSave`. A photo whose server doesn't allow it (no CORS) can't be redrawn; the admin is told
 * to use Change Photo instead.
 */
export function BannerPhotoEditor({
  src,
  open,
  onOpenChange,
  onSave,
  saving,
}: {
  src: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSave: (photo: File) => void;
  saving: boolean;
}) {
  const frame = useRef<HTMLButtonElement>(null);
  const image = useRef<HTMLImageElement>(null);
  const drag = useRef<{ x: number; y: number; centre: { x: number; y: number } } | null>(null);
  const [photo, setPhoto] = useState<{ width: number; height: number } | null>(null);
  const [zoom, setZoom] = useState(MIN_ZOOM);
  const [crop, setCrop] = useState<Crop | null>(null);

  function loaded() {
    const img = image.current;
    if (!img) return;
    const size = { width: img.naturalWidth, height: img.naturalHeight };
    setPhoto(size);
    setZoom(MIN_ZOOM);
    setCrop(cropAt(size, MIN_ZOOM, size.width / 2, size.height / 2));
  }

  function zoomTo(next: number) {
    if (!photo || !crop) return;
    const value = Math.min(Math.max(next, MIN_ZOOM), MAX_ZOOM);
    const centre = centreOf(crop);
    setZoom(value);
    setCrop(cropAt(photo, value, centre.x, centre.y));
  }

  /** Move the view by a share of the frame (e.g. 0.05 = a twentieth of its width). */
  function nudge(dx: number, dy: number) {
    if (!photo || !crop) return;
    const centre = centreOf(crop);
    setCrop(cropAt(photo, zoom, centre.x + dx * crop.width, centre.y + dy * crop.height));
  }

  function startDrag(event: PointerEvent<HTMLButtonElement>) {
    if (!crop) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { x: event.clientX, y: event.clientY, centre: centreOf(crop) };
  }

  function moveDrag(event: PointerEvent<HTMLButtonElement>) {
    const start = drag.current;
    const width = frame.current?.getBoundingClientRect().width;
    if (!start || !photo || !crop || !width) return;
    // Dragging the photo right shows more of its left: the view moves the other way.
    const scale = crop.width / width;
    setCrop(
      cropAt(
        photo,
        zoom,
        start.centre.x - (event.clientX - start.x) * scale,
        start.centre.y - (event.clientY - start.y) * scale,
      ),
    );
  }

  function onKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    const moves: Record<string, [number, number]> = {
      ArrowLeft: [-0.05, 0],
      ArrowRight: [0.05, 0],
      ArrowUp: [0, -0.05],
      ArrowDown: [0, 0.05],
    };
    const move = moves[event.key];
    if (move) nudge(...move);
    else if (event.key === "+" || event.key === "=") zoomTo(zoom + ZOOM_STEP);
    else if (event.key === "-") zoomTo(zoom - ZOOM_STEP);
    else return;
    event.preventDefault();
  }

  function save() {
    const img = image.current;
    if (!img || !crop) return;
    const canvas = document.createElement("canvas");
    canvas.width = BANNER_OUTPUT.width;
    canvas.height = BANNER_OUTPUT.height;
    const context = canvas.getContext("2d");
    if (!context) return;
    context.drawImage(
      img,
      crop.x,
      crop.y,
      crop.width,
      crop.height,
      0,
      0,
      canvas.width,
      canvas.height,
    );
    const cantRedraw = () =>
      toast.error("This photo can’t be edited here. Use Change Photo to upload it again.");
    try {
      canvas.toBlob(
        (blob) => {
          if (!blob) return cantRedraw();
          onSave(new File([blob], "banner.jpg", { type: "image/jpeg" }));
        },
        "image/jpeg",
        0.9,
      );
    } catch {
      // A photo from a server that doesn't allow it "taints" the canvas, which then can't be read.
      cantRedraw();
    }
  }

  return (
    <FormDialog open={open} onOpenChange={onOpenChange}>
      <FormDialogHeader
        title="Edit Photo"
        description="Drag the photo to choose what the banner shows, and zoom in or out."
      />
      <FormDialogBody>
        {/* A button, so it takes focus and the arrow keys; dragging moves the photo. */}
        <button
          ref={frame}
          type="button"
          aria-label="Banner photo, as the banner will show it. Drag it, or use the arrow keys, to move it; + and − zoom."
          onPointerDown={startDrag}
          onPointerMove={moveDrag}
          onPointerUp={() => (drag.current = null)}
          onPointerCancel={() => (drag.current = null)}
          onKeyDown={onKeyDown}
          className="relative block aspect-4/1 w-full cursor-grab touch-none overflow-hidden rounded-xl bg-line select-none focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none active:cursor-grabbing"
        >
          <img
            ref={image}
            src={src}
            // Lets the edited photo be read back from the canvas when its server allows it.
            crossOrigin="anonymous"
            alt=""
            draggable={false}
            onLoad={loaded}
            className="absolute max-w-none"
            style={photo && crop ? photoPlacement(photo, crop) : { visibility: "hidden" }}
          />
        </button>
        <div className="flex items-center justify-center gap-3">
          <Button
            type="button"
            variant="outline"
            size="icon-lg"
            aria-label="Zoom out"
            disabled={!crop || zoom <= MIN_ZOOM}
            onClick={() => zoomTo(zoom - ZOOM_STEP)}
          >
            <MagnifyingGlassMinusIcon className="size-5" />
          </Button>
          <span className="w-14 text-center type-body-sm-medium text-fg-heading" aria-live="polite">
            {Math.round(zoom * 100)}%
          </span>
          <Button
            type="button"
            variant="outline"
            size="icon-lg"
            aria-label="Zoom in"
            disabled={!crop || zoom >= MAX_ZOOM}
            onClick={() => zoomTo(zoom + ZOOM_STEP)}
          >
            <MagnifyingGlassPlusIcon className="size-5" />
          </Button>
        </div>
      </FormDialogBody>
      <FormDialogFooter>
        <Button
          type="button"
          className="h-11 px-5 type-heading-sm"
          disabled={!crop}
          loading={saving}
          onClick={save}
        >
          Save photo
        </Button>
      </FormDialogFooter>
    </FormDialog>
  );
}
