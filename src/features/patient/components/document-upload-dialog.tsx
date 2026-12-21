import { CameraIcon, FileTextIcon, ImageIcon, XIcon } from "@phosphor-icons/react";
import { type ChangeEvent, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { Spinner } from "@/components/ui/spinner";
import { useUploadDocument } from "@/features/patient/api/health-records";
import { RecordList } from "@/features/patient/components/patient-ui";
import { SettingRow } from "@/features/patient/components/setting-row";
import { uploadProblem } from "@/features/patient/lib/documents";
import { getErrorMessage } from "@/lib/api";

const sources = [
  {
    key: "camera",
    icon: <CameraIcon />,
    title: "Take a photo",
    detail: "Scan a paper document with your camera",
    accept: "image/*",
    capture: "environment" as const,
  },
  {
    key: "photos",
    icon: <ImageIcon />,
    title: "Choose from photos",
    detail: "JPG, PNG, WebP or HEIC from your gallery",
    accept: "image/jpeg,image/png,image/webp,image/heic",
    capture: undefined,
  },
  {
    key: "file",
    icon: <FileTextIcon />,
    title: "Choose a file",
    detail: "PDF, JPG, PNG, WebP or HEIC, up to 10 MB",
    accept: "application/pdf,image/jpeg,image/png,image/webp,image/heic",
    capture: undefined,
  },
];

/**
 * "Upload a document": take a photo, pick one from the gallery, or choose a PDF, JPEG, PNG, WebP or
 * HEIC of up to 10 MB, titled by its file name. A file that isn't one of those is turned away
 * here, before uploading.
 */
export function DocumentUploadDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const upload = useUploadDocument();
  const inputs = useRef<Record<string, HTMLInputElement | null>>({});
  const [problem, setProblem] = useState<string | null>(null);

  function changeOpen(next: boolean) {
    if (!next) setProblem(null);
    onOpenChange(next);
  }

  function choose(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    // Let the same file be chosen again after a problem.
    event.target.value = "";
    if (!file) return;
    const why = uploadProblem(file);
    setProblem(why);
    if (why) return;
    upload.mutate(file, {
      onSuccess: () => {
        toast.success(`${file.name} was added to your documents.`);
        changeOpen(false);
      },
      onError: (error) => toast.error(getErrorMessage(error)),
    });
  }

  return (
    <Dialog open={open} onOpenChange={changeOpen}>
      <DialogContent showCloseButton={false} className="flex flex-col gap-4 p-5 sm:max-w-md">
        <div className="flex items-start justify-between gap-4">
          <div className="flex flex-col gap-1">
            <DialogTitle className="type-h4">Upload a document</DialogTitle>
            <DialogDescription className="type-body-sm-regular text-fg-caption">
              Upload files like insurance cards or past results.
            </DialogDescription>
          </div>
          <DialogClose asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon-lg"
              className="shrink-0 rounded-full bg-line hover:bg-divider"
            >
              <XIcon className="size-4" />
              <span className="sr-only">Close</span>
            </Button>
          </DialogClose>
        </div>
        <RecordList label="Ways to upload">
          {sources.map((source) => (
            <SettingRow
              key={source.key}
              icon={source.icon}
              title={source.title}
              detail={source.detail}
              onClick={() => {
                if (!upload.isPending) inputs.current[source.key]?.click();
              }}
            />
          ))}
        </RecordList>
        {sources.map((source) => (
          <input
            key={source.key}
            ref={(input) => {
              inputs.current[source.key] = input;
            }}
            type="file"
            accept={source.accept}
            capture={source.capture}
            aria-label={source.title}
            className="sr-only"
            tabIndex={-1}
            onChange={choose}
          />
        ))}
        {problem && (
          <p role="alert" className="type-caption text-error-500">
            {problem}
          </p>
        )}
        {upload.isPending && (
          <output className="flex items-center gap-2 type-caption text-fg-caption">
            <Spinner aria-hidden />
            Uploading…
          </output>
        )}
        <DialogClose asChild>
          <Button
            type="button"
            variant="outline"
            className="h-11 w-full border-primary type-heading-sm text-primary"
          >
            Cancel
          </Button>
        </DialogClose>
      </DialogContent>
    </Dialog>
  );
}
