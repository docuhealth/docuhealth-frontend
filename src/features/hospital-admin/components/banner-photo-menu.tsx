import { CameraIcon, ImageSquareIcon, PencilSimpleIcon, TrashIcon } from "@phosphor-icons/react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/dashboard/confirm-dialog";
import { Button } from "@/components/ui/button";
import { DialogDescription } from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  BANNER_TYPES,
  type BrandingImage,
  MAX_BANNER_BYTES,
  useUpdateBranding,
} from "@/features/hospital-admin/api/mutations";
import {
  ActionMenuContent,
  ActionMenuItem,
} from "@/features/hospital-admin/components/action-menu";
import { BannerPhotoEditor } from "@/features/hospital-admin/components/banner-photo-editor";
import { getErrorMessage } from "@/lib/api";

const names: Record<BrandingImage, string> = { bg_image: "Banner photo", profile_image: "Logo" };

/**
 * The banner's pencil: edit (drag and zoom), change or delete the hospital's banner photo, and
 * change or remove its logo, which every dashboard's top bar shows. Deleting asks first, as v1
 * did; with nothing uploaded, the default shows and there's nothing to edit or delete.
 */
export function BannerPhotoMenu({
  bannerUrl,
  logoUrl,
}: {
  bannerUrl: string | null;
  logoUrl: string | null;
}) {
  const bannerInput = useRef<HTMLInputElement>(null);
  const logoInput = useRef<HTMLInputElement>(null);
  const fileInputs = { bg_image: bannerInput, profile_image: logoInput };
  const update = useUpdateBranding();
  const [editing, setEditing] = useState(false);
  const [removing, setRemoving] = useState<BrandingImage | null>(null);

  function save(image: BrandingImage, file: File | null, onDone?: () => void) {
    update.mutate(
      { image, file },
      {
        onSuccess: () => {
          toast.success(`${names[image]} ${file ? "updated" : "deleted"}.`);
          onDone?.();
        },
        onError: (error) => toast.error(getErrorMessage(error)),
      },
    );
  }

  function upload(image: BrandingImage, file: File | undefined) {
    if (!file) return;
    if (!BANNER_TYPES.includes(file.type)) {
      toast.error("Use a JPG, PNG or WebP photo.");
    } else if (file.size > MAX_BANNER_BYTES) {
      toast.error("The photo must be 5 MB or less.");
    } else {
      save(image, file);
    }
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="outline"
            size="icon-lg"
            loading={update.isPending && !editing && !removing}
            className="absolute top-4 right-4 rounded-full bg-card/90 text-primary"
            aria-label="Banner photo options"
          >
            <PencilSimpleIcon weight="fill" className="size-5" />
          </Button>
        </DropdownMenuTrigger>
        <ActionMenuContent>
          <ActionMenuItem disabled={!bannerUrl} onSelect={() => setEditing(true)}>
            <PencilSimpleIcon />
            Edit Photo
          </ActionMenuItem>
          <ActionMenuItem onSelect={() => fileInputs.bg_image.current?.click()}>
            <CameraIcon />
            Change Photo
          </ActionMenuItem>
          <ActionMenuItem
            variant="destructive"
            disabled={!bannerUrl}
            onSelect={() => setRemoving("bg_image")}
          >
            <TrashIcon />
            Delete Photo
          </ActionMenuItem>
          <DropdownMenuSeparator />
          <ActionMenuItem onSelect={() => fileInputs.profile_image.current?.click()}>
            <ImageSquareIcon />
            {logoUrl ? "Change Logo" : "Add Logo"}
          </ActionMenuItem>
          <ActionMenuItem
            variant="destructive"
            disabled={!logoUrl}
            onSelect={() => setRemoving("profile_image")}
          >
            <TrashIcon />
            Remove Logo
          </ActionMenuItem>
        </ActionMenuContent>
      </DropdownMenu>

      {(["bg_image", "profile_image"] as const).map((image) => (
        <input
          key={image}
          ref={fileInputs[image]}
          type="file"
          accept={BANNER_TYPES.join(",")}
          aria-label={names[image]}
          className="hidden"
          onChange={(event) => {
            upload(image, event.target.files?.[0]);
            // Clear it so picking the same file again still fires a change.
            event.target.value = "";
          }}
        />
      ))}

      {bannerUrl && (
        <BannerPhotoEditor
          src={bannerUrl}
          open={editing}
          onOpenChange={setEditing}
          saving={update.isPending}
          onSave={(photo) => save("bg_image", photo, () => setEditing(false))}
        />
      )}

      {removing && (
        <ConfirmDialog
          tone="danger"
          icon={<TrashIcon />}
          title={removing === "bg_image" ? "Delete banner photo" : "Remove logo"}
          confirmLabel={removing === "bg_image" ? "Delete photo" : "Remove logo"}
          onConfirm={() => save(removing, null, () => setRemoving(null))}
          pending={update.isPending}
          onClose={() => setRemoving(null)}
        >
          <DialogDescription className="type-body-sm-regular text-fg-body">
            {removing === "bg_image"
              ? "Are you sure? Every dashboard’s banner goes back to the default photo."
              : "Are you sure? The dashboards’ top bar goes back to showing a building instead."}
          </DialogDescription>
        </ConfirmDialog>
      )}
    </>
  );
}
