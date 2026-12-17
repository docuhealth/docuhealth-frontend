import { CameraIcon, FileImageIcon, ImageIcon, TrashIcon } from "@phosphor-icons/react";
import { type ChangeEvent, useRef } from "react";
import { toast } from "sonner";
import { FormDialog, FormDialogBody, FormDialogHeader } from "@/components/dashboard/form-dialog";
import { Button } from "@/components/ui/button";
import { DialogClose } from "@/components/ui/dialog";
import { useRemovePhoto, useUploadPhoto } from "@/features/patient/api/account";
import { RecordList } from "@/features/patient/components/patient-ui";
import { SettingRow } from "@/features/patient/components/setting-row";
import { WideDialogFooter } from "@/features/patient/components/wide-dialog-footer";
import { fieldErrorMessage, getErrorMessage } from "@/lib/api";
import { fitImage } from "@/lib/fit-image";

/** The API's limit. */
const MAX_BYTES = 5 * 1024 * 1024;
/** What the API takes, less HEIC: most browsers can't show it (iPhones send a JPEG here). */
const PHOTO_TYPES = "image/jpeg,image/png,image/webp";

/**
 * "Change Picture": take a photo, pick one from the library or a file, or remove it
 * (`PUT` / `DELETE /api/patients/profile/picture`). A photo over 5 MB, as phone cameras make, is
 * shrunk first.
 */
export function ChangePictureDialog({
  hasPhoto,
  onClose,
}: {
  hasPhoto: boolean;
  onClose: () => void;
}) {
  const upload = useUploadPhoto();
  const remove = useRemovePhoto();
  const camera = useRef<HTMLInputElement>(null);
  const library = useRef<HTMLInputElement>(null);
  const file = useRef<HTMLInputElement>(null);

  const done = (message: string) => ({
    onSuccess: () => {
      toast.success(message);
      onClose();
    },
    onError: (error: unknown) =>
      toast.error(fieldErrorMessage(error, "profile_image") ?? getErrorMessage(error)),
  });

  const picked = async (event: ChangeEvent<HTMLInputElement>) => {
    const chosen = event.target.files?.[0];
    event.target.value = "";
    if (!chosen) return;
    if (!PHOTO_TYPES.split(",").includes(chosen.type)) {
      return void toast.error("Choose a JPG, PNG or WebP picture.");
    }
    const photo = chosen.size > MAX_BYTES ? await fitImage(chosen, MAX_BYTES) : chosen;
    if (!photo) return void toast.error("Choose a picture up to 5 MB.");
    upload.mutate(photo, done("Your picture is changed."));
  };

  return (
    <FormDialog open onOpenChange={(open) => !open && onClose()}>
      <FormDialogHeader title="Change Picture" description="Choose a photo for your profile." />
      <FormDialogBody>
        <RecordList label="Picture options">
          <SettingRow
            icon={<CameraIcon />}
            title="Take a photo"
            detail="Use your camera"
            onClick={() => camera.current?.click()}
          />
          <SettingRow
            icon={<ImageIcon />}
            title="Choose from Library"
            detail="JPG, PNG or WebP from your gallery"
            onClick={() => library.current?.click()}
          />
          <SettingRow
            icon={<FileImageIcon />}
            title="Choose a file"
            detail="JPG, PNG or WebP, up to 5 MB"
            onClick={() => file.current?.click()}
          />
          {hasPhoto && (
            <SettingRow
              tone="error"
              icon={<TrashIcon />}
              title="Remove this Photo"
              detail="Show your initials instead"
              onClick={() => remove.mutate(undefined, done("Your picture is removed."))}
            />
          )}
        </RecordList>
        <input
          ref={camera}
          type="file"
          accept="image/*"
          capture="user"
          hidden
          onChange={(event) => void picked(event)}
          aria-label="Take a photo"
        />
        <input
          ref={library}
          type="file"
          accept={PHOTO_TYPES}
          hidden
          onChange={(event) => void picked(event)}
          aria-label="Choose from library"
        />
        <input
          ref={file}
          type="file"
          accept={PHOTO_TYPES}
          hidden
          onChange={(event) => void picked(event)}
          aria-label="Choose a file"
        />
      </FormDialogBody>
      <WideDialogFooter>
        <DialogClose asChild>
          <Button
            type="button"
            variant="outline"
            loading={upload.isPending || remove.isPending}
            className="type-heading-sm"
          >
            Close
          </Button>
        </DialogClose>
      </WideDialogFooter>
    </FormDialog>
  );
}
